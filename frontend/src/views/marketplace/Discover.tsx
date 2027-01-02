import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Loading, price } from "../../components/Common";
import { ListingImage } from "../../components/ListingImage";
import { useMarketplace, type Summary } from "../../hooks/useMarketplace";
import type { Profile } from "../../types/marketplace";

const icons = {
  campus: "M2 9 12 3l10 6H2Zm3 3v6m5-6v6m4-6v6m5-6v6M2 21h20",
  clear: "M6 6l12 12M6 18 18 6",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  list: "M3 5h3v3H3zM10 6.5h11M3 11h3v3H3zM10 12.5h11M3 17h3v3H3zM10 18.5h11",
  sort: "M7 4v16m-4-4 4 4 4-4M17 20V4m-4 4 4-4 4 4",
  arrow: "M5 19 19 5M6 5h13v13",
};

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}

function Search({ query, submit }: { query: string; submit: (text: string) => void }) {
  const [text, setText] = useState(query);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => setText(query), [query]);
  useEffect(() => {
    const next = text.trim();
    if (next === query) return;
    const timer = window.setTimeout(() => submit(next), 300);
    return () => clearTimeout(timer);
  }, [text, query, submit]);

  function clear() {
    setText("");
    submit("");
    field.current?.focus();
  }
  return (
    <form
      className="catalog-search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        submit(text.trim());
        if (!text.trim()) field.current?.focus();
      }}
    >
      <label className="search-icon" htmlFor="catalog-query">
        <svg
          aria-hidden="true"
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        >
          <circle cx="8.5" cy="8.5" r="6.25" />
          <path d="M13 13l4.5 4.5" />
        </svg>
      </label>
      <input
        id="catalog-query"
        ref={field}
        type="search"
        value={text}
        maxLength={100}
        aria-label="Search item titles and descriptions"
        placeholder="Search items"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") clear();
        }}
      />
      {text && (
        <button type="button" className="clear-search" aria-label="Clear search" onClick={clear}>
          <Icon name="clear" />
        </button>
      )}
      <button type="submit" className="submit-search">
        Search
      </button>
    </form>
  );
}

export function Seller({ item, mine }: { item: Summary; mine: boolean }) {
  const date = item.createdAt ? new Date(item.createdAt) : null;
  const name = mine ? "You" : item.ownerName;
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("");
  return (
    <span className="seller-line">
      <span className="seller-mark" aria-hidden="true">
        {initials}
      </span>
      <span className="seller-name" title={name}>
        {name}
      </span>
      {date && (
        <time dateTime={item.createdAt} title={date.toLocaleString("en-IN")}>
          {date.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
          })}
        </time>
      )}
    </span>
  );
}

function ProductCard({ item, mine, to }: { item: Summary; mine: boolean; to: string }) {
  return (
    <Link className="listing-card" to={to}>
      <div className="listing-photo">
        <ListingImage src={item.imageUrl} alt="" />
        {item.imageUrls && item.imageUrls.length > 1 && (
          <span className="photo-count">{item.imageUrls.length} photos</span>
        )}
        <span className="open-item">
          <Icon name="arrow" />
        </span>
      </div>
      <div className="listing-copy">
        <div className="listing-heading">
          <h2>{item.title}</h2>
          <strong className={item.price ? "asking-price" : "gift-price"}>
            {price(item.price)}
          </strong>
        </div>
        <p>
          {item.condition && <strong>{item.condition} &middot; </strong>}
          {item.description}
        </p>
        <Seller item={item} mine={mine} />
      </div>
    </Link>
  );
}

const filters = [
  ["all", "All items"],
  ["free", "Free"],
  ["paid", "For sale"],
] as const;

export function Discover({ profile }: { profile: Profile }) {
  const { query, kind, sort, layout, page, pages, data, error, refresh, change, reset, itemLink } =
    useMarketplace();
  const filtered = query || kind !== "all" || page > 1;
  return (
    <section className="catalog">
      <div className="catalog-header">
        <div>
          <p className="campus-name">
            <Icon name="campus" />
            {profile.college}
          </p>
          <h1>Campus marketplace</h1>
        </div>
        <Search query={query} submit={(value) => change("q", value)} />
      </div>
      <div className="catalog-tools">
        <div className="price-tabs" role="group" aria-label="Price filter">
          {filters.map(([value, label]) => (
            <button key={value} aria-pressed={kind === value} onClick={() => change("kind", value)}>
              {label}
              <span>{data?.counts[value] ?? "–"}</span>
            </button>
          ))}
        </div>
        <div className="catalog-options">
          <label className="catalog-sort">
            <Icon name="sort" />
            <select
              aria-label="Sort listings"
              value={sort}
              onChange={(e) => change("sort", e.target.value)}
            >
              <option value="newest">Newest first</option>
              <option value="low">Price: low to high</option>
              <option value="high">Price: high to low</option>
            </select>
          </label>
          <div className="view-switch" role="group" aria-label="Listing layout">
            {(["grid", "list"] as const).map((view) => (
              <button
                key={view}
                aria-label={view === "grid" ? "Grid view" : "List view"}
                aria-pressed={layout === view}
                onClick={() => change("view", view)}
              >
                <Icon name={view} />
              </button>
            ))}
          </div>
        </div>
      </div>
      {query && (
        <p className="match-summary" role="status">
          {data
            ? data.counts[kind] + (data.counts[kind] === 1 ? " result" : " results")
            : "Searching"}{" "}
          for <strong>“{query}”</strong>
        </p>
      )}
      {error ? (
        <Loading error={error} retry={refresh} />
      ) : data && !data.items.length ? (
        <div className="catalog-empty">
          <h2>{filtered ? "No items match these filters" : "No listings yet"}</h2>
          {filtered ? (
            <button className="secondary" onClick={reset}>
              Show all items
            </button>
          ) : (
            <Link className="button" to="/list-item.html">
              List the first item
            </Link>
          )}
        </div>
      ) : (
        <div className={"catalog-results " + layout} aria-busy={!data}>
          {data
            ? data.items.map((item) => (
                <ProductCard
                  key={item._id}
                  item={item}
                  mine={profile.id === item.owner}
                  to={itemLink(item._id)}
                />
              ))
            : Array.from({ length: 4 }, (_, i) => <div key={i} className="listing-placeholder" />)}
        </div>
      )}
      {pages > 1 && page <= pages && (
        <nav className="catalog-pages" aria-label="Listing pages">
          <button
            className="secondary"
            disabled={page === 1}
            onClick={() => change("page", String(page - 1))}
          >
            Previous
          </button>
          <span>
            Page {page} of {pages}
          </span>
          <button
            className="secondary"
            disabled={page === pages}
            onClick={() => change("page", String(page + 1))}
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
