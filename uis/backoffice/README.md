# Brasaland Backoffice

Dependency-free internal web interface for Brasaland Operations.

## Incident analysis

The `/` page accepts an incident CSV through a file picker or drag-and-drop,
uploads it to `POST /api/incidents/analyze`, displays validation and aggregate
metrics, and downloads the latest result from
`GET /api/incidents/results/export`. Customer rows and identifiers are never
rendered in the interface.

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
```
