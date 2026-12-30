import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { StudentRecords } from "./StudentRecords";
import type { Listing, Profile } from "../../types/marketplace";
import { useData } from "../../hooks/useData";
import { Loading } from "../../components/Common";
import { Desks } from "./DeskOperations";
import { History, Roles } from "./Administration";
import { Reviews, type Report } from "./Reviews";
import "../../styles/staff.css";

export default function Staff({ profile }: { profile: Profile }) {
  const [version, setVersion] = useState(0);
  return <Workspace key={version} profile={profile} refresh={() => setVersion(n => n + 1)} />;
}

function Workspace({ profile, refresh }: { profile: Profile; refresh: () => void }) {
  const admin = profile.role === "admin";
  const links = [
    ["overview", "Overview"],
    ["listings", "Listings"],
    ["operations", "Desk operations"],
    ["issues", "Issues"],
  ];
  if (admin)
    links.push(
      ["records", "Student Records"],
      ["roles", "Staff roles"],
      ["desks", "Collection desks"],
      ["audit", "Audit history"],
    );
  const selected = useSearchParams()[0].get("tab");
  const [tab, label] = links.find(([slug]) => slug === selected) || links[0];
  const page = { size: 50, cursor: "after" as const, key: "_id" };
  const listing = useData<Listing[]>(
    ["overview", "listings"].includes(tab) ? "staff/listings/pending" : "",
    0,
    page,
  );
  const report = useData<Report[]>(["overview", "issues"].includes(tab) ? "staff/issues" : "", 0, {
    ...page,
    key: "itemId",
  });
  const queue = tab === "issues" ? report : listing;
  function count(title: string, key: string, data?: unknown[], error?: string) {
    return (
      <Link className="panel stack" to={"?tab=" + key}>
        <span>{title}</span>
        <strong>{error ? "Unavailable" : (data?.length ?? "…")}</strong>
      </Link>
    );
  }
  return (
    <div className="staff-layout">
      <aside className="stack">
        <strong>Staff workspace</strong>
        <nav aria-label="Staff workspace">
          {links.map(([slug, title]) => (
            <Link className="nav-item" key={slug} to={"?tab=" + slug} aria-current={slug === tab ? "page" : undefined}>
              <span className="nav-label">{title}</span>
            </Link>
          ))}
        </nav>
      </aside>
      <section className="stack">
        <div className="row between">
          <h1>{tab === "overview" ? profile.college : label}</h1>
          <button className="secondary" onClick={refresh}>
            Refresh
          </button>
        </div>
        {tab === "overview" ? (
          <>
            <div className="counts">
              {count("Listings to review", "listings", listing.data, listing.error)}
              {count("Open issues", "issues", report.data, report.error)}
              {admin && <Link className="panel stack" to="?tab=records">Student Records →</Link>}
            </div>
            <Link className="line" to="?tab=operations">
              Open desk schedule and check in participants →
            </Link>
          </>
        ) : tab === "operations" || tab === "desks" ? (
          <Desks admin={tab === "desks"} />
        ) : tab === "records" ? (
          <StudentRecords />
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
