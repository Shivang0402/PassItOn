const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { readFileSync } = require("node:fs");
const path = require("node:path");
process.env.JWT_SECRET = require("node:crypto").randomUUID();
const app = require("../src/app.ts").default;
const spec = require("../docs/openapi.json");

test("OpenAPI covers each mounted API operation and its parameters", () => {
  const source = readFileSync(path.join(__dirname, "../src/app.ts"), "utf8");
  const expected = [];
  for (const [, prefix, variable] of source.matchAll(/app\.use\("\/api([^"]*)", (\w+)\);/g)) {
    const file = source.match(new RegExp("import " + variable + ' from "([^"]+)"'))[1];
    const router = require(path.join(__dirname, "../src", file)).default;
    for (const { route } of router.stack) {
      if (!route) continue;
      const url = (prefix + route.path).replace(/\/$/, "").replace(/:(\w+)/g, "{$1}");
      for (const method of Object.keys(route.methods)) expected.push(method + " " + url);
    }
  }
  const resolve = (ref) =>
    ref
      .split("/")
      .slice(1)
      .reduce((obj, key) => obj[key], spec);
  const actual = [];
  const ids = new Set();
  for (const [url, methods] of Object.entries(spec.paths)) {
    for (const [method, op] of Object.entries(methods)) {
      actual.push(method + " " + url);
      assert.ok(op.operationId && !ids.has(op.operationId));
      ids.add(op.operationId);
      const params = (op.parameters || []).map((p) => (p.$ref ? resolve(p.$ref) : p));
      assert.deepEqual(
        params.filter((p) => p.in === "path" && p.required).map((p) => p.name),
        Array.from(url.matchAll(/{(\w+)}/g), (m) => m[1]),
      );
      assert.equal(
        params.some((p) => p.name === "X-PassItOn" && p.required),
        method !== "get",
      );
      assert.equal(
        (op.security ?? spec.security).length === 0,
        ["/auth/demo", "/auth/code", "/auth/verify", "/auth/logout"].includes(url),
      );
      assert.ok(op.deprecated || op.responses[200] || op.responses[201]);
    }
  }
  assert.deepEqual(actual.sort(), expected.sort());
  JSON.stringify(spec, (key, value) => {
    if (key === "$ref") assert.ok(resolve(value), value);
    return value;
  });
});

test("offline reference and OpenAPI JSON are served without sign-in", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  const page = await fetch(origin + "/docs");
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /PassItOn API/);
  const response = await fetch(origin + "/openapi.json");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), spec);
});
