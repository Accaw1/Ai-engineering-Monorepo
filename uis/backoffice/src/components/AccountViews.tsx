import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { AccountField, ProfileInputs, profileFromForm } from "@/components/AccountFields";
import { InlineAlert } from "@/components/StateViews";
import { useAuth } from "@/hooks/AuthContext";
import { errorMessage, isAbort } from "@/services/api-client";
import { isStaff, staffClient, type AuthUser } from "@/services/staff-session";
import { fieldErrorsFrom } from "../../supplier-api.mjs";

const buttonClass = "rounded-md bg-flame px-4 py-2 font-semibold text-white hover:bg-flame-dark disabled:opacity-60";
const formClass = "mt-6 space-y-4 rounded-lg border border-line bg-white p-6";
const profileFields = ["name", "phone", "address"];

export function LoginPage() {
  const { state, notice, signIn } = useAuth();
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setMessage("");
    setBusy(true);
    try {
      const user = await signIn(String(data.get("email")), String(data.get("password")));
      form.reset();
      navigate(isStaff(user) ? "/" : "/account/profile", { replace: true });
    } catch (error) {
      const password = form.elements.namedItem("password");
      if (password instanceof HTMLInputElement) password.value = "";
      if (!isAbort(error)) setMessage(errorMessage(error));
    } finally { setBusy(false); }
  }

  if (state.user) return <Navigate to={isStaff(state.user) ? "/" : "/account/profile"} replace />;
  return <section className="mx-auto max-w-xl">
    <h1 className="font-display text-3xl">Sign in</h1>
    <p className="mt-2 text-muted">Sign in to your Brasaland account. Staff tools require manager or administrator access.</p>
    {notice && <p className="mt-4 text-sm text-muted" role="status">{notice}</p>}
    <form className={formClass} onSubmit={submit}>
      <AccountField name="email" label="Email" type="email" autoComplete="username" required />
      <AccountField name="password" label="Password" type="password" autoComplete="current-password" required />
      {message && <InlineAlert tone="error">{message}</InlineAlert>}
      <button disabled={busy} className={buttonClass}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
    <p className="mt-4 text-sm"><Link to="/forgot-password" className="font-semibold text-flame underline">Forgot your password?</Link></p>
    <p className="mt-4 text-sm">New to Brasaland? <Link to="/register" className="font-semibold text-flame underline">Create an account</Link></p>
  </section>;
}

export function RegisterPage() {
  const { state, signIn } = useAuth();
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email"));
    const password = String(data.get("password"));
    setErrors({});
    setMessage("");
    setBusy(true);
    let accountCreated = false;
    try {
      await staffClient.register({ email, password, ...profileFromForm(data) });
      accountCreated = true;
      setCreated(true);
      const user = await signIn(email, password);
      form.reset();
      navigate(isStaff(user) ? "/" : "/account/profile", { replace: true });
    } catch (error) {
      const passwordInput = form.elements.namedItem("password");
      if (passwordInput instanceof HTMLInputElement) passwordInput.value = "";
      if (!isAbort(error)) {
        const fields = accountCreated ? {} : fieldErrorsFrom(error, ["email", "password", ...profileFields]);
        setErrors(fields);
        setMessage(accountCreated
          ? `Your account was created, but sign-in failed: ${errorMessage(error)} Use the sign-in page to continue.`
          : errorMessage(error));
      }
    } finally { setBusy(false); }
  }

  if (state.user) return <Navigate to={isStaff(state.user) ? "/" : "/account/profile"} replace />;
  return <section className="mx-auto max-w-xl">
    <h1 className="font-display text-3xl">Create an account</h1>
    <p className="mt-2 text-muted">Your account provides profile access. Staff access is assigned separately by an administrator.</p>
    <form className={formClass} onSubmit={submit}>
      <fieldset disabled={busy || created} className="space-y-4">
        <AccountField name="email" label="Email" type="email" autoComplete="username" required error={errors.email} />
        <AccountField name="password" label="Password" type="password" autoComplete="new-password" required error={errors.password} />
        <p className="text-xs text-muted">Password: 1–72 UTF-8 bytes. Non-ASCII characters can use more than one byte.</p>
        <ProfileInputs errors={errors} />
        <button className={buttonClass}>{busy ? "Creating account…" : "Create account"}</button>
      </fieldset>
      {message && <InlineAlert tone="error">{message}</InlineAlert>}
    </form>
    <p className="mt-4 text-sm">Already registered? <Link to="/login" className="font-semibold text-flame underline">Sign in</Link></p>
  </section>;
}

export function ProfilePage() {
  const { state, setUser } = useAuth();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const user = state.user;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) {
      setMessage("Sign in to update your profile.");
      return;
    }
    const form = event.currentTarget;
    setMessage("");
    setErrors({});
    setSaved(false);
    setBusy(true);
    try {
      const profile: AuthUser["profile"] = await staffClient.request("/profiles/me", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profileFromForm(new FormData(form))),
      });
      setUser({ ...user, profile });
      setSaved(true);
      setMessage("Profile updated.");
    } catch (error) {
      if (!isAbort(error)) {
        setErrors(fieldErrorsFrom(error, profileFields));
        setMessage(errorMessage(error));
      }
    } finally { setBusy(false); }
  }

  if (!user) return <Navigate to="/login" replace />;
  return <section className="mx-auto max-w-xl">
    <h1 className="font-display text-3xl">Your profile</h1>
    <p className="mt-3 text-sm">Email: <strong>{user.email}</strong></p>
    <p className="mt-1 text-sm text-muted">Account role: {user.role === "admin" ? "Administrator" : user.role === "manager" ? "Manager" : "User"}</p>
    {!isStaff(user) && <p className="mt-2 text-sm text-muted">Your account has profile access. Operations, suppliers, and talent require manager or administrator access.</p>}
    <form className={formClass} onSubmit={submit}>
      <fieldset disabled={busy} className="space-y-4"><ProfileInputs profile={user.profile} errors={errors} />
        <button className={buttonClass}>{busy ? "Saving…" : "Save profile"}</button></fieldset>
      {message && <InlineAlert tone={saved ? "success" : "error"}>{message}</InlineAlert>}
    </form>
    <p className="mt-4"><Link to="/account/change-password" className="font-semibold text-flame underline">Change password</Link></p>
  </section>;
}
