import { Link, useSearchParams } from "react-router-dom";
import { Gallery, Condition, photosOf } from "../../components/Gallery";
import { useState } from "react";
import { Loading, price } from "../../components/Common";
import { useData } from "../../hooks/useData";
import { useAction } from "../../hooks/useAction";
import { Discover, Seller } from "./Discover";
import { api } from "../../services/api";
import type { Listing, Profile } from "../../types/marketplace";

function Detail({ id, profile }: { id: string; profile: Profile }) {
  const [params] = useSearchParams();
  const back = new URLSearchParams(params);
  back.delete("item");
  const browse = "/dashboard.html" + (back.size ? "?" + back : "");
  const { data: item, error, refresh } = useData<Listing>("items/" + id);
  const action = useAction();
  const [offer, setOffer] = useState(false);
  const [sent, setSent] = useState(false);
  if (!item)
    return (
      <div className="stack">
        <Link to={browse}>← Discover</Link>
        <Loading error={error} retry={refresh} />
      </div>
    );
  const mine = profile.id === item.owner;
  function request(amount?: number) {
    const revision = item?.revision ?? 0;
    return action.run(async () => {
      await api("items/" + id + "/requests", "POST", { revision, amount });
      setSent(true);
    });
  }
  return (
    <div className="stack item-detail">
      <Link to={browse}>← Back to marketplace</Link>
      <div className="split">
        <Gallery photos={photosOf(item)} title={item.title} />
        <section className="stack">
          <p className="campus-name">{profile.college}</p>
          <h1>{item.title}</h1>
          <h2 className="money">{price(item.price)}</h2>
          <p className="description">{item.description}</p>
          <Condition item={item} />
          <Seller item={item} mine={mine} />
          {mine ? (
            <Link className="button" to="/my-listings.html">
              Manage listing
            </Link>
          ) : sent ? (
            <div className="note">
              Request sent. <Link to="/requests.html">View requests →</Link>
            </div>
          ) : (
            <>
              <button disabled={action.busy} onClick={() => request()}>
                {item.price ? "Request at " + price(item.price) : "Request this item"}
              </button>
              {!!item.price &&
                (offer ? (
                  <form
                    className="stack"
                    onSubmit={(e) => {
                      e.preventDefault();
                      request(Number(new FormData(e.currentTarget).get("amount")));
                    }}
                  >
                    <label>
                      Your offer (₹)
                      <input
                        name="amount"
                        type="number"
                        min="0.01"
                        step="0.01"
                        autoFocus
                        required
                      />
                    </label>
                    <div className="row">
                      <button disabled={action.busy}>Send offer</button>
                      <button type="button" className="secondary" onClick={() => setOffer(false)}>
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <button className="secondary" onClick={() => setOffer(true)}>
                    Make an offer
                  </button>
                ))}
            </>
          )}
          {action.error && (
            <p role="alert">
              {action.error} <Link to="/requests.html">Check requests</Link>
            </p>
          )}
          <p className="note">
            Meet at a supervised campus desk. Inspect the item first.
            {item.price ? " Pay the seller directly after inspection." : " No payment is needed."}
          </p>
        </section>
      </div>
    </div>
  );
}

export function Dashboard({ profile }: { profile: Profile }) {
  const id = useSearchParams()[0].get("item");
  return id ? (
    <Detail key={id} id={encodeURIComponent(id)} profile={profile} />
  ) : (
    <Discover profile={profile} />
  );
}
