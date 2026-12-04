# Active Context — What We're Working On Now

Last updated: 2026-12-04

> Short-lived context: current focus, recent decisions and open questions. Rewrite this file whenever the focus changes. Long-term history goes in [`progress.md`](./progress.md).

## Current focus

**Supplier directory authentication** (branch `fix/supplier-auth`):

- [`services/api`](../services/api) provides TinyDB users and profiles, JWT
  login, owner/admin account access, and staff-only supplier and incident routes.
- The supplier page supports manager/admin sign-in and sends bearer tokens.
  Incident exports are scoped to the uploader, but the incident page does
  not yet send authentication tokens.
- TinyDB is a single-process development solution; production persistence,
  backups, HTTPS and external rate limiting remain necessary before deployment.

## What the proposal says (pending CTO review, not accepted decisions yet)

- **Pattern:** a modular monolith in one FastAPI app, layered per domain (router → service → repository), with adapters only for the two POS systems. Consistent with D3 in [`techContext.md`](./techContext.md).
- **Domains / routers** under `/api/v1`: locations, menu-items, sales, waste, suppliers, telemetry, reports. Customers come later.
- **Proposed technical choices:** Python 3.12 + uv, PostgreSQL + SQLAlchemy 2 + Alembic, Pydantic v2 + pydantic-settings, money as `Decimal`, UTC timestamps with per-location day boundaries, explicit CORS origins from `CORS_ORIGINS`.

Treat these as proposals. Record a point as a `D#` row in `techContext.md` only after the CTO accepts it.

## Recent decisions

- The terminal script and API share one Python analyzer; validation and metric code is not duplicated.
- The static backoffice uses the same paper/ink/flame/olive palette and DM Sans / DM Serif Display typography as existing UIs.
- The canonical fixture is `scripts/incidents-brasaland.csv`; tests prove the required 100-row parity.

## Open questions (ask the developer; don't decide alone)

1. Should `uis/talent-pipeline-tracker` move into `uis/backoffice` once the backoffice exists?
2. Should a later backoffice feature introduce a frontend framework, or continue extending the dependency-free app?
3. When do we add a root workspace (pnpm/npm workspaces) and `docker-compose.yml`?
4. When should the fixed 1 USD = 4000 COP rate be replaced by a real FX source?
5. **API vs TypeScript domain rules:** `systemPatterns.md` says the API must reuse the validation rules in `packages/brasaland-operations`, but the API is Python. The proposal suggests a Python re-implementation checked against shared test vectors in `shared/`. Needs CTO confirmation.
6. **Time zones:** the proposal moves daily aggregates from the runtime's local zone to per-location zones. That changes an existing rule.
7. **Production database, backups, HTTPS and rate limiting** for `services/api` before real customer files are processed.

## Next immediate step

Authenticate the incident page, then choose production persistence and deployment protections for the API.
