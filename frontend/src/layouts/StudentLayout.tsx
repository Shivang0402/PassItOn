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
      <a key={slug} aria-current={page === slug ? "page" : undefined} href={slug + ".html"}>
        {label}
      </a>
    );
  }
  return (
    <>
      <header className="mast">
        <div className="wrap row between">
          <a className="brand" href="dashboard.html">
            PassItOn
          </a>
          {verified && <nav className="desktop row">{links.map(link)}</nav>}
          <div className="row">
            {verified && profile.role !== "student" && (
              <a className="staff-link" href="staff.html">
                Staff workspace
              </a>
            )}
            {verified && (
              <a className="button desktop" href="list-item.html">
                ＋ List an item
              </a>
            )}
            <a className="identity" href="account.html" aria-label="My account">
              <b>{initials}</b>
              <span>{profile.college}</span>
            </a>
          </div>
        </div>
      </header>
      <main className="wrap workspace">{children}</main>
      {verified && (
        <nav className="bottom">
          {link(links[0])}
          {link(links[2])}
          <a className="plus" aria-label="List an item" href="list-item.html">
            +
          </a>
          {link(links[3])}
          {link(["account", "Account"])}
        </nav>
      )}
    </>
  );
}
