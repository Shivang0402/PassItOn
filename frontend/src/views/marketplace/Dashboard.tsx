import { Link, useSearchParams } from "react-router-dom";
import { ListingImage } from "../../components/ListingImage";
import { useState } from "react";
import { Empty, Loading, price } from "../../components/Common";
import { useData } from "../../hooks/useData";
import { useAction } from "../../hooks/useAction";
import { useMarketplace } from "../../hooks/useMarketplace";
import { api } from "../../services/api";
import type { Listing, Profile } from "../../types/marketplace";

function Detail({ id, profile }: { id: string; profile: Profile }) {
  const { data: item, error, refresh } = useData<Listing>("items/" + id);
  const action = useAction();
  const [offer, setOffer] = useState(false);
  const [sent, setSent] = useState(false);
  if (!item)
    return (
      <div className="stack">
        <Link to="/dashboard.html">← Discover</Link>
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
    <div className="stack">
      <Link to="/dashboard.html">← Back to marketplace</Link>
      <div className="split">
        <ListingImage className="product" alt={item.title} src={item.imageUrl} />
        <section className="stack">
          <h1>{item.title}</h1>
          <h2 className="money">{price(item.price)}</h2>
          <p className="description">{item.description}</p>
          <small>
            Listed by {item.ownerName} · {profile.college}
          </small>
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
                      <input name="amount" type="number" min="0.01" step="0.01" autoFocus required />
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

function Discover() {
  const { query, search, items, busy, message, more, loadMore, retry } = useMarketplace();
  return (
    <section className="stack">
      <h1>Find something on campus.</h1>
      <label className="search">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="7" />
          <path d="m15 15 6 6" />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
          maxLength={100}
          aria-label="Search listings"
          placeholder="Search by item, description or seller"
        />
      </label>
      {message && <Loading error={message} retry={retry} />}
      <div className="products" aria-busy={busy}>
        {items.map((item) => (
          <Link key={item._id} to={"/dashboard.html?item=" + item._id} className="card">
            <ListingImage src={item.imageUrl} alt={item.title} />
            <h3>{item.title}</h3>
            <strong className={item.price ? "money" : "badge free"}>{price(item.price)}</strong>
            <small>
              {item.ownerName}
              {item.createdAt &&
                " · " +
                  new Date(item.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                  })}
            </small>
          </Link>
        ))}
        {busy && Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton" />)}
      </div>
      {!busy && !message && !items.length && (
        <Empty>
          {query ? (
            "No matches. Try a different search."
          ) : (
            <>
              No listings yet. <Link to="/list-item.html">List the first item</Link>
            </>
          )}
        </Empty>
      )}
      {!busy && more && (
        <button className="secondary center" onClick={loadMore}>
          Load more
        </button>
      )}
    </section>
  );
}

export function Dashboard({ profile }: { profile: Profile }) {
  const id = useSearchParams()[0].get("item");
  return id ? <Detail id={encodeURIComponent(id)} profile={profile} /> : <Discover />;
}
