import { createSupplierClient } from "../../supplier-api.mjs";

declare global {
  interface Window {
    BRASALAND_API_URL?: string;
  }
}

let sessionEnded: (message: string) => void = () => {};

export const staffClient = createSupplierClient(
  window.BRASALAND_API_URL || "http://localhost:8000",
  (message: string) => sessionEnded(message),
);

export function setSessionEndedHandler(handler: (message: string) => void) {
  sessionEnded = handler;
}
