import express from "express";
import { randomBytes } from "node:crypto";
import { campus, email } from "./demo.mjs";
import { canAccess } from "../src/services/membership.ts";
import College from "../src/models/College.ts";
import User from "../src/models/User.ts";

// Only this loopback process accepts preview sessions. Never send preview mail.
process.env.JWT_SECRET = randomBytes(48).toString("hex");
delete process.env.BREVO_API_KEY;
const { default: app } = await import("../src/app.ts");
const { session } = await import("../src/services/session.ts");
const college = await College.findOne({name: campus}).orFail();
const roles = ["student", "seller", "moderator", "admin"];
const server = express();
const host = "127.0.0.1:3100";
const path = "/" + randomBytes(18).toString("hex");
server.use((req, res, next) => {
  if (req.headers.host !== host) return res.sendStatus(403);
  res.set({"Referrer-Policy":"no-referrer","Cache-Control":"no-store","X-Frame-Options":"DENY"});
  next();
});
server.get(path, (_, res) => res.send(`<!doctype html><title>PassItOn preview</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{font:18px system-ui;background:#fafaf7;color:#145c47;margin:10vh auto;width:min(90%,540px)}
button{display:block;background:#145c47;color:white;padding:14px;width:100%;margin:10px 0;border:none;border-radius:12px;cursor:pointer;text-transform:capitalize;font:inherit}</style>
<h1>PassItOn Demo College</h1><p>Choose an account. Return to this page to switch roles. Changes to demo records are saved.</p>
<form method="post" target="_blank">${roles.map(key => `<button name="key" value="${key}">${key}</button>`).join("")}</form>`));
server.post(path, express.urlencoded({extended:false}), async (req,res) => {
  const key = req.body?.key;
  if (req.get("Origin") !== "http://" + host || !roles.includes(key)) return res.sendStatus(403);
  const user = await User.findOne({collegeId:college._id,email:email(key)});
  if (!user) return res.sendStatus(404);
  if (!await canAccess(user)) return res.status(403).send("This demo account is inactive or unlinked.");
  const page = ["admin","moderator"].includes(user.role) ? "staff" : "dashboard";
  session({cookie:res.cookie.bind(res), json:()=>res.redirect(303,"/pages/"+page+".html")}, user.id);
});
server.use("/api/auth/code", (_,res)=>res.status(403).json({message:"Use the preview account chooser or register on localhost:3000."}));
server.use(app);
server.listen(3100,"127.0.0.1",()=>console.log("Open http://"+host+path));
