# Brasaland API

The centralized FastAPI service for Brasaland Digital.

## Incident analysis

`POST /api/incidents/analyze` accepts a UTF-8 CSV under the multipart field
`file`, validates every record, and returns aggregate totals. Invalid records
are counted by rule and excluded from category, status, and satisfaction
metrics. `GET /api/incidents/results/export` returns the latest aggregate as
`results.csv`.

## Run

From this folder with Python 3.11+:

```sh
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

Open `http://localhost:8000/docs` for the OpenAPI interface.

## Test

```sh
uv run python -m unittest discover -s tests -v
```

No database is required. The latest successful analysis is held in process
memory until the API restarts.
