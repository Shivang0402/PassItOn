const test = require("node:test");
const assert = require("node:assert/strict");
const setup = require("./fixture.cjs");
const User = require("../src/models/User.ts").default;
const { expireReservations } = require("../src/services/reservations.ts");

test("college scheduling, seat contention and safe rescheduling", async (t) => {
  const { signup, request, second, expectMail } = await setup(t);
  const admin = await signup("admin");
  const seller = await signup("seller");
  const buyers = [await signup("one"), await signup("two")];
  const remote = await signup("remote", second.id);
  await User.updateMany({}, { verificationStatus: "verified" });
  await User.updateMany({ name: { $in: ["admin", "remote"] } }, { role: "admin" });
  const config = {
    name: "Library",
    location: "Main lobby",
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    opensAt: "09:00",
    closesAt: "17:00",
  };
  assert.equal((await request("desks", seller, config)).status, 403);
  const desk = await request("desks", admin, config);
  assert.equal(desk.status, 201);
  assert.deepEqual((await request("desks", remote)).data, []);
  const slots = "desks/" + desk.data._id + "/slots";
  const date = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);
  const slot = (start, end) => ({
    startsAt: date + "T" + start + ":00Z",
    endsAt: date + "T" + end + ":00Z",
    capacity: 1,
  });
  const first = slot("04:00", "04:30");
  assert.equal((await request(slots, admin, slot("02:00", "03:00"))).status, 400);
  assert.equal((await request(slots, remote, first)).status, 404);
  const published = await Promise.all([request(slots, admin, first), request(slots, admin, first)]);
  assert.deepEqual(published.map((r) => r.status).sort(), [201, 409]);
  const a = published.find((r) => r.status === 201).data._id;
  const b = (await request(slots, admin, slot("04:30", "05:00"))).data._id;
  const c = (await request(slots, admin, slot("05:00", "05:30"))).data._id;
  const remaining = async () => (await request(slots, seller)).data.map((s) => s.remaining);
  const paths = [];
  const cancel = [];
  for (const buyer of buyers) {
    const item = (await request("items", seller, { title: "Book", description: "Math", price: 50 }))
      .data;
    await request(
      "staff/listings/" + item._id + "/review",
      admin,
      { action: "approve", revision: 0 },
      "PUT",
    );
    const path = "items/" + item._id + "/requests";
    const offer = (await request(path, buyer, { revision: 0 })).data;
    const action = (name) =>
      request(path + "/" + offer.requestId, seller, { action: name, version: 1 }, "PUT");
    assert.equal((await action("accept")).status, 200);
    cancel.push(() => action("cancel"));
    const exchange = "exchanges/" + offer.requestId;
    const availability = exchange + "/availability";
    const url = exchange + "/appointments";
    paths.push(url);
    assert.equal((await request(availability, buyer, { slotIds: [a] }, "PUT")).status, 404);
    assert.equal((await request(availability, seller, { slotIds: [a, b] }, "PUT")).status, 200);
    assert.equal((await request(url, buyer, { slotId: c })).status, 409);
    assert.equal((await request(url, seller, { slotId: a })).status, 404);
    assert.equal((await request(url, remote)).status, 404);
  }
  const book = (i, slotId, previousId) => request(paths[i], buyers[i], { slotId, previousId });
  const race = await Promise.all([book(0, a), book(1, a)]);
  assert.deepEqual(race.map((r) => r.status).sort(), [201, 409]);
  const i = race.findIndex((r) => r.status === 201);
  const j = 1 - i;
  assert.equal((await book(i, a)).data._id, race[i].data._id);
  assert.deepEqual(await remaining(), [0, 1, 1]);
  const other = await book(j, b);
  assert.equal(other.status, 201);
  assert.equal((await book(j, a, other.data._id)).status, 409);
  assert.equal((await request(paths[j], seller)).data.appointment._id, other.data._id);
  assert.equal(await expireReservations(new Date(Date.now() + 2 * 86400000)), 0);
  assert.deepEqual(await remaining(), [0, 0, 1]);
  assert.equal((await cancel[i]()).status, 200);
  assert.deepEqual(await remaining(), [1, 0, 1]);
  assert.equal((await book(j, a, other.data._id)).status, 201);
  assert.equal((await book(j, b, other.data._id)).status, 409);
  assert.deepEqual(await remaining(), [0, 1, 1]);
  expectMail("PassItOn appointment confirmed", ["seller", "seller", "one", "two"], /Asia\/Kolkata/);
  expectMail("PassItOn appointment rescheduled", ["seller", ["one", "two"][j]], /Library/);
  expectMail("PassItOn reservation cancelled", ["seller", ["one", "two"][i]]);
});
