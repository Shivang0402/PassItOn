import { Link } from "react-router-dom";
import { About } from "./About";
import { Privacy } from "./Privacy";
import "../styles/information.css";

export function Information({ privacy, signedIn }: { privacy: boolean; signedIn: boolean }) {
  return (
    <article className="information measure narrow">
      <title>{privacy ? "Privacy policy · PassItOn" : "About PassItOn"}</title>
      {privacy ? <Privacy /> : <About signedIn={signedIn} />}
      <footer>
        <Link state={{ fromAccount: signedIn }} to={privacy ? "/about.html" : "/privacy.html"}>
          {privacy ? "About PassItOn" : "Privacy policy"}
        </Link>
        <a href="/index.html#faq">Frequently asked questions</a>
      </footer>
    </article>
  );
}
