const test = require("node:test");
const assert = require("node:assert/strict");
const { Types } = require("mongoose");
const setup = require("./fixture.cjs");
const User = require("../src/models/User.ts").default;
const Item = require("../src/models/Item.ts").default;
const { expireReservations } = require("../src/services/reservations.ts");

test("exchange issues", async (t) => {
  const { request, signup, second, expectMail, notices } = await setup(t);
  const seller = await signup("seller");
  const buyer = await signup("buyer");
  const other = await signup("other");
  const staff = await signup("staff");
  const remote = await signup("remote", second.id);
  await User.updateMany({}, { verificationStatus: "verified" });
  await User.updateMany({ name: { $in: ["staff", "seller", "remote"] } }, { role: "moderator" });
  const resolve = (id, token, outcome, resolution = "Reviewed at desk") =>
    request("staff/issues/" + id + "/resolve", token, { outcome, resolution }, "PUT");
  const queue = (token) => request("staff/issues", token);
  async function reserve() {
    const item = await request("items", seller, {
      title: "Calculator",
      description: "Used",
      price: 50,
    });
    const id = item.data._id;
    const path = "items/" + id;
    await request(
      "staff/listings/" + id + "/review",
      staff,
      { action: "approve", revision: 0 },
      "PUT",
    );
    const offers = path + "/requests";
    const exchangeId = (await request(offers, buyer, { revision: 0 })).data.requestId;
    const respond = (action) =>
      request(offers + "/" + exchangeId, seller, { action, version: 1 }, "PUT");
    assert.equal((await respond("accept")).status, 200);
    const exchange = "exchanges/" + exchangeId;
    const issues = exchange + "/issues";
    const report = (token) => request(issues, token, { description: "Private details" });
    return { id, path, respond, exchange, issues, report };
  }

  await t.test(
    "one report freezes scheduling, release and expiry until an independent decision",
    async () => {
      const { id, path, respond, exchange, issues, report } = await reserve();
      const before = (await Item.findById(id)).expiresAt;
      assert.equal((await report(other)).status, 404);
      assert.equal((await request(issues, buyer, { description: "  " })).status, 400);
      const race = await Promise.all([report(buyer), report(buyer)]);
      assert.deepEqual(race.map((r) => r.status).sort(), [201, 409]);
      const issueId = race.find((r) => r.status === 201).data.issueId;
      assert.equal((await respond("cancel")).status, 409);
      assert.equal(await expireReservations(new Date(Date.now() + 864000000)), 0);
      assert.equal((await request(path, other)).status, 404);
      assert.equal((await request(exchange + "/appointments", buyer)).data.frozen, true);
      assert.equal((await request(exchange + "/appointments", buyer, { slotId: id })).status, 404);
      assert.equal((await request(issues, buyer)).data[0].description, "Private details");
      assert.equal((await request(issues, seller)).data[0].description, undefined);
      assert.equal((await request(issues, other)).status, 404);
      assert.equal((await request("items/mine", seller)).data[0].issues, undefined);
      assert.equal((await queue(buyer)).status, 403);
      assert.deepEqual((await queue(remote)).data, []);
      assert.deepEqual((await queue(seller)).data, []);
      assert.equal((await queue(staff)).data[0].issue.description, "Private details");
      assert.equal((await resolve(issueId, remote, "resume")).status, 404);
      assert.equal((await resolve(issueId, seller, "resume")).status, 404);
      assert.equal((await resolve(issueId, staff, "resume", "")).status, 400);
      const results = await Promise.all([
        resolve(issueId, staff, "resume"),
        resolve(issueId, staff, "resume"),
      ]);
      assert.equal(results.filter((r) => r.status === 200).length, 1);
      assert.ok((await Item.findById(id)).expiresAt > before);
      assert.equal((await request(issues, seller)).data[0].resolution, "Reviewed at desk");
      expectMail("PassItOn issue awaiting review", ["staff"]);
      expectMail("PassItOn exchange paused", ["seller", "buyer"]);
      expectMail("PassItOn issue resolved", ["seller", "buyer"], /resume/);
      for (const n of notices)
        assert.doesNotMatch(n.textContent + n.htmlContent, /Private details|Reviewed at desk/);
      const second = await report(seller);
      assert.equal(second.status, 201);
      assert.equal((await resolve(issueId, staff, "resume")).status, 404);
      assert.equal((await resolve(second.data.issueId, staff, "cancel")).status, 200);
      assert.equal((await request(issues, buyer)).data[1].outcome, "cancel");
      assert.equal((await request(path, other)).status, 404);
      const record = await Item.findById(id).select("+requests");
      assert.equal(record.requests[0].state, "cancelled");
      assert.equal(record.moderationStatus, "rejected");
      assert.equal(record.reservationId, undefined);
    },
  );

  await t.test("a slot missed during review allows rebooking without a no-show", async () => {
    const { id, report, exchange } = await reserve();
    const oid = () => new Types.ObjectId();
    const appointment = {
      _id: oid(),
      deskId: oid(),
      slotId: oid(),
      seat: 1,
      startsAt: new Date(Date.now() - 60000),
      endsAt: new Date(Date.now() + 60000),
    };
    await Item.updateOne({ _id: id }, { $set: { appointment }, $unset: { expiresAt: 1 } });
    const url = "appointments/" + appointment._id;
    const pass = await request(url + "/pass", buyer, {});
    assert.equal(pass.status, 200);
    const result = await report(buyer);
    assert.equal(
      (await request(url + "/check-ins", staff, { side: "buyer", code: pass.data.code })).status,
      409,
    );
    await Item.updateOne(
      { _id: id },
      {
        "appointment.endsAt": new Date(Date.now() - 1000),
        "issues.0.openedAt": new Date(Date.now() - 10000),
      },
    );
    assert.equal((await request(url + "/no-show", staff, {})).status, 409);
    assert.equal((await resolve(result.data.issueId, staff, "resume")).status, 200);
    const state = (await request(exchange + "/appointments", buyer)).data;
    assert.equal(state.appointment, null);
    assert.ok(Date.parse(state.scheduleBy) > Date.now());
  });

  await t.test(
    "freezing an inspected sale never permits forced payment, release or closure",
    async () => {
      const { id, report, issues } = await reserve();
      const oid = () => new Types.ObjectId();
      const appointment = {
        _id: oid(),
        deskId: oid(),
        slotId: oid(),
        seat: 1,
        startsAt: new Date(Date.now() - 60000),
        endsAt: new Date(Date.now() + 600000),
      };
      await Item.updateOne({ _id: id }, { $set: { appointment }, $unset: { expiresAt: 1 } });
      const url = "appointments/" + appointment._id;
      const act = (action, token, body = {}) => request(url + "/" + action, token, body);
      for (const side of ["buyer", "seller"]) {
        assert.equal(
          (await act("check-ins", staff, { side, manualReason: "Checked campus ID" })).status,
          200,
        );
      }
      assert.equal((await act("inspection", buyer, { accepted: true })).status, 200);
      const issue = (await report(seller)).data.issueId;
      assert.equal((await request(url, buyer)).data.next, "frozen");
      assert.equal((await act("payment", seller)).status, 409);
      assert.equal((await resolve(issue, staff, "cancel")).status, 409);
      assert.equal((await resolve(issue, staff, "resume")).status, 200);
      assert.equal((await act("payment", seller)).status, 200);
      assert.equal((await act("possession", buyer)).status, 200);
      const late = (await report(buyer)).data.issueId;
      assert.equal((await act("close", staff)).status, 409);
      assert.equal((await resolve(late, staff, "cancel")).status, 409);
      assert.equal((await resolve(late, staff, "resume")).status, 200);
      assert.equal((await act("close", staff)).status, 200);
      assert.equal((await report(buyer)).status, 409);
      assert.equal((await request(issues, buyer)).data.length, 2);
    },
  );
});
