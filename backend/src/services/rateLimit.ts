import { Rate } from "../models/Otp.ts";

export async function allowed(key: string, limit: number) {
  const hour = Math.floor(Date.now() / 3600000);
  const row = await Rate.findByIdAndUpdate(
    hour + ":" + key,
    {
      $inc: { count: 1 },
      $setOnInsert: { expiresAt: new Date((hour + 1) * 3600000) },
    },
    { upsert: true, returnDocument: "after" },
  );
  return (row.count ?? 0) <= limit;
}
