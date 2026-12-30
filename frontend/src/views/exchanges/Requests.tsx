import { Link, useSearchParams } from "react-router-dom";
import { Exchange } from "./Exchange";
import { useState } from "react";
import { Empty, Loading, Status, price, time } from "../../components/Common";
import { useAction } from "../../hooks/useAction";
import { useData } from "../../hooks/useData";
import { api } from "../../services/api";
import type { Thread, Trade } from "../../types/exchange";

function Negotiation({ trade, thread, refresh }: { trade: Trade; thread: Thread; refresh: () => void }) {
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
    <article className="line stack">
      <div className="row between">
        <div className="grow">
          <h3>
            {thread.title || "Earlier listing"} · {price(last.amount)}
          </h3>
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
            {o.author === trade.buyer ? trade.buyerName : "Seller"} · {price(o.amount)} · {time(o.at)}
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
  const params = useSearchParams()[0];
  const [received, setReceived] = useState(params.get("sent") === "no");
  const [filter, setFilter] = useState(params.get("item"));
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
  const id = params.get("id");
  if (exchanges && id) {
    const entry = rows.find(({ trade }) => trade._id === id);
    return entry ? (
      <Exchange key={id} {...entry} refresh={refresh} />
    ) : (
      <Empty>
        Exchange unavailable. <Link to="/exchanges.html">Return to exchanges</Link>
      </Empty>
    );
  }
  return (
    <section className="stack">
      <div className="row between">
        <h1>{exchanges ? "Exchanges" : "Requests"}</h1>
        <button className="secondary" onClick={refresh}>
          Refresh
        </button>
      </div>
      {!exchanges && (
        <div className="row">
          <div className="tabs">
            <button
              aria-pressed={!received}
              onClick={() => {
                setReceived(false);
                setFilter(null);
              }}
            >
              Sent
            </button>
            <button aria-pressed={received} onClick={() => setReceived(true)}>
              Received
            </button>
          </div>
          {filter && (
            <button className="link" onClick={() => setFilter(null)}>
              Show all listings
            </button>
          )}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {!rows.length && (
        <Empty>{exchanges ? "Your accepted requests will appear here." : "No requests here yet."}</Empty>
      )}
      {rows.map(({ trade, thread }) =>
        exchanges ? (
          <article key={trade._id} className="line row">
            <div className="grow">
              <h3>
                {thread.title || "Earlier listing"} · {thread.seller ? "Selling" : "Buying"}
              </h3>
              <Status
                value={
                  trade.frozen
                    ? "frozen"
                    : trade.state === "accepted"
                      ? trade.appointmentId
                        ? "Booked"
                        : "Scheduling"
                      : trade.state
                }
              />
              {trade.expiresAt && <p>Book by {time(trade.expiresAt)}</p>}
            </div>
            <Link className="button" to={"/exchanges.html?id=" + trade._id}>
              {trade.state === "completed" ? "View receipt" : "View details"}
            </Link>
          </article>
        ) : (
          <Negotiation key={trade._id} thread={thread} trade={trade} refresh={refresh} />
        ),
      )}
    </section>
  );
}
