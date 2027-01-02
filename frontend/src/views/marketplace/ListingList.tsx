import { Link, useSearchParams } from "react-router-dom";
import { ListingImage } from "../../components/ListingImage";
import { FinishLegacy } from "./LegacyClaims";
import { useState } from "react";
import { useData } from "../../hooks/useData";
import { Empty, Loading, PageHeading, price, Status } from "../../components/Common";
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
    <section className="stack measure">
      <PageHeading title="My listings">
        <Link className="button secondary" to="/list-item.html">
          List an item
        </Link>
      </PageHeading>
      {saved && (
        <p className="note" role="status">
          Listing submitted. We’ll email you after the review.
        </p>
      )}
      {!data ? (
        <Loading error={error} retry={refresh} />
      ) : !data.length ? (
        <Empty>
          You haven’t listed anything yet.
          <Link to="/list-item.html">Create your first listing</Link>
        </Empty>
      ) : (
        <div className="data-list inventory">
          <div className="inventory-row inventory-labels" aria-hidden="true">
            <span>Listing</span>
            <span>Price</span>
            <span>Status</span>
            <span>Actions</span>
          </div>
          {data.map((item) => {
            const available = item.status === "available";
            return (
              <article className="inventory-row" key={item._id}>
                <div className="row">
                  <ListingImage className="thumb" alt="" src={item.imageUrl} />
                  <div className="grow">
                    <h2>{item.title}</h2>
                    {item.rejectionReason && <p>{item.rejectionReason}</p>}
                  </div>
                </div>
                <strong>{price(item.price)}</strong>
                <Status
                  value={
                    available
                      ? item.moderationStatus === "approved"
                        ? "available"
                        : item.moderationStatus
                      : item.status
                  }
                />
                <div className="inventory-actions">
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
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
