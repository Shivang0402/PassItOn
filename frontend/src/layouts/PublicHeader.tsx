import { Link } from "react-router-dom";

export function PublicHeader({ about = false }: { about?: boolean }) {
  return (
    <header className="mast">
      <div className="wrap mast-inner">
        <a className="brand" href="/index.html">PassItOn</a>
        <nav className="public-nav" aria-label="Main">
          <a className="nav-item" href="/index.html#how">How it works</a>
          {about ? (
            <Link className="button" to="/login.html">Sign in</Link>
          ) : (
            <Link className="nav-item" to="/about.html">About</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
