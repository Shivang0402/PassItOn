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
  const codes = new Map();
  const original = global.fetch;
  process.env.BREVO_API_KEY = "fake";
  process.env.OTP_FROM_NAME = "PassItOn Test";
  process.env.OTP_FROM = "test@example.org";
  t.mock.method(global, "fetch", async (url, options) => {
    if (url.startsWith("http://127.0.0.1:")) return original(url, options);
    assert.equal(url, "https://api.brevo.com/v3/smtp/email");
    assert.equal(options.method, "POST");
    assert.equal(options.headers["api-key"], "fake");
    const mail = JSON.parse(options.body);
    assert.deepEqual(mail.sender, { email: "test@example.org", name: "PassItOn Test" });
    codes.set(mail.to[0].email, mail.textContent.match(/\d{6}/)[0]);
    return new Response(JSON.stringify({messageId:"mock"}), {status:201});
  });
  const [first, second] = await mongoose.model("College").create([{name:"Alpha"}, {name:"Beta"}]);
  async function request(path, token, body, method = body ? "POST" : "GET") {
    const headers = {"X-PassItOn":"1"};
    if (token) headers.Cookie = token;
    if (body && !(body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(body);
    }
    const res = await fetch("http://127.0.0.1:" + server.address().port + "/api/" + path,
      { method, headers, body });
    return { cookie: res.headers.get("set-cookie")?.split(";")[0], status: res.status, data: await res.json().catch(() => null) };
  }
  async function signup(name, collegeId = first.id, enrollmentNumber = name) {
    const email = name + "@example.org";
    assert.equal((await request("auth/code", null, {email})).status, 200);
    const login = await request("auth/verify", null, {email, code: codes.get(email)});
    assert.equal(login.data.onboarding, true);
    assert.equal((await request("items", login.cookie)).status, 401);
    assert.equal((await request("auth/colleges", login.cookie)).data.length, 2);
    const registration = await request("auth/profile", login.cookie, {
      name, collegeId, course:"CS", graduationYear:new Date().getFullYear()+1, enrollmentNumber,
    });
    assert.equal(registration.status, 200);
    return registration.cookie;
  }
  const [owner, a, b] = await Promise.all(["owner","a","b"].map(name => signup(name)));
  const outsider = await signup("outside", second.id, "a");
  await t.test("email login, cooldown and single use", async () => {
    const email = "owner@example.org";
    assert.equal((await request("auth/login", null, {email})).status, 404);
    assert.equal((await request("auth/code", null, {email})).status, 429);
    await mongoose.model("Otp").deleteOne({_id:email});
    await request("auth/code", null, {email});
    const verify = () => request("auth/verify", null, {email, code: codes.get(email)});
    const results = await Promise.all([verify(), verify()]);
    assert.deepEqual(results.map(r => r.status).sort(), [200,400]);
    assert.equal(results.find(r => r.status === 200).data.onboarding, false);
    assert.equal((await request("items")).status, 401);
  });
  await t.test("five attempts, expiry and duplicate review", async () => {
    const email = "limit@example.org";
    await request("auth/code", null, {email});
    const code = codes.get(email);
    for (let i=0;i<5;i++) await request("auth/verify", null, {email,code:code==="000000"?"111111":"000000"});
    assert.equal((await request("auth/verify", null, {email,code})).status,400);
    await mongoose.model("Otp").updateOne({_id:email},{attempts:5,expiresAt:new Date(0)});
    assert.equal((await request("auth/verify", null, {email,code})).status,400);
    const duplicate = await signup("duplicate", first.id, "A");
    assert.equal((await request("auth/me", duplicate)).data.verificationStatus, "review");
    assert.equal((await request("auth/me", outsider)).data.verificationStatus, "unverified");
  });
  await t.test("legacy users keep their listings after email verification", async () => {
    const old = await mongoose.model("User").collection.insertOne({
      email:"legacy@example.org", name:"Legacy", password:"old-hash",
    });
    const items = mongoose.model("Item").collection;
    await items.insertOne({owner:old.insertedId, status:"received", imageUrl:"/uploads/legacy.png"});
    const token = await signup("legacy");
    const user = await mongoose.model("User").collection.findOne({_id:old.insertedId});
    assert.equal(user.password, undefined);
    assert.equal((await request("items/mine", token)).data.length,1);
    assert.equal(String(user.collegeId), first.id);
  });
  await t.test("browser writes require a custom header and sessions are HttpOnly", async () => {
    const base = "http://127.0.0.1:" + server.address().port;
    const denied = await fetch(base+"/api/auth/logout",{method:"POST",headers:{Cookie:a}});
    assert.equal(denied.status,403);
    const logout = await fetch(base+"/api/auth/logout",{method:"POST",headers:{Cookie:a,"X-PassItOn":"1"}});
    assert.match(logout.headers.get("set-cookie"), /HttpOnly/);
    assert.match(logout.headers.get("set-cookie"), /1970/);
  });
  const listing = { title: "Book", description: "C++ (beginner)", price: 0 };
  await t.test("invalid request fields return 400", async () => {
    const login = { email: ["owner@example.org"], password: "test-password" };
    assert.equal((await request("auth/code", null, login)).status, 400);
    assert.equal((await request("items", owner, { ...listing, title: 123 })).status, 400);
    assert.equal((await request("items", owner, { ...listing, price: false })).status, 400);
    assert.equal((await request("items?before=bad", owner)).status, 400);
  });
  await t.test("name edits preserve session and email is immutable", async () => {
    assert.equal((await request("auth/me", a, {name:"A", email:"x@example.org"}, "PUT")).status, 400);
    const updated = await request("auth/me", a, {name:"Student A"}, "PUT");
    assert.equal(updated.status, 200);
    const profile = await request("auth/me", a);
    assert.equal(profile.data.name, "Student A");
    assert.equal(profile.data.password, undefined);
  });
  await t.test("signed tokens missing required fields are rejected", async () => {
    const incomplete = require("jsonwebtoken").sign({ name: "Student" }, process.env.JWT_SECRET);
    assert.equal((await request("items", "passiton="+incomplete)).status, 401);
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
