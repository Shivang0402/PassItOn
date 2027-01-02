import { Link } from "react-router-dom";

export function PublicHeader({ showSignIn = false }: { showSignIn?: boolean }) {
  return (
    <header className="mast">
      <div className="wrap mast-inner">
        <a className="brand" href="/index.html">
          PassItOn
        </a>
        <nav className="public-nav" aria-label="Main">
          <a className="nav-item" href="/index.html#how">
            <span className="nav-label">How it works</span>
          </a>
          {showSignIn ? (
            <Link className="button" to="/login.html">
              Sign in
            </Link>
          ) : (
            <Link className="nav-item" to="/about.html">
              <span className="nav-label">About</span>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
