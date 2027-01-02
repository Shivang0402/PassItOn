import { Link, useNavigate, useLocation } from "react-router-dom";
import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError, errorMessage } from "../../services/api";

export function Auth() {
  const navigate = useNavigate();
  const registering = useLocation().pathname === "/register.html";
  const [step, setStep] = useState<"email" | "code" | "enroll">("email");
  const [email, setEmail] = useState("");
  const [support, setSupport] = useState("");
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => navigate("/dashboard.html", { replace: true }), 1200);
    return () => clearTimeout(timer);
  }, [success, navigate]);

  async function send() {
    await api("auth/code", "POST", { email });
    setWait(60);
    setStep("code");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
    setBusy(true);
    setError("");
    try {
      if (action === "existing") {
        setStep("code");
        return;
      }
      if (step === "email" || action === "resend") {
        await send();
        return;
      }
      if (step === "code") {
        const result = await api<{ onboarding: boolean; support?: string }>("auth/verify", "POST", {
          email,
          code: values.code,
        });
        if (result.onboarding) {
          setStep("enroll");
          setSupport(result.support ?? "");
          return;
        }
      } else {
        await api("auth/profile", "POST", { enrollmentNumber: values.enrollmentNumber });
        setSuccess(true);
        return;
      }
      navigate("/dashboard.html", { replace: true });
    } catch (err) {
      if (
        err instanceof ApiError &&
        ((step === "enroll" && err.status === 401) || (step === "code" && err.status === 403))
      )
        setStep("email");
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="entry">
      <aside>
        <div>
          <h2>Good things deserve another turn.</h2>
          <p>Your campus, your community, one verified marketplace.</p>
        </div>
      </aside>
      <section>
        {success ? (
          <div role="status" className="stack">
            <h1>You're verified</h1>
            <p>Opening your dashboard…</p>
          </div>
        ) : (
          <form className="stack" onSubmit={submit} key={step}>
            {step !== "email" && (
              <button
                type="button"
                className="link"
                disabled={busy}
                onClick={() => {
                  setStep("email");
                  setError("");
                }}
              >
                ← Change email
              </button>
            )}
            <h1>
              {step === "email"
                ? registering
                  ? "Join PassItOn"
                  : "Sign in to PassItOn"
                : step === "code"
                  ? "Check your inbox"
                  : "Verify student membership"}
            </h1>
            {step === "email" && (
              <>
                <p>
                  Enter your email address and we’ll send you a six-digit code. No password needed.
                </p>
                <label>
                  Email address
                  <input
                    required
                    type="email"
                    autoComplete="email"
                    placeholder="you@college.edu.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
              </>
            )}
            {step === "code" && (
              <>
                <p>
                  We sent a six-digit code to <strong>{email}</strong>. It expires in five minutes.
                </p>
                <label>
                  Sign-in code
                  <input
                    className="digits"
                    name="code"
                    autoFocus
                    required
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    autoComplete="one-time-code"
                    placeholder="000000"
                  />
                </label>
              </>
            )}
            {step === "enroll" && (
              <>
                <p>
                  Verified email · <strong>{email.trim().toLowerCase()}</strong>
                </p>
                <label>
                  Enrollment number
                  <input
                    autoFocus
                    required
                    name="enrollmentNumber"
                    maxLength={50}
                    autoComplete="off"
                    placeholder="As shown in your college records"
                  />
                </label>
                <details>
                  <summary>Report a missing or incorrect record</summary>
                  <p>
                    Email {support || "your college registrar"} from your verified address. Include
                    your college and describe the correction. Never share your sign-in code.
                  </p>
                  <a
                    href={"mailto:" + support + "?subject=PassItOn%20student%20record%20correction"}
                  >
                    Draft a report
                  </a>
                </details>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <button disabled={busy}>
              {busy
                ? "Please wait…"
                : step === "email"
                  ? "Continue →"
                  : step === "code"
                    ? "Verify code"
                    : "Verify and continue"}
            </button>
            {step === "email" && (
              <button className="link" value="existing" disabled={busy}>
                I already have a code
              </button>
            )}
            {step === "code" && (
              <button className="link" formNoValidate value="resend" disabled={busy || wait > 0}>
                {wait ? "Resend in " + wait + "s" : "Resend code"}
              </button>
            )}
            {step === "email" && (
              <small>
                First visit? Have your college enrollment number ready.{" "}
                <Link to="/privacy.html" target="_blank" rel="noopener">
                  Privacy policy
                </Link>
              </small>
            )}
          </form>
        )}
      </section>
    </main>
  );
}
