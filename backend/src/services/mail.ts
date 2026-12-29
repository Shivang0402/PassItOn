async function sendEmail(email: string, subject: string, textContent: string) {
  const { BREVO_API_KEY, OTP_FROM } = process.env;
  if (!BREVO_API_KEY || !OTP_FROM) throw new Error("Email delivery is not configured");
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": BREVO_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      sender: { email: OTP_FROM, name: process.env.OTP_FROM_NAME?.trim() || "PassItOn" },
      to: [{ email }],
      subject, textContent,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Delivery failed");
}

export function sendCode(email: string, code: string) {
  return sendEmail(email, "Your PassItOn sign-in code",
    "Your PassItOn code is " + code + ". It expires in five minutes. Never share it.");
}

export function sendRequestNotice(email: string, title: string, amount: number) {
  const listing = title.replace(/\s+/g, " ").trim().slice(0, 120);
  const message = amount === 0
    ? 'A student requested your free listing "' + listing + '".'
    : 'A student offered INR ' + amount.toFixed(2) + ' for "' + listing + '".';
  return sendEmail(email, "New request for your PassItOn listing",
    message + "\n\nSign in to PassItOn to review the request. The item is still available until an offer is accepted.");
}
