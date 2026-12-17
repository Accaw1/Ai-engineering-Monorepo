const safeDetails = new Set([
  "Invalid credentials", "Unauthorized", "Staff access required", "Administrator access required",
  "Email already registered", "Email already registered.", "Candidate not found", "Note not found",
  "Supplier not found", "User not found", "No analysis available.",
  "No incident analysis is available. Upload a CSV first.",
  "Upload a CSV file with a .csv extension.", "The uploaded file is empty.",
  "The CSV must use UTF-8 encoding.", "The CSV contains no incident records.",
  "The CSV is empty or has no header row.", "The CSV could not be parsed. Check its format and try again.",
  "This reset link is invalid, expired, or already used. Request a new link.",
  "Current password is incorrect or your credentials changed.",
  "Your session has expired. Sign in again.",
]);
const safeValidationMessages = new Set([
  "Invalid email", "Invalid email address", "Password must be valid UTF-8",
  "Password must contain 1 to 72 UTF-8 bytes without NUL",
  "Password must be at most 72 bytes.", "Enter a valid name or position",
  "Enter a valid phone number", "Enter a valid HTTP or HTTPS URL",
  "Note cannot be blank", "Currency must be COP for Colombia or USD for USA",
]);

function validationIssues(detail) {
  if (!Array.isArray(detail)) return [];
  return detail.flatMap((issue) => {
    if (!issue || !Array.isArray(issue.loc)) return [];
    const message = typeof issue.msg === "string" ? issue.msg.replace(/^Value error, /, "") : "";
    return [{
      loc: issue.loc,
      type: typeof issue.type === "string" ? issue.type : "",
      msg: safeValidationMessages.has(message) ? message : "Check this value and try again.",
    }];
  });
}

function messageFrom(body, status) {
  if (status >= 500) return "The service is temporarily unavailable. Please try again later.";
  if (Array.isArray(body?.detail)) return "Please check the highlighted fields and try again.";
  if (typeof body?.detail === "string" && safeDetails.has(body.detail)) return body.detail;
  // Inventory stock errors are intentionally exposed only when they match the
  // backend's exact, bounded message format; arbitrary API details stay masked.
  if (status === 400 && typeof body?.detail === "string" &&
      /^Insufficient stock for ingredient '[^'\r\n]{1,120}'\. Available: \d+(?:\.\d+)?, requested: \d+(?:\.\d+)?\.$/.test(body.detail)) {
    return body.detail;
  }
  if (status === 400 && typeof body?.detail === "string" &&
      /^Missing required CSV columns: (incident_id|date|location_id|category|description|status|customer_id|satisfaction_score|reporter_id)(, (incident_id|date|location_id|category|description|status|customer_id|satisfaction_score|reporter_id))*$/.test(body.detail)) {
    return body.detail;
  }
  if (status === 403) return "You do not have permission to do that. Contact an administrator.";
  if (status === 404) return "The requested item could not be found. Check it and try again.";
  return "We couldn't complete your request. Please check your input and try again.";
}

export class ApiResponseError extends Error {
  constructor(status, body) {
    super(messageFrom(body, status));
    this.status = status;
    this.detail = Array.isArray(body?.detail) ? validationIssues(body.detail) : undefined;
  }
}

export function fieldErrorsFrom(error, fields) {
  /** @type {Record<string, string>} */
  const errors = {};
  if (!(error instanceof ApiResponseError)) return errors;
  if (error.status === 409 && fields.includes("email")) errors.email = error.message;
  if (Array.isArray(error.detail)) {
    for (const issue of error.detail) {
      const field = issue.loc.at(-1);
      if (fields.includes(field)) errors[field] = issue.msg;
    }
  }
  return errors;
}

async function readResponse(response) {
  if (response.status === 204) return null;
  const contentType = response.headers.get("content-type") || "";
  let body = null;
  if (contentType.includes("application/json")) {
    try {
      body = await response.json();
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      if (!response.ok) throw new ApiResponseError(response.status, null);
      throw new Error("The service returned an unexpected response. Please try again.");
    }
  }
  if (!response.ok) throw new ApiResponseError(response.status, body);
  if (body === null) throw new Error("The API returned an unexpected response.");
  return body;
}

export const TOKEN_STORAGE_KEY = "brasaland.access_token";

const browserStorage = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
};

export function createSupplierClient(baseUrl, onSessionEnded, fetchImpl = fetch, storage = browserStorage) {
  let controller = new AbortController();
  const base = baseUrl.replace(/\/+$/, "");

  function cancelPendingRequests() {
    controller.abort();
    controller = new AbortController();
  }

  function signOut() {
    cancelPendingRequests();
    storage.removeItem(TOKEN_STORAGE_KEY);
  }

  function requireSecureBase() {
    const url = new URL(base);
    const localHttp = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.protocol !== "https:" && !localHttp) {
      throw new Error("The API must use HTTPS except on localhost.");
    }
  }

  async function publicPost(path, data) {
    requireSecureBase();
    const signal = controller.signal;
    const response = await fetchImpl(`${base}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      redirect: "error",
      signal,
    });
    const result = await readResponse(response);
    signal.throwIfAborted();
    return result;
  }

  async function signIn(email, password) {
    signOut();
    requireSecureBase();
    const signal = controller.signal;
    const login = await fetchImpl(`${base}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      redirect: "error",
      signal,
    });
    const result = await readResponse(login);
    signal.throwIfAborted();
    if (storage.getItem(TOKEN_STORAGE_KEY) !== null) throw new DOMException("The session changed.", "AbortError");
    if (!result || typeof result.access_token !== "string" || !result.access_token) {
      throw new Error("The API did not return an access token.");
    }
    storage.setItem(TOKEN_STORAGE_KEY, result.access_token);
    try {
      return await request("/auth/me");
    } catch (error) {
      if (!signal.aborted && storage.getItem(TOKEN_STORAGE_KEY) === result.access_token) signOut();
      throw error;
    }
  }

  async function request(path, options = {}) {
    requireSecureBase();
    const token = storage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      onSessionEnded("Sign in to continue.");
      throw new Error("Sign in to continue.");
    }
    const { responseType, ...init } = options;
    const signal = init.signal
      ? AbortSignal.any([controller.signal, init.signal])
      : controller.signal;
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${token}`);
    const response = await fetchImpl(`${base}${path}`, { ...init, headers, redirect: "error", signal });
    signal.throwIfAborted();
    if (storage.getItem(TOKEN_STORAGE_KEY) !== token) throw new DOMException("The session changed.", "AbortError");
    if (response.status === 401) {
      const message = "Your session has expired. Sign in again.";
      signOut();
      onSessionEnded(message);
      throw new ApiResponseError(401, { detail: message });
    }
    if (responseType === "blob") {
      if (!response.ok) await readResponse(response);
      const result = await response.blob();
      signal.throwIfAborted();
      if (storage.getItem(TOKEN_STORAGE_KEY) !== token) throw new DOMException("The session changed.", "AbortError");
      return result;
    }
    const result = await readResponse(response);
    signal.throwIfAborted();
    if (storage.getItem(TOKEN_STORAGE_KEY) !== token) throw new DOMException("The session changed.", "AbortError");
    return result;
  }

  return {
    register: (data) => publicPost("/users", data),
    forgotPassword: (email) => publicPost("/auth/forgot-password", { email }),
    resetPassword: (token, newPassword) => publicPost("/auth/reset-password", { token, new_password: newPassword }),
    signIn, signOut, request, cancelPendingRequests,
    isAuthenticated: () => Boolean(storage.getItem(TOKEN_STORAGE_KEY)),
  };
}
