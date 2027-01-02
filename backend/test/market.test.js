const test = require("node:test");
const assert = require("node:assert/strict");
const setup = require("./fixture.cjs");

test("marketplace workflow", async (t) => {
  const { server, request, signup, second } = await setup(t);
  const [owner, a, b] = await Promise.all(["owner", "a", "b"].map((name) => signup(name)));
  const outsider = await signup("outside", second.id, "a");
  const User = require("mongoose").model("User");
  await User.updateMany({}, { verificationStatus: "verified" });
  await User.updateOne({ name: "a" }, { role: "moderator" });
  const review = (revision) =>
    request(
      "staff/listings/" + created.data._id + "/review",
      a,
      { action: "approve", revision },
      "PUT",
    );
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
  assert.equal(created.data.imageUrl, "../assets/sheet container.avif");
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
    const edit = (fields) => request(path, owner, fields, "PUT");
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
  const claim = (token) => request(path + "/claim", token, null, "PUT");
  await t.test("other campuses cannot browse, edit or claim", async () => {
    assert.deepEqual((await request("items", outsider)).data, []);
    assert.equal((await request(path, outsider, listing, "PUT")).status, 404);
    assert.equal((await claim(outsider)).status, 410);
    assert.equal((await request(path + "/requests", outsider, { revision: 2 })).status, 409);
  });
  await t.test("listing photos require a session from the listing campus", async () => {
    const form = new FormData();
    for (const [key, value] of Object.entries(listing)) form.append(key, value);
    form.append(
      "image",
      new Blob([Buffer.from("89504e470d0a1a0a", "hex")], { type: "image/png" }),
      "test.png",
    );
    const response = await request("items", outsider, form);
    assert.equal(response.status, 201);
    const url = response.data.imageUrl;
    assert.match(url, /^\/uploads\/[a-f0-9-]+\.png$/);
    t.after(() =>
      require("node:fs").unlinkSync(require("node:path").join(__dirname, "../..", url)),
    );
    const photo = (cookie) =>
      fetch("http://127.0.0.1:" + server.address().port + url, { headers: { Cookie: cookie } });
    assert.equal((await photo("")).status, 401);
    assert.equal((await photo(a)).status, 404);
    assert.equal((await photo(outsider)).status, 200);
  });
  await t.test("ownership and concurrent reservations", async () => {
    assert.equal((await request(path, a, listing, "PUT")).status, 403);
    const submit = (token) => request(path + "/requests", token, { revision: 2 });
    assert.equal((await submit(owner)).status, 403);
    assert.equal((await request(path + "/requests", a, { revision: 2, amount: 2 })).status, 400);
    const offers = await Promise.all([submit(a), submit(b)]);
    assert.deepEqual(
      offers.map((r) => r.status),
      [201, 201],
    );
    assert.equal((await submit(a)).status, 409);
    const actions = offers.map((r) => path + "/requests/" + r.data.requestId);
    const respond = (i, action) => request(actions[i], owner, { action, version: 1 }, "PUT");
    assert.equal(
      (await request(actions[0], owner, { action: "counter", version: 1, amount: 10 }, "PUT"))
        .status,
      400,
    );
    const results = await Promise.all([respond(0, "accept"), respond(1, "accept")]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal((await request("items", a)).data.length, 0);
    const index = results.findIndex((r) => r.status === 200);
    const winner = [a, b][index];
    const loser = [a, b][1 - index];
    const claimed = (await request("items/claimed", winner)).data;
    assert.equal(claimed.length, 1);
    assert.equal(claimed[0].agreedPrice, 0);
    assert.equal(claimed[0].requests, undefined);
    const states = async (token) =>
      (await request("items/requests", token)).data[0].requests.map((r) => r.state);
    assert.deepEqual(await states(loser), ["standby"]);
    assert.deepEqual(await states(winner), ["accepted"]);
    assert.equal((await request(path, owner, listing, "PUT")).status, 409);
    assert.equal((await request(path, owner, { status: "received" }, "PUT")).status, 409);
    const { expireReservations } = require("../src/services/reservations.ts");
    assert.equal(await expireReservations(), 0);
    const future = new Date(Date.now() + 2 * 86400000);
    assert.equal(await expireReservations(future), 1);
    assert.equal(await expireReservations(future), 0);
    assert.deepEqual(await states(winner), ["expired"]);
    assert.deepEqual(await states(loser), ["open"]);
    assert.equal((await respond(1 - index, "accept")).status, 200);
    assert.equal((await respond(1 - index, "cancel")).status, 200);
    assert.equal((await respond(1 - index, "cancel")).status, 409);
  });
  await t.test(
    "cancellation clears the reservation and preserves the request history",
    async () => {
      const [item] = (await request("items/mine", owner)).data;
      assert.equal(item.status, "available");
      assert.equal(item.claimedBy, null);
      assert.equal(item.claimedByName, "");
      for (const key of ["reservationId", "agreedPrice", "expiresAt", "appointment"]) {
        assert.equal(item[key], undefined);
      }
      const [entry] = (await request("items/requests", owner)).data;
      assert.deepEqual(entry.requests.map((r) => r.state).sort(), ["cancelled", "expired"]);
    },
  );
  await t.test(
    "legacy listings without stored revisions can be reviewed and requested",
    async () => {
      const legacy = (await request("items", owner, listing)).data;
      await require("mongoose")
        .model("Item")
        .updateOne(
          { _id: legacy._id },
          {
            $unset: { revision: 1, moderationStatus: 1 },
          },
        );
      const url = "staff/listings/" + legacy._id + "/review";
      assert.equal((await request(url, a, { action: "approve", revision: 1 }, "PUT")).status, 409);
      assert.equal((await request(url, a, { action: "approve", revision: 0 }, "PUT")).status, 200);
      const submit = (revision) => request("items/" + legacy._id + "/requests", b, { revision });
      assert.equal((await submit("0")).status, 400);
      assert.equal((await submit(0)).status, 201);
    },
  );
});

test("catalog counts, search, sorting and pages stay within the verified college", async (t) => {
  const { signup, request, first, second } = await setup(t);
  const member = await signup("reader");
  const owner = (await request("auth/me", member)).data.id;
  const Item = require("mongoose").model("Item");
  const row = {
    title: "Workbook",
    description: "C++",
    owner,
    ownerName: "Reader",
    moderationStatus: "approved",
    collegeId: first.id,
    price: 0,
  };
  await Item.insertMany([
    ...Array.from({ length: 26 }, (_, price) => ({ ...row, price })),
    { ...row, collegeId: second.id },
    { ...row, moderationStatus: "pending" },
    { ...row, status: "claimed" },
    { ...row, title: "Different", description: "Math", price: 90 },
  ]);
  const browse = (q) => request("items/catalog?" + q, member);
  const result = (await browse("q=C%2B%2B&sort=high")).data;
  assert.deepEqual(result.counts, { all: 26, free: 1, paid: 25 });
  assert.equal(result.items.length, 24);
  assert.equal(result.items[0].price, 25);
  assert.equal(result.items[0].collegeId, undefined);
  assert.deepEqual(
    (await browse("q=book&sort=high&page=2")).data.items.map((i) => i.price),
    [1, 0],
  );
  assert.equal((await browse("kind=paid&sort=low")).data.items[0].price, 1);
  assert.equal((await browse("kind=free")).data.items.length, 1);
  assert.equal((await browse("q=reader")).data.counts.all, 0);
  assert.deepEqual((await request("items?q=reader", member)).data, []);
  assert.equal((await browse("q=unmatched")).data.counts.all, 0);
  for (const q of ["sort=bad", "kind=bad", "page=0"]) assert.equal((await browse(q)).status, 400);
});
