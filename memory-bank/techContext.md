# Tech Context — Stack, Decisions and Constraints

Last updated: 2026-12-04

> Technical context. Where code goes is defined in [`systemPatterns.md`](./systemPatterns.md). Business context is in [`projectbrief.md`](./projectbrief.md).

## Repository

- A **monorepo** created from the 4Geeks AI Engineering company-project template. GitHub: `Accaw1/Ai-engineering-Monorepo`. Default branch: `main`.
- **No root workspace runner.** There is no root `package.json`, no pnpm/turbo workspace and no `docker-compose.yml` yet. **Each project is installed and run from its own folder** with its own `package.json` and `package-lock.json` (npm).
- Dev environment: `.devcontainer/` (Codespaces). Image `universal:2`, Node **22**, Python with `uv`. pnpm is enabled through corepack but unused. Forwarded ports: **3000** (Next.js / test pages), **5173** (Vite), **8000** (reserved for the FastAPI API), **5678** (reserved for n8n).
- Most template folders have bilingual READMEs: `README.md` (EN) + `README.es.md` (ES).

## Existing projects (what is already in the repo)

| Path | What it is | Stack | Verify commands (run inside the folder) |
| --- | --- | --- | --- |
| `uis/website` | Public Brasaland site: landing `/`, Brasa Points signup `/application.html`, contact `/contact.html` (Milestone 1) | Vite 7, Tailwind CSS 4, semantic HTML, vanilla JS. **No backend**. Forms validate and confirm locally and store nothing | `npm install` · `npm test` (node --test) · `npm run build` |
| `packages/brasaland-operations` | `@repo/brasaland-operations`: domain types + sales/waste/margin/scoring/validation logic (Milestone 2) | TypeScript 5.7 (strict), tsx, `node:test`, http-server test page | `npm install` · `npm run check` (typecheck + tests) |
| `services/api` | Central Brasaland service; incident analysis, suppliers, authentication and talent | Python 3.11+, FastAPI, Uvicorn, python-multipart, TinyDB, python-jose, libpass with bcrypt | `uv sync` · `uv run seed` · `uv run python -m unittest discover -s tests -v` |
| `uis/backoffice` | Internal incident, supplier and People & Culture talent interfaces | Vite 7, React 19, TypeScript, React Router and Tailwind 4 for talent; existing incident and supplier pages remain HTML/CSS/JavaScript | `npm install` · `npm test` · `npm run build` · `node --check app.js` · `node --check suppliers.js` |
| `packages/shared` | `@repo/shared-types`: shared type placeholder (`Id`, `BaseEntity`) | TypeScript (no build) | — |
| `skills/data-analysis` | Product skill: pandas cleaning script + metrics reference | Python | — |

## Architectural decisions (ADR-lite)

