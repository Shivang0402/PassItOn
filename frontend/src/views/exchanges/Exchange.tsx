import { Link, useNavigate } from "react-router-dom";
import { useAction } from "../../hooks/useAction";
import { useData } from "../../hooks/useData";
import { Loading, price, time, Status } from "../../components/Common";
import type { Schedule, Thread, Trade } from "../../types/exchange";
import { api } from "../../services/api";
import { Handover } from "./Handover";
import { Booking } from "./Booking";

type Issue = {
  issueId: string;
  description?: string;
  openedAt: string;
  outcome?: string;
  resolution?: string;
};

export function Exchange({
  thread,
  trade,
  refresh,
}: {
  thread: Thread;
  trade: Trade;
  refresh: () => void;
}) {
  const navigate = useNavigate();
  const active = trade.state === "accepted";
  const base = "exchanges/" + trade._id;
  const schedule = useData<Schedule>(active ? base + "/appointments" : "", 10000);
  const issues = useData<Issue[]>(base + "/issues", active ? 15000 : 0);
  const action = useAction();
  const booked = schedule.data?.appointment;
  const frozen = schedule.data?.frozen ?? trade.frozen ?? false;
  const canSchedule =
    active && schedule.data && !frozen && (!booked || Date.parse(booked.startsAt) > Date.now());
  function reload() {
    refresh();
    schedule.refresh();
    issues.refresh();
  }
  return (
    <section className="stack">
      <Link to="/exchanges.html">← All exchanges</Link>
      <div className="row between">
        <h1>{thread.title || "Earlier listing"}</h1>
        <button className="secondary" onClick={reload}>
          Refresh
        </button>
      </div>
      <div className="split">
        <section className="stack">
          <div className="note stack">
            <strong>
              {thread.seller ? "You’re selling" : "You’re buying"} ·{" "}
              {price(trade.offers[trade.offers.length - 1].amount)}
            </strong>
            <Status value={frozen ? "frozen" : trade.state} />
            {schedule.data?.scheduleBy && <p>Book by {time(schedule.data.scheduleBy)}</p>}
          </div>
          {frozen && (
            <p className="note">
              An issue is under review. Pause payment and handover until staff resolve it.
            </p>
          )}
          {issues.data?.map((i) => (
            <article className="line stack" key={i.issueId}>
              <strong>Issue · {time(i.openedAt)}</strong>
              <p>{i.description}</p>
              <p>{i.resolution || "Awaiting a staff decision."}</p>
            </article>
          ))}
          {issues.error && <p role="alert">{issues.error}</p>}
          {active && !frozen && (
            <details className="line">
              <summary>Report a problem</summary>
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const description = new FormData(e.currentTarget).get("description");
                  void action.run(async () => {
                    await api(base + "/issues", "POST", { description });
                    reload();
                  });
                }}
              >
                <label>
                  What happened?
                  <textarea required name="description" maxLength={1000} />
                </label>
                <small>This pauses the exchange. Leave out bank and contact details.</small>
                <button disabled={action.busy}>Submit report</button>
              </form>
            </details>
          )}
          {canSchedule && (
            <button
              className="danger"
              disabled={action.busy}
              onClick={() => {
                if (confirm("Cancel the reservation and release the item and desk slot?"))
                  void action.run(async () => {
                    await api("items/" + thread.itemId + "/requests/" + trade._id, "PUT", {
                      action: "cancel",
                      version: trade.version,
                    });
                    navigate("/exchanges.html");
                  });
              }}
            >
              Cancel reservation
            </button>
          )}
          {action.error && <p role="alert">{action.error}</p>}
        </section>
        <section className="stack">
          {active && !schedule.data && <Loading error={schedule.error} retry={reload} />}
          {!frozen && (booked || trade.state === "completed") && (
            <Handover
              key={booked?._id || trade.appointmentId}
              id={booked?._id || trade.appointmentId!}
              seller={thread.seller}
              complete={!active}
              onDecline={reload}
            />
          )}
          {canSchedule && schedule.data && (
            <Booking
              key={(booked?._id || "") + schedule.data.slotIds.join()}
              base={base}
              seller={thread.seller}
              schedule={schedule.data}
              refresh={reload}
            />
          )}
        </section>
      </div>
    </section>
  );
}
