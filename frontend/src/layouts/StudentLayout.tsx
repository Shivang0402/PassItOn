import { Link } from "react-router-dom";
import type { Profile } from "../types/marketplace";

const links = [
  ["dashboard", "Discover"],
  ["my-listings", "My listings"],
  ["requests", "Requests"],
  ["exchanges", "Exchanges"],
];
export function StudentLayout({
  profile,
  page,
  children,
}: {
  profile: Profile;
  page: string;
  children: React.ReactNode;
}) {
  const verified = profile.verificationStatus === "verified";
  const initials = profile.name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
  function link([slug, label]: string[]) {
    return (
      <Link key={slug} aria-current={page === slug ? "page" : undefined} to={"/" + slug + ".html"}>
        {label}
      </Link>
    );
  }
  return (
    <>
      <header className="mast">
        <div className="wrap row between">
          <Link className="brand" to="/dashboard.html">
            PassItOn
          </Link>
          {verified && <nav className="desktop row">{links.map(link)}</nav>}
          <div className="row">
            {verified && profile.role !== "student" && (
              <Link className="staff-link" to="/staff.html">
                Staff workspace
              </Link>
            )}
            {verified && (
              <Link className="button desktop" to="/list-item.html">
                ＋ List an item
              </Link>
            )}
            <Link className="identity" to="/account.html" aria-label="My account">
              <b>{initials}</b>
              <span>{profile.college}</span>
            </Link>
          </div>
        </div>
      </header>
      <main className="wrap workspace">{children}</main>
      {verified && (
        <nav className="bottom">
          {link(links[0])}
          {link(links[2])}
          <Link className="plus" aria-label="List an item" to="/list-item.html">
            +
          </Link>
          {link(links[3])}
          {link(["account", "Account"])}
        </nav>
      )}
    </>
  );
}
