import assert from "node:assert/strict";
import test from "node:test";
import { ApiResponseError, createSupplierClient } from "./supplier-api.mjs";

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("staff login authorizes list, register, rate and status requests", async () => {
  const calls = [];
  const client = createSupplierClient("http://localhost:8000", () => assert.fail("unexpected sign out"), async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith("/auth/login")) return json({ access_token: "test-token" });
    if (url.endsWith("/auth/me")) return json({ email: "staff@example.com", role: "manager" });
    return json([]);
  });

  await assert.rejects(client.request("/suppliers"), /Sign in/);
  await client.signIn("staff@example.com", "password");
  assert.equal(JSON.parse(calls[0].options.body).email, "staff@example.com");
  assert.equal(calls[1].options.headers.Authorization, "Bearer test-token");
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

test("ordinary users and invalid credentials cannot open a staff session", async () => {
  let response = json({ detail: "Invalid credentials" }, 401);
  const client = createSupplierClient("http://localhost:8000", () => {}, async (url) => {
    if (url.endsWith("/auth/me")) return json({ role: "user" });
    return response;
  });
  await assert.rejects(client.signIn("user@example.com", "wrong"), /Invalid credentials/);
  response = json({ access_token: "ordinary-user-token" });
  await assert.rejects(client.signIn("user@example.com", "password"), /Manager or administrator/);
  assert.equal(client.isAuthenticated(), false);
  await assert.rejects(client.request("/suppliers"), /Sign in/);
});

test("expired or revoked access clears the session and reports the reason", async () => {
  for (const status of [401, 403]) {
    let ended = "";
    const client = createSupplierClient("http://localhost:8000", (message) => { ended = message; }, async (url) => {
      if (url.endsWith("/auth/login")) return json({ access_token: "test-token" });
      if (url.endsWith("/auth/me")) return json({ role: "admin" });
      return json({ detail: "Unauthorized" }, status);
    });
    await client.signIn("staff@example.com", "password");
    await assert.rejects(client.request("/suppliers"), status === 401 ? /expired/ : /Staff access/);
    assert.match(ended, status === 401 ? /expired/ : /Staff access/);
    assert.equal(client.isAuthenticated(), false);
  }
});

test("sign out aborts in-flight requests and non-local HTTP cannot receive credentials", async () => {
  let resolveRequest;
  let calls = 0;
  const client = createSupplierClient("http://localhost:8000", () => {}, async (url) => {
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
  const insecure = createSupplierClient("http://example.com", () => {}, async () => { calls += 1; });
  await assert.rejects(insecure.signIn("staff@example.com", "password"), /HTTPS/);
  assert.equal(calls, 3);
});

test("caller cancellation aborts only that request and validation details remain available", async () => {
  let resolveRequest;
  const client = createSupplierClient("http://localhost:8000", () => assert.fail("unexpected sign out"), async (url) => {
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
  const client = createSupplierClient("http://localhost:8000", () => assert.fail("unexpected sign out"), async (url, options) => {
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
  const client = createSupplierClient("http://localhost:8000", (message) => ended.push(message), async (url) => {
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
