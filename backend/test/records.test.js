const test = require("node:test");
const assert = require("node:assert/strict");
const setup = require("./fixture.cjs");
const User = require("../src/models/User.ts").default;
const { StudentRecord } = require("../src/models/StudentRecord.ts");
const { parseCsv } = require("../src/services/roster.ts");

const year = new Date().getUTCFullYear() + 2;
const sample = {
  name: "Student",
  enrollmentNumber: "001a",
  email: "student@example.org",
  graduationYear: year,
};
const path = "staff/records";

test("student activation and membership", async (t) => {
  const { signup, request, codes, first } = await setup(t);
  const admin = await signup("admin");
  await User.updateOne({ name: "admin" }, { role: "admin" });
  async function otp(email) {
    await request("auth/code", null, { email });
    return request("auth/verify", null, { email, code: codes.get(email) });
  }
  const ticket = (await otp(sample.email)).cookie;
  const match = (enrollmentNumber) =>
    request("auth/profile", ticket, {
      enrollmentNumber,
      email: "other@example.org",
      collegeId: "bad",
      role: "admin",
    });
  await t.test("missing, wrong and mismatched records give the same error", async () => {
    const missing = await match("001a");
    assert.equal(missing.status, 400);
    assert.equal(
      (await request(path, admin, { ...sample, email: "STUDENT@EXAMPLE.ORG" })).status,
      200,
    );
    await StudentRecord.create({
      ...sample,
      collegeId: first.id,
      enrollmentNumber: "002",
      email: "other@example.org",
    });
    for (const number of ["1a", "002", 1])
      assert.deepEqual((await match(number)).data, missing.data);
    assert.equal(await User.countDocuments({ email: sample.email }), 0);
    assert.equal((await request("auth/me", ticket)).status, 401);
  });
  let token;
  await t.test("concurrent attempts create one verified student and prevent replay", async () => {
    const responses = await Promise.all([match(" 001a "), match("001A")]);
    assert.deepEqual(responses.map((r) => r.status).sort(), [200, 400]);
    token = responses.find((r) => r.status === 200).cookie;
    assert.equal((await match("001a")).status, 400);
    const me = (await request("auth/me", token)).data;
    assert.equal(me.role, "student");
    assert.equal(me.name, sample.name);
    assert.equal(me.verificationStatus, "verified");
    assert.equal(me.collegeId, first.id);
    assert.equal(await User.countDocuments({ email: sample.email }), 1);
    const row = await StudentRecord.findOne({ userId: me.id });
    assert.equal(row.enrollmentNumber, "001A");
  });
  await t.test(
    "linked identity is locked, expiry and membership apply to live sessions",
    async () => {
      async function change(data) {
        const record = (await request(path + "?q=001a&registered=yes", admin)).data.rows[0];
        return (await request(path + "/" + record._id, admin, { ...record, ...data }, "PUT"))
          .status;
      }
      assert.equal(await change({ email: "hijack@example.org" }), 409);
      for (const status of ["inactive", "graduated"]) {
        assert.equal(await change({ status }), 200);
        assert.equal((await request("items", token)).status, 401);
      }
      assert.equal(await change({ status: "active", graduationYear: year - 3 }), 200);
      assert.equal((await request("items", token)).status, 401);
      await User.db.model("Otp").deleteOne({ _id: sample.email });
      const blocked = await otp(sample.email);
      assert.equal(blocked.status, 403);
      assert.equal(blocked.data.onboarding, undefined);
      assert.equal(await change({ graduationYear: year }), 200);
      assert.equal((await request("items", token)).status, 200);
    },
  );
  await t.test("inactive and graduated records cannot register, attempts are limited", async () => {
    const email = "other@example.org";
    const cookie = (await otp(email)).cookie;
    for (let i = 0; i < 9; i++) {
      await StudentRecord.updateOne({ email }, { status: i ? "graduated" : "inactive" });
      assert.equal(
        (await request("auth/profile", cookie, { enrollmentNumber: "002" })).status,
        i < 8 ? 400 : 429,
      );
    }
    assert.equal(await User.countDocuments({ email }), 0);
  });
});

