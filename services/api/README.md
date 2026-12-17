# Brasaland API

The centralized FastAPI service for Brasaland Digital.

Unexpected request failures return a structured, generic JSON error with status
500. Validation responses omit submitted values and unknown field names.
Logs identify the exception class without exception text or request data.
The local admin and supplier seeding commands report storage failures on stderr
and exit non-zero without exposing database paths or account data.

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
  deletes its profile. Self-service password changes, including admins changing
  their own password, must use `/auth/change-password` instead of `PUT /users/{id}`.
  Admins can still set another user's password.
- `GET` and `PUT /profiles/me` access only the caller's profile. Passwords
  must contain 1â€“72 UTF-8 bytes without NUL and are stored as bcrypt hashes. Emails are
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
Deleting or disabling an account blocks its existing tokens. Every password
update rotates a private credential version, invalidating all existing access
tokens and pending reset links. Legacy accounts are supported without a manual
data migration; their old tokens also stop working after password rotation.

## Password recovery and change (AUTH-03)

- `POST /auth/forgot-password` accepts `{"email":"account@example.com"}`.
  Valid requests always return 200 with the same generic confirmation for
  registered, unknown, and inactive addresses. Sending happens in a background
  task. Delivery/configuration failures are logged without addresses, keys or
  tokens and do not disclose account existence in the response.
- `POST /auth/reset-password` accepts `{"token":"â€¦","new_password":"â€¦"}`.
  Invalid, expired, superseded or used tokens return 400. A successful reset
  updates the bcrypt hash and invalidates the reset link and all sessions.
- `POST /auth/change-password` requires bearer authentication and accepts
  `{"current_password":"â€¦","new_password":"â€¦"}`. Wrong current passwords
  return 400; success signs out every session, including the caller. Missing
  or invalid authentication returns 401. Standard payload validation is 422.

Reset JWTs have a distinct purpose and a random identifier. Only their SHA-256
digest is stored on the user record. Signature, expiry, purpose, credential
version and the stored digest are checked before one locked TinyDB update
changes the password and consumes the token. Only the latest requested link
works. Reset tokens cannot authenticate API calls. Keep the one-worker
restriction: TinyDB locking does not coordinate separate processes.
Changing an account's email also invalidates its pending reset link.

### Resend configuration

Set these variables in the API process environment or your secret manager:

| Variable | Value |
| --- | --- |
| `RESEND_API_KEY` | Your Resend API key; required for real email delivery |
| `RESEND_FROM_EMAIL` | Authorized sender; defaults to `Brasaland <onboarding@resend.dev>` for development |
| `PASSWORD_RESET_URL` | Trusted frontend URL, such as `http://localhost:5173/reset-password` locally or your deployed HTTPS `/reset-password` URL; no query string, fragment or credentials |
| `PASSWORD_RESET_EXPIRE_MINUTES` | Integer from 15 to 60; defaults to 30 |

`JWT_SECRET_KEY` and `ACCESS_TOKEN_EXPIRE_MINUTES` remain required. No email
SDK dependency is needed: the API uses Resend's HTTPS REST endpoint with a
10-second timeout and no redirects. Both mobile-readable HTML and plain text
contain the reset link. The frontend URL comes only from trusted configuration,
never a request Host header.

Do not hardcode keys, paste them into chat, or commit them. This checkout does
not ignore `.env` files; use process environment variables rather than creating
a secret file here. Sender restrictions apply: Resend's onboarding sender
can send only to your Resend account email. To send to other recipients,
[verify a domain and configure its sender](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain).
API acceptance is not a guarantee of inbox delivery; monitor provider delivery
status and the API's error logs.

For a live check, configure your key locally, register your permitted recipient,
request a link at the backoffice `/forgot-password`, and open the email.
Reset the password, confirm the old password and old sessions fail, and confirm
reusing the link returns 400. Then test `/account/change-password` after login.
Automated tests mock Resend; live delivery requires your configured account.
Use HTTPS in production, redact reset-token query strings from frontend access
logs, and add gateway abuse protection before public deployment.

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
and establish backups and production persistence. All backoffice protected
requests use bearer authentication; the separate public website is unchanged.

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

Run from this folder. The test plan, endpoint cases, and latest coverage result
are documented in [TESTING.md](./TESTING.md).

```sh
uv run pytest
uv run pytest --cov=app.domains.auth --cov=app.domains.users --cov=app.domains.profiles --cov=app.auth_security --cov=app.auth_store --cov=app.password_recovery --cov-report=term-missing --cov-fail-under=70
```

Auth tests cover generic recovery responses, Resend payloads, expiry,
single-use/concurrent consumption, token-purpose isolation, credential-version
revocation, current-password verification and legacy-account compatibility.

Incident analysis results are held per user in process memory until the API restarts;
supplier records persist in the TinyDB file.
## Inventory API

The `/inventory` routes keep identity and inventory persistence separate: users
remain in the existing TinyDB auth store, while ingredients and their entry/exit
ledger are stored in Supabase PostgreSQL via SQLModel. Copy `.env.example` to
`.env` in this folder and set `DATABASE_URL` to the Supabase transaction-pooler
connection URI. The application loads this file at startup and creates the
inventory tables when a URL is configured. Never commit `.env` or credentials.

After registering at least one account (so seed orders can carry a real TinyDB
user UUID), load the minimum Brasaland inventory demo data with:

```sh
uv run seed-inventory
```

The seed operation is idempotent. Inventory GET endpoints are public; product
creation and inbound/outbound order writes require a bearer token. Stock is
computed from the complete entry/exit ledger and is never stored on Ingredient.
