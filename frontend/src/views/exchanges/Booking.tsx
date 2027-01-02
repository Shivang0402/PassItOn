import { useState } from "react";
import { Empty, Loading, time } from "../../components/Common";
import { useAction } from "../../hooks/useAction";
import { useData } from "../../hooks/useData";
import { api } from "../../services/api";
import type { Desk, Schedule, Slot } from "../../types/exchange";

function Times({ desk, seller, schedule }: { desk: Desk; seller: boolean; schedule: Schedule }) {
  const { data, error, refresh } = useData<Slot[]>("desks/" + desk._id + "/slots");
  if (!data) return <Loading error={error} retry={refresh} />;
  const choices = data.filter((s) => seller || schedule.slotIds.includes(s._id));
  if (!choices.length) return null;
  return (
    <fieldset className="stack line">
      <legend>
        {desk.name} · {desk.location}
      </legend>
      {choices.map((s) => (
        <label key={s._id} className="slot">
          <input
            name="slot"
            value={s._id}
            type={seller ? "checkbox" : "radio"}
            disabled={!s.remaining || (!seller && s._id === schedule.appointment?.slotId)}
            defaultChecked={seller && schedule.slotIds.includes(s._id)}
          />
          <span>
            {time(s.startsAt)} –{" "}
            {new Date(s.endsAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}{" "}
            · {s.remaining ? s.remaining + " left" : "Full"}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function Booking({
  base,
  seller,
  schedule,
  refresh,
}: {
  base: string;
  seller: boolean;
  schedule: Schedule;
  refresh: () => void;
}) {
  const { data: desks, error, refresh: retry } = useData<Desk[]>("desks");
  const action = useAction();
  const [saved, setSaved] = useState(false);
  if (!desks) return <Loading error={error} retry={retry} />;
  if (!desks.length) return <Empty>No collection desks yet. Check with college staff.</Empty>;
  if (!seller && !schedule.slotIds.length)
    return <p className="note">Waiting for the seller to suggest times.</p>;
  return (
    <form
      className="stack panel"
      onChange={() => setSaved(false)}
      onSubmit={(e) => {
        e.preventDefault();
        const slotIds = new FormData(e.currentTarget).getAll("slot");
        void action.run(async () => {
          if (!slotIds.length || slotIds.length > 20)
            throw new Error(seller ? "Select 1 to 20 open slots." : "Choose an open slot.");
          if (seller) await api(base + "/availability", "PUT", { slotIds });
          else
            await api(base + "/appointments", "POST", {
              slotId: slotIds[0],
              previousId: schedule.appointment?._id,
            });
          setSaved(true);
          refresh();
        });
      }}
    >
      <h2>{seller ? "When can you hand over?" : "Pick your slot"}</h2>
      <p>
        {seller
          ? "Select up to 20 options. Saving replaces your previous suggestions."
          : "Select one time suggested by the seller."}{" "}
        Times shown in {Intl.DateTimeFormat().resolvedOptions().timeZone}.
      </p>
      <div className="stack slots">
        {desks.map((d) => (
          <Times key={d._id} desk={d} seller={seller} schedule={schedule} />
        ))}
      </div>
      {saved && (
        <p role="status" className="note">
          {seller ? "Availability saved. The buyer can now book." : "Booking saved."}
        </p>
      )}
      {action.error && <p role="alert">{action.error}</p>}
      <button disabled={action.busy}>
        {" "}
        {seller ? "Save availability" : schedule.appointment ? "Reschedule" : "Confirm appointment"}
      </button>
    </form>
  );
}
