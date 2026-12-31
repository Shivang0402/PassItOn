import { createHash } from "node:crypto";
import type { RequestHandler } from "express";

const {
  CLOUDINARY_CLOUD_NAME: cloud,
  CLOUDINARY_API_KEY: key,
  CLOUDINARY_API_SECRET: secret,
} = process.env;

// Only completely unconfigured development installs use local storage.
export const useCloudinary = Boolean(cloud || key || secret);
if (useCloudinary && !(cloud && key && secret)) {
  throw new Error("Set all three CLOUDINARY_ variables in backend/.env.");
}

const cloudPhoto = /^\/uploads\/(passiton_[a-f0-9-]{36})\.(jpg|png|gif)$/;

async function post(
  action: "upload" | "destroy",
  publicId: string,
  file?: Express.Multer.File,
) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const fields = { public_id: publicId, timestamp, type: "authenticated" };
  // Cloudinary signs the sorted parameters, excluding file and API key.
  const params = new URLSearchParams(fields).toString();
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.set(name, value);
  body.set("api_key", key!);
  body.set(
    "signature",
    createHash("sha256")
      .update(params + secret)
      .digest("hex"),
  );
  if (file)
    body.set(
      "file",
      new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }),
      file.filename,
    );
  const response = await fetch(
    "https://api.cloudinary.com/v1_1/" + cloud + "/image/" + action,
    {
      method: "POST",
      body,
      signal: AbortSignal.timeout(30000),
    },
  );
  if (!response.ok)
    throw new Error(
      "Cloudinary " + action + " failed (" + response.status + ")",
    );
  return response.json();
}

export async function uploadPhoto(file: Express.Multer.File) {
  const publicId = file.filename.split(".")[0];
  const result = await post("upload", publicId, file);
  if (result.public_id !== publicId || result.type !== "authenticated")
    throw new Error("Unexpected Cloudinary upload response");
}

export async function removePhoto(url: string) {
  const match = cloudPhoto.exec(url);
  if (!match || !useCloudinary) return;
  try {
    await post("destroy", match[1]);
  } catch {
    console.warn("Cloudinary photo removal failed", match[1]);
  }
}

// Only called after authorizeImage. Never send a reusable signed URL to the browser.
export const serveCloudPhoto: RequestHandler = async (req, res, next) => {
  const match = cloudPhoto.exec("/uploads" + req.path);
  if (!match) return next();
  if (!useCloudinary) return res.sendStatus(503);
  const name = match[1] + "." + match[2];
  const signature = createHash("sha256")
    .update(name + secret)
    .digest("base64url")
    .slice(0, 8);
  try {
    const response = await fetch(
      "https://res.cloudinary.com/" +
        cloud +
        "/image/authenticated/s--" +
        signature +
        "--/" +
        name,
      { signal: AbortSignal.timeout(15000) },
    );
    if (!response.ok)
      return res.sendStatus(response.status === 404 ? 404 : 502);
    res.type(match[2]).send(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.sendStatus(502);
  }
};
