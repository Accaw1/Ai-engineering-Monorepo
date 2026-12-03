# Brasaland API

The centralized FastAPI service for Brasaland Digital.

## Incident analysis

`POST /api/incidents/analyze` accepts a UTF-8 CSV under the multipart field
`file`, validates every record, and returns aggregate totals. Invalid records
are counted by rule and excluded from category, status, and satisfaction
metrics. `GET /api/incidents/results/export` returns the latest aggregate as
`results.csv`.

## Supplier directory

The supplier directory uses TinyDB and seeds the 15 suppliers supplied for
this milestone when the database is first initialized. Run the seeder
explicitly from this folder with `uv run seed`; it prints the number inserted
and skips existing supplier names in the same country. Running it explicitly
can restore a deleted seed record; normal server restarts do not.

- `POST /suppliers` creates a supplier; `GET /suppliers` lists suppliers, with
  optional `country` and `category` filters.
- `GET /suppliers/{id}` retrieves one supplier.
- `PATCH /suppliers/{id}/rate` accepts `{"rate_per_unit": 6.8}` and records a
  UTC `updated_at`. `PATCH /suppliers/{id}/status` accepts
  `{"status": "active"}` or `{"status": "suspended"}`.
- `DELETE /suppliers/{id}` corrects erroneous records; suspend suppliers for
  normal operations.

Rates are positive and denominated in COP for Colombia or USD for the USA.
The API stores the current rate and its last-update timestamp, not a full
price history. The directory uses the supplier-specific currency contract
approved for this milestone; it does not change the operations price model.

By default the database is `~/.brasaland/suppliers.json`; set
`BRASALAND_SUPPLIERS_DB` to choose another file. Back it up and restrict access:
it contains procurement contact details. TinyDB access is synchronized within
one process only: run **one API worker**, do not run the seeder concurrently
with the server, and do not share the database between processes. The API has
no authentication; deploy only in a trusted environment until access control,
backups and production persistence are in place.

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

Incident analysis results are held in process memory until the API restarts;
supplier records persist in the TinyDB file.
