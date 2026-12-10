# Brasaland Backoffice

Internal Brasaland React/TypeScript application served by Vite. Incidents,
suppliers, talent, and account management share a responsive navbar, React
Router, and one persistent JWT session. Authentication and password recovery
are integrated into the existing Vite/React app rather than a separate app.

Routes are `/` (incidents), `/suppliers`, `/talent`, `/candidates/...`,
`/login`, `/register`, `/account/profile`, `/forgot-password`,
`/reset-password`, and `/account/change-password`. The existing `index.html`,
`suppliers.html`, `talent.html`, and old root hash links still work.
Navigation within the app does not reload the document or clear the session.

## Accounts and route protection

- `/login` calls `POST /auth/login`, stores only the token under
  `brasaland.access_token` in `localStorage`, and validates it with
  `GET /auth/me`. Managers/admins land on incidents; other users land on profile.
- `/register` calls `POST /users` with email/password and optional top-level
  name, phone, and address fields, then signs in automatically. API validation
  errors appear beside their fields. If account creation succeeds but sign-in
  fails, use the sign-in link rather than submitting registration again.
- `/account/profile` displays email and linked profile data from `GET /auth/me`.
  Name, phone, and address are editable through `PUT /profiles/me`; blank values
  clear optional fields. Passwords and profile data are not persisted locally.
- Client route guards wait for session validation before displaying protected
  views. Ordinary registered users can access their profile; incidents,
  suppliers, talent, and candidate routes require manager/admin access.
- The shared client reads the current token for every protected request and
  sends `Authorization: Bearer <token>`. Any protected `401` clears the token
  and returns to `/login`; `403` reports denied access without logging out.
- Sign-out removes the token, cancels pending requests, and returns to `/login`.
  Reloads restore valid sessions; other tabs synchronize session changes.
  Network or storage failures are explicit and offer retry/clear-session actions.
- Supplier loading failures offer retry; request and response errors are shown
  without raw server, parsing, or network details. If a view cannot render,
  the app offers a reload or a return home.

The public website is separate and remains fully public, with no auth guard.
Role checks in the frontend are navigation aids; the API enforces authorization.
Use HTTPS and protect against script injection: `localStorage` tokens are
accessible to JavaScript on the frontend origin.

## Password recovery and change

- The sign-in page links to `/forgot-password`. Its email form calls
  `POST /auth/forgot-password`, shows the same generic confirmation regardless
  of account existence, and disables further submissions. Network/API failures
  are also reported explicitly without revealing registration status.
- `/reset-password?token=…` reads the emailed token from the query string,
  checks matching new-password fields, and posts it to `/auth/reset-password`.
  Missing, invalid, expired or reused links show an error and a link to request
  another. Success clears the local session and returns to `/login` with a
  confirmation.
- Profile links to guarded `/account/change-password`, with current password,
  new password and confirmation. Mismatches do not call the API. Wrong current
  passwords leave the session usable; success signs out all sessions and
  redirects to login with feedback.

Passwords and reset tokens are never written to browser storage. The HTML
entry points use `no-referrer` so reset-link query strings are not sent as
referrers. Configure the API's trusted frontend reset URL and
[Resend environment variables](../../services/api/README.md#resend-configuration).
An API key must be configured locally before a real email/inbox check; automated
delivery tests use a mocked provider, not a production fallback.

## Incident analysis

The `/` page accepts an incident CSV through a file picker or drag-and-drop,
uploads it to `POST /api/incidents/analyze`, displays validation and aggregate
metrics, and downloads the latest result from
`GET /api/incidents/results/export`. Both requests send the staff bearer token;
the CSV download is fetched before creating a local download link.
Customer rows and identifiers are never
rendered in the interface.

## Supplier directory

The Suppliers navigation item opens the React supplier view. The page loads the
supplier directory from the API, filters by country and category, registers
suppliers, and updates rates and active/suspended status. Rates are displayed
in the supplier's market currency. Start the API before opening the page.

Sign in with an existing manager or administrator account. Public registration
does not grant staff access. Incidents, suppliers, and talent use the same
persisted session; expired or revoked authentication returns the app to sign-in.

All views use `http://localhost:8000` by default. To use another API,
set `window.BRASALAND_API_URL` in trusted page configuration before loading
the page's module. Remote APIs must use HTTPS. The `api` URL query parameter is
not accepted by any view, so a link cannot redirect credentials to another
server. For non-local deployments, the API's CORS allowlist must also permit
the frontend origin.

## Talent pipeline

Open Talent pipeline from the navbar (or the existing `talent.html` URL)
and sign in as a manager or administrator. The React view supports candidate search and filtering,
registration, editing, status/stage updates, and interview notes. It uses
the protected `/talent/records` API, not the former external tracker API.
The new candidate database starts empty; no existing records were imported.
External copies remain in the former service until their ownership and
removal are resolved.

## Run locally

Use Node 22.12+ and start the API first. Configure the required
`JWT_SECRET_KEY` and `ACCESS_TOKEN_EXPIRE_MINUTES` environment variables as
described in the [API authentication guide](../../services/api/README.md#authentication-and-accounts):

```sh
cd services/api
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

Then start the backoffice in a separate terminal from the repository root:

```sh
cd uis/backoffice
npm install
npm run dev
```

Open `http://localhost:5173`.

## Production routing

Deploy this app separately from the public website. Configure the static host
to serve `index.html` for unknown application paths (for example, `/login`,
`/account/profile`, and `/candidates/123`) while serving real assets normally.
BrowserRouter requires this SPA fallback for direct links and refreshes.
Vite's development and preview servers support it.

## Check

From this folder:

```sh
npm test
npm run build
```

The build includes TypeScript checking. Tests cover registration payloads and
field errors, persistent sessions, fresh bearer headers, profile requests,
401/403 behavior, stale-session races, cancellation, supplier requests,
multipart incident upload, authenticated CSV downloads/errors, public reset
payloads, and authenticated password changes. Jest additionally tests
candidate validation and date/date-time formatting with valid and invalid
inputs, plus empty form creation. Password recovery requires the AUTH-03 API
endpoints and Resend configuration.
