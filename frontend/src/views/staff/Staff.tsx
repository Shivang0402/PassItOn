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

const icons: Record<string, string> = {
  listings: "M5 4h14v16H5z M9 9h6 M9 14h4",
  operations: "M3 6h18v15H3z M7 3v6 M17 3v6 M3 11h18 M9 16l2 2 4-4",
  issues: "M3 4h18v14H9l-6 4z M12 8v3 M12 14v.1",
  arrow: "M4 12h16 M14 6l6 6-6 6",
};

function Icon({ name }: { name: string }) {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={icons[name]} />
  </svg>;
}

function QueueCard({ title, slug, rows, error }: {
  title: string; slug: string; rows?: { title: string }[]; error: string;
}) {
  return <Link className="panel queue-card" to={"?tab=" + slug}>
    <span className="queue-title"><Icon name={slug} />{title}<Icon name="arrow" /></span>
    {error ? <span>Unable to load queue</span> : !rows ? <span>Loading…</span> : <>
      <strong>{rows.length}</strong>
      {!rows.length && <span>All caught up</span>}
      {rows.slice(0, 3).map((row, index) =>
        <span className="queue-entry" key={index}>{row.title}</span>)}
    </>}
  </Link>;
}

export default function Staff({ profile }: { profile: Profile }) {
  const [version, setVersion] = useState(0);
  return <Workspace key={version} profile={profile} refresh={() => setVersion(n => n + 1)} />;
}

function Workspace({ profile, refresh }: { profile: Profile; refresh: () => void }) {
  const admin = profile.role === "admin";
  const groups = [
    {
      title: "Workspace",
      links: [
        ["overview", "Overview"],
        ["listings", "Listings"],
        ["issues", "Issues"],
        ["operations", "Desk operations"],
      ],
    },
  ];
  if (admin) {
    groups.push({
      title: "Administration",
      links: [
        ["records", "Student records"],
        ["roles", "Staff roles"],
        ["desks", "Collection desks"],
        ["audit", "Audit history"],
      ],
    });
  }
  const links = groups.flatMap(group => group.links);
  const [params, setParams] = useSearchParams();
  const selected = params.get("tab");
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
  return (
    <div className="staff-layout">
      <aside className="staff-sidebar">
        <nav aria-label="Staff workspace">
          {groups.map(group => (
            <div key={group.title}>
              <h2>{group.title}</h2>
              {group.links.map(([slug, title]) => (
                <Link key={slug} to={"?tab=" + slug} aria-current={slug === tab ? "page" : undefined}>
                  <span>{title}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <select aria-label="Staff section" value={tab} onChange={e => setParams({ tab: e.target.value })}>
          {groups.map(group => (
            <optgroup key={group.title} label={group.title}>
              {group.links.map(([slug, title]) => <option key={slug} value={slug}>{title}</option>)}
            </optgroup>
          ))}
        </select>
      </aside>
      <section className="stack">
        <header className="row between staff-heading">
          <div>
            <small>{profile.college}</small>
            <h1>{tab === "overview" ? "Staff dashboard" : label}</h1>
          </div>
          <button className="secondary" onClick={refresh}>Refresh</button>
        </header>
        {tab === "overview" ? (
          <>
            <Link className="desk-shortcut row between" to="?tab=operations">
              <span><Icon name="operations" />Desk operations</span>
              <span className="button lime">Schedule &amp; check-in <Icon name="arrow" /></span>
            </Link>
            <div className="counts">
              <QueueCard title="Listings to review" slug="listings" rows={listing.data} error={listing.error} />
              <QueueCard title="Open issues" slug="issues" rows={report.data} error={report.error} />
            </div>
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
