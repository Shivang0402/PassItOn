const test = require("node:test");
const assert = require("node:assert/strict");
const { renderEmail } = require("../src/services/emailTemplate.ts");

test("email escapes listing data and links only to configured HTTPS pages", () => {
  const message = {
    subject: "Review",
    heading: "Review",
    text: "Check details",
    details: { Listing: "<img src=x> & book" },
    page: "Staff issues",
  };
  const mail = renderEmail(message, "https://campus.example");
  assert.match(mail.htmlContent, /&lt;img src=x&gt; &amp; book/);
  assert.match(mail.textContent, /<img src=x> & book/);
  assert.ok(mail.htmlContent.includes('href="https://campus.example/pages/staff.html?tab=issues"'));
  assert.doesNotMatch(renderEmail(message, "javascript:alert(1)").htmlContent, /href=/);
});

test("codes retain leading zeroes and have no action link", () => {
  const mail = renderEmail(
    { subject: "Login", heading: "Sign in", code: "001234", text: "Enter code" },
    "https://campus.example",
  );
  assert.match(mail.htmlContent, />001234</);
  assert.match(mail.textContent, /001234/);
  assert.doesNotMatch(mail.htmlContent, /href=/);
});
