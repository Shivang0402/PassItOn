import { useEffect, useState, type FormEvent } from "react";
import { api, errorMessage } from "./api";

type College = { _id: string; name: string };

export function Auth() {
  const [step, setStep] = useState<"email" | "code" | "profile">("email");
  const [email, setEmail] = useState("");
  const [colleges, setColleges] = useState<College[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const year = new Date().getFullYear();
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
    setBusy(true);
    setError("");
    try {
      if (step === "email") return await send();
      if (step === "code") {
        const result = await api<{ onboarding: boolean }>("auth/verify", "POST", { email, code: values.code });
        if (result.onboarding) {
          setStep("profile");
          setColleges(await api<College[]>("auth/colleges"));
          return;
        }
      } else {
        const college = colleges.find(c => c.name === values.college);
        if (!college) return setError("Select a college from the list.");
        await api("auth/profile", "POST", {
          ...values, collegeId: college._id, graduationYear: Number(values.graduationYear),
        });
      }
      location.replace("/pages/dashboard.html");
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  }

  return <>
    <h1 className="topbar">{step === "profile" ? "Join your campus" : step === "code" ? "Check your inbox" : "Welcome to PassItOn"}</h1>
    <div className="auth-card">
      <form onSubmit={submit} key={step} className="otp-form">
        {step === "email" && <>
          <p>Sign in or create an account with your personal email.</p>
          <label>Email address<input required type="email" autoComplete="email" value={email}
            onChange={e => setEmail(e.target.value)} /></label>
        </>}
        {step === "code" && <>
          <p>We sent a six-digit code to <strong>{email}</strong>. It expires in five minutes.</p>
          <label>Sign-in code<input name="code" autoFocus required inputMode="numeric" pattern="[0-9]{6}"
            maxLength={6} autoComplete="one-time-code" /></label>
        </>}
        {step === "profile" && <>
          <p>Email verified. Choose carefully. Your college determines which listings you see and cannot be changed here.</p>
          <label>Full name<input name="name" required maxLength={100} autoComplete="name" /></label>
          <label>College<input name="college" list="campuses" required placeholder="Search by college name" /></label>
          <datalist id="campuses">{colleges.map(c => <option key={c._id} value={c.name} />)}</datalist>
          {!busy && !colleges.length && <p>No colleges available. Ask the marketplace administrator to add your campus.</p>}
          <label>Enrollment number (private)<input name="enrollmentNumber" required maxLength={50} /></label>
          <label>Course<input name="course" required maxLength={100} /></label>
          <label>Graduation year<input name="graduationYear" type="number" required min={year - 1} max={year + 10} /></label>
        </>}
        {error && <p role="alert">{error}</p>}
        <button className="auth-btn" disabled={busy || (step === "profile" && !colleges.length)}>
          {busy ? "Please wait..." : step === "email" ? "Send code" : step === "code" ? "Verify code" : "Join marketplace"}
        </button>
        {step === "code" && <button type="button" disabled={busy || wait > 0} onClick={async () => {
          setBusy(true);
          setError("");
          try { await send(); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
        }}>{wait ? "Resend in " + wait + "s" : "Resend code"}</button>}
        {step !== "email" && <button type="button" disabled={busy} onClick={() => {
          setStep("email"); setError("");
        }}>Start again</button>}
      </form>
    </div>
  </>;
}
