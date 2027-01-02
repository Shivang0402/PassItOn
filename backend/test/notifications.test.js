const test = require("node:test");
const assert = require("node:assert/strict");
const { setTimeout: delay } = require("node:timers/promises");
const setup = require("./fixture.cjs");
const User = require("../src/models/User.ts").default;

async function marketplace(t, status) {
  const { request, signup, notices } = await setup(t, status);
  const seller = await signup("seller");
  const buyer = await signup("buyer");
  const staff = await signup("staff");
  await User.updateMany({}, { verificationStatus: "verified" });
  await User.updateOne({ name: "staff" }, { role: "moderator" });
  async function listing(price) {
    const item = await request("items", seller, {
      title: "Physics book",
      description: "Used",
      price,
    });
    const id = item.data._id;
    assert.equal(
      (
        await request(
          "staff/listings/" + id + "/review",
          staff,
          { action: "approve", revision: 0 },
          "PUT",
        )
      ).status,
      200,
    );
    return () =>
      request("items/" + id + "/requests", buyer, {
        revision: 0,
        amount: price ? 75.5 : undefined,
        email: "wrong@example.org",
      });
  }
  return { request, seller, notices, listing };
}

test("only the seller receives a notice for each successful request", async (t) => {
  const { notices: all, listing } = await marketplace(t);
  const offer = await listing(100);
  const race = await Promise.all([offer(), offer()]);
  assert.deepEqual(race.map((r) => r.status).sort(), [201, 409]);
  const donation = await listing(0);
  assert.equal((await donation()).status, 201);
  const notices = all.filter((n) => n.subject === "New request for your PassItOn listing");
  assert.equal(notices.length, 2);
  for (const notice of notices) {
    assert.deepEqual(notice.to, [{ email: "seller@example.org" }]);
    assert.match(notice.textContent, /Physics book/);
    assert.doesNotMatch(notice.textContent, /buyer@example.org/);
  }
  assert.ok(notices.some((n) => n.textContent.includes("INR 75.50")));
  assert.ok(notices.some((n) => n.textContent.includes("free listing")));
});

test("Brevo failure leaves the request available to the seller", async (t) => {
  const { request, seller, listing, notices } = await marketplace(t, 503);
  const warn = t.mock.method(console, "warn", () => {});
  const offer = await listing(100);
  assert.equal((await offer()).status, 201);
  for (let i = 0; i < 100 && warn.mock.callCount() < 2; i++) await delay(10);
  assert.equal(warn.mock.callCount(), 2);
  assert.equal(notices.length, 2);
  assert.equal((await request("items/requests", seller)).data[0].requests.length, 1);
});

test("inbox delivery survives email failure and read actions are private", async (t) => {
  const { request, signup, second } = await setup(t, 503);
  t.mock.method(console, "warn", () => {});
  const owner = await signup("owner");
  const other = await signup("other");
  const remote = await signup("remote", second.id);
  const user = await User.findOne({ name: "owner" });
  const events = require("../src/services/notifications.ts");
  const item = { owner: user.id, title: "Lab book" };
  const count = async (token) => (await request("notifications/count", token)).data.unread;
  const mark = (token, id) => request("notifications/" + id + "/read", token, {}, "PUT");
  assert.equal((await request("notifications")).status, 401);
  assert.equal(await count(owner), 0);
  await events.listing(String(user.collegeId), item, true, "");
  await events.request(String(user.collegeId), item, 95);
  await events.request(second.id, item, 10);
  assert.equal(await count(owner), 2);
  const feed = (await request("notifications", owner)).data;
  assert.equal(feed.items[0].path, "/requests.html");
  assert.ok(feed.items[0].details.includes("Offer: INR 95.00"));
  assert.equal(feed.items[1].path, "/my-listings.html");
  const id = feed.items[0]._id;
  for (const token of [other, remote]) {
    assert.equal(await count(token), 0);
    assert.equal((await mark(token, id)).status, 404);
    await mark(token, "all");
  }
  assert.equal(await count(owner), 2);
  assert.equal((await mark(owner, id)).status, 200);
  assert.equal((await mark(owner, id)).status, 200);
  assert.equal(await count(owner), 1);
  assert.equal((await request("notifications?unread=1", owner)).data.items.length, 1);
  await mark(owner, "all");
  assert.equal(await count(owner), 0);
  assert.equal((await request("notifications", owner)).data.items.length, 2);
});

test("notification history uses a stable cursor and hides staff notices after demotion", async (t) => {
  const { request, signup } = await setup(t);
  const token = await signup("moderator");
  const user = await User.findOneAndUpdate({ name: "moderator" }, { role: "moderator" });
  const Notification = require("../src/models/Notification.ts").default;
  await Notification.insertMany(
    Array.from({ length: 16 }, () => ({
      collegeId: user.collegeId,
      recipient: user.id,
      heading: "Review",
      text: "Check the queue",
      page: "Staff issues",
    })),
  );
  const first = (await request("notifications", token)).data;
  assert.equal(first.more, true);
  assert.equal(first.items.length, 15);
  const last = (await request("notifications?before=" + first.items.at(-1)._id, token)).data;
  assert.equal(last.items.length, 1);
  assert.equal(last.more, false);
  assert.equal(last.items[0].path, "/staff.html?tab=issues");
  await User.updateOne({ _id: user.id }, { role: "student" });
  assert.equal((await request("notifications", token)).data.items.length, 0);
  assert.equal((await request("notifications/count", token)).data.unread, 0);
});
