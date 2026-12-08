import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AccountField } from "@/components/AccountFields";
import { InlineAlert } from "@/components/StateViews";
import { useAuth } from "@/hooks/AuthContext";
import { errorMessage, isAbort } from "@/services/api-client";
import { staffClient } from "@/services/staff-session";
import { fieldErrorsFrom } from "../../supplier-api.mjs";

const buttonClass = "rounded-md bg-flame px-4 py-2 font-semibold text-white hover:bg-flame-dark disabled:opacity-60";
const formClass = "mt-6 space-y-4 rounded-lg border border-line bg-white p-6";
const confirmation = "If that address is registered, you'll receive a link shortly.";

export function ForgotPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email"));
    setBusy(true);
    setError("");
    try {
      await staffClient.forgotPassword(email);
      setSubmitted(true);
    } catch (failure) {
      if (!isAbort(failure)) {
        setSubmitted(true);
        setError(`We couldn't confirm your request: ${errorMessage(failure)} Please try again later.`);
      }
    } finally { setBusy(false); }
  }

  return <section className="mx-auto max-w-xl">
    <h1 className="font-display text-3xl">Forgot your password?</h1>
    <p className="mt-2 text-muted">Enter your account email to request a password reset link.</p>
    <form className={formClass} onSubmit={submit}>
      <fieldset disabled={busy || submitted} className="space-y-4">
        <AccountField name="email" label="Email" type="email" autoComplete="email" required />
        <button className={buttonClass}>{busy ? "Requesting link…" : "Send reset link"}</button>
      </fieldset>
      {submitted && <p role="status">{confirmation}</p>}
      {error && <InlineAlert tone="error">{error}</InlineAlert>}
    </form>
    <p className="mt-4"><Link className="font-semibold text-flame underline" to="/login">Back to sign in</Link></p>
  </section>;
}

export function PasswordPage({ mode }: { mode: "reset" | "change" }) {
  const changing = mode === "change";
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const missingToken = !changing && !token;
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = String(data.get("new_password"));
    setError("");
    setErrors({});
    if (password !== data.get("confirm_password")) {
      setErrors({ confirm_password: "Passwords do not match." });
      return;
    }
    if (missingToken) {
      setError("This reset link is missing its token. Request a new link.");
      return;
    }
    setBusy(true);
    try {
      if (changing) {
        await staffClient.request("/auth/change-password", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ current_password: String(data.get("current_password")), new_password: password }),
        });
      } else {
        await staffClient.resetPassword(token, password);
      }
      form.reset();
      signOut(changing
        ? "Password changed. All sessions have been signed out. Sign in with your new password."
        : "Your password has been reset. Sign in with your new password.");
      navigate("/login", { replace: true });
    } catch (failure) {
      if (!isAbort(failure)) {
        setErrors(fieldErrorsFrom(failure, ["current_password", "new_password"]));
        setError(errorMessage(failure));
      }
    } finally { setBusy(false); }
  }

  return <section className="mx-auto max-w-xl">
    <h1 className="font-display text-3xl">{changing ? "Change your password" : "Reset your password"}</h1>
    <p className="mt-2 text-muted">Choose a new password. All existing sessions will be signed out after success.</p>
    {missingToken && <InlineAlert tone="error">This reset link is missing its token. Request a new link.</InlineAlert>}
    <form className={formClass} onSubmit={submit}>
      <fieldset disabled={busy || missingToken} className="space-y-4">
        {changing && <AccountField name="current_password" label="Current password" type="password" autoComplete="current-password" required error={errors.current_password} />}
        <AccountField name="new_password" label="New password" type="password" autoComplete="new-password" required error={errors.new_password} />
        <AccountField name="confirm_password" label="Confirm new password" type="password" autoComplete="new-password" required error={errors.confirm_password} />
        <p className="text-xs text-muted">Password: 1–72 UTF-8 bytes. Non-ASCII characters can use more than one byte.</p>
        <button className={buttonClass}>{busy ? "Updating password…" : changing ? "Change password" : "Reset password"}</button>
      </fieldset>
      {error && <InlineAlert tone="error">{error}</InlineAlert>}
    </form>
    <p className="mt-4">
      {changing ? <Link className="font-semibold text-flame underline" to="/account/profile">Back to profile</Link>
        : <Link className="font-semibold text-flame underline" to="/forgot-password">Request a new reset link</Link>}
    </p>
  </section>;
}
