import { useState } from "react";
import { useData } from "../../hooks/useData";
import { useAction } from "../../hooks/useAction";
import { api } from "../../services/api";
import { Empty, Loading, Status, time } from "../../components/Common";
import type { Desk, Appointment, Handover } from "../../types/exchange";
import { Progress } from "../exchanges/Handover";
import { CreateDesk, Publish } from "./Administration";

type Visit = {
  appointment: Appointment;
  title: string;
  buyer: string;
  seller: string;
  frozen: boolean;
};

function CheckIn({ side, base, refresh }: { side: string; base: string; refresh: () => void }) {
  const { run, busy, error } = useAction();
  const [manual, setManual] = useState(false);
  return (
    <form
      className="stack line"
      onSubmit={(e) => {
        e.preventDefault();
        const value = String(new FormData(e.currentTarget).get("value")).trim();
        void run(async () => {
          await api(
            base + "/check-ins",
            "POST",
            manual ? { side, manualReason: value } : { side, code: value.toLowerCase() },
          );
          refresh();
        });
      }}
    >
      <label>
        {side === "buyer" ? "Buyer" : "Seller"} ·{" "}
        {manual ? "Reason for manual check-in" : "Check-in pass"}
        <input
          key={String(manual)}
          name="value"
          required
          maxLength={manual ? 300 : 32}
          pattern={manual ? undefined : "[0-9a-fA-F]{32}"}
          autoComplete="off"
        />
      </label>
      <div className="row">
        <button disabled={busy}>Check in {side}</button>
        <button type="button" className="secondary" onClick={() => setManual(!manual)}>
          {manual ? "Use pass" : "Verify ID manually"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

function Checkpoint({ id, refresh }: { id: string; refresh: () => void }) {
  const base = "appointments/" + id;
  const current = useData<Handover>(base, 5000);
  const { run, busy, error } = useAction();
  const r = current.data;
  if (!r) return <Loading error={current.error} retry={current.refresh} />;
  const ended = Date.parse(r.endsAt) <= Date.now();
  function finish(action: string) {
    if (
      !confirm(
        action === "close"
          ? "Confirm both participants have completed the handover?"
          : "Record incomplete attendance and release this item?",
      )
    )
      return;
    void run(async () => {
      await api(base + "/" + action, "POST");
      refresh();
    });
  }
  return (
    <section className="panel stack">
      <h2>{r.title}</h2>
      <p>
        {time(r.startsAt)} · {r.buyer} buying from {r.seller}
      </p>
      <Progress record={r} />
      {r.next === "check-in" &&
        !ended &&
        (Date.parse(r.startsAt) > Date.now() ? (
          <p>Check-in opens at the scheduled start.</p>
        ) : (
          <>
            {!r.buyerAt && <CheckIn side="buyer" base={base} refresh={current.refresh} />}
            {!r.sellerAt && <CheckIn side="seller" base={base} refresh={current.refresh} />}
          </>
        ))}
      {r.next === "check-in" && ended && (
        <button className="danger" disabled={busy} onClick={() => finish("no-show")}>
          Record no-show
        </button>
      )}
      {r.next === "close" && (
        <button disabled={busy} onClick={() => finish("close")}>
          Close exchange
        </button>
      )}
      {r.next === "frozen" && <p>Paused for issue review.</p>}
      {(error || current.error) && <p role="alert">{error || current.error}</p>}
    </section>
  );
}

function Visits({ desk }: { desk: Desk }) {
  const { data, error, refresh } = useData<Visit[]>("desks/" + desk._id + "/appointments", 15000);
  const [selection, setSelection] = useState("");
  if (!data) return <Loading error={error} retry={refresh} />;
  if (!data.length) return <Empty>No upcoming or unresolved handovers at this desk.</Empty>;
  const id =
    data.find((v) => v.appointment._id === selection)?.appointment._id || data[0].appointment._id;
  return (
    <div className="split visits">
      <div className="stack">
        {data.map((v) => (
          <button
            key={v.appointment._id}
            className="secondary"
            aria-pressed={id === v.appointment._id}
            onClick={() => setSelection(v.appointment._id)}
          >
            {time(v.appointment.startsAt)} · {v.title}
            {v.frozen && <Status value="frozen" />}
          </button>
        ))}
      </div>
      <Checkpoint id={id} key={id} refresh={refresh} />
    </div>
  );
}

export function Desks({ admin }: { admin: boolean }) {
  const { data, error, refresh } = useData<Desk[]>("desks");
  const [id, setId] = useState("");
  const desk = data?.find((d) => d._id === id) || data?.[0];
  return (
    <section className="stack">
      {admin && <CreateDesk refresh={refresh} />}
      {!data ? (
        <Loading error={error} retry={refresh} />
      ) : !desk ? (
        <Empty>No collection desks yet.</Empty>
      ) : (
        <>
          <label>
            Collection desk
            <select value={desk._id} onChange={(e) => setId(e.target.value)}>
              {data.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          {admin ? <Publish desk={desk} key={desk._id} /> : <Visits desk={desk} key={desk._id} />}
        </>
      )}
    </section>
  );
}
