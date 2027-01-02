const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
process.env.CLOUDINARY_API_KEY = "test-key";
process.env.CLOUDINARY_API_SECRET = "test-secret";
const setup = require("./fixture.cjs");

test("Multer uploads authenticated photos, enforces access and cleans up Cloudinary assets", async (t) => {
  const { server, request, signup, second } = await setup(t);
  const owner = await signup("seller");
  const other = await signup("other", second.id);
  const localFetch = global.fetch;
  const assets = new Set();
  let reads = 0;
  let fail = false;
  const hash = (value) => createHash("sha256").update(value + "test-secret");
  t.mock.method(global, "fetch", async (url, options) => {
    if (url.startsWith("http://127.0.0.1:")) return localFetch(url, options);
    if (url.startsWith("https://res.cloudinary.com/")) {
      reads++;
      const name = url.split("/").pop();
      const signature = hash(name).digest("base64url").slice(0, 8);
      assert.equal(
        url,
        "https://res.cloudinary.com/test-cloud/image/authenticated/s--" + signature + "--/" + name,
      );
      assert.ok(assets.has(name.split(".")[0]));
      return new Response("image bytes");
    }
    const data = options.body;
    const id = data.get("public_id");
    assert.equal(data.get("type"), "authenticated");
    assert.equal(data.get("api_key"), "test-key");
    assert.equal(
      data.get("signature"),
      hash(
        "public_id=" + id + "&timestamp=" + data.get("timestamp") + "&type=authenticated",
      ).digest("hex"),
    );
    if (url.endsWith("/destroy")) {
      assets.delete(id);
      return Response.json({ result: "ok" });
    }
    assert.equal(url, "https://api.cloudinary.com/v1_1/test-cloud/image/upload");
    assert.equal(data.get("file").type, "image/jpeg");
    if (fail && assets.size) return new Response(null, { status: 503 });
    assets.add(id);
    return Response.json({ public_id: id, type: "authenticated" });
  });
  function photos() {
    const form = new FormData();
    form.set("title", "Desk");
    form.set("price", "20");
    form.set("description", "Two photos");
    for (let i = 0; i < 2; i++)
      form.append(
        "image",
        new Blob([Buffer.from("ffd8ff", "hex")], { type: "image/jpeg" }),
        "photo.jpg",
      );
    return form;
  }
  const result = await request("items", owner, photos());
  assert.equal(result.status, 201);
  assert.equal(assets.size, 2);
  const item = result.data;
  assert.match(item.imageUrl, /^\/uploads\/passiton_[a-f0-9-]+\.jpg$/);
  const photo = (token) =>
    fetch("http://127.0.0.1:" + server.address().port + item.imageUrl, {
      headers: { Cookie: token },
    });
  assert.equal((await photo(other)).status, 404);
  assert.equal(reads, 0);
  const response = await photo(owner);
  assert.equal(await response.text(), "image bytes");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const edit = (data) => request("items/" + item._id, owner, data, "PUT");
  assert.equal((await edit({ imageOrder: JSON.stringify([item.imageUrls[1]]) })).status, 200);
  assert.equal(assets.size, 1);
  assert.equal((await edit({ imageOrder: "[]" })).status, 200);
  assert.equal(assets.size, 0);
  const invalid = photos();
  invalid.delete("title");
  assert.equal((await request("items", owner, invalid)).status, 400);
  assert.equal(assets.size, 0);
  fail = true;
  t.mock.method(console, "warn", () => {});
  assert.equal((await request("items", owner, photos())).status, 502);
  assert.equal(assets.size, 0);
});
