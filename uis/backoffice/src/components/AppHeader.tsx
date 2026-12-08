import { Link, NavLink } from "react-router-dom";

export function AppHeader() {
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link to="/" className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-10 place-items-center rounded-full bg-flame font-display text-xl text-white"
          >
            B
          </span>
          <span className="leading-tight">
            <span className="block font-display text-lg">Brasaland Backoffice</span>
            <span className="block text-xs text-muted">
              Operations · Procurement · People & Culture
            </span>
          </span>
        </Link>
        <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-2 text-sm">
          <NavLink end to="/" className="nav-item">Incidents</NavLink>
          <NavLink to="/suppliers" className="nav-item">Suppliers</NavLink>
          <NavLink to="/talent" className="nav-item">Talent pipeline</NavLink>
          <Link
            to="/candidates/new"
            className="rounded-md bg-flame px-3 py-2 font-semibold text-white hover:bg-flame-dark"
          >
            + Register candidate
          </Link>
        </nav>
      </div>
    </header>
  );
}
