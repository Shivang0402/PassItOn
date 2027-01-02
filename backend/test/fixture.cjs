const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");
process.env.JWT_SECRET = randomUUID();
const app = require("../src/app.ts").default;

module.exports = async function setup(t, noticeStatus = 201) {
  const db = "passiton_test_" + randomUUID().replaceAll("-", "");
  await mongoose.connect(
    "mongodb://127.0.0.1:" + (process.env.TEST_MONGO_PORT || 27017) + "/" + db,
    { serverSelectionTimeoutMS: 3000 },
  );
  await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).init()));
  const server = app.listen(0, "127.0.0.1");
  t.after(async () => {
    server.close();
    if (mongoose.connection.name === db) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await require("node:events").once(server, "listening");
  const codes = new Map();
  const notices = [];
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
    assert.match(mail.htmlContent, /<h1.*<\/h1>/);
    assert.deepEqual(mail.sender, { email: "test@example.org", name: "PassItOn Test" });
    if (mail.subject === "Your PassItOn sign-in code") {
      codes.set(mail.to[0].email, mail.textContent.match(/\d{6}/)[0]);
    } else {
      notices.push(mail);
      return new Response(null, { status: noticeStatus });
    }
    return new Response(JSON.stringify({ messageId: "mock" }), { status: 201 });
  });
  const [first, second] = await mongoose
    .model("College")
    .create([{ name: "Alpha" }, { name: "Beta" }]);
  async function request(path, token, body, method = body ? "POST" : "GET") {
    const headers = { "X-PassItOn": "1" };
    if (token) headers.Cookie = token;
    if (body && !(body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(body);
    }
    const res = await fetch("http://127.0.0.1:" + server.address().port + "/api/" + path, {
      method,
      headers,
      body,
    });
    return {
      cookie: res.headers.get("set-cookie")?.split(";")[0],
      status: res.status,
      data: await res.json().catch(() => null),
    };
  }
  async function signup(name, collegeId = first.id, enrollmentNumber = name) {
    const email = name + "@example.org";
    assert.equal((await request("auth/code", null, { email })).status, 200);
    const login = await request("auth/verify", null, { email, code: codes.get(email) });
    assert.equal(login.data.onboarding, true);
    assert.equal((await request("items", login.cookie)).status, 401);
    await mongoose.model("StudentRecord").create({
      email,
      collegeId,
      name,
      enrollmentNumber,
      department: "CS",
      graduationYear: new Date().getFullYear() + 1,
    });
    const registration = await request("auth/profile", login.cookie, { enrollmentNumber });
    assert.equal(registration.status, 200);
    return registration.cookie;
  }
  function expectMail(subject, names, content) {
    const messages = notices.filter((n) => n.subject === subject);
    assert.deepEqual(
      messages.map((m) => m.to).sort((a, b) => a[0].email.localeCompare(b[0].email)),
      names
        .map((n) => n + "@example.org")
        .sort()
        .map((email) => [{ email }]),
      subject,
    );
    for (const mail of messages) {
      if (content) {
        assert.match(mail.textContent, content);
        assert.match(mail.htmlContent, content);
      }
      assert.ok(!mail.cc && !mail.bcc);
    }
  }
  return { server, request, signup, codes, notices, expectMail, first, second };
};
