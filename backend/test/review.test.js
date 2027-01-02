const test = require("node:test");
const assert = require("node:assert/strict");
const setup = require("./fixture.cjs");
const User = require("../src/models/User.ts").default;

test("verified membership and independent listing review", async (t) => {
  const { signup, request, second, server, expectMail } = await setup(t);
  await User.init();
  const admin = await signup("admin");
  const seller = await signup("seller");
  const buyer = await signup("buyer");
  const remote = await signup("remote", second.id);
  await User.updateMany(
    { name: { $in: ["admin", "remote"] } },
    { role: "admin", verificationStatus: "verified" },
  );
  const me = async (token) => (await request("auth/me", token)).data;
  const id = (await me(seller)).id;
  assert.equal((await request("staff/listings/pending?after=bad", admin)).status, 400);
  await User.updateOne({ _id: id }, { role: "moderator" });
  assert.equal((await request("staff/records", seller)).status, 403);

  const form = new FormData();
  form.append("title", "Book");
  form.append("description", "Used");
  form.append("price", "0");
  form.append(
    "image",
    new Blob([Buffer.from("89504e470d0a1a0a", "hex")], { type: "image/png" }),
    "book.png",
  );
  const item = (await request("items", seller, form)).data;
  t.after(() =>
    require("node:fs").unlinkSync(require("node:path").join(__dirname, "../..", item.imageUrl)),
  );
  const photo = (token) =>
    fetch("http://127.0.0.1:" + server.address().port + item.imageUrl, {
      headers: { Cookie: token },
    });
  const path = "items/" + item._id;
  const review = (token, revision, action = "approve", reason) =>
    request("staff/listings/" + item._id + "/review", token, { action, revision, reason }, "PUT");
  assert.equal((await photo(buyer)).status, 404);
  assert.equal((await photo(admin)).status, 200);
  assert.equal((await request(path, buyer)).status, 404);
  assert.equal((await request(path + "/requests", buyer, { revision: 0 })).status, 409);
  assert.equal((await request("staff/listings/pending", admin)).data[0]._id, item._id);
  assert.equal((await review(buyer, 0)).status, 403);
  assert.equal((await review(remote, 0)).status, 409);
  assert.equal((await review(seller, 0)).status, 409);
  assert.equal((await review(admin, 0, "reject")).status, 400);
  assert.equal((await review(admin, 0, "reject", "Specify edition")).status, 200);
  assert.equal((await request("items/mine", seller)).data[0].rejectionReason, "Specify edition");
  assert.equal(
    (await request(path, seller, { title: "Book 2nd edition" }, "PUT")).data.revision,
    1,
  );
  const results = await Promise.all([review(admin, 1), review(admin, 1)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await photo(buyer)).status, 200);
  assert.equal((await request(path, buyer)).data.title, "Book 2nd edition");
  assert.equal((await request(path, remote)).status, 404);
  await request(path, seller, { price: 10 }, "PUT");
  assert.equal((await photo(buyer)).status, 404);
  assert.equal((await request(path, buyer)).status, 404);
  expectMail("PassItOn listing rejected", ["seller"], /Specify edition/);
  expectMail("PassItOn listing approved", ["seller"]);
  const history = "staff/listings/" + item._id + "/history";
  assert.equal((await request(history, seller)).status, 403);
  assert.equal((await request(history, remote)).status, 404);
  const events = (await request(history, admin)).data;
  assert.deepEqual(
    events.map((e) => e.action),
    ["rejected", "edited", "approved", "edited"],
  );
  assert.equal(events[0].reason, "Specify edition");
  assert.ok(events[0].at);
  const account = await request("staff/members/" + id + "/history", admin);
  assert.deepEqual(
    account.data.map((e) => e.action),
    [],
  );
});
