const test = require("node:test");
const assert = require("node:assert/strict");
const { Types } = require("mongoose");
const setup = require("./fixture.cjs");
const User = require("../src/models/User.ts").default;
const Item = require("../src/models/Item.ts").default;

test("supervised handovers", async (t) => {
  const { request, signup, second, expectMail } = await setup(t);
  const buyer = await signup("buyer");
  const seller = await signup("seller");
  const staff = await signup("staff");
  const student = await signup("student");
  const remote = await signup("remote", second.id);
  await User.updateMany({}, { verificationStatus: "verified" });
  await User.updateMany({ name: { $in: ["seller", "staff", "remote"] } }, { role: "moderator" });
  const oid = () => new Types.ObjectId();
  const booked = async (price) => {
    const listing = await request("items", seller, { title: "Book", description: "Used", price });
    const id = listing.data._id;
    await request(
      "staff/listings/" + id + "/review",
      staff,
      { action: "approve", revision: 0 },
      "PUT",
    );
    const path = "items/" + id + "/requests";
    const offer = await request(path, buyer, { revision: 0 });
    const url = path + "/" + offer.data.requestId;
    assert.equal((await request(url, seller, { action: "accept", version: 1 }, "PUT")).status, 200);
    const appointment = {
      _id: oid(),
      deskId: oid(),
      slotId: oid(),
      seat: 1,
      startsAt: new Date(Date.now() - 60000),
      endsAt: new Date(Date.now() + 600000),
    };
    await Item.updateOne({ _id: id }, { $set: { appointment }, $unset: { expiresAt: 1 } });
    const base = "appointments/" + appointment._id;
    const post = (action, token, body = {}) => request(base + "/" + action, token, body);
    const check = (side, code, token = staff) => post("check-ins", token, { side, code });
    const summary = (token) => request(base, token);
    const both = async () => {
      for (const [side, token] of [
        ["seller", seller],
        ["buyer", buyer],
      ]) {
        const pass = await post("pass", token);
        assert.equal(pass.status, 200);
        assert.equal((await check(side, pass.data.code)).status, 200);
      }
    };
    return { id, post, check, summary, both, url };
  };

  await t.test("sale requires both parties and closes exactly once", async () => {
    const { post, check, summary, id, url } = await booked(100);
    assert.equal((await summary(student)).status, 404);
    assert.equal((await post("pass", staff)).status, 404);
    assert.equal((await post("payment", seller)).status, 409);
    assert.equal((await post("close", staff)).status, 409);
    const code = (await post("pass", buyer)).data.code;
    assert.equal((await check("seller", code)).status, 409);
    assert.equal((await check("buyer", code, remote)).status, 409);
    assert.equal((await check("buyer", code, seller)).status, 409);
    assert.equal((await check("buyer", code, student)).status, 403);
    const other = await booked(0);
    assert.equal((await other.check("buyer", code)).status, 409);
    await Item.updateOne({ _id: id }, { "handover.buyerPass.expiresAt": new Date(0) });
    assert.equal((await check("buyer", code)).status, 409);
    const desk = "desks/" + (await summary(buyer)).data.deskId + "/appointments";
    assert.equal((await request(desk, student)).status, 403);
    assert.deepEqual((await request(desk, remote)).data, []);
    assert.deepEqual((await request(desk, seller)).data, []);
    const schedule = (await request(desk, staff)).data;
    assert.equal(schedule.length, 1);
    assert.equal(schedule[0].handover, undefined);
    const fresh = (await post("pass", buyer)).data.code;
    assert.equal((await check("buyer", fresh)).status, 200);
    assert.equal((await check("buyer", fresh)).status, 409);
    assert.equal((await post("inspection", buyer, { accepted: true })).status, 409);
    assert.equal(
      (await post("check-ins", staff, { side: "seller", manualReason: "Checked campus ID" }))
        .status,
      200,
    );
    assert.equal((await post("inspection", seller, { accepted: true })).status, 409);
    assert.equal((await post("inspection", buyer, { accepted: true })).status, 200);
    assert.equal((await post("possession", buyer)).status, 409);
    assert.equal((await post("payment", staff)).status, 409);
    assert.equal((await post("payment", seller)).status, 200);
    assert.equal((await post("payment", seller)).status, 409);
    assert.equal((await request(url, seller, { action: "cancel", version: 1 }, "PUT")).status, 409);
    assert.equal(
      (await post("inspection", buyer, { accepted: false, reason: "late" })).status,
      409,
    );
    assert.equal((await post("close", staff)).status, 409);
    assert.equal((await post("possession", buyer)).status, 200);
    assert.equal((await post("close", seller)).status, 409);
    const race = await Promise.all([post("close", staff), post("close", staff)]);
    assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
    const receipt = (await summary(buyer)).data;
    assert.deepEqual((await request(desk, staff)).data, []);
    const requests = (await request("items/requests", buyer)).data;
    assert.equal(
      requests.find((r) => r.itemId === id).requests[0].appointmentId,
      receipt.reference,
    );
    expectMail("PassItOn handover completed", ["seller", "buyer"], new RegExp(receipt.reference));
    assert.equal(receipt.next, "completed");
    assert.equal(receipt.agreedPrice, 100);
    assert.ok(receipt.completedAt && receipt.paymentAcknowledgedAt);
    assert.equal((await summary(seller)).data.reference, receipt.reference);
    assert.equal((await summary(staff)).status, 404);
    const item = await Item.findById(id).select("+reviewHistory +requests");
    assert.equal(item.requests[0].state, "completed");
    assert.equal(
      item.reviewHistory.find((e) => e.action === "seller:manual-check-in").reason,
      "Checked campus ID",
    );
    assert.equal(
      (await request("items/claimed", buyer)).data.find((i) => i._id === id).handover,
      undefined,
    );
  });

  await t.test("donation skips payment", async () => {
    const { both, post, summary } = await booked(0);
    await both();
    assert.equal((await post("inspection", buyer, { accepted: true })).status, 200);
    assert.equal((await summary(buyer)).data.next, "possession");
    assert.equal((await post("payment", seller)).status, 409);
    assert.equal((await post("possession", buyer)).status, 200);
    assert.equal((await post("close", staff)).status, 200);
    assert.equal((await summary(buyer)).data.paymentAcknowledgedAt, undefined);
  });

  await t.test("decline pauses publication until correction", async () => {
    const { both, post, id } = await booked(10);
    await both();
    assert.equal((await post("inspection", buyer, { accepted: false })).status, 400);
    assert.equal(
      (await post("inspection", buyer, { accepted: false, reason: "Damaged" })).status,
      200,
    );
    assert.equal((await request("items/" + id, student)).status, 404);
    const record = await Item.findById(id).select("+requests");
    assert.equal(record.moderationStatus, "rejected");
    assert.equal(record.requests[0].state, "rejected");
  });

  await t.test("no-show release requires an ended slot with missing attendance", async () => {
    const { post, id } = await booked(15);
    assert.equal((await post("no-show", staff)).status, 409);
    await Item.updateOne({ _id: id }, { "appointment.endsAt": new Date(Date.now() - 1000) });
    assert.equal((await post("pass", buyer)).status, 409);
    assert.equal((await post("no-show", staff)).status, 200);
    assert.equal((await post("no-show", staff)).status, 409);
    assert.equal((await request("items/" + id, student)).status, 200);
  });
});
