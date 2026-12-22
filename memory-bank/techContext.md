# Tech Context — Stack, Decisions and Constraints

Last updated: 2026-12-22

> Technical context. Where code goes is defined in [`systemPatterns.md`](./systemPatterns.md). Business context is in [`projectbrief.md`](./projectbrief.md).

## Repository

- A **monorepo** created from the 4Geeks AI Engineering company-project template. GitHub: `Accaw1/Ai-engineering-Monorepo`. Default branch: `main`.
- **No root workspace runner.** There is no root `package.json`, pnpm/turbo workspace or `docker-compose.yml`. `compose.production.yml` runs the container stack. **Each project is installed and run from its own folder** with its own `package.json` and `package-lock.json` (npm).
- Dev environment: `.devcontainer/` (Codespaces). Image `universal:2`, Node **22**, Python with `uv`. pnpm is enabled through corepack but unused. Forwarded ports: **3000** (Next.js / test pages), **5173** (Vite), **8000** (reserved for the FastAPI API), **5678** (reserved for n8n).
- Most template folders have bilingual READMEs: `README.md` (EN) + `README.es.md` (ES).

## Existing projects (what is already in the repo)

| Path | What it is | Stack | Verify commands (run inside the folder) |
| --- | --- | --- | --- |
| `uis/website` | Public Brasaland site: landing `/`, Brasa Points signup `/application.html`, contact `/contact.html` (Milestone 1) | Vite 7, React 19, React Router, Tailwind CSS 4. **No backend**. Forms validate and confirm locally and store nothing | `npm install` · `npm test` (node --test) · `npm run build` |
| `packages/brasaland-operations` | `@repo/brasaland-operations`: domain types + sales/waste/margin/scoring/validation logic (Milestone 2) | TypeScript 5.7 (strict), tsx, `node:test`, http-server test page | `npm install` · `npm run check` (typecheck + tests) |
| `services/api` | Central Brasaland service; incidents, suppliers, auth, password recovery and talent | Python 3.11+, FastAPI, Uvicorn, python-multipart, TinyDB, python-jose, libpass with bcrypt; Resend REST delivery via standard library; pytest, pytest-cov and httpx for development tests | `uv sync` · `uv run seed` · `uv run pytest` · auth coverage command in `services/api/TESTING.md` |
| `uis/backoffice` | Internal incidents, suppliers, talent and account management | Vite 7, React 19, TypeScript, BrowserRouter and Tailwind 4; localStorage JWT session, client guards and role-aware navigation; Jest and ts-jest for utility tests | `npm install` · `npm test` (Node + Jest coverage) · `npm run build` (includes typecheck) |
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
| D10 | **The incident backoffice started as dependency-free HTML/CSS/JavaScript** with the paper/ink/flame/olive visual system | Initial Milestone 6 implementation | Superseded by D15; visual system retained |
| D11 | **Supplier rates use a positive amount and the supplier's market currency**, stored in TinyDB with a UTC last-rate-update timestamp. This is a supplier-specific exception to D5, not a change to the operations `Price` contract | The supplier milestone specifies country-currency rates; the developer approved this exception and TinyDB on 2026-12-03 | Accepted for the supplier directory; use one API worker and do not run the seeder concurrently |
| D12 | **Users and profiles remain in TinyDB; JWT `sub` is the user's UUID.** Public registration creates ordinary users; suppliers and incidents require managers or admins, and incident results are per uploader | AUTH-01 and the developer's access-policy choices on 2026-12-04 | Accepted. One worker only; provision initial admins locally with `python -m app.admin` |
| D13 | **The talent pipeline lives in the Vite/React backoffice and uses manager/admin-protected FastAPI endpoints backed by TinyDB.** The new candidate database starts empty; import later only from an approved export. | Developer decisions on 2026-12-04; the existing external tracker API cannot enforce Brasaland access control | Implemented. The standalone project was removed; existing external records remain there. |
| D14 | **Migrate the public website to Vite/React**, retaining the separation from the internal backoffice. Preserve the existing HTML entry URLs with BrowserRouter and shared navigation. | Developer decision on 2026-12-04; dependency and migration approval renewed on 2026-12-08 | Merged in PR #11; remains fully public. |
| D15 | **All backoffice views use one React shell.** Incident upload and CSV export use the same authenticated client as suppliers and talent. The initial migration used HashRouter and an in-memory staff session. | Developer-approved migration and navbar on 2026-12-08; no API or financial-rule changes | Merged in PR #11. Routing and session persistence superseded by D16. |
| D16 | **AUTH-02 stays in the existing Vite/React backoffice**, using BrowserRouter and localStorage JWTs. Login, registration and editable profile share one auth context; ordinary users get profile access, staff tools require manager/admin. | Developer approved adapting the Next.js-oriented exercise, clean routes and role-aware access on 2026-12-08 | Merged in PR #12. Every protected request reads storage; 401/logout clear it, 403 preserves it. |
| D17 | **AUTH-03 uses Resend and single-use reset JWTs**, with a SHA-256 digest on the existing TinyDB user and a purpose distinct from access tokens. Every password update rotates a credential version and revokes all sessions and reset links. | Developer chose Resend and full session invalidation on 2026-12-08. Self-service changes require the current password; admin management of other users is retained | Implemented without new dependencies. Reset expiry defaults to 30 minutes (15–60 configurable); live delivery awaits local credentials. |
| D18 | **The API's endpoint and auth logic tests run under pytest**, with pytest-cov enforcing a 70% floor across authentication modules; tests keep assertions on endpoint decisions and stored account effects | AUTH-088 requires pytest coverage for authentication endpoints and a documented test plan | Implemented in `services/api/tests/`; latest measured combined auth-module coverage is 95.52% |
| D19 | **Backoffice TypeScript utility functions use Jest**, alongside the existing Node.js API-client tests | The challenge asks for Jest coverage where TypeScript utilities exist | Implemented in `uis/backoffice/tests/`; latest utility statement coverage is 79.16% |
| D20 | **Caddy fronts the production Compose stack on port 80.** `/api/*` forwards to the backend with the prefix removed; other requests go to the public website. The backoffice remains private. | Keep one public entry point and preserve the existing frontend API paths | Implemented in `compose.production.yml` and `Caddyfile`; HTTPS and outside-network access remain unverified. |

