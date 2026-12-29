import type { Listing, Profile } from "../../types/marketplace";
import { useData } from "../../hooks/useData";
import { Loading } from "../../components/Common";
import { Desks } from "./DeskOperations";
import { History, Roles } from "./Administration";
import { Reviews, type Member, type Report } from "./Reviews";
import "../../styles/staff.css";

export default function Staff({ profile }: { profile: Profile }) {
  const admin = profile.role === "admin";
  const links = [
    ["overview", "Overview"],
    ["listings", "Listings"],
    ["operations", "Desk operations"],
    ["issues", "Issues"],
  ];
  if (admin)
    links.push(
      ["members", "Student verification"],
      ["roles", "Staff roles"],
      ["desks", "Collection desks"],
      ["audit", "Audit history"],
    );
  const selected = new URLSearchParams(location.search).get("tab");
  const [tab, label] = links.find(([slug]) => slug === selected) || links[0];
  const page = { size: 50, cursor: "after" as const, key: "_id" };
  const listing = useData<Listing[]>(
    ["overview", "listings"].includes(tab) ? "staff/listings/pending" : "",
    0,
    page,
  );
  const member = useData<Member[]>(
    admin && ["overview", "members"].includes(tab) ? "staff/members/pending" : "",
    0,
    page,
  );
  const report = useData<Report[]>(["overview", "issues"].includes(tab) ? "staff/issues" : "", 0, {
    ...page,
    key: "itemId",
  });
  const queue = tab === "members" ? member : tab === "issues" ? report : listing;
  function count(title: string, key: string, data?: unknown[], error?: string) {
    return (
      <a className="panel stack" href={"?tab=" + key}>
        <span>{title}</span>
        <strong>{error ? "Unavailable" : (data?.length ?? "…")}</strong>
      </a>
    );
  }
  return (
    <div className="staff-layout">
      <aside className="stack">
        <strong>Staff workspace</strong>
        <nav>
          {links.map(([slug, title]) => (
            <a key={slug} href={"?tab=" + slug} aria-current={slug === tab ? "page" : undefined}>
              {title}
            </a>
          ))}
        </nav>
        <a href="dashboard.html">← Marketplace</a>
      </aside>
      <section className="stack">
        <div className="row between">
          <h1>{tab === "overview" ? profile.college : label}</h1>
          <button className="secondary" onClick={() => location.reload()}>
            Refresh
          </button>
        </div>
        {tab === "overview" ? (
          <>
            <div className="counts">
              {count("Listings to review", "listings", listing.data, listing.error)}
              {count("Open issues", "issues", report.data, report.error)}
              {admin && count("Awaiting verification", "members", member.data, member.error)}
            </div>
            <a className="line" href="?tab=operations">
              Open desk schedule and check in participants →
            </a>
          </>
        ) : tab === "operations" || tab === "desks" ? (
          <Desks admin={tab === "desks"} />
        ) : tab === "roles" ? (
          <Roles />
        ) : tab === "audit" ? (
          <History />
        ) : queue.data ? (
          <Reviews rows={queue.data} refresh={queue.refresh} />
        ) : (
          <Loading error={queue.error} retry={queue.refresh} />
        )}
      </section>
    </div>
  );
}
