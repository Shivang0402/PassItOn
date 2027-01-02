import { useState } from "react";
import { Loading, price, time } from "../../components/Common";
import { useData } from "../../hooks/useData";
import { useAction } from "../../hooks/useAction";
import type { Desk, Handover as Record } from "../../types/exchange";
import { api } from "../../services/api";

const steps = [
  ["check-in", "Both check in"],
  ["inspection", "Buyer inspects the item"],
  ["payment", "Seller confirms payment"],
  ["possession", "Buyer confirms possession"],
  ["close", "Staff close the handover"],
];

export function Progress({ record: r }: { record: Record }) {
  const times = [
    r.buyerAt && r.sellerAt ? (r.buyerAt > r.sellerAt ? r.buyerAt : r.sellerAt) : undefined,
    r.inspectedAt,
    r.paymentAcknowledgedAt,
    r.possessionConfirmedAt,
    r.completedAt,
  ];
  return (
    <ol className="timeline">
      {steps.map(([key, label], i) =>
        key === "payment" && !r.agreedPrice ? null : (
          <li
            key={key}
            className={times[i] ? "done" : ""}
            aria-current={key === r.next ? "step" : undefined}
          >
            <span>
              {label}
              {times[i] && <small>{time(times[i])}</small>}
            </span>
          </li>
        ),
      )}
    </ol>
  );
}

export function Handover({
  id,
  seller,
  complete,
  onDecline,
}: {
  id: string;
  seller: boolean;
  complete: boolean;
  onDecline: () => void;
}) {
  const base = "appointments/" + id;
  const { data: r, error, refresh } = useData<Record>(base, complete ? 0 : 5000);
  const { data: desks } = useData<Desk[]>("desks");
  const { run, busy, error: failure } = useAction();
  const [pass, setPass] = useState<{ code: string; expiresAt: string }>();
  const [copied, setCopied] = useState(false);
  if (!r) return <Loading error={error} retry={refresh} />;
  const desk = desks?.find((d) => d._id === r.deskId);
  function act(step: string, body?: object) {
    void run(async () => {
      if (step === "pass") {
        setPass(await api<{ code: string; expiresAt: string }>(base + "/pass", "POST"));
        setCopied(false);
      } else await api(base + "/" + step, "POST", body);
      if (step === "inspection" && body && "accepted" in body && !body.accepted) onDecline();
      else refresh();
    });
  }
  const checked = seller ? r.sellerAt : r.buyerAt;
  const during = Date.now() >= Date.parse(r.startsAt) && Date.now() < Date.parse(r.endsAt);
  return (
    <article className="panel stack">
      <h2>{r.completedAt ? "Handover complete" : time(r.startsAt)}</h2>
      <p>
        {desk && desk.name + " · " + desk.location}
        <br />
        Reference {r.reference}
      </p>
      {r.next === "check-in" &&
        (checked ? (
          <p className="note">Checked in. Waiting for the other participant.</p>
        ) : during ? (
          <>
            {pass && Date.parse(pass.expiresAt) > Date.now() && (
              <div className="stack pass">
                <p>Show only to desk staff · {seller ? "Seller" : "Buyer"}</p>
                <code>{pass.code}</code>
                <p>Valid until {time(pass.expiresAt)}</p>
                <button
                  className="lime"
                  onClick={() =>
                    run(async () => {
                      await navigator.clipboard.writeText(pass.code);
                      setCopied(true);
                    })
                  }
                >
                  {copied ? "Copied" : "Copy pass"}
                </button>
              </div>
            )}
            <button disabled={busy} onClick={() => act("pass")}>
              {pass ? "Replace pass" : "Generate check-in pass"}
            </button>
            <small>A new code replaces the old one. Staff can also verify your ID in person.</small>
          </>
        ) : (
          <p className="note">
            Bring your college ID. Check-in is only available during your slot.
          </p>
        ))}
      {r.next === "inspection" &&
        (!seller ? (
          <>
            <p>
              Check the item before accepting.{" "}
              {r.agreedPrice > 0 && "After accepting, pay the seller directly."}
            </p>
            <button disabled={busy} onClick={() => act("inspection", { accepted: true })}>
              Accept item
            </button>
            <details>
              <summary>Decline item</summary>
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  act("inspection", {
                    accepted: false,
                    reason: new FormData(e.currentTarget).get("reason"),
                  });
                }}
              >
                <label>
                  Why are you declining?
                  <textarea required name="reason" maxLength={300} />
                </label>
                <button className="danger" disabled={busy}>
                  Decline and stop exchange
                </button>
              </form>
            </details>
          </>
        ) : (
          <p>Waiting for the buyer to inspect the item.</p>
        ))}
      {r.next === "payment" &&
        (seller ? (
          <button
            disabled={busy}
            onClick={() => {
              if (
                confirm("Have you independently verified receipt of " + price(r.agreedPrice) + "?")
              )
                act("payment");
            }}
          >
            I received {price(r.agreedPrice)}
          </button>
        ) : (
          <p className="note">
            Pay {price(r.agreedPrice)} directly to the seller. Wait for them to confirm receipt.
          </p>
        ))}
      {r.next === "possession" &&
        (seller ? (
          <p>Give the item to the buyer for confirmation.</p>
        ) : (
          <button
            disabled={busy}
            onClick={() => {
              if (confirm("Is the item in your possession?")) act("possession");
            }}
          >
            I have the item
          </button>
        ))}
      {r.next === "close" && <p>Waiting for staff to close the exchange.</p>}
      {r.next === "frozen" && <p>Paused for review.</p>}
      <Progress record={r} />
      {(failure || error) && <p role="alert">{failure || error}</p>}
    </article>
  );
}
