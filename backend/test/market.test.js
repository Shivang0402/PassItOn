const test = require("node:test");
const assert = require("node:assert/strict");
const setup = require("./fixture.cjs");

test("marketplace workflow", async t => {
  const { server, request, signup, second } = await setup(t);
  const [owner, a, b] = await Promise.all(["owner","a","b"].map(name => signup(name)));
  const outsider = await signup("outside", second.id, "a");
  const User = require("mongoose").model("User");
  await User.updateMany({}, { verificationStatus: "verified" });
  await User.updateOne({ name: "a" }, { role: "moderator" });
  const review = revision => request("staff/listings/" + created.data._id + "/review",
    a, { action: "approve", revision }, "PUT");
  const listing = { title: "Book", description: "C++ (beginner)", price: 0 };
  await t.test("invalid request fields return 400", async () => {
    assert.equal((await request("items", owner, { ...listing, title: 123 })).status, 400);
    assert.equal((await request("items", owner, { ...listing, price: false })).status, 400);
    assert.equal((await request("items?before=bad", owner)).status, 400);
  });
  await t.test("reject disguised uploads", async () => {
    const form = new FormData();
    for (const [key, value] of Object.entries(listing)) form.append(key, value);
    form.append("image", new Blob(["invalid"], { type: "image/png" }), "fake.png");
    assert.equal((await request("items", owner, form)).status, 400);
  });
  const created = await request("items", owner, listing);
  assert.equal(created.status, 201);
  assert.deepEqual((await request("items?q=book", b)).data, []);
  assert.equal((await review(0)).status, 200);
  assert.equal((await request("items?q=book", a)).data.length, 1);
  assert.equal((await request("items?q=.", a)).data.length, 0);
  const term = encodeURIComponent("C++ (beginner)");
  assert.equal((await request("items?q=" + term, a)).data.length, 1);
  const next = await request("items?q=" + term + "&before=" + created.data._id, a);
  assert.equal(next.data.length, 0);
  assert.equal((await request("items?before=" + created.data._id, a)).data.length, 0);
  const path = "items/" + created.data._id;
  await t.test("partial edits preserve other fields and allow a zero price", async () => {
    const edit = fields => request(path, owner, fields, "PUT");
    assert.equal((await edit({ price: 50 })).data.price, 50);
    assert.equal((await edit({ title: " " })).status, 400);
    assert.equal((await edit({ price: -1 })).status, 400);
    const free = await edit({ price: 0 });
    assert.equal(free.data.price, 0);
    assert.equal(free.data.title, listing.title);
    assert.equal(free.data.description, listing.description);
  });
  assert.equal((await review(0)).status, 409);
  assert.equal((await review(2)).status, 200);
  const claim = token => request(path + "/claim", token, null, "PUT");
  await t.test("other campuses cannot browse, edit or claim", async () => {
    assert.deepEqual((await request("items", outsider)).data, []);
    assert.equal((await request(path, outsider, listing, "PUT")).status, 404);
    assert.equal((await claim(outsider)).status, 409);
  });
  await t.test("listing photos require a session from the listing campus", async () => {
    const form = new FormData();
    for (const [key, value] of Object.entries(listing)) form.append(key, value);
    form.append("image", new Blob([Buffer.from("89504e470d0a1a0a","hex")], {type:"image/png"}), "test.png");
    const response = await request("items", outsider, form);
    assert.equal(response.status,201);
    const url = response.data.imageUrl;
    assert.match(url, /^\/uploads\/[a-f0-9-]+\.png$/);
    t.after(() => require("node:fs").unlinkSync(require("node:path").join(__dirname,"../..",url)));
    const photo = cookie => fetch("http://127.0.0.1:" + server.address().port + url, {headers:{Cookie:cookie}});
    assert.equal((await photo("")).status,401);
    assert.equal((await photo(a)).status,404);
    assert.equal((await photo(outsider)).status,200);
  });
  await t.test("ownership and concurrent reservations", async () => {
    assert.equal((await request(path, a, listing, "PUT")).status, 403);
    assert.equal((await claim(owner)).status, 409);
    const results = await Promise.all([claim(a), claim(b)]);
    assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
    assert.equal((await request("items", a)).data.length, 0);
    const winner = results[0].status === 200 ? a : b;
    assert.equal((await request("items/claimed", winner)).data.length, 1);
    assert.equal((await request(path, owner, listing, "PUT")).status, 409);
    assert.equal((await request(path, owner, { status: "received" }, "PUT")).data.status, "received");
    assert.equal((await request("items/mine", owner)).data[0].status, "received");
  });
});
