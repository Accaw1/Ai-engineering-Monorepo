import { createSupplierClient } from "../../supplier-api.mjs";

export { TOKEN_STORAGE_KEY } from "../../supplier-api.mjs";

export interface ProfileFields {
  name: string | null;
  phone: string | null;
  address: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  role: "admin" | "manager" | "user";
  is_active: boolean;
  profile: ProfileFields & { id: string; user_id: string };
}

export function isStaff(user: AuthUser) {
  return user.role === "manager" || user.role === "admin";
}

declare global {
  interface Window {
    BRASALAND_API_URL?: string;
  }
  interface ImportMetaEnv {
    readonly VITE_BRASALAND_API_URL?: string;
  }
  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }
}

let sessionEnded: (message: string) => void = () => {};

export const staffClient = createSupplierClient(
  window.BRASALAND_API_URL || import.meta.env.VITE_BRASALAND_API_URL || `${window.location.origin}/api`,
  (message: string) => sessionEnded(message),
);

export function setSessionEndedHandler(handler: (message: string) => void) {
  sessionEnded = handler;
}
