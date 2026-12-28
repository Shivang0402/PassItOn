const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const pages = path.resolve(__dirname, "../../frontend/pages");

for (const page of ["login", "register", "dashboard", "account", "my-listings", "list-item"]) {
  test(page + " initializes its handlers", async () => {
    const html = fs.readFileSync(path.join(pages, page + ".html"), "utf8");
    const events = new Set();
    const element = id => ({
      addEventListener(type) { events.add(id + ":" + type); },
      replaceChildren() {}, after() {}, appendChild() {}, files: [],
    });
    const nodes = new Map(Array.from(html.matchAll(/id="([^"]+)"/g), m => [m[1], element(m[1])]));
    let start;
    const document = {
      body: { dataset: { page: html.match(/data-page="([^"]+)"/)[1] } },
      getElementById: id => nodes.get(id),
      querySelectorAll: () => [],
      querySelector: () => null,
      createElement: element,
      addEventListener(type, fn) { if (type === "DOMContentLoaded") start = fn; },
    };
    const context = vm.createContext({
      document, URLSearchParams, location: { origin: "http://localhost" },
      localStorage: { getItem: () => null },
      fetch: async url => ({ ok: true, json: async () =>
        url.endsWith("/me") ? { id: "1", name: "Test", email: "test@example.org" } : [] }),
    });
    context.window = context;
    for (const match of html.matchAll(/<script src="(\.\.\/js\/[^"]+)"/g)) {
      vm.runInContext(fs.readFileSync(path.join(pages, match[1]), "utf8"), context);
    }
    await start();
    for (const form of html.matchAll(/<form id="([^"]+)"/g)) {
      assert.ok(events.has(form[1] + ":submit"));
    }
    if (page === "dashboard") assert.ok(events.has("searchInput:input"));
    if (page === "my-listings") assert.match(nodes.get("myListings").innerHTML, /No items/);
  });
}
