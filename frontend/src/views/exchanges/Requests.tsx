import { Link, useSearchParams } from "react-router-dom";
import { Exchange } from "./Exchange";
import { ListingImage } from "../../components/ListingImage";
import { useEffect, useRef, useState } from "react";
import { Empty, Loading, PageHeading, Status, price, time } from "../../components/Common";
import { useAction } from "../../hooks/useAction";
import { useData } from "../../hooks/useData";
import { api } from "../../services/api";
import type { Thread, Trade } from "../../types/exchange";

function Negotiation({
  trade,
  thread,
  refresh,
}: {
  trade: Trade;
  thread: Thread;
  refresh: () => void;
}) {
  const { busy, error, run } = useAction();
  const [amount, setAmount] = useState("");
  const last = trade.offers[trade.offers.length - 1];
  const canRespond = thread.seller === (last.author === trade.buyer);
  const active = trade.state === "open";
  const exchange = trade.state === "accepted" || trade.state === "completed";
  function act(action: string) {
    if (
      action === "accept" &&
      !confirm("Reserve this item at the agreed terms (" + price(last.amount) + ")?")
    )
      return;
    if ((action === "decline" || action === "withdraw") && !confirm("End this request?")) return;
    void run(async () => {
      await api("items/" + thread.itemId + "/requests/" + trade._id, "PUT", {
        action,
        version: trade.version,
        amount: action === "counter" ? Number(amount) : undefined,
      });
      setAmount("");
      refresh();
    });
  }
  return (
    <article className="stack">
      <div className="row between">
        <div className="grow">
          <h2>
            {thread.title || "Earlier listing"} · {price(last.amount)}
          </h2>
          <small>
            {thread.seller ? "From " + trade.buyerName : "Sent by you"} · {time(last.at)}
          </small>
        </div>
        <Status
          value={
            trade.frozen
              ? "frozen"
              : active
                ? canRespond
                  ? "Your turn"
                  : "Awaiting response"
                : trade.state
          }
        />
        {exchange && (
          <Link className="button" to={"/exchanges.html?id=" + trade._id}>
            View exchange
          </Link>
        )}
      </div>
      <details open={active && canRespond}>
        <summary>Offer history</summary>
        {trade.offers.map((o, i) => (
          <p key={i}>
            {o.author === trade.buyer ? trade.buyerName : "Seller"} · {price(o.amount)} ·{" "}
            {time(o.at)}
          </p>
        ))}
      </details>
      {active && canRespond && (
        <div className="row">
          <button disabled={busy} onClick={() => act("accept")}>
            Accept {last.amount ? price(last.amount) : "request"}
          </button>
          {last.amount > 0 && trade.version < 5 && (
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                act("counter");
              }}
            >
              <input
                className="amount"
                required
                type="number"
                aria-label="Counteroffer in rupees"
                placeholder="₹ Counteroffer"
                min=".01"
                step=".01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <button disabled={busy} className="secondary">
                Counter
              </button>
            </form>
          )}
        </div>
      )}
      {(active || trade.state === "standby") && (
        <button
          className="link"
          disabled={busy}
          onClick={() => act(thread.seller ? "decline" : "withdraw")}
        >
          {thread.seller ? "Decline" : "Withdraw"} request
        </button>
      )}
      {error && (
        <p role="alert">
          {error}{" "}
          <button className="link" onClick={refresh}>
            Refresh
          </button>
        </p>
      )}
    </article>
  );
}

