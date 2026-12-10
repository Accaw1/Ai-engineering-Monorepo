# API testing

## Test plan

The authentication tests exercise endpoint decisions, permissions, and stored
account changes. They do not assert framework serialization or HTTP plumbing.
Each endpoint has a normal case, a boundary/edge case, and a failure case:

| Endpoint | Happy path | Edge case | Failure mode |
| --- | --- | --- | --- |
| `POST /users` | Create a normalized account with a user role | Reject an empty/oversized password and duplicate email | Reject invalid or unexpected fields |
| `POST /auth/login` | Authenticate JSON and form credentials | Accept normalized email casing | Reject wrong credentials, inactive users, and malformed payloads |
| `GET /auth/me` | Return the authenticated account and profile | Accept a compatible legacy token; do not expose credentials | Reject missing, expired, malformed, or revoked tokens |
| `POST /auth/forgot-password` | Request a reset for a registered account | Keep registered, unknown, and inactive-account responses identical | Keep the response generic when email delivery fails |
| `POST /auth/reset-password` | Change the password and revoke sessions | Reject a reused or superseded reset link | Reject expired, malformed, wrong-purpose, and invalidated tokens |
| `POST /auth/change-password` | Change the password and revoke sessions | Enforce the UTF-8 password byte limit | Reject a wrong current password or missing authentication |
| `GET /users` | Allow an administrator to list accounts | Handle a list containing only the current account | Reject unauthenticated and non-admin callers |
| `GET /users/{id}` | Allow an account owner to read their account | Return not found for a missing account | Reject a caller reading another account |
| `PUT /users/{id}` | Allow an administrator to update another account | Reject null credential fields and invalid roles | Reject duplicate emails and self-service password bypass |
| `DELETE /users/{id}` | Allow an administrator to delete an account and profile | Return not found for a missing account | Reject deleting another account without admin rights |
| `GET /profiles/me` | Return the caller's linked profile | Preserve unset optional fields | Reject missing authentication or a missing stored profile |
| `PUT /profiles/me` | Update the caller's profile | Clear optional fields and reject oversized values | Reject missing authentication or a missing stored profile |

The JWT cases include tokens missing their required expiration claim and tokens
with malformed expiration data. AI-assisted review highlighted these fail-closed
cases because a signed token must not be accepted solely because its signature
is valid.

## Run tests

Run these commands from `services/api/` after `uv sync`:

```sh
uv run pytest
uv run pytest --cov=app.domains.auth --cov=app.domains.users --cov=app.domains.profiles --cov=app.auth_security --cov=app.auth_store --cov=app.password_recovery --cov-report=term-missing --cov-fail-under=70
```

The coverage command measures authentication endpoint, authorization, account
storage, and password-recovery logic, and fails if combined coverage is below
70%. Existing supplier, incident-analysis, and talent behavior remains covered
by the API test suite as well.

## Latest verification

On 2026-12-10, `uv run pytest` passed all 38 tests. The authentication-focused
coverage command passed with **95.52% combined coverage**, exceeding the 70%
threshold. The general `uv run pytest --cov` command measured **93% overall**;
the supplier endpoint module measured 100%, incident analysis 92%, and the
incident router 85%.

To verify the supplier and incident endpoint groups against the supplemental
60% target:

```sh
uv run pytest --cov=app.domains.suppliers --cov=app.domains.incidents.analysis --cov=app.domains.incidents.router --cov-fail-under=60
```

The latest run passed with **92.43% combined coverage** across those modules.

## Backoffice TypeScript utilities

The separate `uis/backoffice` project has Jest tests for `validateCandidate`,
`formatDate`, and `formatDateTime`, each with valid and invalid inputs. An
additional happy-path test covers `emptyFormValues`. From `uis/backoffice/`,
run:

```sh
npm test
npm run build
```

`npm test` runs the existing Node.js API-client suite and `jest --coverage`.
On 2026-12-10, the Jest suite passed 4 tests with **79.16% combined statement
coverage** for `src/lib/format.ts` and `src/lib/validation.ts`.
