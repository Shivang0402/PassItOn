const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const built = require("node:fs").existsSync(
  path.resolve(__dirname, "../../frontend/dist/index.html"),
);

test(
  "Express serves React and its assets at all application page URLs",
  { skip: !built },
  async (t) => {
    process.env.JWT_SECRET = require("node:crypto").randomUUID();
    const server = require("../src/app.ts").default.listen(0, "127.0.0.1");
    t.after(() => server.close());
    await require("node:events").once(server, "listening");
    const origin = "http://127.0.0.1:" + server.address().port;
    for (const slug of [
      "register",
      "login",
      "account",
      "dashboard",
      "list-item",
      "my-listings",
      "requests",
      "exchanges",
      "staff",
      "about",
    ]) {
      const response = await fetch(origin + "/pages/" + slug + ".html");
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.match(html, /id="root"/);
      const assets = Array.from(html.matchAll(/(?:src|href)="(\/ui\/[^"]+)"/g));
      assert.ok(assets.length >= 2);
      for (const [, url] of assets) {
        const asset = await fetch(origin + url);
        assert.equal(asset.status, 200);
        assert.ok((await asset.text()).length);
      }
    }
  },
);
