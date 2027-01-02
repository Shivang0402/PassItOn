const test = require("node:test");
const assert = require("node:assert/strict");
const setup = require("./fixture.cjs");
const User = require("../src/models/User.ts").default;

test("college staff permissions follow current membership on each request", async (t) => {
  const { signup, request, second } = await setup(t);
  const admin = await signup("alice");
  const student = await signup("bob");
  const remote = await signup("eve", second.id);
  const profile = async (cookie) => (await request("auth/me", cookie)).data;
  const alice = (await profile(admin)).id;
  const bob = (await profile(student)).id;
  const eve = (await profile(remote)).id;
  const change = async (cookie, id, role) =>
    (await request("staff/members/" + id + "/role", cookie, { role }, "PUT")).status;

  assert.equal((await profile(student)).role, "student");
  assert.equal((await request("staff")).status, 401);
  assert.equal((await request("staff", student)).status, 403);
  assert.equal(
    (await request("auth/me", student, { name: "Bob", role: "admin" }, "PUT")).status,
    400,
  );
  await User.updateMany({ _id: { $in: [alice, bob] } }, { verificationStatus: "unverified" });
  await User.updateOne({ _id: alice }, { role: "admin" });
  assert.equal(await change(admin, bob, "moderator"), 401);
  await User.updateOne({ _id: alice }, { verificationStatus: "verified" });
  assert.equal(await change(admin, bob, "moderator"), 404);
  await User.updateMany({ _id: { $in: [bob, eve] } }, { verificationStatus: "verified" });
  assert.equal(await change(student, alice, "student"), 403);
  assert.equal(await change(admin, eve, "moderator"), 404);
  assert.equal(await change(admin, alice, "student"), 403);
  assert.equal(await change(admin, bob, "admin"), 400);
  assert.equal(await change(admin, bob, "moderator"), 200);
  assert.equal((await profile(student)).role, "moderator");
  assert.equal(await change(student, alice, "student"), 403);
  await User.updateOne({ _id: eve }, { role: "admin" });
  const roster = await request("staff", student);
  assert.deepEqual(
    roster.data.map((member) => member._id),
    [alice, bob],
  );
  assert.deepEqual(Object.keys(roster.data[0]).sort(), ["_id", "name", "role"]);
  assert.equal(await change(admin, bob, "student"), 200);
  assert.equal((await request("staff", student)).status, 403);
  await User.updateOne({ _id: bob }, { role: "admin" });
  assert.equal(await change(admin, bob, "student"), 404);
});
