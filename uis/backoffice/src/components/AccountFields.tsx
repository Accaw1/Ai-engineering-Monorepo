import type { InputHTMLAttributes } from "react";
import type { ProfileFields } from "@/services/staff-session";

export function AccountField({ label, error, ...props }: InputHTMLAttributes<HTMLInputElement> & {
  name: string;
  label: string;
  error?: string;
}) {
  const id = `account-${props.name}`;
  return <div>
    <label htmlFor={id} className="mb-1 block text-sm font-semibold">{label}</label>
    <input {...props} id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}
      className={`block w-full rounded-md border bg-white p-3 ${error ? "border-flame" : "border-line"}`} />
    {error && <p id={`${id}-error`} className="mt-1 text-sm text-flame-dark">{error}</p>}
  </div>;
}

export function ProfileInputs({ profile, errors }: {
  profile?: ProfileFields;
  errors: Record<string, string>;
}) {
  return <>
    <AccountField name="name" label="Name (optional)" autoComplete="name" maxLength={200} defaultValue={profile?.name || ""} error={errors.name} />
    <AccountField name="phone" label="Phone (optional)" type="tel" autoComplete="tel" maxLength={100} defaultValue={profile?.phone || ""} error={errors.phone} />
    <AccountField name="address" label="Address (optional)" autoComplete="street-address" maxLength={500} defaultValue={profile?.address || ""} error={errors.address} />
  </>;
}

export function profileFromForm(data: FormData): ProfileFields {
  return {
    name: String(data.get("name") || "").trim() || null,
    phone: String(data.get("phone") || "").trim() || null,
    address: String(data.get("address") || "").trim() || null,
  };
}
