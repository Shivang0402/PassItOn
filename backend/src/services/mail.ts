import { renderEmail } from "./emailTemplate.ts";

export async function sendEmail(
  email: string,
  message: ReturnType<typeof renderEmail>,
) {
  if (email.endsWith("@demo.invalid")) return;
  const { BREVO_API_KEY, OTP_FROM } = process.env;
  if (!BREVO_API_KEY || !OTP_FROM)
    throw new Error("Email delivery is not configured");
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": BREVO_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      sender: {
        email: OTP_FROM,
        name: process.env.OTP_FROM_NAME?.trim() || "PassItOn",
      },
      to: [{ email }],
      ...message,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Delivery failed");
}

export function sendCode(email: string, code: string) {
  return sendEmail(
    email,
    renderEmail({
      subject: "Your PassItOn sign-in code",
      heading: "Your sign-in code",
      code,
      text: "Enter this code in PassItOn within five minutes. Never share it with anyone. If you didn't request a code, you can ignore this email.",
    }),
  );
}