export function Requests({ exchanges = false }: { exchanges?: boolean }) {
  const [params] = useSearchParams();
  const received = params.get("sent") === "no";
  const filter = params.get("item");
  const id = params.get("id");
  const detail = useRef<HTMLDivElement>(null);
  const title = exchanges ? "Exchanges" : "Requests";
  useEffect(() => {
    if (id && matchMedia("(max-width: 800px)").matches) detail.current?.focus();
  }, [id]);
  const { data, error, refresh } = useData<Thread[]>("items/requests", 30000, {
    size: 25,
    key: "itemId",
    cursor: "before",
  });
  if (!data) return <Loading error={error} retry={refresh} />;
  const rows = data
    .flatMap((thread) => thread.requests.map((trade) => ({ thread, trade })))
    .filter(({ thread, trade }) =>
      exchanges
        ? Boolean(trade.acceptedAt)
        : thread.seller === received && (!filter || thread.itemId === filter),
    );
  const selected = id
    ? rows.find((row) => row.trade._id === id)
    : (rows.find(({ trade, thread }) =>
        exchanges
          ? trade.state === "accepted"
          : trade.state === "open" &&
            thread.seller === (trade.offers.at(-1)?.author === trade.buyer),
      ) ??
      rows.find(({ trade }) => trade.state === "open") ??
      rows[0]);
  const list = new URLSearchParams(params);
  list.delete("id");
  const base = exchanges ? "/exchanges.html" : "/requests.html";
  const back = base + (list.size ? "?" + list : "");
  return (
    <section className="measure stack">
      <PageHeading title={title}>
        {!exchanges && (
          <nav className="direction" aria-label="Request direction">
            <Link aria-current={!received ? "page" : undefined} to={base}>
              Sent
            </Link>
            <Link aria-current={received ? "page" : undefined} to={base + "?sent=no"}>
              Received
            </Link>
          </nav>
        )}
        <button className="link" onClick={refresh}>
          Refresh
        </button>
      </PageHeading>
      {filter && !exchanges && (
        <Link to={base + (received ? "?sent=no" : "")}>Show all listings</Link>
      )}
      {error && <p role="alert">{error}</p>}
      {id && !selected ? (
        <Empty>
          {exchanges ? "Exchange" : "Request"} unavailable.<Link to={back}>Back to list</Link>
        </Empty>
      ) : !selected ? (
        <Empty>
          {exchanges
            ? "Accepted requests will appear here."
            : received
              ? "No incoming requests yet."
              : "You haven’t sent any requests yet."}
          <Link
            to={exchanges ? "/requests.html" : received ? "/my-listings.html" : "/dashboard.html"}
          >
            {exchanges ? "View requests" : received ? "My listings" : "Discover listings"}
          </Link>
        </Empty>
      ) : (
        <div className={"master-detail" + (id ? " has-selection" : "")}>
          <nav className="master-list data-list" aria-label={title}>
            {rows.map(({ thread, trade }) => {
              const last = trade.offers[trade.offers.length - 1];
              const query = new URLSearchParams(list);
              query.set("id", trade._id);
              const state = trade.frozen
                ? "Frozen"
                : trade.state === "accepted"
                  ? trade.appointmentId
                    ? "Booked"
                    : "Scheduling"
                  : trade.state === "open"
                    ? thread.seller === (last.author === trade.buyer)
                      ? "Your turn"
                      : "Awaiting response"
                    : trade.state;
              return (
                <Link
                  key={trade._id}
                  to={base + "?" + query}
                  aria-current={selected.trade._id === trade._id ? "page" : undefined}
                >
                  <ListingImage className="thumb" src={thread.imageUrl ?? ""} />
                  <span className="master-copy">
                    <strong>{thread.title || "Earlier listing"}</strong>
                    <small>
                      {thread.seller ? trade.buyerName : exchanges ? "Buying" : "Sent"} ·{" "}
                      {price(last.amount)}
                    </small>
                    <small>
                      {state} · {time((exchanges && trade.acceptedAt) || last.at)}
                    </small>
                  </span>
                </Link>
              );
            })}
          </nav>
          <div className="detail-pane stack" ref={detail} tabIndex={-1}>
            <Link className="return-list" to={back}>
              ← All {title.toLowerCase()}
            </Link>
            {exchanges ? (
              <Exchange key={selected.trade._id} {...selected} refresh={refresh} />
            ) : (
              <Negotiation key={selected.trade._id} {...selected} refresh={refresh} />
            )}
          </div>
        </div>
      )}
    </section>
  );
}
