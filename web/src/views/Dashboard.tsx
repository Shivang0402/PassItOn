import type { Profile } from "../types/marketplace";
import { useMarketplace } from "../hooks/useMarketplace";

export function Dashboard({ profile }: { profile: Profile }) {
  const { query, search, items, message, busy, reserving, reserve, more, loadMore } = useMarketplace();
  return <>
    <header className="topbar">
      <div><h1>Hello, {profile.name}</h1><p>{profile.college}</p></div>
      <div className="search-wrapper">
        <i className="fa-solid fa-magnifying-glass search-icon" />
        <input type="search" id="searchInput" placeholder="Search items..." aria-label="Search items"
          maxLength={100} value={query} onChange={e => search(e.target.value)} />
      </div>
    </header>
    <section className="section">
      <div className="section-header"><h2>Available items</h2></div>
      <p role="status">{message}</p>
      <div className="item-grid">
        {items.map(item => {
          const mine = item.owner === profile.id;
          let buttonText = "Reserve";
          if (mine) buttonText = "Your listing";
          if (reserving === item._id) buttonText = "Reserving...";
          return <article className="passiton-card" key={item._id}>
            <div className="passiton-photo"><img src={item.imageUrl} alt={item.title} /></div>
            <div className="passiton-info">
              <h3 className="passiton-item">{item.title}</h3>
              <p className="passiton-description">{item.description}</p>
              <div className="passiton-price-button">
                <span className="passiton-price">{item.price ? "\u20b9" + item.price : "Free"}</span>
                <button disabled={mine || !!reserving || busy} onClick={() => reserve(item._id)}>
                  {buttonText}
                </button>
              </div>
            </div>
          </article>;
        })}
      </div>
      {busy && <p>Loading items...</p>}
      {!busy && more &&
        <button className="auth-btn" disabled={!!reserving} onClick={loadMore}>Load more</button>}
      {!busy && !more && !items.length && <p className="empty-state">No available items found.</p>}
    </section>
  </>;
}