test("college-scoped roster administration", async (t) => {
  const { signup, request, first, second } = await setup(t);
  const admin = await signup("admin");
  const remote = await signup("remote", second.id);
  const member = await signup("member");
  await User.updateMany({ name: { $in: ["admin", "remote"] } }, { role: "admin" });
  const header = "enrollmentNumber,name,email,department,graduationYear\n";
  const row = '0001,"Smith, A",smith@example.org,CS,' + year;
  const send = (csv, token, filename = "list.csv") => {
    const form = new FormData();
    form.set("file", new Blob([csv], { type: "text/csv" }), filename);
    if (token) form.set("token", token);
    return request(path + (token ? "/import" : "/preview"), admin, form);
  };
  await t.test("invalid files and duplicate normalized identities", async () => {
    assert.equal((await send("invalid\ncontent")).status, 400);
    assert.equal((await send(header + row, null, "list.exe")).status, 400);
    assert.equal((await send("x".repeat(530000))).status, 400);
    assert.throws(() => parseCsv(Buffer.from(header + '"bad')));
    const invalid = await send(
      header + [row, row.replace("0001", "0002"), row.replace("smith@", "bob@"), "bad"].join("\n"),
    );
    assert.ok(invalid.data.rows.every((r) => r.error));
    assert.equal((await send(header + row, invalid.data.token)).status, 409);
  });
  await t.test(
    "preview, import, idempotent replay with fresh preview and conflict detection",
    async () => {
      const csv = header + row;
      const preview = (await send(csv)).data;
      assert.equal(preview.rows[0].values.name, "Smith, A");
      assert.equal((await send(csv, preview.token)).data.added, 1);
      assert.equal((await send(csv, preview.token)).status, 409);
      assert.equal((await send(csv, (await send(csv)).data.token)).data.unchanged, 1);
      const update = csv.replace(",CS,", ",IT,");
      assert.equal((await send(update, (await send(update)).data.token)).data.updated, 1);
      assert.ok((await send(csv.replace("smith@", "someone@"))).data.rows[0].error);
      assert.equal(
        await StudentRecord.countDocuments({ collegeId: first.id, enrollmentNumber: "0001" }),
        1,
      );
      assert.equal((await request(path + "/events", admin)).data.length, 3);
    },
  );
  await t.test("unauthorized, moderator and cross-college reads and edits", async () => {
    assert.equal((await request(path)).status, 401);
    assert.equal((await request(path, member)).status, 403);
    await User.updateOne({ name: "member" }, { role: "moderator" });
    assert.equal((await request(path, member)).status, 403);
    const record = (await request(path + "?registered=no", admin)).data.rows[0];
    assert.equal((await request(path + "?q=smith", remote)).data.rows.length, 0);
    assert.equal((await request(path + "/" + record._id, remote, record, "PUT")).status, 409);
    assert.equal((await request(path + "/events", remote)).data.length, 0);
    assert.equal((await request(path, remote, { ...sample, collegeId: first.id })).status, 200);
    assert.ok(await StudentRecord.exists({ collegeId: second.id, email: sample.email }));
  });
});

test("legacy migration preserves ownership and only links exact verified accounts", async (t) => {
  const { first, second, codes, request } = await setup(t);
  const { linkVerifiedStudent } = require("../src/services/migrateStudent.ts");
  const user = await User.create({
    ...sample,
    enrollmentNumber: "001A",
    collegeId: first.id,
    name: "Display name",
    verificationMethod: "manual",
    verificationStatus: "verified",
    isEmailVerified: true,
  });
  await StudentRecord.create({ ...sample, collegeId: second.id });
  assert.equal(await linkVerifiedStudent(user.id, true), false);
  await StudentRecord.create({ ...sample, collegeId: first.id });
  assert.equal(await linkVerifiedStudent(user.id, false), true);
  assert.equal(await StudentRecord.countDocuments({ userId: user.id }), 0);
  const email = sample.email;
  await request("auth/code", null, { email });
  const login = await request("auth/verify", null, { email, code: codes.get(email) });
  assert.equal(login.data.onboarding, false);
  const me = (await request("auth/me", login.cookie)).data;
  assert.equal(me.id, user.id);
  assert.equal(me.name, "Display name");
  assert.equal(await StudentRecord.countDocuments({ collegeId: first.id, userId: user.id }), 1);
  assert.equal(await linkVerifiedStudent(user.id, true), false);
});

test("downloaded template imports and activates students through the shared login", async (t) => {
  const { server, signup, request, codes } = await setup(t);
  const admin = await signup("admin");
  await User.updateOne({ name: "admin" }, { role: "admin" });
  const response = await fetch(
    "http://127.0.0.1:" + server.address().port + "/student-records.csv",
  );
  assert.equal(response.status, 200);
  const file = await response.blob();
  const form = new FormData();
  form.set("file", file, "student-records.csv");
  const preview = await request(path + "/preview", admin, form);
  assert.equal(preview.status, 200);
  form.set("token", preview.data.token);
  assert.equal((await request(path + "/import", admin, form)).data.added, 3);
  const email = "asha@example.org";
  await request("auth/code", null, { email });
  const login = await request("auth/verify", null, { email, code: codes.get(email) });
  const activation = await request("auth/profile", login.cookie, { enrollmentNumber: "00123001" });
  assert.equal(activation.status, 200);
  assert.equal((await request("auth/me", activation.cookie)).data.name, "Asha Example");
});

test("demo seed and repeat linking preserve verified student access", async (t) => {
  await setup(t);
  const mongoose = require("mongoose");
  const { execFile } = require("node:child_process");
  const run = require("node:util").promisify(execFile);
  const { canAccess } = require("../src/services/membership.ts");
  const uri = "mongodb://127.0.0.1:" + mongoose.connection.port + "/" + mongoose.connection.name;
  for (const action of ["seed", "link"]) {
    await run(
      process.execPath,
      [require("node:path").join(__dirname, "../scripts/demo.mjs"), action],
      { env: { ...process.env, MONGO_URI: uri, NODE_ENV: "test" }, windowsHide: true },
    );
    const students = await User.find({ role: "student" });
    assert.equal(students.length, 2);
    assert.equal(await StudentRecord.countDocuments(), 2);
    for (const user of students) assert.equal(await canAccess(user), true);
  }
});
