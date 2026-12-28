export function About() {
  return <>
    <header className="topbar">
      <div>
        <h1>About PassItOn</h1>
        <p>
          Learn how the platform works and why PassItOn is the smarter way
          to share and claim items.
        </p>
      </div>
      <div className="topbar-actions">
        <button className="icon-btn" aria-label="Notifications">
          <i className="fa-solid fa-bell"></i>
        </button>
      </div>
    </header>

    <section className="section">
      <div className="section-header">
        <h2>Our mission</h2>
      </div>
      <p>
        PassItOn is a community-driven platform designed to help people
        share, swap, and find useful items without the hassle of traditional
        buying and selling. We make it easy to list items you no longer need
        and connect them with people who can benefit from them.
      </p>
    </section>

    <section className="section">
      <div className="section-header">
        <h2>How it works</h2>
      </div>
      <p>
        List items with a photo, description, and price. Other users can
        reserve available items, and once an item is claimed, the owner can
        mark it as received to complete the exchange. Everything is handled
        through a simple, clean web interface.
      </p>
    </section>

    <section className="section">
      <div className="section-header">
        <h2>Why PassItOn?</h2>
      </div>
      <p>
        We believe in creating a friendly environment for sharing and
        reusing items. PassItOn reduces waste, saves money, and helps people
        get useful products from within their community.
      </p>
    </section>
  </>;
}
