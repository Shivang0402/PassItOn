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
    const item = await request("items", seller, { title:"Physics book", description:"Used", price });
    const id = item.data._id;
    assert.equal((await request("staff/listings/" + id + "/review", staff,
      {action:"approve", revision:0}, "PUT")).status, 200);
    return () => request("items/" + id + "/requests", buyer,
      {revision:0, amount:price ? 75.5 : undefined, email:"wrong@example.org"});
  }
  return { request, seller, notices, listing };
}

test("only the seller receives a notice for each successful request", async t => {
  const { notices: all, listing } = await marketplace(t);
  const offer = await listing(100);
  const race = await Promise.all([offer(),offer()]);
  assert.deepEqual(race.map(r=>r.status).sort(), [201,409]);
  const donation = await listing(0);
  assert.equal((await donation()).status,201);
  const notices = all.filter(n=>n.subject === "New request for your PassItOn listing");
  assert.equal(notices.length,2);
  for (const notice of notices) {
    assert.deepEqual(notice.to,[{email:"seller@example.org"}]);
    assert.match(notice.textContent,/Physics book/);
    assert.doesNotMatch(notice.textContent,/buyer@example.org/);
  }
  assert.ok(notices.some(n=>n.textContent.includes("INR 75.50")));
  assert.ok(notices.some(n=>n.textContent.includes("free listing")));
});

test("Brevo failure leaves the request available to the seller", async t => {
  const { request, seller, listing, notices } = await marketplace(t, 503);
  const warn = t.mock.method(console,"warn",()=>{});
  const offer = await listing(100);
  assert.equal((await offer()).status,201);
  for (let i=0; i<100 && warn.mock.callCount()<2; i++) await delay(10);
  assert.equal(warn.mock.callCount(),2);
  assert.equal(notices.length,2);
  assert.equal((await request("items/requests",seller)).data[0].requests.length,1);
});
