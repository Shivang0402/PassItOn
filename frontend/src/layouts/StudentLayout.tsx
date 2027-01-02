import { Notifications } from "../components/Notifications";
import { Link, NavLink } from "react-router-dom";
import type { Profile } from "../types/marketplace";

const destinations = [
  {
    slug: "dashboard",
    label: "Discover",
    icon: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM16 8l-2 6-6 2 2-6Z",
  },
  { slug: "my-listings", label: "My listings", icon: "M4 4h16v7H4zM4 15h16M4 19h11" },
  {
    slug: "requests",
    label: "Requests",
    icon: "M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2ZM8 9h8M8 13h5",
  },
  { slug: "exchanges", label: "Exchanges", icon: "M3 7h17l-4-4m5 14H4l4 4" },
];

function Icon({ path }: { path: string }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

export function StudentLayout({
  profile,
  children,
}: {
  profile: Profile;
  children: React.ReactNode;
}) {
  const initials = profile.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
  return (
    <>
      <header className="mast">
        <div className="wrap mast-inner">
          <Link className="brand" to="/dashboard.html">
            PassItOn
          </Link>
          <nav className="market-nav" aria-label="Marketplace">
            {destinations.map(({ slug, label, icon }) => (
              <NavLink key={slug} className="nav-item" to={"/" + slug + ".html"}>
                <Icon path={icon} />
                <span className="nav-label">{label}</span>
              </NavLink>
            ))}
            <NavLink className="button create-link" to="/list-item.html" aria-label="List an item">
              <Icon path="M12 5v14M5 12h14" />
              <span>List an item</span>
            </NavLink>
          </nav>
          <div className="member-tools">
            {profile.role !== "student" && (
              <NavLink className="nav-item" to="/staff.html" aria-label="Staff workspace">
                <span className="nav-label">
                  Staff<span className="staff-suffix"> workspace</span>
                </span>
              </NavLink>
            )}
            <Notifications key={profile.id} />
            <NavLink
              className="identity"
              to="/account.html"
              aria-label="My account"
              title={profile.name + " · " + profile.college}
            >
              {initials}
            </NavLink>
          </div>
        </div>
      </header>
      <main className="wrap workspace">{children}</main>
    </>
  );
}
