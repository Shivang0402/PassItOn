const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
process.env.JWT_SECRET = require("node:crypto").randomUUID();
const app = require("../src/app.ts").default;

test("public site", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const get = (path) => fetch("http://127.0.0.1:" + server.address().port + path);

  await t.test(
    "landing page keeps normal entry points public and demo logins explicit",
    async () => {
      const html = await (await get("/")).text();
      assert.match(html, /href="\/pages\/login.html">Sign in/);
      assert.match(html, /href="\/pages\/register.html">Get started/);
      assert.match(html, /href="#how">How it works/);
      for (const [, path] of html.matchAll(/href="\/pages\/([^"]+)"/g))
        assert.ok(["about.html", "privacy.html", "login.html", "register.html"].includes(path));
      assert.deepEqual(
        [...html.matchAll(/data-account="([^"]+)"/g)].map((m) => m[1]),
        ["maya", "arjun", "moderator", "admin"],
      );
      const script = await (await get("/js/landing.js")).text();
      assert.ok(!script.includes("/api/auth/me"));
      assert.ok(script.includes("/api/auth/demo"));
    },
  );
  await t.test("About and Privacy are linked and accessible without signing in", async () => {
    const html = await (await get("/")).text();
    for (const path of ["/pages/about.html", "/pages/privacy.html"]) {
      const link = 'href="' + path + '"';
      assert.ok(html.split("</header>")[0].includes(link));
      assert.ok(html.split("<footer>")[1].includes(link));
      const response = await get(path);
      assert.equal(response.status, 200);
      assert.equal(response.redirected, false);
      assert.match(await response.text(), /id="root"/);
    }
  });
  await t.test("unknown browser pages offer a way home", async () => {
    const response = await fetch("http://127.0.0.1:" + server.address().port + "/missing", {
      headers: { Accept: "text/html" },
    });
    assert.equal(response.status, 404);
    assert.match(await response.text(), /Back to home/);
  });
  for (const file of [
    "css/common.css",
    "css/index.css",
    "js/landing.js",
    "assets/handover.svg",
    "assets/sheet%20container.avif",
  ]) {
    await t.test("serves " + file, async () => {
      const response = await get("/" + file);
      assert.equal(response.status, 200);
      assert.ok((await response.arrayBuffer()).byteLength);
    });
  }
  await t.test("retired pages and source files stay outside the public site", async () => {
    for (const path of ["/js/auth.js", "/src/main.tsx", "/pages/forgot-password.html"]) {
      assert.equal((await get(path)).status, 404);
    }
  });
});
