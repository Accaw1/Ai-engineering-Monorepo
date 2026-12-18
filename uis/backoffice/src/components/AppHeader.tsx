import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/AuthContext";
import { isStaff } from "@/services/staff-session";

export function AppHeader() {
  const { state, signOut } = useAuth();
  const navigate = useNavigate();
  const user = state.user;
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
          {user && isStaff(user) && <>
            <NavLink end to="/" className="nav-item">Incident analysis</NavLink>
            <NavLink to="/incidents" className="nav-item">Incident manager</NavLink>
            <NavLink to="/suppliers" className="nav-item">Suppliers</NavLink>
            <NavLink to="/backoffice/inventory/products" className="nav-item">Inventory</NavLink>
            <NavLink to="/talent" className="nav-item">Talent pipeline</NavLink>
            <Link
              to="/candidates/new"
              className="rounded-md bg-flame px-3 py-2 font-semibold text-white hover:bg-flame-dark"
            >
              + Register candidate
            </Link>
          </>}
          {user ? <>
            <NavLink to="/account/profile" className="nav-item">Your profile</NavLink>
            <button className="rounded-md border border-line px-3 py-2 font-semibold" onClick={() => {
              signOut();
              navigate("/login", { replace: true });
            }}>Sign out</button>
          </> : state.status === "ready" && <>
            <NavLink to="/login" className="nav-item">Sign in</NavLink>
            <NavLink to="/register" className="nav-item">Create an account</NavLink>
          </>}
        </nav>
      </div>
    </header>
  );
}
