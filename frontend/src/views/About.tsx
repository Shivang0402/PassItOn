import { Link } from "react-router-dom";

export function About({ signedIn }: { signedIn: boolean }) {
  return (
    <>
      <header>
        <h1>About PassItOn</h1>
        <p>
          A campus marketplace where students can buy, sell or give away things they no longer need.
        </p>
      </header>
      <section>
        <h2>From one semester to the next</h2>
        <p>
          A calculator you needed for one course might be the first thing another student has to
          buy. PassItOn helps you find that student at your own college, agree on a price or give
          the item away, and arrange a handover on campus.
        </p>
      </section>
      <section>
        <h2>Who can take part?</h2>
        <p>
          Each participating college has its own marketplace. Sign in with the email your college
          has on file. On your first visit, enter your enrollment number so we can match you to an
          active student record.
        </p>
        <p>If your record is missing or incorrect, contact your college registrar.</p>
      </section>
      <section>
        <h2>How an exchange works</h2>
        <ol>
          <li>
            <strong>List or discover an item.</strong> Add photos, describe the condition and
            mention any defects. Set the price to ₹0 for a donation. College staff review listings
            before they appear in Discover.
          </li>
          <li>
            <strong>Agree on the terms.</strong> Send a request or make an offer. Use Requests to
            respond. When the seller or buyer accepts an offer, the item is reserved.
          </li>
          <li>
            <strong>Book a handover.</strong> The seller suggests times and the buyer books a slot
            before the deadline shown in Exchanges. Both students bring their college IDs to the
            staffed desk.
          </li>
          <li>
            <strong>Inspect before paying.</strong> Check the item at the desk. If you accept it,
            pay the seller directly. PassItOn does not handle the payment. Donations require no
            payment.
          </li>
        </ol>
      </section>
      <section>
        <h2>If something goes wrong</h2>
        <p>
          Pause the handover and keep the item and payment with their original owners. Open the
          reservation in Exchanges and choose <strong>Report a problem</strong>. College staff can
          review the issue. Leave contact details, bank information and sign-in codes out of the
          report.
        </p>
      </section>
      <Link className="button" to={signedIn ? "/dashboard.html" : "/login.html"}>
        {signedIn ? "Discover items" : "Sign in to PassItOn"}
      </Link>
    </>
  );
}
