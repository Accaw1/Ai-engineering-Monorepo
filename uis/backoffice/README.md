# Brasaland Backoffice

Dependency-free internal web interface for Brasaland Operations.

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
out or reloading clears the session. This sign-in applies only to the supplier
page; incident analysis does not yet send authentication tokens.

The supplier page uses `http://localhost:8000` by default. To use another API,
set `window.BRASALAND_API_URL` in trusted page configuration before loading
`suppliers.js`. Remote APIs must use HTTPS. The `api` URL query parameter is
not accepted by this page, so a link cannot redirect credentials to another
server. For non-local deployments, the API's CORS allowlist must also permit
the frontend origin.

## Run locally

Start the API first:

```sh
cd services/api
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

Then serve the static frontend from the repository root:

```sh
python -m http.server 5173 --directory uis/backoffice
```

Open `http://localhost:5173`.

## Check

The frontend has no package dependencies. Validate its JavaScript syntax from
this folder with:

```sh
node --check app.js
node --check suppliers.js
node --test supplier-api.test.mjs
```