## Technical constraints

- **Error handling:** unexpected API request failures return a generic JSON
  500 and log only the exception class. Validation errors omit submitted values
  and unknown field names. Backoffice request errors are sanitized; both React
  apps provide render-failure recovery. CLI storage, CSV and export failures
  report to stderr and exit non-zero without exposing file or record contents.
- **Node 22+** for every JS/TS project. **TypeScript strict**. ES modules (`"type": "module"`).
- **Pure functions, no mutation** in domain logic: sorts copy before sorting, and nothing reads global state.
- **Rounding:** financial results are rounded to **2 decimals** at the end of a calculation, not at each step.
- **Time zones:** locations run in `America/Bogota` (Colombia) and `America/New_York` (Florida). Today, `calculateDailyRevenue` matches calendar days in the **runtime's local time zone**. Don't change that behaviour without a decision recorded here.
- **The website has no backend.** It must not send or store form data until a `services/` endpoint exists and the developer approves wiring it.
- **Backoffice routing:** `/` is incidents, `/suppliers` is procurement,
  `/talent` is the candidate list, and `/candidates/...` holds candidate
  workflows. `/login` and `/register` are public account forms;
  `/account/profile` requires a session. Staff views require manager/admin.
  Legacy HTML entry URLs and old root hash links map to clean routes.
  Production hosting must fall back to `index.html` for SPA paths.
- **Frontend sessions:** only the JWT persists, under
  `brasaland.access_token` in localStorage. Bootstrap validates via `/auth/me`;
  every protected call reads storage and sends bearer authorization. Logout and
  protected 401 responses remove it and redirect to login; 403 does not log out.
  Other tabs synchronize changes; storage/network failures have explicit retry
  and clear-session recovery. The public website has no auth guard.
- **Password recovery:** backoffice `/forgot-password` and `/reset-password`
  are public; `/account/change-password` requires a session. Forgot responses
  do not reveal registration status. Password changes require the current
  password even for admin self-service; `PUT /users/{id}` cannot bypass this.
  API resets check signature, expiry, purpose, credential version and a stored
  token digest. Password update and token consumption share one locked write.
- **Email configuration:** `RESEND_API_KEY`, optional `RESEND_FROM_EMAIL`,
  required trusted `PASSWORD_RESET_URL`, and `PASSWORD_RESET_EXPIRE_MINUTES`
  (15–60, default 30). Resend's onboarding sender reaches only the account email.
  Provider calls use HTTPS, a 10-second timeout and no redirects. Failures are
  logged without addresses/tokens/keys; forgot responses remain generic.
  Secrets belong in process environment or a secret manager, not this checkout's
  unignored `.env` files. Live email verification is still pending.
- **Frontend verification:** use `npm test` and `npm run build` in each app. The removed vanilla `app.js` and `suppliers.js` no longer have syntax-check commands. Protected agent instructions still list legacy checks and require separate approval to update.
- **Secrets:** never commit `.env*` files except `.env.example`. `node_modules/` and `dist/` are git-ignored per project. **The root `.gitignore` is empty**, so check `git status` before committing.
- **API authentication:** `JWT_SECRET_KEY` and `ACCESS_TOKEN_EXPIRE_MINUTES` are required at startup. `libpass[bcrypt]` is constrained to 1.9.4 because later libpass releases no longer provide the bcrypt extra. TinyDB is not a production multi-process database; backups, HTTPS and external rate limiting are still needed.
- **API tests:** run `uv run pytest` from `services/api/`. `services/api/TESTING.md` lists endpoint case selection and the pytest-cov command, which fails below 70% combined authentication-module coverage.
- **Backoffice utility tests:** `npm test` runs the existing Node.js API-client tests and Jest utility coverage; utility sources are under `uis/backoffice/src/lib/`.
- **Talent data:** `BRASALAND_TALENT_DB` selects the sensitive candidate and note database. The new API requires manager/admin access; existing external copies are not protected by it and are not imported automatically.
- **External dependencies:** Tailwind CDN on the operations test page (needs internet). Legacy talent records remain in the former external tracker service.

## Known issues / tech debt

- `.devcontainer/post-create.sh` runs `uv sync` at the repository root; the API Python project is in `services/api/`, so its dependency install is run from that folder.
- `packages/shared` has no `README.md` and is still a placeholder. Domain types live in `packages/brasaland-operations/src/types/models.ts`. Move them into shared types only when a second consumer (backoffice or API client) needs them.
- The legacy external talent records have not been imported or deleted; ownership and an approved export must be established.
- Website dependency installation reported two development-only audit entries (`vite` and `source-map-js`); production dependency audit was clean on 2026-12-08. Dependency remediation is separate from the React migration.
