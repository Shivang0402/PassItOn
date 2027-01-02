export function Privacy() {
  return (
    <>
      <header>
        <h1>Privacy policy</h1>
        <small>
          Last updated <time dateTime="2027-01-01">1 January 2027</time>
        </small>
        <p>
          PassItOn uses your college record to verify your membership and helps you arrange
          exchanges on campus. Your email and enrollment number are not displayed on your listings.
        </p>
      </header>
      <section>
        <h2>What we collect and why</h2>
        <ul>
          <li>
            <strong>College records.</strong> Your college may supply your name, email, enrollment
            number, department, graduation year and membership status before you sign up. We match
            your details to this record to check eligibility and limit access to your college.
          </li>
          <li>
            <strong>Account and sign-in details.</strong> We use your email to send one-time codes.
            We keep your display name, member ID, verification status and role to identify your
            account and manage permissions. We count attempts by email and IP address to limit
            misuse.
          </li>
          <li>
            <strong>Marketplace activity.</strong> We store listing descriptions, photos, prices,
            requests and offers so students can find items, negotiate and reserve them. We record
            notifications and whether you have read them.
          </li>
          <li>
            <strong>Handovers and reports.</strong> We record appointments, desk locations,
            check-ins, inspection outcomes, payment acknowledgments and handover confirmations.
            Issue reports, staff decisions and activity logs help staff resolve disputes and review
            changes.
          </li>
        </ul>
        <p>
          You pay the seller directly. PassItOn does not process payments. Keep bank details,
          personal contact information and photos of your ID out of listings and reports.
        </p>
      </section>
      <section>
        <h2>Who can see your information?</h2>
        <p>
          Verified members of your college can browse approved listings and see the seller’s display
          name, item details, price and photos. The public landing page shows examples. When you
          send a request, the seller can see your name and offer. Other buyers cannot see your
          negotiation.
        </p>
        <p>
          College staff have access according to their role. Moderators can review listings and
          reports and supervise handovers. Administrators can also manage student records, staff
          permissions and collection desks.
        </p>
      </section>
      <section>
        <h2>Services we use</h2>
        <p>
          Brevo processes your email address and message content to deliver sign-in codes and
          marketplace updates. When Cloudinary is enabled, it stores and serves listing photos
          through PassItOn. Otherwise, photos are stored on the application server.
        </p>
        <p>
          Your browser requests fonts from Google Fonts. These requests share connection
          information, including your IP address, with Google.
        </p>
      </section>
      <section>
        <h2>Cookies and record storage</h2>
        <p>
          An essential cookie keeps you signed in for up to seven days. A temporary verification
          cookie lasts up to 15 minutes while you complete registration. Sign out from your profile
          to clear the cookie on a shared device.
        </p>
        <p>
          Sign-in codes expire after five minutes. The app schedules expired code records and hourly
          attempt counters for automatic removal. Signing out or graduating does not erase your
          college record, listings, exchange history, notifications or staff logs. These records
          have no automatic deletion schedule in the app.
        </p>
      </section>
      <section>
        <h2>Your choices and privacy questions</h2>
        <p>
          You can edit your display name in My profile. To correct your college record, contact your
          registrar from your registered email address.
        </p>
        <p>
          To ask for a copy of your information, request correction or deletion, withdraw consent or
          raise a privacy concern, ask your college registrar to connect you with the college’s
          PassItOn administrator. Describe the request and include a listing or exchange reference
          if relevant. Never send a sign-in code or check-in pass.
        </p>
      </section>
    </>
  );
}
