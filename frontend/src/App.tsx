import { lazy, Suspense } from "react";
import { Loading } from "./components/Common";
import { useData } from "./hooks/useData";
import { StudentLayout } from "./layouts/StudentLayout";
import type { Profile } from "./types/marketplace";
import { Auth } from "./views/auth/Auth";
import { Verification } from "./views/auth/Verification";
import { About } from "./views/About";
import { Dashboard } from "./views/marketplace/Dashboard";
import { Account } from "./views/Account";

import { Requests } from "./views/exchanges/Requests";

const Staff = lazy(() => import("./views/staff/Staff"));
const page = location.pathname.split("/").pop()?.split(".")[0] || "login";

function Member() {
  const { data: profile, error, refresh } = useData<Profile>("auth/me");
  if (!profile)
    return (
      <main className="wrap workspace">
        <Loading error={error} retry={refresh} />
      </main>
    );
  const verified = profile.verificationStatus === "verified";
  function view(user: Profile) {
    if (!verified && page !== "account" && page !== "my-listings")
      return <Verification profile={user} />;
    if (page === "staff")
      return user.role === "student" ? <p>Staff access required.</p> : <Staff profile={user} />;
    if (page === "dashboard") return <Dashboard profile={user} />;
    if (page === "requests" || page === "exchanges")
      return <Requests exchanges={page === "exchanges"} />;
    return <Account page={page} profile={user} onProfile={refresh} />;
  }
  return (
    <StudentLayout page={page} profile={profile}>
      <Suspense fallback={<p>Loading…</p>}>{view(profile)}</Suspense>
    </StudentLayout>
  );
}

export function App() {
  if (page === "about") return <About />;
  if (page === "login" || page === "register") return <Auth />;
  return <Member />;
}
