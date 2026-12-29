import { useData } from "../../hooks/useData";
import { useAction } from "../../hooks/useAction";
import type { Listing } from "../../types/marketplace";
import { api } from "../../services/api";

// Direct claims predate scheduling. They have no exchange or appointment ID.
export function LegacyClaims() {
  const { data } = useData<Listing[]>("items/claimed");
  const legacy = data?.filter((item) => !item.reservationId);
  if (!legacy?.length) return null;
  return (
    <details>
      <summary>Earlier claims</summary>
      {legacy.map((item) => (
        <p key={item._id}>
          {item.title} · {item.status}
        </p>
      ))}
    </details>
  );
}

export function FinishLegacy({ item, refresh }: { item: Listing; refresh: () => void }) {
  const { busy, error, run } = useAction();
  return (
    <div className="stack">
      <button
        className="secondary"
        disabled={busy}
        onClick={() => {
          if (confirm("Has the claimant received this item?"))
            void run(async () => {
              await api("items/" + item._id, "PUT", { status: "received" });
              refresh();
            });
        }}
      >
        Mark received
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
