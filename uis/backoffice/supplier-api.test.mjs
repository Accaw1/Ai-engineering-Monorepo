import assert from "node:assert/strict";
import test from "node:test";
import { ApiResponseError, createSupplierClient, fieldErrorsFrom, TOKEN_STORAGE_KEY } from "./supplier-api.mjs";

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

function createClient(baseUrl, onSessionEnded, fetchImpl, storage = memoryStorage()) {
  return createSupplierClient(baseUrl, onSessionEnded, fetchImpl, storage);
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("unexpected API failures and invalid JSON do not expose technical details", async () => {
  let response = json({ detail: "database password: secret" }, 500);
  const client = createClient("http://localhost:8000", () => {}, async () => response);
  await assert.rejects(client.forgotPassword("user@example.test"), (error) => {
    assert.doesNotMatch(error.message, /secret|500|database/i);
    return true;
  });
  response = new Response("{private", { headers: { "Content-Type": "application/json" } });
  await assert.rejects(client.forgotPassword("user@example.test"), (error) => {
    assert.doesNotMatch(error.message, /private|JSON|unexpected token/i);
    return true;
  });
});

test("inventory insufficient-stock errors are readable while arbitrary 400 details stay masked", async () => {
  const valid = "Insufficient stock for ingredient 'Beef brisket'. Available: 2, requested: 3.";
  let response = json({ detail: valid }, 400);
  const client = createClient("http://localhost:8000", () => {}, async () => response);
  await assert.rejects(client.forgotPassword("user@example.test"), (error) => {
    assert.equal(error.message, valid);
    return true;
  });
  response = json({ detail: "private internal data" }, 400);
  await assert.rejects(client.forgotPassword("user@example.test"), (error) => {
    assert.doesNotMatch(error.message, /private internal data/);
    return true;
  });
  response = json({ detail: "Insufficient stock for ingredient 'Beef\nsecret'. Available: 2, requested: 3." }, 400);
  await assert.rejects(client.forgotPassword("user@example.test"), (error) => {
    assert.doesNotMatch(error.message, /secret/);
    return true;
  });
});

test("malformed validation responses cannot leak or crash field error handling", () => {
  const error = new ApiResponseError(422, {
    detail: [{ loc: ["body", "email"], msg: "secret value" }, { msg: "secret" }, null],
  });
  assert.doesNotMatch(error.message, /secret/);
  assert.doesNotMatch(JSON.stringify(fieldErrorsFrom(error, ["email"])), /secret/);
});

test("staff login authorizes list, register, rate and status requests", async () => {
  const calls = [];
  const client = createClient("http://localhost:8000", () => {}, async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith("/auth/login")) return json({ access_token: "test-token" });
    if (url.endsWith("/auth/me")) return json({ email: "staff@example.com", role: "manager" });
    return json([]);
  });

  await assert.rejects(client.request("/suppliers"), /Sign in/);
  await client.signIn("staff@example.com", "password");
  assert.equal(JSON.parse(calls[0].options.body).email, "staff@example.com");
  assert.equal(calls[1].options.headers.get("authorization"), "Bearer test-token");
  await client.request("/suppliers?country=USA");
  await client.request("/suppliers", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  await client.request("/suppliers/1/rate", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" });
  await client.request("/suppliers/1/status", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" });
  for (const call of calls.slice(2)) {
    assert.equal(call.options.headers.get("authorization"), "Bearer test-token");
    assert.equal(call.options.redirect, "error");
  }
  assert.equal(calls[0].options.redirect, "error");
  assert.equal(calls[3].options.headers.get("content-type"), "application/json");
  client.signOut();
  await assert.rejects(client.request("/suppliers"), /Sign in/);
});

test("ordinary users can sign in to their profile but invalid credentials store no token", async () => {
  let response = json({ detail: "Invalid credentials" }, 401);
  const storage = memoryStorage();
  const client = createClient("http://localhost:8000", () => {}, async (url) => {
    if (url.endsWith("/auth/me")) return json({ role: "user" });
    return response;
  }, storage);
  await assert.rejects(client.signIn("user@example.com", "wrong"), /Invalid credentials/);
  assert.equal(storage.getItem(TOKEN_STORAGE_KEY), null);
  response = json({ access_token: "ordinary-user-token" });
  assert.equal((await client.signIn("user@example.com", "password")).role, "user");
  assert.equal(storage.getItem(TOKEN_STORAGE_KEY), "ordinary-user-token");
});

test("401 clears the session while 403 retains account access", async () => {
  for (const status of [401, 403]) {
    let ended = "";
    const storage = memoryStorage();
    const client = createClient("http://localhost:8000", (message) => { ended = message; }, async (url) => {
      if (url.endsWith("/auth/login")) return json({ access_token: "test-token" });
      if (url.endsWith("/auth/me")) return json({ role: "admin" });
      return json({ detail: "Unauthorized" }, status);
    }, storage);
    await client.signIn("staff@example.com", "password");
    await assert.rejects(client.request("/suppliers"), status === 401 ? /expired/ : /Unauthorized/);
    assert.equal(client.isAuthenticated(), status === 403);
    assert.equal(storage.getItem(TOKEN_STORAGE_KEY), status === 403 ? "test-token" : null);
    if (status === 401) assert.match(ended, /expired/);
    else assert.equal(ended, "");
  }
});

test("sign out aborts in-flight requests and non-local HTTP cannot receive credentials", async () => {
  let resolveRequest;
  let calls = 0;
  const client = createClient("http://localhost:8000", () => {}, async (url) => {
    calls += 1;
    if (url.endsWith("/auth/login")) return json({ access_token: "test-token" });
    if (url.endsWith("/auth/me")) return json({ role: "manager" });
    return new Promise((resolve) => { resolveRequest = resolve; });
  });
  await client.signIn("staff@example.com", "password");
  const pending = client.request("/suppliers");
  client.signOut();
  resolveRequest(json([]));
  await assert.rejects(pending, { name: "AbortError" });
  const insecure = createClient("http://example.com", () => {}, async () => { calls += 1; });
  await assert.rejects(insecure.signIn("staff@example.com", "password"), /HTTPS/);
  assert.equal(calls, 3);
});

test("caller cancellation aborts only that request and validation details remain available", async () => {
  let resolveRequest;
  const client = createClient("http://localhost:8000", () => assert.fail("unexpected sign out"), async (url) => {
    if (url.endsWith("/auth/login")) return json({ access_token: "test-token" });
    if (url.endsWith("/auth/me")) return json({ role: "manager" });
    if (url.endsWith("/invalid")) return json({ detail: [{ loc: ["body", "email"], msg: "Invalid email" }] }, 422);
    return new Promise((resolve) => { resolveRequest = resolve; });
  });

  await client.signIn("staff@example.com", "password");
  const controller = new AbortController();
  const pending = client.request("/talent/records", { signal: controller.signal });
  controller.abort();
  resolveRequest(json([]));
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(client.isAuthenticated(), true);
  await assert.rejects(client.request("/invalid"), (error) => {
    assert.ok(error instanceof ApiResponseError);
    assert.equal(error.status, 422);
    assert.equal(error.detail[0].loc[1], "email");
    return true;
  });
});

test("incident upload and CSV export share the staff session without a multipart content-type override", async () => {
  const calls = [];
  const client = createClient("http://localhost:8000", () => assert.fail("unexpected sign out"), async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith("/auth/login")) return json({ access_token: "test-token" });
    if (url.endsWith("/auth/me")) return json({ role: "manager" });
    if (url.endsWith("/export")) return new Response("total_records,100\n", { headers: { "Content-Type": "text/csv" } });
    return json({ total_records: 100, valid_records: 96, invalid_records: 4 });
  });
  await client.signIn("staff@example.com", "password");
  const body = new FormData();
  body.append("file", new Blob(["synthetic csv"]), "incidents.csv");
  assert.equal((await client.request("/api/incidents/analyze", { method: "POST", body })).valid_records, 96);
  const csv = await client.request("/api/incidents/results/export", { responseType: "blob" });
  assert.equal(await csv.text(), "total_records,100\n");
  assert.equal(calls[2].options.body, body);
  assert.equal(calls[2].options.headers.has("content-type"), false);
  assert.equal(calls[3].options.headers.get("authorization"), "Bearer test-token");
});

