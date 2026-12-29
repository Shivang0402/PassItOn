import type { Profile } from "../../types/marketplace";
import { api, logout } from "../../services/api";
import { useAction } from "../../hooks/useAction";

export function Verification({ profile }: { profile: Profile }) {
  const { run, busy, error } = useAction();
  const rejected = profile.verificationStatus === "rejected";
  const review = profile.verificationStatus === "review";
  return (
    <section className="panel narrow stack">
      <strong>{profile.college}</strong>
      <h1>
        {rejected
          ? "We couldn’t verify you yet"
          : review
            ? "Your details are under review"
            : "Visit your college to verify"}
      </h1>
      <p>
        {rejected
          ? profile.verificationReason || "Contact your college administrator."
          : review
            ? "Your college is reviewing your details. We’ll email you when a decision is made."
            : "Show your student ID to your college administrator. Once approved, you can browse and list items."}
      </p>
      {error && <p role="alert">{error}</p>}
      <button
        disabled={busy}
        onClick={() =>
          run(async () => {
            if (rejected) await api("auth/verification/resubmit", "POST");
            location.reload();
          })
        }
      >
        {rejected ? "Request verification again" : "Refresh status"}
      </button>
      <a className="button secondary" href="account.html">
        View profile
      </a>
      <button className="link" onClick={() => run(logout)}>
        Sign out
      </button>
    </section>
  );
}
