const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { once } = require("node:events");
const { MongoClient } = require("mongoose").mongo;

async function main() {
  const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "passiton-replica-"));
  const port = 27891;
  const host = "127.0.0.1:" + port;
  const windowsBinary = "C:/Program Files/MongoDB/Server/8.2/bin/mongod.exe";
  const binary = process.env.MONGOD || (fs.existsSync(windowsBinary) ? windowsBinary : "mongod");
  const db = spawn(
    binary,
    [
      "--dbpath",
      dir,
      "--bind_ip",
      "127.0.0.1",
      "--port",
      String(port),
      "--replSet",
      "test",
      "--oplogSize",
      "64",
      "--logpath",
      path.join(dir, "mongod.log"),
    ],
    { windowsHide: true },
  );
  const closed = once(db, "close");
  const client = new MongoClient("mongodb://" + host + "/?directConnection=true", {
    serverSelectionTimeoutMS: 12000,
  });
  try {
    await Promise.race([
      client.connect(),
      closed.then(() => {
        throw new Error("Cannot start mongod");
      }),
    ]);
    const admin = client.db("admin");
    if ((await admin.command({ serverStatus: 1 })).pid !== db.pid)
      throw new Error("Test port in use");
    await admin.command({ replSetInitiate: { _id: "test", members: [{ _id: 0, host }] } });
    for (let i = 0; i < 100 && !(await admin.command({ hello: 1 })).isWritablePrimary; i++)
      await new Promise((resolve) => setTimeout(resolve, 150));
    const tests = spawn(process.execPath, ["--test", "--test-concurrency=3", "test/*.test.js"], {
      stdio: "inherit",
      env: { ...process.env, TEST_MONGO_PORT: String(port) },
    });
    process.exitCode = (await once(tests, "exit"))[0] ?? 1;
  } finally {
    await client.close();
    db.kill();
    await closed;
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