test("CSV download reports API errors and expired access rather than downloading them", async () => {
  let status = 404;
  const ended = [];
  const client = createClient("http://localhost:8000", (message) => ended.push(message), async (url) => {
    if (url.endsWith("/auth/login")) return json({ access_token: "test-token" });
    if (url.endsWith("/auth/me")) return json({ role: "admin" });
    return json({ detail: "No analysis available." }, status);
  });
  await client.signIn("staff@example.com", "password");
  await assert.rejects(client.request("/api/incidents/results/export", { responseType: "blob" }), /No analysis available/);
  status = 401;
  await assert.rejects(client.request("/api/incidents/results/export", { responseType: "blob" }), /expired/);
  assert.equal(client.isAuthenticated(), false);
  assert.equal(ended.length, 1);
});

test("stored tokens survive a new client and every protected call reads the current token", async () => {
  const storage = memoryStorage();
  const authorizations = [];
  const fetchImpl = async (url, options) => {
    if (url.endsWith("/auth/login")) return json({ access_token: "persisted-token" });
    authorizations.push(options.headers.get("authorization"));
    return json(url.endsWith("/auth/me") ? { email: "user@example.com", role: "user" } : { name: null, phone: null, address: null });
  };
  await createClient("http://localhost:8000", () => {}, fetchImpl, storage).signIn("user@example.com", "password");
  const reloaded = createClient("http://localhost:8000", () => {}, fetchImpl, storage);
  assert.equal(reloaded.isAuthenticated(), true);
  await reloaded.request("/auth/me");
  storage.setItem(TOKEN_STORAGE_KEY, "newer-token");
  await reloaded.request("/profiles/me", {
    method: "PUT", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: null, phone: null, address: null }),
  });
  assert.deepEqual(authorizations, ["Bearer persisted-token", "Bearer persisted-token", "Bearer newer-token"]);
  reloaded.signOut();
  assert.equal(storage.getItem(TOKEN_STORAGE_KEY), null);
});

