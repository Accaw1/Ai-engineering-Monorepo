import { Component, useEffect, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation, useParams } from "react-router-dom";
import { LoginPage, ProfilePage, RegisterPage } from "@/components/AccountViews";
import { ForgotPasswordPage, PasswordPage } from "@/components/PasswordViews";
import { ErrorState, LoadingState } from "@/components/StateViews";
import { AuthProvider, useAuth } from "@/hooks/AuthContext";
import { IncidentPage } from "@/components/IncidentPage";
import { IncidentManagerPage } from "@/components/IncidentManagerPage";
import { SupplierPage } from "@/components/SupplierPage";
import { AppHeader } from "@/components/AppHeader";
import { CandidateDetailView } from "@/components/candidate-detail/CandidateDetailView";
import { CandidateForm } from "@/components/candidate-form/CandidateForm";
import { EditCandidateView } from "@/components/candidate-form/EditCandidateView";
import { CandidateListView } from "@/components/candidates/CandidateListView";
import { IngredientListPage, InboundOrderPage, OutboundOrderPage, IngredientOrdersPage } from "@/components/inventory/InventoryPages";
import { ToastProvider } from "@/components/ToastProvider";
import { CandidateProvider } from "@/hooks/CandidateContext";
import { ACTIVE_SEARCH } from "@/lib/company";
import { isStaff } from "@/services/staff-session";
import "./globals.css";
import "../styles.css";

class RenderBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return <main className="mx-auto max-w-xl p-8" role="alert">
        <h1 className="font-display text-3xl">We couldn't display this page</h1>
        <p className="mt-4">Please try again, or return to the backoffice home page.</p>
        <div className="mt-4 flex gap-4">
          <button type="button" className="secondary-button" onClick={() => window.location.reload()}>Try again</button>
          <a className="underline" href="/">Back to home</a>
        </div>
      </main>;
    }
    return this.props.children;
  }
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

function RequireSession({ staffOnly = false }: { staffOnly?: boolean }) {
  const { state } = useAuth();
  if (!state.user) return <Navigate to="/login" replace />;
  if (staffOnly && !isStaff(state.user)) return <Navigate to="/account/profile" replace />;
  return <Outlet />;
}

function BackofficeApp() {
  const { pathname } = useLocation();
  const { state, restore, signOut } = useAuth();
  useEffect(() => {
    const titles: Record<string, string> = {
      "/": "Incident Analysis", "/incidents": "Incident Manager", "/suppliers": "Suppliers", "/talent": "Talent Pipeline",
      "/login": "Sign in", "/register": "Create an account", "/account/profile": "Your profile",
      "/forgot-password": "Forgot password", "/reset-password": "Reset password", "/account/change-password": "Change password",
      "/backoffice/inventory/products": "Ingredient stock", "/backoffice/inventory/orders/inbound": "Log delivery",
      "/backoffice/inventory/orders/outbound": "Log consumption or waste", "/backoffice/inventory/orders": "Ingredient order history",
    };
    document.title = `${titles[pathname] || "Backoffice"} | Brasaland Backoffice`;
  }, [pathname]);
  return (
    <div className="flex min-h-screen flex-col bg-paper font-sans text-ink">
      <AppHeader />
      <ToastProvider>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
          {state.status === "loading" ? <LoadingState label="Checking your session…" />
            : state.status === "error" ? <ErrorState title="We couldn't verify your session" message={state.error}
              onRetry={() => void restore()}><button className="secondary-button" onClick={() => signOut()}>Clear session</button></ErrorState>
            : <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<PasswordPage key="reset" mode="reset" />} />
              <Route element={<RequireSession />}>
                <Route path="/account/profile" element={<ProfilePage />} />
                <Route path="/account/change-password" element={<PasswordPage key="change" mode="change" />} />
                <Route element={<RequireSession staffOnly />}>
                  <Route path="/" element={<IncidentPage />} />
                  <Route path="/suppliers" element={<SupplierPage />} />
                  <Route path="/incidents" element={<IncidentManagerPage />} />
                  <Route path="/backoffice/inventory" element={<Navigate to="/backoffice/inventory/products" replace />} />
                  <Route path="/backoffice/inventory/products" element={<IngredientListPage />} />
                  <Route path="/backoffice/inventory/orders/inbound" element={<InboundOrderPage />} />
                  <Route path="/backoffice/inventory/orders/outbound" element={<OutboundOrderPage />} />
                  <Route path="/backoffice/inventory/orders" element={<IngredientOrdersPage />} />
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
                </Route>
                <Route path="*" element={<p>Page not found. <Link to="/">Back to home</Link></p>} />
              </Route>
            </Routes>}
        </main>
      </ToastProvider>
      <footer className="border-t border-line py-4 text-center text-xs text-muted">
        Brasaland Digital · Internal use — staff and customer data is confidential.
      </footer>
    </div>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("Backoffice app root is missing.");
const reactRoot = createRoot(root, {
  onCaughtError: () => console.error("The backoffice could not display a page."),
});
const legacyEntries: Record<string, string> = { "/index.html": "/", "/suppliers.html": "/suppliers", "/talent.html": "/talent" };
const hashPath = window.location.hash.slice(1);
if (window.location.pathname in legacyEntries || (window.location.pathname === "/" && hashPath.startsWith("/"))) {
  const path = /^\/(?!\/)/.test(hashPath) ? hashPath : legacyEntries[window.location.pathname] || "/";
  window.history.replaceState(null, "", window.location.origin + path + window.location.search);
}
reactRoot.render(<RenderBoundary><BrowserRouter><AuthProvider><BackofficeApp /></AuthProvider></BrowserRouter></RenderBoundary>);
if (import.meta.hot) import.meta.hot.dispose(() => reactRoot.unmount());
