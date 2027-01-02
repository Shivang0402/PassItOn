const test = require("node:test");
const assert = require("node:assert/strict");
const setup = require("./fixture.cjs");
const User = require("../src/models/User.ts").default;
const fs = require("node:fs");
const path = require("node:path");

test("gallery editing, moderation and campus photo access", async (t) => {
  const { request, signup, second, server } = await setup(t);
  const owner = await signup("owner");
  const buyer = await signup("buyer");
  const staff = await signup("staff");
  const outside = await signup("outside", second.id);
  await User.updateOne({ name: "staff" }, { role: "moderator" });
  const png = new Blob(
    [
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        "base64",
      ),
    ],
    { type: "image/png" },
  );
  const form = (n) => {
    const data = new FormData();
    data.set("title", "Camera");
    data.set("description", "Includes case");
    data.set("price", "90");
    data.set("condition", "Fair");
    data.set("defects", "Scratched cover");
    for (let i = 0; i < n; i++) data.append("image", png, "photo.png");
    return data;
  };
  const mixed = form(1);
  mixed.append("image", new Blob(["bad"], { type: "image/png" }), "bad.png");
  assert.equal((await request("items", owner, mixed)).status, 400);
  assert.equal((await request("items", owner, form(7))).status, 400);
  const result = await request("items", owner, form(6));
  assert.equal(result.status, 201);
  const item = result.data;
  const files = new Set(item.imageUrls);
  t.after(() => {
    for (const url of files) fs.rmSync(path.join(__dirname, "../..", url), { force: true });
  });
  assert.equal(files.size, 6);
  const [first, other] = item.imageUrls;
  assert.equal(first, item.imageUrl);
  const route = "items/" + item._id;
  const check = async (token, url) => {
    const res = await fetch("http://127.0.0.1:" + server.address().port + url, {
      headers: { Cookie: token },
    });
    await res.arrayBuffer();
    return res.status;
  };
  assert.equal(await check(staff, other), 200);
  assert.equal(await check(buyer, other), 404);
  const approve = (revision) =>
    request(
      "staff/listings/" + item._id + "/review",
      staff,
      { action: "approve", revision },
      "PUT",
    );
  assert.equal((await approve(0)).status, 200);
  const detail = (await request(route, buyer)).data;
  assert.deepEqual(detail.imageUrls, item.imageUrls);
  assert.equal(detail.condition, "Fair");
  assert.equal(detail.defects, "Scratched cover");
  assert.equal(await check(buyer, other), 200);
  assert.equal(await check(outside, other), 404);
  for (const imageOrder of ['["/uploads/another.png"]', JSON.stringify([other, other])]) {
    assert.equal((await request(route, owner, { imageOrder }, "PUT")).status, 400);
  }
  const edit = form(1);
  edit.set("imageOrder", JSON.stringify([other, null]));
  edit.set("revision", "0");
  const updated = await request(route, owner, edit, "PUT");
  assert.equal(updated.status, 200);
  files.add(updated.data.imageUrls[1]);
  assert.equal(updated.data.imageUrls.length, 2);
  assert.equal(updated.data.imageUrl, other);
  assert.equal(updated.data.moderationStatus, "pending");
  assert.equal(await check(buyer, other), 404);
  assert.equal(await check(owner, first), 404);
  assert.equal((await request(route, owner, { revision: 0, imageOrder: "[]" }, "PUT")).status, 409);
  assert.equal((await approve(1)).status, 200);
  assert.equal(await check(buyer, updated.data.imageUrls[1]), 200);
  const empty = await request(route, owner, { imageOrder: "[]" }, "PUT");
  assert.deepEqual(empty.data.imageUrls, []);
  assert.equal(empty.data.imageUrl, "../assets/sheet container.avif");
});