| # | Decision | Why | Status |
| --- | --- | --- | --- |
| D1 | **One monorepo, one folder per responsibility** (see `README.md` folder guide) | Agents and humans can find things without ambiguity | Accepted |
| D2 | **Public site and internal app are separate frontends**: `uis/website` and `uis/backoffice` | Different users, auth, layout and release pace | Accepted. Backoffice created in Milestone 6 |
| D3 | **One centralized FastAPI backend** under `services/api/` with one router per domain. Extract a separate worker only when it really has to run outside the API | Template guidance: keep complexity low, avoid early microservices | Accepted. Incident router created in Milestone 6 |
| D4 | **Domain logic is pure TypeScript in `packages/`**, separate from UI and transport | Testable and reusable by the backoffice and other consumers | Accepted (`packages/brasaland-operations`) |
| D5 | **Money is always a `Price { USD, COP }`**, not a single number. Conversion uses a **fixed rate of 1 USD = 4000 COP** through `convertCurrency` | Two-currency business; the briefing fixes the rate | Accepted. Revisit when a real FX source exists |
| D6 | **Date-dependent functions take an injectable date** (`referenceDate`, `currentYear`) that defaults to today | Deterministic tests, pure functions | Accepted |
| D7 | **Per-project npm**, with no root workspace for now | The template ships without one. Adding one is a cross-cutting change | Accepted. Changing it needs confirmation |
| D8 | **Agent configuration lives in `AGENTS.md`, `.agents/` and `memory-bank/`.** It is kept separate from product AI code in `agents/`, `skills/` and `mcps/` | Don't mix tooling config with product code | Accepted (Milestone 4) |
| D9 | **Incident CSV rules and metrics live once in `services/api/app/domains/incidents/analysis.py`.** The terminal script and API both import this Python module | One validation and metric implementation for terminal, API and web consumers | Accepted (Milestone 6) |
| D10 | **The incident backoffice starts as dependency-free HTML/CSS/JavaScript** and uses the same paper/ink/flame/olive visual system as the public site and Talent Tracker | The upload workflow needs no framework state and avoids an unnecessary dependency | Accepted (Milestone 6) |
| D11 | **Supplier rates use a positive amount and the supplier's market currency**, stored in TinyDB with a UTC last-rate-update timestamp. This is a supplier-specific exception to D5, not a change to the operations `Price` contract | The supplier milestone specifies country-currency rates; the developer approved this exception and TinyDB on 2026-12-03 | Accepted for the supplier directory; use one API worker and do not run the seeder concurrently |
| D12 | **Users and profiles remain in TinyDB; JWT `sub` is the user's UUID.** Public registration creates ordinary users; suppliers and incidents require managers or admins, and incident results are per uploader | AUTH-01 and the developer's access-policy choices on 2026-12-04 | Accepted. One worker only; provision initial admins locally with `python -m app.admin` |
| D13 | **The talent pipeline lives in the Vite/React backoffice and uses manager/admin-protected FastAPI endpoints backed by TinyDB.** The new candidate database starts empty; import later only from an approved export. | Developer decisions on 2026-12-04; the existing external tracker API cannot enforce Brasaland access control | Implemented. The standalone project was removed; existing external records remain there. |
| D14 | **Migrate the public website to Vite/React**, retaining the separation from the internal backoffice. | Developer decision on 2026-12-04 | Planned. |

## Technical constraints

- **Node 22+** for every JS/TS project. **TypeScript strict**. ES modules (`"type": "module"`).
- **Pure functions, no mutation** in domain logic: sorts copy before sorting, and nothing reads global state.
- **Rounding:** financial results are rounded to **2 decimals** at the end of a calculation, not at each step.
- **Time zones:** locations run in `America/Bogota` (Colombia) and `America/New_York` (Florida). Today, `calculateDailyRevenue` matches calendar days in the **runtime's local time zone**. Don't change that behaviour without a decision recorded here.
- **The website has no backend.** It must not send or store form data until a `services/` endpoint exists and the developer approves wiring it.
- **Backoffice transition:** the talent page uses React and Vite; incident and supplier pages are still vanilla. Supplier and talent logins use separate in-memory sessions.
- **Secrets:** never commit `.env*` files except `.env.example`. `node_modules/` and `dist/` are git-ignored per project. **The root `.gitignore` is empty**, so check `git status` before committing.
- **API authentication:** `JWT_SECRET_KEY` and `ACCESS_TOKEN_EXPIRE_MINUTES` are required at startup. `libpass[bcrypt]` is constrained to 1.9.4 because later libpass releases no longer provide the bcrypt extra. TinyDB is not a production multi-process database; backups, HTTPS and external rate limiting are still needed.
- **Talent data:** `BRASALAND_TALENT_DB` selects the sensitive candidate and note database. The new API requires manager/admin access; existing external copies are not protected by it and are not imported automatically.
- **External dependencies:** Tailwind CDN on the operations test page (needs internet). Legacy talent records remain in the former external tracker service.

## Known issues / tech debt

- `.devcontainer/post-create.sh` runs `uv sync` at the repository root; the API Python project is in `services/api/`, so its dependency install is run from that folder.
- `packages/shared` has no `README.md` and is still a placeholder. Domain types live in `packages/brasaland-operations/src/types/models.ts`. Move them into shared types only when a second consumer (backoffice or API client) needs them.
- The legacy external talent records have not been imported or deleted; ownership and an approved export must be established.
