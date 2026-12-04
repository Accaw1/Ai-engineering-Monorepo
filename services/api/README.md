# Brasaland API

The centralized FastAPI service for Brasaland Digital.

## Incident analysis

`POST /api/incidents/analyze` accepts a UTF-8 CSV under the multipart field
`file`, validates every record, and returns aggregate totals. Invalid records
are counted by rule and excluded from category, status, and satisfaction
metrics. `GET /api/incidents/results/export` returns the latest aggregate as
`results.csv`. These routes require a manager or administrator. Each user can
export only their own latest analysis.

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
  normal operations. A missing supplier returns 404.

Rates are positive and denominated in COP for Colombia or USD for the USA.
The API stores the current rate and its last-update timestamp, not a full
price history. The directory uses the supplier-specific currency contract
approved for this milestone; it does not change the operations price model.

By default the database is `~/.brasaland/suppliers.json`; set
`BRASALAND_SUPPLIERS_DB` to choose another file. Back it up and restrict access:
it contains procurement contact details. TinyDB access is synchronized within
one process only: run **one API worker**, do not run the seeder concurrently
with the server, and do not share the database between processes. Every supplier endpoint requires
a manager or administrator.

## Authentication and accounts

Set `JWT_SECRET_KEY` to a randomly generated secret of at least 32 UTF-8 bytes
and `ACCESS_TOKEN_EXPIRE_MINUTES` to a positive integer in the server
environment. Both are required at startup; never commit the secret. Generate
and store it with your deployment's secret manager. Rotate it if compromised;
rotation invalidates all existing tokens.

- `POST /users` registers an account with `email`, `password`, and optional
  `name`, `phone`, and `address`. Registration always creates a `user` role.
- `POST /auth/login` accepts JSON email/password and returns a bearer token.
  The OAuth2 form uses the email as `username`. Send the token in
  `Authorization: Bearer <token>`; `GET /auth/me` returns the account and
  linked profile.
- `GET /users` is admin-only. `GET`, `PUT`, and `DELETE /users/{id}` are
  limited to the account owner or an admin. Only an admin can change `role`
  (`admin`, `manager`, or `user`) or `is_active`. Deleting an account also
  deletes its profile.
- `GET` and `PUT /profiles/me` access only the caller's profile. Passwords
  must contain 1–72 UTF-8 bytes without NUL and are stored as bcrypt hashes. Emails are
  normalized to lowercase and must be unique.

To provision the first administrator, register the account first, then run
this command locally with access to the same authentication database:

```sh
uv run python -m app.admin admin@example.com
```

An administrator may subsequently assign manager or admin roles with
`PUT /users/{id}`. Public registration is not staff approval. The existing
supplier and incident routes reject ordinary users with 403.

Users and profiles are stored only in TinyDB, by default at
`~/.brasaland/auth.json`; set `BRASALAND_AUTH_DB` to choose another file.
IDs are UUIDs stored on user records, including the JWT `sub` claim; future
inventory records should refer to that value as `user_uuid`, not create SQL
user/profile tables. Restrict filesystem access and back up the auth and
supplier databases. TinyDB is not transactional across tables or processes:
run one API worker and never run the admin command or seeder concurrently with
the server. Token validation rechecks the account and role on every request.
Deleting or disabling an account blocks its existing tokens; changing a
password does not revoke them before expiry.

## Talent pipeline API

The manager/admin-only `/talent/records` endpoints provide candidate listing,
creation, retrieval, replacement and status/stage updates, plus candidate note
listing, creation and deletion. The API enforces the existing tracker UI's
candidate and note validation. Validation errors do not echo submitted data.

The database starts empty; no external records are imported automatically.
Records and notes are stored in `~/.brasaland/talent.json` by default, or at
the path specified by `BRASALAND_TALENT_DB`. This file contains sensitive
candidate information: restrict access and include it in protected backups.
TinyDB requires a single API worker and is not production-ready persistence.
The backoffice talent pipeline uses these endpoints. Existing external records
remain in the former service and are not imported automatically.

This is not yet a production deployment: use HTTPS and a trusted gateway with
login/registration rate limiting, protect the local admin command and database,
and establish backups and production persistence. The backoffice supplier
page supports staff login; the incident page does not yet send tokens.

## Run

From this folder with Python 3.11+:

```sh
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

Open `http://localhost:8000/docs` for the OpenAPI interface.
In Swagger UI, register via `POST /users`, then use **Authorize** with the
email as username and the password. Swagger obtains the JWT via `/auth/login`
and sends it on protected requests. Alternatively, log in directly and copy
the token into a client's bearer authorization header.

## Test

```sh
uv run python -m unittest discover -s tests -v
```

Incident analysis results are held per user in process memory until the API restarts;
supplier records persist in the TinyDB file.
