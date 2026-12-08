function messageFrom(body, status) {
  if (Array.isArray(body?.detail)) {
    return body.detail.map((item) => `${item.loc.slice(1).join(".")}: ${item.msg}`).join("; ");
  }
  return typeof body?.detail === "string" ? body.detail : `Request failed (${status}).`;
}

export class ApiResponseError extends Error {
  constructor(status, body) {
    super(messageFrom(body, status));
    this.status = status;
    this.detail = body?.detail;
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
  const body = contentType.includes("application/json") ? await response.json() : null;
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
