export async function sendCode(email: string, code: string) {
  const { BREVO_API_KEY, OTP_FROM } = process.env;
  if (!BREVO_API_KEY || !OTP_FROM) throw new Error("Email delivery is not configured");
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": BREVO_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      sender: { email: OTP_FROM, name: process.env.OTP_FROM_NAME?.trim() || "PassItOn" },
      to: [{ email }],
      subject: "Your PassItOn sign-in code",
      textContent: "Your PassItOn code is " + code + ". It expires in five minutes. Never share it.",
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Delivery failed");
}
