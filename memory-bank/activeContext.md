# Active Context — What We're Working On Now

Last updated: 2026-12-22

> Short-lived context: current focus, recent decisions and open questions. Rewrite this file whenever the focus changes. Long-term history goes in [`progress.md`](./progress.md).

## Current focus

**Container deployment** (branch `feature/production-docker`):

- `compose.production.yml` runs Caddy, the public website, private backoffice
  and backend on a bridge network. Caddy strips `/api` before forwarding to
  the backend.
- Local website and API proxy checks pass; HTTPS and access from outside the
  server remain unverified.

## Previous focus

**AUTH-088 authentication API test suite** (branch `feature/error-handling-audit`):

- `services/api/TESTING.md` records happy-path, edge-case and failure cases for
  every account and authentication endpoint, with run commands and coverage.
- `uv run pytest` passes 38 tests; pytest-cov reports 95.52% across the
  authentication endpoint, authorization, account-store and recovery modules.
- New cases include malformed/inactive login, missing users, missing/corrupt
  profiles, and password byte-boundary validation.
- The backoffice `npm test` command also runs four Jest utility tests; the
  tested formatting and validation modules report 79.16% statement coverage.

The existing error-handling audit on this branch:

- The API returns generic structured 500 responses and sanitized validation
  errors; backoffice request errors and React render failures offer recovery.
- The incident, supplier-seeding, admin, and pandas scripts report expected
  failures without raw storage paths or data. The operations test page avoids
  displaying raw exception details.
- Browser verification covered a supplier failure/retry and render recovery
  with synthetic responses. Live Resend delivery remains unverified.

## Recent work: AUTH-03 password recovery and change

- React migration was merged in PR #11; AUTH-02 was merged in PR #12.
- The developer chose Resend and approved invalidating all sessions on
  password reset/change, with current-password verification for self-service
  updates. Administrators retain management of other accounts.
- The existing API now provides `/auth/forgot-password`, `/auth/reset-password`
  and protected `/auth/change-password`. Reset links are signed, expire after
  30 minutes by default (configurable from 15 to 60), and have a single-use
  SHA-256 digest stored in the user's TinyDB record.
- Every password update rotates a private credential version, invalidating
  all existing access tokens and outstanding reset links. Legacy accounts
  remain readable without a manual migration.
- The backoffice includes `/forgot-password`, `/reset-password?token=…` and
  guarded `/account/change-password`, with matching-password checks, clear
  errors and login confirmations that survive the logout guard redirect.
- Resend delivery uses the standard-library HTTPS client, with no new package.
  The developer will configure the key locally; live inbox delivery is not yet
  verified. Isolated API/browser tests captured provider requests instead.
- Configure `RESEND_API_KEY`, `PASSWORD_RESET_URL` and an authorized sender.
  The onboarding sender can reach only the Resend account email. Do not
  create a secret `.env` file in this checkout; it is not ignored.
- The developer approved retaining Vite/React for the Next.js-oriented AUTH-02
  exercise, clean BrowserRouter routes, and profile-only access for ordinary
  users. Staff tools remain manager/admin-only; no new dependencies are needed.
- The backoffice includes `/login`, `/register`, and `/account/profile`.
  Registration sends optional profile fields and signs in automatically;
  profile updates use the existing protected API.
- JWTs now persist in `localStorage` under `brasaland.access_token`. Every
  protected request reads the current token. Logout and protected 401 responses
  remove it and return to login; 403 preserves the session and reports denial.
- Bootstrap validates stored tokens through `/auth/me`; network/storage errors
  show explicit recovery actions. Legacy HTML and root hash links still work.
- [`services/api`](../services/api) now has manager/admin-only talent endpoints
  backed by an initially empty TinyDB database. Existing tracker UI validation
  is enforced by the API, with developer approval.
- The React talent pipeline is integrated into the backoffice and the
  standalone tracker was removed. Existing external records remain outside
  Brasaland login; do not import data until an approved export is available.
- Incidents, suppliers and talent share the guarded React backoffice. Ordinary
  users are redirected to profile rather than mounting staff views.
- The public website now uses React and React Router, retaining its HTML entry
  URLs, home-section links, styling, and local-only forms. Existing validators
  are reused; no backend or financial rules changed.
- AUTH-03 leaves the public website unchanged and entirely public.
- Memory-bank reorganization remains outside this migration. TinyDB is not
  production-ready; external candidate data is unchanged.

## What the proposal says (pending CTO review, not accepted decisions yet)

- **Pattern:** a modular monolith in one FastAPI app, layered per domain (router → service → repository), with adapters only for the two POS systems. Consistent with D3 in [`techContext.md`](./techContext.md).
- **Domains / routers** under `/api/v1`: locations, menu-items, sales, waste, suppliers, telemetry, reports. Customers come later.
- **Proposed technical choices:** Python 3.12 + uv, PostgreSQL + SQLAlchemy 2 + Alembic, Pydantic v2 + pydantic-settings, money as `Decimal`, UTC timestamps with per-location day boundaries, explicit CORS origins from `CORS_ORIGINS`.

Treat these as proposals. Record a point as a `D#` row in `techContext.md` only after the CTO accepts it.

## Recent decisions

- The terminal script and API share one Python analyzer; validation and metric code is not duplicated.
- The React backoffice retains the paper/ink/flame/olive palette and DM Sans / DM Serif Display typography.
- The canonical fixture is `scripts/incidents-brasaland.csv`; tests prove the required 100-row parity.

## Open questions (ask the developer; don't decide alone)

1. How will approved candidate records be exported and imported into the new database?
2. How will existing external candidate records be identified and removed safely?
3. When do we add a root workspace (pnpm/npm workspaces) and local-development `docker-compose.yml`?
4. When should the fixed 1 USD = 4000 COP rate be replaced by a real FX source?
5. **API vs TypeScript domain rules:** `systemPatterns.md` says the API must reuse the validation rules in `packages/brasaland-operations`, but the API is Python. The proposal suggests a Python re-implementation checked against shared test vectors in `shared/`. Needs CTO confirmation.
6. **Time zones:** the proposal moves daily aggregates from the runtime's local zone to per-location zones. That changes an existing rule.
7. **Production database, backups, HTTPS and rate limiting** for `services/api` before real customer files are processed.

## Next immediate step

Configure Resend locally and verify real inbox delivery, then review AUTH-03.
Configure SPA fallback and production persistence/deployment protections before
processing real customer data. Handle memory-bank reorganization and
development dependency advisories separately.