test("registration posts optional fields without authorization and maps field-level API errors", async () => {
  const data = { email: "new@example.com", password: "password", name: "Test", phone: null, address: "Test address" };
  let response = json({ ...data, id: "new-user", password: undefined }, 201);
  const storage = memoryStorage();
  const client = createClient("http://localhost:8000", () => assert.fail("registration must not end a session"), async (url, options) => {
    assert.equal(url, "http://localhost:8000/users");
    assert.equal(options.method, "POST");
    assert.deepEqual(JSON.parse(options.body), data);
    assert.equal(new Headers(options.headers).has("authorization"), false);
    return response;
  }, storage);
  assert.equal((await client.register(data)).id, "new-user");
  assert.equal(storage.getItem(TOKEN_STORAGE_KEY), null);
  response = json({ detail: [{ loc: ["body", "password"], msg: "Password must be at most 72 bytes." }] }, 422);
  await assert.rejects(client.register(data), (error) => {
    assert.deepEqual(fieldErrorsFrom(error, ["email", "password"]), { password: "Password must be at most 72 bytes." });
    return true;
  });
  assert.deepEqual(fieldErrorsFrom(new ApiResponseError(409, { detail: "Email already registered." }), ["email"]), { email: "Email already registered." });
});

test("invalid login responses and failed identity validation never leave a stored token", async () => {
  for (const failure of ["missing-token", "identity-error", "identity-401"]) {
    const storage = memoryStorage();
    const client = createClient("http://localhost:8000", () => {}, async (url) => {
      if (url.endsWith("/auth/login")) return json(failure === "missing-token" ? {} : { access_token: "unverified" });
      return json({ detail: "Identity lookup failed." }, failure === "identity-401" ? 401 : 500);
    }, storage);
    await assert.rejects(client.signIn("user@example.com", "password"));
    assert.equal(storage.getItem(TOKEN_STORAGE_KEY), null);
  }
});

