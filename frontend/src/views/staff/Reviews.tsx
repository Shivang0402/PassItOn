import { Gallery, Condition, photosOf } from "../../components/Gallery";
import { useState } from "react";
import { Empty, price, time } from "../../components/Common";
import { useAction } from "../../hooks/useAction";
import { api } from "../../services/api";
import type { Listing } from "../../types/marketplace";

export type Report = {
  itemId: string;
  title: string;
  canCancel: boolean;
  issue: { _id: string; description: string; openedAt: string; exchangeId: string };
};

export function Reviews({ rows, refresh }: { rows: (Listing | Report)[]; refresh: () => void }) {
  const [query, setQuery] = useState("");
  const action = useAction();
  const filtered = rows.filter((r) => r.title.toLowerCase().includes(query.toLowerCase()));
  function decide(row: Listing | Report, outcome: string, form: HTMLFormElement) {
    const reason = new FormData(form).get("reason");
    void action.run(async () => {
      if ("issue" in row) {
        if (
          outcome === "cancel" &&
          !confirm("Cancel the exchange and hide the listing pending review?")
        )
          return;
        await api("staff/issues/" + row.issue._id + "/resolve", "PUT", {
          outcome,
          resolution: reason,
        });
      } else {
        const path = "listings/" + row._id + "/review";
        await api("staff/" + path, "PUT", {
          action: outcome,
          reason,
          revision: row.revision ?? 0,
        });
      }
      refresh();
    });
  }
  return (
    <section className="stack review-queue">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search this queue"
        aria-label="Search this queue"
      />
      {action.error && <p role="alert">{action.error}</p>}
      {!filtered.length && <Empty>{query ? "No matches." : "Nothing waiting for review."}</Empty>}
      {filtered.map((row) => {
        const report = "issue" in row;
        return (
          <details className="line" key={report ? row.issue._id : row._id}>
            <summary>
              {row.title + (report ? " · " + time(row.issue.openedAt) : " · " + price(row.price))}
            </summary>
            <div className="stack">
              {report ? (
                <>
                  <p>{row.issue.description}</p>
                  <small>Exchange {row.issue.exchangeId}</small>
                </>
              ) : (
                <div className="row">
                  <div className="review-gallery">
                    <Gallery photos={photosOf(row)} title={row.title} />
                  </div>
                  <div className="grow">
                    <p>{row.description}</p>
                    <Condition item={row} />
                    <small>
                      {row.ownerName} · Listing ID {row._id}
                    </small>
                  </div>
                </div>
              )}
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const outcome = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement)
                    ?.value;
                  if (outcome) decide(row, outcome, e.currentTarget);
                }}
              >
                <label>
                  {report ? "Decision visible to both participants" : "Reason if rejecting"}
                  <textarea name="reason" maxLength={500} rows={2} required />
                </label>
                {report ? (
                  <div className="row">
                    <button value="resume" disabled={action.busy}>
                      Resume exchange
                    </button>
                    {row.canCancel && (
                      <button value="cancel" className="danger" disabled={action.busy}>
                        Cancel exchange
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="row">
                    <button value="approve" formNoValidate disabled={action.busy}>
                      Approve
                    </button>
                    <button value="reject" className="danger" disabled={action.busy}>
                      Reject
                    </button>
                  </div>
                )}
              </form>
            </div>
          </details>
        );
      })}
    </section>
  );
}
