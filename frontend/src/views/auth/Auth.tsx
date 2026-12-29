import { useEffect, useState, type FormEvent } from "react";
import { api, errorMessage } from "../../services/api";
import { EnrollmentFields, type College } from "./EnrollmentFields";

export function Auth() {
  const [step, setStep] = useState<"email" | "code" | "profile">("email");
  const [email, setEmail] = useState("");
  const [colleges, setColleges] = useState<College[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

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
      if (step === "email" || action === "resend") {
        await send();
        return;
      }
      if (step === "code") {
        const result = await api<{ onboarding: boolean }>("auth/verify", "POST", {
          email,
          code: values.code,
        });
        if (result.onboarding) {
          setStep("profile");
          setColleges(await api<College[]>("auth/colleges"));
          return;
        }
      } else {
        const college = colleges.find((c) => c.name === values.college);
        if (!college) return setError("Select a college from the list.");
        await api("auth/profile", "POST", {
          ...values,
          collegeId: college._id,
          graduationYear: Number(values.graduationYear),
        });
      }
      location.replace("/pages/dashboard.html");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="entry">
      <aside>
        <a className="brand" href="/index.html">
          PassItOn
        </a>
        <div>
          <h2>Good things deserve another turn.</h2>
          <p>Your campus, your community, one verified marketplace.</p>
        </div>
      </aside>
      <section>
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
              ? "Welcome to PassItOn"
              : step === "code"
                ? "Check your inbox"
                : "Tell us about you"}
          </h1>
          {step === "email" && (
            <>
              <p>Enter your email address and we’ll send you a six-digit code. No password needed.</p>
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
          {step === "profile" && <EnrollmentFields colleges={colleges} busy={busy} />}
          {error && <p role="alert">{error}</p>}
          <button disabled={busy || (step === "profile" && !colleges.length)}>
            {busy
              ? "Please wait…"
              : step === "email"
                ? "Continue →"
                : step === "code"
                  ? "Verify code"
                  : "Submit for verification"}
          </button>
          {step === "code" && (
            <button className="link" formNoValidate value="resend" disabled={busy || wait > 0}>
              {wait ? "Resend in " + wait + "s" : "Resend code"}
            </button>
          )}
          {step === "email" && (
            <small>
              New here? You can create an account with the same code. We’ll ask for your college details
              next.
            </small>
          )}
        </form>
      </section>
    </main>
  );
}
