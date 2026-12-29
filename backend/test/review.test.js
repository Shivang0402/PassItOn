const test = require("node:test");
const assert = require("node:assert/strict");
const setup = require("./fixture.cjs");
const User = require("../src/models/User.ts").default;

test("college verification and independent listing review", async t => {
  const { signup, request, second, server } = await setup(t);
  await User.init();
  const admin = await signup("admin");
  const seller = await signup("seller");
  const buyer = await signup("buyer");
  const remote = await signup("remote", second.id);
  await User.updateMany({ name: { $in: ["admin", "remote"] } },
    { role: "admin", verificationStatus: "verified" });
  const me = async token => (await request("auth/me", token)).data;
  const id = (await me(seller)).id;
  const verify = (token, target, revision = 0, action = "approve") =>
    request("staff/members/" + target + "/verification", token, { action, revision, reason: "Bring campus ID" }, "PUT");
  assert.equal((await request("items", seller)).status, 403);
  assert.equal((await request("items", seller, {})).status, 403);
  const queue = (await request("staff/members/pending", admin)).data;
  assert.equal(queue.length, 2);
  assert.equal((await request("staff/members/pending?after=" + queue[0]._id, admin)).data.length, 1);
  assert.equal((await request("staff/listings/pending?after=bad", admin)).status, 400);
  assert.equal((await verify(remote, id)).status, 409);
  assert.equal((await verify(admin, id, 0, "reject")).status, 200);
  assert.equal((await me(seller)).verificationReason, "Bring campus ID");
  assert.equal((await request("auth/verification/resubmit", seller, {})).status, 200);
  assert.equal((await verify(admin, id)).status, 409);
  assert.equal((await verify(admin, id, 1)).status, 200);
  assert.equal((await verify(admin, (await me(buyer)).id)).status, 200);
  const duplicate = await signup("duplicate", undefined, "seller");
  assert.equal((await verify(admin, (await me(duplicate)).id)).status, 409);
  await User.updateOne({ _id: id }, { role: "moderator" });
  assert.equal((await request("staff/members/pending", seller)).status, 403);

  const form = new FormData();
  form.append("title", "Book");
  form.append("description", "Used");
  form.append("price", "0");
  form.append("image", new Blob([Buffer.from("89504e470d0a1a0a", "hex")], {type:"image/png"}), "book.png");
  const item = (await request("items", seller, form)).data;
  t.after(() => require("node:fs").unlinkSync(require("node:path").join(__dirname, "../..", item.imageUrl)));
  const photo = token => fetch("http://127.0.0.1:" + server.address().port + item.imageUrl, { headers: { Cookie: token } });
  const path = "items/" + item._id;
  const review = (token, revision, action = "approve", reason) =>
    request("staff/listings/" + item._id + "/review", token, { action, revision, reason }, "PUT");
  assert.equal((await photo(buyer)).status, 404);
  assert.equal((await photo(admin)).status, 200);
  assert.equal((await request(path, buyer)).status, 404);
  assert.equal((await request(path + "/claim", buyer, {}, "PUT")).status, 409);
  assert.equal((await request("staff/listings/pending", admin)).data[0]._id, item._id);
  assert.equal((await review(buyer, 0)).status, 403);
  assert.equal((await review(remote, 0)).status, 409);
  assert.equal((await review(seller, 0)).status, 409);
  assert.equal((await review(admin, 0, "reject")).status, 400);
  assert.equal((await review(admin, 0, "reject", "Specify edition")).status, 200);
  assert.equal((await request("items/mine", seller)).data[0].rejectionReason, "Specify edition");
  assert.equal((await request(path, seller, { title: "Book 2nd edition" }, "PUT")).data.revision, 1);
  const results = await Promise.all([review(admin, 1), review(admin, 1)]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  assert.equal((await photo(buyer)).status, 200);
  assert.equal((await request(path, buyer)).data.title, "Book 2nd edition");
  assert.equal((await request(path, remote)).status, 404);
  await request(path, seller, { price: 10 }, "PUT");
  assert.equal((await photo(buyer)).status, 404);
  assert.equal((await request(path, buyer)).status, 404);
});

