import { SlotDate } from "./SlotDate";
import { useState } from "react";
import { Empty, Loading, Status, time } from "../../components/Common";
import { useData } from "../../hooks/useData";
import { useAction } from "../../hooks/useAction";
import { api } from "../../services/api";
import type { Desk, Slot } from "../../types/exchange";

export function Roles() {
  const { data, error, refresh } = useData<{ _id: string; name: string; role: string }[]>("staff");
  const action = useAction();
  function assign(id: string, role: string) {
    if (!confirm("Change this member’s role to " + role + "?")) return;
    void action.run(async () => {
      await api("staff/members/" + id + "/role", "PUT", { role });
      refresh();
    });
  }
  return (
    <section className="stack staff-roles">
      <form
        className="panel role-form"
        onSubmit={(e) => {
          e.preventDefault();
          assign(String(new FormData(e.currentTarget).get("member")), "moderator");
        }}
      >
        <label>
          Verified student’s member ID
          <input
            required
            pattern="[a-fA-F0-9]{24}"
            name="member"
            placeholder="24-character ID from their profile"
          />
        </label>
        <button disabled={action.busy}>Assign moderator</button>
      </form>
      {action.error && <p role="alert">{action.error}</p>}
      {!data ? (
        <Loading error={error} retry={refresh} />
      ) : (
        data.map((user) => (
          <article key={user._id} className="line row">
            <h3 className="grow">{user.name}</h3>
            <Status value={user.role} />
            {user.role === "moderator" && (
              <button
                className="danger"
                disabled={action.busy}
                onClick={() => assign(user._id, "student")}
              >
                Remove moderator
              </button>
            )}
          </article>
        ))
      )}
    </section>
  );
}

export function History() {
  const [path, setPath] = useState("");
  const { data, error, refresh } =
    useData<{ action: string; actor: string; at: string; reason?: string }[]>(path);
  return (
    <section className="stack">
      <form
        className="line audit-filter"
        onSubmit={(e) => {
          e.preventDefault();
          const values = new FormData(e.currentTarget);
          setPath("staff/" + values.get("kind") + "/" + values.get("id") + "/history");
          refresh();
        }}
      >
        <label>
          Record type
          <select name="kind">
            <option value="members">Member</option>
            <option value="listings">Listing</option>
          </select>
        </label>
        <label>
          Record ID
          <input name="id" required pattern="[a-fA-F0-9]{24}" />
        </label>
        <button>Show history</button>
      </form>
      {path &&
        (!data ? (
          <Loading error={error} retry={refresh} />
        ) : data.length ? (
          [...data].reverse().map((event, i) => (
            <article className="line" key={i}>
              <strong>
                {event.action} · {time(event.at)}
              </strong>
              <p>{event.reason}</p>
              <small>By {event.actor}</small>
            </article>
          ))
        ) : (
          <Empty>No recorded events.</Empty>
        ))}
    </section>
  );
}

export function CreateDesk({ refresh }: { refresh: () => void }) {
  const { run, busy, error } = useAction();
  return (
    <details className="line">
      <summary>Add a collection desk</summary>
      <form
        className="desk-form"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          void run(async () => {
            const weekdays = data.getAll("day").map(Number);
            if (!weekdays.length) throw new Error("Choose at least one day.");
            await api("desks", "POST", { ...Object.fromEntries(data), weekdays });
            form.reset();
            form.closest("details")?.removeAttribute("open");
            refresh();
          });
        }}
      >
        <label>
          Desk name
          <input required name="name" maxLength={80} />
        </label>
        <label>
          Location
          <input required name="location" maxLength={200} />
        </label>
        <label>
          Time zone
          <input name="timeZone" required defaultValue="Asia/Kolkata" />
        </label>
        <div className="weekdays">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, i) => (
            <label key={day}>
              {day}
              <input type="checkbox" name="day" value={i + 1} defaultChecked={i < 5} />
            </label>
          ))}
        </div>
        <div className="row">
          <label>
            Opens
            <input required type="time" name="opensAt" defaultValue="09:00" />
          </label>
          <label>
            Closes
            <input required type="time" name="closesAt" defaultValue="17:00" />
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy}>Create desk</button>
      </form>
    </details>
  );
}

export function Publish({ desk }: { desk: Desk }) {
  const { data, error, refresh } = useData<Slot[]>("desks/" + desk._id + "/slots");
  const action = useAction();
  return (
    <section className="stack">
      <p>
        {desk.location} · {desk.opensAt}–{desk.closesAt} ({desk.timeZone})
      </p>
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void action.run(async () => {
            const instant = (name: string) =>
              new Date(f.get("day") + "T" + f.get(name)).toISOString();
            await api("desks/" + desk._id + "/slots", "POST", {
              startsAt: instant("start"),
              endsAt: instant("end"),
              capacity: Number(f.get("capacity")),
            });
            refresh();
          });
        }}
      >
        <small>
          Enter times in your device time zone ({Intl.DateTimeFormat().resolvedOptions().timeZone}).
        </small>
        <div className="slot-fields">
          <SlotDate />
          <label>
            From
            <input type="time" name="start" required />
          </label>
          <label>
            To
            <input type="time" name="end" required />
          </label>
          <label>
            Capacity
            <input type="number" min={1} max={100} defaultValue={1} name="capacity" required />
          </label>
        </div>
        {action.error && <p role="alert">{action.error}</p>}
        <button disabled={action.busy}>Publish slot</button>
      </form>
      <h2>Upcoming slots</h2>
      {!data ? (
        <Loading error={error} retry={refresh} />
      ) : !data.length ? (
        <Empty>No slots published yet.</Empty>
      ) : (
        data.map((slot) => (
          <p className="line slot-summary" key={slot._id}>
            <span>
              {time(slot.startsAt)} – {time(slot.endsAt)}
            </span>
            <strong>
              {slot.remaining} of {slot.capacity} left
            </strong>
          </p>
        ))
      )}
    </section>
  );
}
