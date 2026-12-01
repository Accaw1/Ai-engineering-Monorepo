# Active Context — What We're Working On Now

Last updated: 2026-12-01

> Short-lived context: current focus, recent decisions and open questions. Rewrite this file whenever the focus changes. Long-term history goes in [`progress.md`](./progress.md).

## Current focus

**Milestone 6: Incident report analysis** (branch `feature/incidents-analysis`):

- [`scripts/analyze.py`](../scripts/analyze.py) validates the 100-row fixture and matches every expected value in the supplied incident briefing.
- [`services/api`](../services/api) accepts multipart CSV uploads and exports the latest aggregate result. It does not retain customer-level rows.
- [`uis/backoffice`](../uis/backoffice) accepts file-picker and drag-and-drop uploads, displays validation warnings and metrics, and uses the established Brasaland palette and typography.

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
7. **Database, persistence and authentication** for `services/api` before real customer files are processed.

## Next immediate step

Merge the incident analysis PR, then choose production persistence and authentication for the API.
