# Brasaland Backoffice

Internal Brasaland React/TypeScript application served by Vite. Incidents,
suppliers, talent, and account management share a responsive navbar, React
Router, and one persistent JWT session. AUTH-02 is integrated into the existing
Vite/React app rather than introducing a separate Next.js authentication app.

Routes are `/` (incidents), `/suppliers`, `/talent`, `/candidates/...`,
`/login`, `/register`, and `/account/profile`. The existing `index.html`,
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

The public website is separate and remains fully public, with no auth guard.
Role checks in the frontend are navigation aids; the API enforces authorization.
Use HTTPS and protect against script injection: `localStorage` tokens are
accessible to JavaScript on the frontend origin.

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
multipart incident upload, and authenticated CSV downloads/errors.
No backend changes are required.
