import "dotenv/config";
import mongoose from "mongoose";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const host = "127.0.0.1:27018";
const dir = resolve(import.meta.dirname, "../.local-mongo");
const binary = "C:/Program Files/MongoDB/Server/8.2/bin/mongod.exe";
const name = "passitonLocal";
const init = process.argv.includes("--init");

async function connect() {
  const client = new mongoose.mongo.MongoClient("mongodb://" + host + "/?directConnection=true", {
    serverSelectionTimeoutMS: 800,
  });
  try {
    await client.connect();
    return client;
  } catch (error) {
    await client.close();
    if (!error.message.includes("ECONNREFUSED")) throw error;
  }
}

async function start() {
  let client = await connect();
  if (!client) {
    if (!init && !existsSync(resolve(dir, "WiredTiger")))
      throw new Error("Missing local MongoDB data. Restore the data directory before starting.");
    mkdirSync(dir, { recursive: true });
    const child = spawn(
      process.env.MONGOD || (existsSync(binary) ? binary : "mongod"),
      [
        "--dbpath",
        dir,
        "--bind_ip",
        "127.0.0.1",
        "--port",
        "27018",
        "--replSet",
        name,
        "--oplogSize",
        "64",
        "--logpath",
        resolve(dir, "mongod.log"),
        "--logappend",
      ],
      { windowsHide: true, stdio: "ignore", detached: true },
    );
    child.unref();
    for (let i = 0; !client && i < 40 && child.exitCode === null; i++) {
      await wait(300);
      client = await connect();
    }
  }
  if (!client) throw new Error("Check .local-mongo/mongod.log and MONGOD.");
  try {
    const admin = client.db("admin");
    const opts = (await admin.command({ getCmdLineOpts: 1 })).parsed;
    if (
      resolve(opts.storage.dbPath) !== dir ||
      (opts.replication?.replSet !== name && opts.replication?.replSetName !== name)
    )
      throw new Error("Unexpected MongoDB instance on " + host);
    const hello = await admin.command({ hello: 1 });
    if (init && !hello.setName && hello.isreplicaset)
      await admin.command({ replSetInitiate: { _id: name, members: [{ _id: 0, host }] } });
    for (let i = 0; i < 60; i++) {
      const status = await admin.command({ hello: 1 });
      if (status.setName === name && status.isWritablePrimary) {
        console.log("MongoDB replica set ready at " + host);
        return;
      }
      await wait(500);
    }
    throw new Error("Local replica set did not elect a primary.");
  } finally {
    await client.close();
  }
}

if (init || process.env.MONGO_URI === "mongodb://" + host + "/passiton?replicaSet=" + name)
  await start();
