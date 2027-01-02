const test = require("node:test");
const assert = require("node:assert/strict");
const setup = require("./fixture.cjs");
const mongoose = require("mongoose");

test("authentication and enrollment", async (t) => {
  const { server, request, signup, codes, first, second } = await setup(t);
  await signup("owner");
  const a = await signup("a");
  const outsider = await signup("outside", second.id, "a");
  await t.test("name edits preserve session and email is immutable", async () => {
    assert.equal(
      (await request("auth/me", a, { name: "A", email: "x@example.org" }, "PUT")).status,
      400,
    );
    const updated = await request("auth/me", a, { name: "Student A" }, "PUT");
    assert.equal(updated.status, 200);
    const profile = await request("auth/me", a);
    assert.equal(profile.data.name, "Student A");
    assert.equal(profile.data.password, undefined);
  });
  await t.test("signed tokens missing required fields are rejected", async () => {
    const incomplete = require("jsonwebtoken").sign({ name: "Student" }, process.env.JWT_SECRET);
    assert.equal((await request("items", "passiton=" + incomplete)).status, 401);
  });
  await t.test("email login, cooldown and single use", async () => {
    const email = "owner@example.org";
    assert.equal((await request("auth/code", null, { email: [email] })).status, 400);
    assert.equal((await request("auth/login", null, { email })).status, 404);
    assert.equal((await request("auth/code", null, { email })).status, 429);
    await mongoose.model("Otp").deleteOne({ _id: email });
    await request("auth/code", null, { email });
    const verify = () => request("auth/verify", null, { email, code: codes.get(email) });
    const results = await Promise.all([verify(), verify()]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 400]);
    assert.equal(results.find((r) => r.status === 200).data.onboarding, false);
    assert.equal((await request("items")).status, 401);
  });
  await t.test("five attempts, expiry and membership", async () => {
    const email = "limit@example.org";
    await request("auth/code", null, { email });
    const code = codes.get(email);
    for (let i = 0; i < 5; i++)
      await request("auth/verify", null, { email, code: code === "000000" ? "111111" : "000000" });
    assert.equal((await request("auth/verify", null, { email, code })).status, 400);
    await mongoose.model("Otp").updateOne({ _id: email }, { attempts: 5, expiresAt: new Date(0) });
    assert.equal((await request("auth/verify", null, { email, code })).status, 400);
    assert.equal((await request("auth/me", outsider)).data.verificationStatus, "verified");
  });
  await t.test("legacy users keep their listings after email verification", async () => {
    const old = await mongoose.model("User").collection.insertOne({
      email: "legacy@example.org",
      name: "Legacy",
      password: "old-hash",
    });
    const items = mongoose.model("Item").collection;
    await items.insertOne({
      owner: old.insertedId,
      status: "received",
      imageUrl: "/uploads/legacy.png",
    });
    const token = await signup("legacy");
    const user = await mongoose.model("User").collection.findOne({ _id: old.insertedId });
    assert.equal(user.password, undefined);
    assert.equal((await request("items/mine", token)).data.length, 1);
    assert.equal(String(user.collegeId), first.id);
  });
  await t.test("browser writes require a custom header and sessions are HttpOnly", async () => {
    const base = "http://127.0.0.1:" + server.address().port;
    const denied = await fetch(base + "/api/auth/logout", {
      method: "POST",
      headers: { Cookie: a },
    });
    assert.equal(denied.status, 403);
    const logout = await fetch(base + "/api/auth/logout", {
      method: "POST",
      headers: { Cookie: a, "X-PassItOn": "1" },
    });
    assert.match(logout.headers.get("set-cookie"), /HttpOnly/);
    assert.match(logout.headers.get("set-cookie"), /1970/);
  });
});

test("direct demo login stays on the demo campus", async (t) => {
  const { request, codes } = await setup(t);
  const { seedDemo, demoCollege } = require("../src/services/demo.ts");
  await seedDemo();
  await seedDemo();
  assert.equal(await mongoose.model("Item").countDocuments({ collegeId: demoCollege }), 16);
  for (const student of ["maya", "arjun"]) {
    const login = await request("auth/demo", null, { student });
    assert.equal(login.status, 200);
    const profile = await request("auth/me", login.cookie);
    assert.equal(profile.data.email, student + "@demo.invalid");
    assert.equal(profile.data.role, "student");
  }
  for (const account of ["moderator", "admin"]) {
    const { cookie } = await request("auth/demo", null, { account });
    assert.equal((await request("auth/me", cookie)).data.role, account);
    assert.equal((await request("staff/listings/pending", cookie)).data.length, 2);
    assert.equal((await request("staff/issues", cookie)).data.length, 1);
    assert.equal((await request("staff/records", cookie)).status, account === "admin" ? 200 : 403);
    assert.equal((await request("staff/records", cookie, {})).status, 403);
    const desk = await mongoose.model("Desk").findOne({ collegeId: demoCollege });
    assert.equal((await request("desks/" + desk.id + "/appointments", cookie)).data.length, 1);
  }
  assert.equal(codes.size, 0);
  for (const student of ["root", { $ne: null }, "someone@example.org"])
    assert.equal((await request("auth/demo", null, { student })).status, 400);
  await mongoose
    .model("StudentRecord")
    .updateMany({ collegeId: demoCollege }, { status: "inactive" });
  assert.equal((await request("auth/demo", null, { student: "maya" })).status, 403);
});