test("a stale 401 response cannot remove a newer stored session", async () => {
  const storage = memoryStorage();
  storage.setItem(TOKEN_STORAGE_KEY, "old-token");
  let respond;
  const client = createClient("http://localhost:8000", () => assert.fail("new session must remain active"),
    () => new Promise((resolve) => { respond = resolve; }), storage);
  const pending = client.request("/suppliers");
  storage.setItem(TOKEN_STORAGE_KEY, "new-token");
  respond(json({ detail: "Expired old session." }, 401));
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(storage.getItem(TOKEN_STORAGE_KEY), "new-token");
});

test("superseded sign-in validation cannot clear another tab's session", async () => {
  const storage = memoryStorage();
  let respond;
  let started;
  const identityStarted = new Promise((resolve) => { started = resolve; });
  const client = createClient("http://localhost:8000", () => assert.fail("new session must remain active"), async (url) => {
    if (url.endsWith("/auth/login")) return json({ access_token: "sign-in-token" });
    started();
    return new Promise((resolve) => { respond = resolve; });
  }, storage);
  const pending = client.signIn("user@example.com", "password");
  await identityStarted;
  storage.setItem(TOKEN_STORAGE_KEY, "another-tab-token");
  respond(json({ email: "user@example.com", role: "user" }));
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(storage.getItem(TOKEN_STORAGE_KEY), "another-tab-token");
});

test("recovery calls are public, send exact payloads, and keep reset errors available", async () => {
  const storage = memoryStorage();
  storage.setItem(TOKEN_STORAGE_KEY, "existing-session");
  const calls = [];
  let failReset = false;
  const client = createClient("https://api.example.test", () => assert.fail("public recovery cannot end another session"), async (url, options) => {
    calls.push({ url, options });
    if (failReset) return json({ detail: "Reset link expired." }, 400);
    return json({ message: "Accepted" });
  }, storage);
  await client.forgotPassword("user@example.test");
  await client.resetPassword("reset-token", "new-password");
  assert.deepEqual(calls.map(({ url, options }) => [url, options.method, JSON.parse(options.body)]), [
    ["https://api.example.test/auth/forgot-password", "POST", { email: "user@example.test" }],
    ["https://api.example.test/auth/reset-password", "POST", { token: "reset-token", new_password: "new-password" }],
  ]);
  for (const { options } of calls) {
    assert.equal(new Headers(options.headers).has("authorization"), false);
    assert.equal(options.redirect, "error");
  }
  failReset = true;
  await assert.rejects(client.resetPassword("expired", "password"), (error) => error instanceof ApiResponseError && error.status === 400);
  assert.equal(storage.getItem(TOKEN_STORAGE_KEY), "existing-session");
  const insecure = createClient("http://api.example.test", () => {}, () => assert.fail("insecure recovery request"));
  await assert.rejects(insecure.forgotPassword("user@example.test"), /HTTPS/);
  await assert.rejects(insecure.resetPassword("token", "password"), /HTTPS/);
});

test("password changes use the current bearer token without persisting passwords", async () => {
  const storage = memoryStorage();
  storage.setItem(TOKEN_STORAGE_KEY, "current-session");
  const client = createClient("https://api.example.test", () => {}, async (url, options) => {
    assert.equal(url, "https://api.example.test/auth/change-password");
    assert.equal(options.headers.get("authorization"), "Bearer current-session");
    assert.deepEqual(JSON.parse(options.body), { current_password: "old-password", new_password: "new-password" });
    return json({ message: "Password changed." });
  }, storage);
  await client.request("/auth/change-password", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ current_password: "old-password", new_password: "new-password" }),
  });
  client.signOut();
  assert.equal(storage.getItem(TOKEN_STORAGE_KEY), null);
});
