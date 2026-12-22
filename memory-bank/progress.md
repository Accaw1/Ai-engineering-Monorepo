# Progress — State of Development

Last updated: 2026-12-22

> What exists, what works, what's next. Update this file in the same branch as any change to product folders (enforced by the [`update-memory-bank`](../.agents/skills/update-memory-bank/SKILL.md) skill).

## Completed

| Date merged | Milestone | Deliverable | Paths |
| --- | --- | --- | --- |
| 2026-11 | M0 | Company chosen (Brasaland). `CONTEXT.md` replaced with the Brasaland context | `CONTEXT.md`, `company-choice.md` |
| 2026-11 | M1 — Web | Public website: landing, 14 locations, dietary options, Brasa Points signup with email offers, contact form (local validation only) | `uis/website` |
| 2026-11 | M2 — Programming fundamentals | Operations core for Felipe Guerrero: types, filters, search, multi-currency financials, location scoring, reports, validations, tests, test page, 14-restaurant sample data | `packages/brasaland-operations`, `BRIEFING.md` |
| 2026-11 | M3 — Frontend app | Talent Pipeline Tracker for Ashley Turner (Executive Assistant search) on the external Talent Tracker API | `uis/talent-pipeline-tracker` |
| 2026-11-17 | M4 — Agent infrastructure | Memory bank, `AGENTS.md`, scoped rules and the `update-memory-bank` skill (PR #3) | `memory-bank/`, `AGENTS.md`, `CLAUDE.md`, `.agents/` |
| 2026-11-25 | M5 — Backend architecture | Layered modular-monolith proposal for the central API, domain routers and frontend/backend boundaries | `docs/ARCHITECTURE_PROPOSAL.md` |
| 2026-12-01 | M6 — Incident report analysis | Shared CSV validator and metrics, terminal export, FastAPI upload/export endpoints, and an internal upload/results UI | `scripts/analyze.py`, `services/api/`, `uis/backoffice/` |
| 2026-12-03 | Supplier directory | TinyDB supplier API, initial import and procurement backoffice (PR #7) | `services/api/`, `uis/backoffice/` |
| 2026-12-04 | API authentication | TinyDB users and profiles, JWT login, account permissions and staff-only internal routes | `services/api/` |
| 2026-12-04 | Supplier directory fixes | Missing supplier deletion returns 404 across supported TinyDB versions; supplier page uses staff sign-in and bearer tokens (PR #9) | `services/api`, `uis/backoffice` |
| 2026-12-08 | React migration and navigation | Incident/supplier React views, integrated talent, shared backoffice navbar and authenticated incident requests; public React site with preserved entry URLs and local forms (PR #11) | `uis/backoffice`, `uis/website`, `memory-bank` |
| 2026-12-08 | AUTH-02 frontend authentication | Login, registration, editable profile, localStorage JWT lifecycle and clean guarded routes; public website unchanged (PR #12) | `uis/backoffice`, `memory-bank` |
| 2026-12-08 | AUTH-03 password recovery and change | API and backoffice password recovery, Resend delivery and session revocation (PR #13); live inbox verification remains pending | `services/api`, `uis/backoffice`, `memory-bank` |

## In progress

| Started | Milestone | Deliverable | Paths |
| --- | --- | --- | --- |
| 2026-12-09 | Error handling audit | Structured and sanitized API failures, frontend recovery, and safer command-line error reporting; pending review | `services/api`, `uis/`, `scripts/`, `skills/data-analysis`, `packages/brasaland-operations` |
| 2026-12-10 | AUTH-088 API test coverage | 38 passing API tests with 95.52% auth coverage and 92.43% supplier/incident coverage, plus four backoffice Jest utility tests | `services/api/tests`, `services/api/TESTING.md`, `uis/backoffice/tests` |
| 2026-12-22 | Container deployment | Production Compose stack with Caddy, public website, private backoffice and backend; HTTPS and external verification remain pending | `compose.production.yml`, `Caddyfile`, `services/Dockerfile`, `uis/` |

## What works today

- Website builds and its validation tests pass (`uis/website`: `npm test`, `npm run build`).
- Operations package typechecks and its test suite passes (`packages/brasaland-operations`: `npm run check`).
- All backoffice views build with Vite/React/TypeScript and use the protected
  Brasaland API through one persistent JWT session and shared navbar.
- The website has React home, signup and contact views, shared navigation and
  footer, preserved HTML entry URLs, and local-only validated forms.
- Incident analyzer tests match 100 total, 96 valid, 4 invalid, all category/status counts and a 3.46 satisfaction average.
- FastAPI accepts incident CSV uploads and exports the latest aggregate as `results.csv`.
- Backoffice uploads files through a picker or drag-and-drop and displays all required metrics.
- The supplier API seeds 15 records, validates country currencies, and supports
  filters, rate updates and status changes; the backoffice provides the directory.
- The API supports JWT login, user and profile management, staff-only suppliers
  and incidents, and per-uploader incident exports.
- The API exposes manager/admin-only candidate and note operations against a
  separate, initially empty TinyDB database. No existing records were imported.
- Supplier, talent and incident views require manager/admin sign-in. Supplier
  list, registration, rate and status requests and incident upload/download
  carry bearer tokens. Reload restores valid sessions; sign-out and protected
  401 responses clear them. Authorization failures (403) retain profile access.
- Login and registration use the existing auth endpoints. Ordinary users land
  on their editable profile; staff users land on incidents. Registration errors
  appear beside fields, including duplicate email and password byte limits.
- Profile displays email and linked data from `/auth/me`, updates contact fields
  through `/profiles/me`, and supports clearing optional fields.
- React migration checks: 12 website validation tests and 7 backoffice client
  tests pass; both production builds pass, including the backoffice typecheck.
  Browser checks used synthetic API responses for shared-session navigation,
  supplier rate/status/filter operations, incident analysis/export, and public
  form validation/reset and dependent selects. Public mobile navigation passed.
- AUTH-02: 12 backoffice transport tests and the TypeScript/production build
  pass. Real isolated-API browser checks cover registration, field errors,
  login, profile persistence, bearer requests, route guards, logout, 401
  handling, 403 session retention, staff navigation, legacy links, mobile
  profile layout and explicit network-failure recovery. Public pages open
  without tokens.
- AUTH-03 adds Resend reset emails, generic forgot-password confirmations,
  expiring single-use signed reset tokens, and current-password changes.
  All password updates revoke every session and outstanding reset link.
- AUTH-03 checks: 29 API tests, 14 backoffice transport tests, and the backoffice
  TypeScript/production build pass. `uv` was unavailable in the validation
  environment; API tests ran with the existing virtual-environment Python.
  Browser checks against an isolated API with captured Resend requests verify
  generic responses, disabled duplicate submissions, matching-password checks,
  invalid/missing/reused links, password byte validation, old/new login,
  current-password errors, session revocation, mobile layout, network-failure
  feedback and success notices.
  Live provider/inbox delivery remains unverified until local configuration.

## Not built yet

- `services/api` lacks production persistence and the other central domains.
- Other internal Operations views beyond incidents and suppliers remain unbuilt.
- No data pipelines, agents, MCP servers, workflows or root `docker-compose.yml`.

## Planned next steps (in rough priority order)

1. Configure Resend and verify live reset-email delivery, then review AUTH-03. Configure clean-route SPA hosting and production persistence/deployment protections before real customer files are processed.
2. Extend `services/api/` with locations, menus and sales endpoints, keeping M2 domain rules synchronized through shared test vectors.
3. Extend `uis/backoffice/` with operations sales dashboards per location in USD + COP, then the executive overview (Mariana).
4. Data pipeline from POS/spreadsheet exports: `data/raw` → `data/pipelines` → `data/process`.
5. Automations in `workflows/`: no-sales alert during opening hours, and the weekly report every Monday at 7am.
6. AI layer in `agents/`: executive natural-language assistant, ingredient demand forecasting, menu personalisation.

## Known problems

- See "Known issues / tech debt" in [`techContext.md`](./techContext.md).
