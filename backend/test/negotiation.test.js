const test = require("node:test");
const assert = require("node:assert/strict");
const setup = require("./fixture.cjs");
const User = require("../src/models/User.ts").default;

test("private negotiation accepts only the other party's latest terms", async (t) => {
  const { request, signup, second, expectMail, notices } = await setup(t);
  const seller = await signup("seller");
  const buyer = await signup("buyer");
  const moderator = await signup("moderator");
  const outsider = await signup("outsider", second.id);
  await User.updateMany({}, { verificationStatus: "verified" });
  await User.updateOne({ name: "moderator" }, { role: "moderator" });
  const listing = await request("items", seller, {
    title: "Book",
    description: "Used",
    price: 100,
  });
  const path = "items/" + listing.data._id;
  const approve = (revision) =>
    request(
      "staff/listings/" + listing.data._id + "/review",
      moderator,
      { action: "approve", revision },
      "PUT",
    );
  assert.equal((await approve(0)).status, 200);
  const submit = (amount, revision = 0) => request(path + "/requests", buyer, { amount, revision });
  for (const amount of [0, -1, 1.001, "20", null]) assert.equal((await submit(amount)).status, 400);
  const start = await submit(70);
  assert.equal(start.status, 201);
  const url = path + "/requests/" + start.data.requestId;
  const act = (actor, action, version, amount) =>
    request(url, actor, { action, version, amount }, "PUT");
  assert.equal((await act(buyer, "accept", 1)).status, 403);
  assert.equal((await act(moderator, "accept", 1)).status, 404);
  assert.equal((await act(outsider, "counter", 1, 90)).status, 404);
  assert.equal((await act(seller, "counter", 1, 90)).status, 200);
  assert.equal((await act(seller, "accept", 2)).status, 403);
  assert.equal((await act(buyer, "accept", 1)).status, 409);
  assert.equal((await act(buyer, "counter", 2, 80)).status, 200);
  assert.equal((await act(seller, "counter", 3, 85)).status, 200);
  const publicItem = (await request(path, moderator)).data;
  assert.equal(publicItem.requests, undefined);
  assert.equal(publicItem.reviewHistory, undefined);
  assert.deepEqual((await request("items/requests", moderator)).data, []);
  expectMail("New PassItOn counteroffer", ["buyer", "seller", "buyer"]);
  assert.equal(
    notices.filter((n) => n.textContent.includes("INR 85.00"))[0].to[0].email,
    "buyer@example.org",
  );
  const accepted = await act(buyer, "accept", 4);
  assert.equal(accepted.data.agreedPrice, 85);
  assert.equal((await act(buyer, "accept", 4)).status, 409);
  expectMail("PassItOn reservation confirmed", ["seller", "buyer"], /INR 85.00/);
  const mine = (await request("items/requests", seller)).data[0].requests[0];
  assert.deepEqual(
    mine.offers.map((o) => o.amount),
    [70, 90, 80, 85],
  );
  assert.ok(mine.offers.every((o) => o.at && o.author));
  assert.equal((await act(buyer, "cancel", 4)).status, 200);
  expectMail("PassItOn reservation cancelled", ["buyer", "seller"]);
  const edit = () => request(path, seller, { price: 99 }, "PUT");
  await edit();
  await approve(1);
  assert.equal((await submit(80)).status, 409);
  const next = await submit(undefined, 1);
  assert.equal(next.data.amount, 99);
  const oldPath = path + "/requests/" + next.data.requestId;
  await edit();
  await approve(2);
  assert.equal(
    (await request(oldPath, seller, { action: "accept", version: 1 }, "PUT")).status,
    409,
  );
  const last = await submit(80, 2);
  const current = path + "/requests/" + last.data.requestId;
  assert.equal(
    (await request(current, buyer, { action: "withdraw", version: 1 }, "PUT")).status,
    200,
  );
  assert.equal(
    (await request(current, seller, { action: "accept", version: 1 }, "PUT")).status,
    409,
  );
});
