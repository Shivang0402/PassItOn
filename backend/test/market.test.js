const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");
process.env.JWT_SECRET = randomUUID();
const app = require("../src/app.ts").default;

test("marketplace workflow", async t => {
  const db = "passiton_test_" + randomUUID().replaceAll("-", "");
  await mongoose.connect("mongodb://127.0.0.1:27017/" + db, { serverSelectionTimeoutMS: 3000 });
  const server = app.listen(0, "127.0.0.1");
  t.after(async () => {
    server.close();
    if (mongoose.connection.name === db) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await require("node:events").once(server, "listening");
  async function request(path, token, body, method = body ? "POST" : "GET") {
    const headers = {};
    if (token) headers.Authorization = "Bearer " + token;
    if (body && !(body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(body);
    }
    const res = await fetch("http://127.0.0.1:" + server.address().port + "/api/" + path,
      { method, headers, body });
    return { status: res.status, data: await res.json().catch(() => null) };
  }
  const credentials = name => ({ name, email: name + "@example.org", password: "test-password" });
  const [owner, a, b] = await Promise.all(["owner", "a", "b"].map(async name => {
    const response = await request("auth/register", null, credentials(name));
    assert.equal(response.status, 200);
    return response.data.token;
  }));
  await t.test("login and reset protection", async () => {
    assert.equal((await request("auth/forgot-password", null, { email: "owner@example.org", newPassword: "changed" })).status, 404);
    assert.equal((await request("auth/login", null, credentials("owner"))).status, 200);
    assert.equal((await request("items")).status, 401);
  });
  const listing = { title: "Book", description: "Good", price: 0 };
  await t.test("invalid request fields return 400", async () => {
    const login = { email: ["owner@example.org"], password: "test-password" };
    assert.equal((await request("auth/login", null, login)).status, 400);
    assert.equal((await request("items", owner, { ...listing, title: 123 })).status, 400);
    assert.equal((await request("items", owner, { ...listing, price: false })).status, 400);
    assert.equal((await request("items?before=bad", owner)).status, 400);
  });
  await t.test("updated profile issues a usable session", async () => {
    const updated = await request("auth/me", a, { name: "Student A", email: "a@example.org" }, "PUT");
    assert.equal(updated.status, 200);
    const profile = await request("auth/me", updated.data.token);
    assert.equal(profile.data.name, "Student A");
    assert.equal(profile.data.password, undefined);
  });
  await t.test("signed tokens missing required fields are rejected", async () => {
    const incomplete = require("jsonwebtoken").sign({ name: "Student" }, process.env.JWT_SECRET);
    assert.equal((await request("items", incomplete)).status, 401);
  });
  await t.test("reject disguised uploads", async () => {
    const form = new FormData();
    for (const [key, value] of Object.entries(listing)) form.append(key, value);
    form.append("image", new Blob(["invalid"], { type: "image/png" }), "fake.png");
    assert.equal((await request("items", owner, form)).status, 400);
  });
  const created = await request("items", owner, listing);
  assert.equal(created.status, 201);
  assert.equal((await request("items?q=book", a)).data.length, 1);
  assert.equal((await request("items?q=.", a)).data.length, 0);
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
  const claim = token => request(path + "/claim", token, null, "PUT");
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
