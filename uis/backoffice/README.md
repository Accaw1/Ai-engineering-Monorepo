# Brasaland Backoffice

Internal Brasaland React/TypeScript application served by Vite. Incidents,
suppliers, and talent share a responsive navbar, React Router, and one
in-memory staff session.

Routes are `/#/` (incidents), `/#/suppliers`, `/#/talent`, and
`/#/candidates/...`. The existing `index.html`, `suppliers.html`, and
`talent.html` entry URLs still work. Navigation within the app does not reload
the document or clear the session.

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

Sign in with an existing manager or administrator
account. The page keeps the access token in memory only, sends it on supplier
requests, and asks for sign-in again if access expires or is revoked. Signing
out or reloading clears the session and all protected views. Incidents,
suppliers, and talent use the same session; expired or revoked access returns
the entire app to sign-in.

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
```

The build includes TypeScript checking. Tests cover staff access, session
expiry/cancellation, supplier requests, multipart incident upload, and
authenticated CSV downloads/errors. No backend changes are required.
