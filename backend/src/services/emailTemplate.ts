export const pages = {
  "My listings": "/my-listings.html",
  Requests: "/requests.html",
  Exchanges: "/exchanges.html",
  "Staff issues": "/staff.html?tab=issues",
};

export type Message = {
  subject: string;
  heading: string;
  text: string;
  details?: Record<string, string>;
  page?: keyof typeof pages;
  code?: string;
  warning?: boolean;
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function renderEmail(
  message: Message,
  site = process.env.PUBLIC_SITE_URL,
) {
  const { heading, text, details, page, code, warning } = message;
  const rows = Object.entries(details ?? {});
  const base = site && URL.canParse(site) ? new URL(site) : null;
  const link =
    page && base?.protocol === "https:"
      ? new URL("/pages" + pages[page], base.origin).href
      : "";
  const action = page ? "Open " + page : "";
  const textContent = [
    heading,
    code,
    ...rows.map(([k, v]) => k + ": " + v),
    text,
    action && action + (link ? ": " + link : " in PassItOn."),
  ]
    .filter(Boolean)
    .join("\n\n");

  const htmlContent = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(message.subject)}</title></head>
<body style="margin:0;background:#fafaf7;color:#191d1b;font-family:Inter,'Segoe UI',Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:white;border:1px solid #dce2dc;border-radius:16px;text-align:left">
<tr><td style="padding:22px 6%;background:#0c4637;color:#ddf58c;border-radius:16px 16px 0 0;font:bold 25px Manrope,'Segoe UI',Arial,sans-serif;letter-spacing:-1px">PassItOn</td></tr>
<tr><td style="padding:30px 6%;font-size:16px;line-height:1.55">
<h1 style="margin:0 0 20px;color:${warning ? "#a82722" : "#145c47"};font:bold 27px/1.2 Manrope,'Segoe UI',Arial,sans-serif">${escapeHtml(heading)}</h1>
${code ? `<div style="background:#edf3ee;color:#0c4637;border-radius:12px;padding:18px 0;text-align:center;font:bold 32px monospace;letter-spacing:5px">${escapeHtml(code)}</div>` : ""}
${
  rows.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;background:#edf3ee;border-radius:12px">
${rows
  .map(
    ([
      key,
      value,
    ]) => `<tr><td style="padding:11px 16px;overflow-wrap:anywhere;word-break:break-word">
<div style="color:#5e6963;font-size:13px">${escapeHtml(key)}</div><strong style="color:#0c4637">${escapeHtml(value)}</strong></td></tr>`,
  )
  .join("")}</table>`
    : ""
}
<p style="margin:20px 0 0">${escapeHtml(text)}</p>
${
  link
    ? `<a href="${escapeHtml(link)}" style="display:inline-block;margin-top:22px;background:#145c47;color:white;padding:12px 20px;border-radius:10px;font-weight:bold;text-decoration:none">${escapeHtml(action)} &rarr;</a>`
    : page
      ? `<p style="margin:16px 0 0;color:#145c47"><strong>${escapeHtml(action)} in PassItOn.</strong></p>`
      : ""
}
</td></tr>
<tr><td style="padding:18px 6%;border-top:1px solid #dce2dc;font-size:13px;color:#5e6963">PassItOn &middot; Your campus marketplace</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: message.subject, textContent, htmlContent };
}
