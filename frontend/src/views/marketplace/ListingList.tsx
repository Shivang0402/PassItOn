import { Link, useSearchParams } from "react-router-dom";
import { ListingImage } from "../../components/ListingImage";
import { FinishLegacy } from "./LegacyClaims";
import { useState } from "react";
import { useData } from "../../hooks/useData";
import { Empty, Loading, price, Status } from "../../components/Common";
import { ListingForm } from "./ListingForm";
import type { Listing } from "../../types/marketplace";

export function ListingList({ verified }: { verified: boolean }) {
  const { data, error, refresh } = useData<Listing[]>("items/mine");
  const [editing, setEditing] = useState<Listing>();
  const [params] = useSearchParams();
  const [saved, setSaved] = useState(params.has("submitted"));
  if (editing)
    return (
      <ListingForm
        item={editing}
        cancel={() => setEditing(undefined)}
        done={() => {
          setEditing(undefined);
          setSaved(true);
          refresh();
        }}
      />
    );
  return (
    <section className="stack">
      <h1>My listings</h1>
      {saved && (
        <p className="note" role="status">
          Listing submitted. We’ll email you after the review.
        </p>
      )}
      {!data ? (
        <Loading error={error} retry={refresh} />
      ) : !data.length ? (
        <Empty>You haven’t listed anything yet.</Empty>
      ) : (
        data.map((item) => {
          const available = item.status === "available";
          return (
            <article className="line row" key={item._id}>
              <ListingImage className="thumb" alt="" src={item.imageUrl} />
              <div className="grow">
                <h3>
                  {item.title} · {price(item.price)}
                </h3>
                <Status value={available ? item.moderationStatus : item.status} />
                {item.rejectionReason && <p>{item.rejectionReason}</p>}
              </div>
              {verified && available && (
                <button className="secondary" onClick={() => setEditing(item)}>
                  {item.moderationStatus === "rejected" ? "Correct and resubmit" : "Edit"}
                </button>
              )}
              {verified && available && item.moderationStatus === "approved" && (
                <Link className="button" to={"/requests.html?sent=no&item=" + item._id}>
                  View requests
                </Link>
              )}
              {verified && !item.reservationId && item.status === "claimed" && (
                <FinishLegacy item={item} refresh={refresh} />
              )}
              {verified && item.reservationId && (
                <Link className="button" to={"/exchanges.html?id=" + item.reservationId}>
                  View exchange
                </Link>
              )}
            </article>
          );
        })
      )}
    </section>
  );
}
