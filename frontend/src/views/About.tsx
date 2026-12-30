import { Link } from "react-router-dom";
export function About() {
  return (
    <main className="wrap workspace stack">
      <a href="/index.html" className="brand">
        PassItOn
      </a>
      <div className="split">
        <article className="stack">
          <h1>Why PassItOn exists</h1>
          <p>
            At the end of a semester, a calculator or a textbook can sit unused just as someone else
            needs it. PassItOn helps students find each other within their college.
          </p>
          <h2>One verified campus</h2>
          <p>
            Student details are matched against college records. Staff review listings. Students can request an item or
            negotiate a price without sharing contact details.
          </p>
          <h2>Meet at a staffed desk</h2>
          <p>
            Agree on a time, bring your college ID and inspect the item before you pay. Donations are
            free. Staff record the handover and can pause an exchange if a problem comes up.
          </p>
          <p>
            <Link className="button" to="/dashboard.html">
              Open marketplace →
            </Link>
          </p>
        </article>
        <div className="about-photo" role="img" aria-label="A stack of used textbooks" />
      </div>
    </main>
  );
}
