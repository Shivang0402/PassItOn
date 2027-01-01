import { PublicHeader } from "./layouts/PublicHeader";
import { lazy, Suspense, useLayoutEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Buffering, Loading } from "./components/Common";
import { useData } from "./hooks/useData";
import { StudentLayout } from "./layouts/StudentLayout";
import type { Profile } from "./types/marketplace";
import { Auth } from "./views/auth/Auth";
import { About } from "./views/About";
import { Dashboard } from "./views/marketplace/Dashboard";
import { Account } from "./views/Account";
import { Requests } from "./views/exchanges/Requests";

const Staff = lazy(() => import("./views/staff/Staff"));

function Member() {
  const { pathname, search } = useLocation();
  const { data: profile, error, refresh } = useData<Profile>("auth/me", 300000);
  if (!profile && pathname === "/about.html") {
    return (
      <>
        <PublicHeader about />
        <main className="wrap workspace"><About /></main>
      </>
    );
  }
  if (!profile && !error) return <Buffering screen />;
  if (!profile)
    return (
      <main className="wrap workspace">
        <Loading error={error} retry={refresh} />
      </main>
    );

  return (
    <StudentLayout profile={profile}>
      <Suspense fallback={<Buffering />}>
        <Routes key={["/dashboard.html", "/staff.html", "/requests.html", "/exchanges.html"].includes(pathname) ? pathname : pathname + search}>
          <Route path="about.html" element={<About />} />
          <Route path="dashboard.html" element={<Dashboard profile={profile} />} />
          <Route path="requests.html" element={<Requests />} />
          <Route path="exchanges.html" element={<Requests exchanges />} />
          <Route path="staff.html" element={
            profile.role === "student" ? <p>Staff access required.</p> : <Staff profile={profile} />
          } />
          {["account", "list-item", "my-listings"].map(slug => (
            <Route key={slug} path={slug + ".html"}
              element={<Account page={slug} profile={profile} onProfile={refresh} />} />
          ))}
        </Routes>
      </Suspense>
    </StudentLayout>
  );
}

function Pages() {
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  const scrollKey = pathname === "/dashboard.html" ? [params.get("item"), params.get("page")].join("/") : search;
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname, scrollKey]);
  const login = (
    <>
      <PublicHeader />
      <Auth />
    </>
  );
  return (
    <Routes>
      <Route path="login.html" element={login} />
      <Route path="register.html" element={login} />
      <Route path="*" element={<Member />} />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter basename="/pages">
      <Pages />
    </BrowserRouter>
  );
}
