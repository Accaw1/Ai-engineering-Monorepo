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

async function readResponse(response) {
  if (response.status === 204) return null;
  const contentType = response.headers.get("content-type") || "";
  const body = contentType.includes("application/json") ? await response.json() : null;
  if (!response.ok) throw new ApiResponseError(response.status, body);
  if (body === null) throw new Error("The API returned an unexpected response.");
  return body;
}

export function createSupplierClient(baseUrl, onSessionEnded, fetchImpl = fetch) {
  let token = null;
  let controller = new AbortController();
  const base = baseUrl.replace(/\/+$/, "");

  function signOut() {
    token = null;
    controller.abort();
    controller = new AbortController();
  }

  async function signIn(email, password) {
    signOut();
    const url = new URL(base);
    const localHttp = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.protocol !== "https:" && !localHttp) {
      throw new Error("The API must use HTTPS except on localhost.");
    }
    const signal = controller.signal;
    const login = await fetchImpl(`${base}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      redirect: "error",
      signal,
    });
    const result = await readResponse(login);
    if (!result || typeof result.access_token !== "string" || !result.access_token) {
      throw new Error("The API did not return an access token.");
    }
    const me = await fetchImpl(`${base}/auth/me`, {
      headers: { Authorization: `Bearer ${result.access_token}` },
      redirect: "error",
      signal,
    });
    const user = await readResponse(me);
    signal.throwIfAborted();
    if (!user || (user.role !== "manager" && user.role !== "admin")) {
      throw new Error("Manager or administrator access is required.");
    }
    token = result.access_token;
    return user;
  }

  async function request(path, options = {}) {
    if (!token) throw new Error("Sign in with a staff account first.");
    const { responseType, ...init } = options;
    const signal = init.signal
      ? AbortSignal.any([controller.signal, init.signal])
      : controller.signal;
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${token}`);
    const response = await fetchImpl(`${base}${path}`, { ...init, headers, redirect: "error", signal });
    signal.throwIfAborted();
    if (response.status === 401 || response.status === 403) {
      const message = response.status === 401
        ? "Your session has expired. Sign in again."
        : "Staff access is required. Sign in with an authorized account.";
      signOut();
      onSessionEnded(message);
      throw new Error(message);
    }
    if (responseType === "blob") {
      if (!response.ok) await readResponse(response);
      const result = await response.blob();
      signal.throwIfAborted();
      return result;
    }
    const result = await readResponse(response);
    signal.throwIfAborted();
    return result;
  }

  return { signIn, signOut, request, isAuthenticated: () => token !== null };
}
