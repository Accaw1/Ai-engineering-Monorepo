# Progress — State of Development

Last updated: 2026-12-04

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

## In progress

| Started | Milestone | Deliverable | Paths |
| --- | --- | --- | --- |
| 2026-12-04 | React migration and talent integration | Talent pipeline moved to Vite/React backoffice and protected API; remaining frontend migration and memory-bank reorganization remain | `services/api`, `uis/backoffice`, `uis/website`, `memory-bank` |

## What works today

- Website builds and its validation tests pass (`uis/website`: `npm test`, `npm run build`).
- Operations package typechecks and its test suite passes (`packages/brasaland-operations`: `npm run check`).
- The backoffice talent pipeline builds with Vite/React and uses the protected Brasaland API.
- Incident analyzer tests match 100 total, 96 valid, 4 invalid, all category/status counts and a 3.46 satisfaction average.
- FastAPI accepts incident CSV uploads and exports the latest aggregate as `results.csv`.
- Backoffice uploads files through a picker or drag-and-drop and displays all required metrics.
- The supplier API seeds 15 records, validates country currencies, and supports
  filters, rate updates and status changes; the backoffice provides the directory.
- The API supports JWT login, user and profile management, staff-only suppliers
  and incidents, and per-uploader incident exports.
- The API exposes manager/admin-only candidate and note operations against a
  separate, initially empty TinyDB database. No existing records were imported.
- The supplier page supports manager/admin sign-in, in-memory sessions and
  authenticated list, registration, rate and status requests.

## Not built yet

- `services/api` lacks production persistence and the other central domains.
- The incident page does not yet authenticate to protected API routes.
- Other internal Operations views beyond incidents and suppliers remain unbuilt.
- No data pipelines, agents, MCP servers, workflows, infra or root `docker-compose.yml`.

## Planned next steps (in rough priority order)

1. Connect the backoffice to authentication and decide on production persistence and deployment protections before real customer files are processed.
2. Extend `services/api/` with locations, menus and sales endpoints, keeping M2 domain rules synchronized through shared test vectors.
3. Extend `uis/backoffice/` with operations sales dashboards per location in USD + COP, then the executive overview (Mariana).
4. Data pipeline from POS/spreadsheet exports: `data/raw` → `data/pipelines` → `data/process`.
5. Automations in `workflows/`: no-sales alert during opening hours, and the weekly report every Monday at 7am.
6. AI layer in `agents/`: executive natural-language assistant, ingredient demand forecasting, menu personalisation.

## Known problems

- See "Known issues / tech debt" in [`techContext.md`](./techContext.md).
