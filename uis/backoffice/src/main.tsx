import { useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Link, Route, Routes, useLocation, useParams } from "react-router-dom";
import { IncidentPage } from "@/components/IncidentPage";
import { SupplierPage } from "@/components/SupplierPage";
import { AppHeader } from "@/components/AppHeader";
import { CandidateDetailView } from "@/components/candidate-detail/CandidateDetailView";
import { CandidateForm } from "@/components/candidate-form/CandidateForm";
import { EditCandidateView } from "@/components/candidate-form/EditCandidateView";
import { CandidateListView } from "@/components/candidates/CandidateListView";
import { ToastProvider } from "@/components/ToastProvider";
import { CandidateProvider } from "@/hooks/CandidateContext";
import { ACTIVE_SEARCH } from "@/lib/company";
import { setSessionEndedHandler, staffClient } from "@/services/staff-session";
import "./globals.css";
import "../styles.css";

interface StaffUser {
  email: string;
  role: string;
}

function CandidateRoute({ edit }: { edit: boolean }) {
  const { id } = useParams();
  if (!id) return <p role="alert">Candidate ID is missing.</p>;
  return (
    <CandidateProvider key={`${id}:${edit}`} candidateId={id}>
      {edit ? <EditCandidateView /> : <CandidateDetailView />}
    </CandidateProvider>
  );
}

function BackofficeApp() {
  const { pathname } = useLocation();
  const [user, setUser] = useState<StaffUser | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const page = pathname === "/" ? "Incident Analysis" : pathname === "/suppliers" ? "Suppliers" : "Talent Pipeline";
    document.title = `${page} | Brasaland Backoffice`;
  }, [pathname]);

  useEffect(() => {
    setSessionEndedHandler((reason) => {
      setUser(null);
      setMessage(reason);
    });
    return () => {
      setSessionEndedHandler(() => {});
      staffClient.signOut();
    };
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setMessage("");
    setBusy(true);
    try {
      const result: StaffUser = await staffClient.signIn(String(data.get("email")), String(data.get("password")));
      form.reset();
      setUser(result);
    } catch (error) {
      const password = form.elements.namedItem("password");
      if (password instanceof HTMLInputElement) password.value = "";
      setMessage(error instanceof Error ? error.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper font-sans text-ink">
      <AppHeader />
      {user ? (
        <ToastProvider>
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 pt-4 text-sm sm:px-6">
            <span>Signed in as {user.email} ({user.role})</span>
            <button type="button" className="rounded-md border border-line bg-white px-3 py-2" onClick={() => {
              staffClient.signOut();
              setUser(null);
              setMessage("Signed out.");
            }}>Sign out</button>
          </div>
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
            <Routes>
              <Route path="/" element={<IncidentPage />} />
              <Route path="/suppliers" element={<SupplierPage />} />
              <Route path="/talent" element={<div className="space-y-6"><section>
                <p className="text-xs font-semibold uppercase tracking-widest text-flame">Active search</p>
                <h1 className="mt-1 font-display text-3xl sm:text-4xl">{ACTIVE_SEARCH.position} candidates</h1>
                <p className="mt-2 max-w-3xl text-sm text-muted">
                  {ACTIVE_SEARCH.location}. Profile: {ACTIVE_SEARCH.profile.toLowerCase()}. Select a candidate to update their status or stage and log interview notes.
                </p>
              </section><CandidateListView /></div>} />
              <Route path="/candidates/new" element={<div className="mx-auto max-w-3xl space-y-6">
                <Link to="/talent" className="text-sm font-medium text-muted hover:text-flame">← Back to candidates</Link>
                <h1 className="font-display text-3xl">Register a candidate</h1>
                <CandidateForm mode="create" />
              </div>} />
              <Route path="/candidates/:id" element={<CandidateRoute edit={false} />} />
              <Route path="/candidates/:id/edit" element={<CandidateRoute edit />} />
              <Route path="*" element={<p>Page not found. <Link to="/">Back to incidents</Link></p>} />
            </Routes>
          </main>
        </ToastProvider>
      ) : (
        <main className="mx-auto w-full max-w-xl flex-1 px-4 py-12">
          <h1 className="font-display text-3xl">Staff sign in</h1>
          <p className="mt-2 text-muted">Sign in with a manager or administrator account.</p>
          <form onSubmit={signIn} className="mt-6 space-y-4 rounded-lg border border-line bg-white p-6">
            <label className="block text-sm font-semibold">Email
              <input name="email" type="email" autoComplete="username" required className="mt-1 block w-full rounded-md border border-line p-2" />
            </label>
            <label className="block text-sm font-semibold">Password
              <input name="password" type="password" autoComplete="current-password" required className="mt-1 block w-full rounded-md border border-line p-2" />
            </label>
            <p role="status" aria-live="polite" className="text-sm text-flame-dark">{message}</p>
            <button disabled={busy} className="rounded-md bg-flame px-4 py-2 font-semibold text-white disabled:opacity-60">
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </main>
      )}
      <footer className="border-t border-line py-4 text-center text-xs text-muted">
        Brasaland Digital · Internal use — staff and customer data is confidential.
      </footer>
    </div>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("Backoffice app root is missing.");
const reactRoot = createRoot(root);
if (!window.location.hash && window.location.pathname.endsWith("/suppliers.html")) window.location.hash = "/suppliers";
if (!window.location.hash && window.location.pathname.endsWith("/talent.html")) window.location.hash = "/talent";
reactRoot.render(<HashRouter><BackofficeApp /></HashRouter>);
if (import.meta.hot) import.meta.hot.dispose(() => reactRoot.unmount());
