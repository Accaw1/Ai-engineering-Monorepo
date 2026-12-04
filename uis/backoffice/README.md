# Brasaland Backoffice

Internal Brasaland interface. Vite serves the existing incident and supplier
pages and the React/TypeScript talent pipeline.

## Incident analysis

The `/` page accepts an incident CSV through a file picker or drag-and-drop,
uploads it to `POST /api/incidents/analyze`, displays validation and aggregate
metrics, and downloads the latest result from
`GET /api/incidents/results/export`. Customer rows and identifiers are never
rendered in the interface.

## Supplier directory

The Suppliers navigation item opens `suppliers.html`. The page loads the
supplier directory from the API, filters by country and category, registers
suppliers, and updates rates and active/suspended status. Rates are displayed
in the supplier's market currency. Start the API before opening the page.

Sign in on the Suppliers page with an existing manager or administrator
account. The page keeps the access token in memory only, sends it on supplier
requests, and asks for sign-in again if access expires or is revoked. Signing
out or reloading clears the session. The supplier and talent pages each have
their own in-memory session; incident analysis does not yet send tokens.

The supplier and talent pages use `http://localhost:8000` by default. To use another API,
set `window.BRASALAND_API_URL` in trusted page configuration before loading
the page's module. Remote APIs must use HTTPS. The `api` URL query parameter is
not accepted by these pages, so a link cannot redirect credentials to another
server. For non-local deployments, the API's CORS allowlist must also permit
the frontend origin.

## Talent pipeline

Open `talent.html` from the backoffice navigation and sign in as a manager or
administrator. The React view supports candidate search and filtering,
registration, editing, status/stage updates, and interview notes. It uses
the protected `/talent/records` API, not the former external tracker API.
The new candidate database starts empty; no existing records were imported.
External copies remain in the former service until their ownership and
removal are resolved.

## Run locally

Use Node 22.12+ and start the API first:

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

## Check

From this folder:

```sh
npm test
npm run build
node --check app.js
node --check suppliers.js
```
