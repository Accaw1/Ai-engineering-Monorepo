# System Patterns — Where Code Goes and How It Fits

Last updated: 2026-12-22

> Technical context: the monorepo map and placement rules. This file is enforced by [`.agents/rules/monorepo-structure.md`](../.agents/rules/monorepo-structure.md). Read the `README.md` of a folder before adding anything to it.

## Application layer (canonical paths — do not invent alternatives)

| Path | What goes here | Status | Rules |
| --- | --- | --- | --- |
| `uis/website` | **Public corporate website.** Home route `/`. Brand and copy aligned with `CONTEXT.md`/`BRIEFING.md` | **Exists** (Vite + React + Tailwind; BrowserRouter, shared navbar/footer) | All public pages go here. Don't start a second public site |
| `uis/backoffice` | **Internal company app** with its own layout, separate from the public site. Entry view on `/`. Home for operations, procurement, HR, training and executive dashboards | **Exists.** React incident, supplier, talent and account views with BrowserRouter, one persistent JWT session and role guards | Extend this app for internal features; don't create sibling dashboards or a separate auth app |
| `services/` | **Backend APIs and services.** One centralized FastAPI app (`services/api/`) with domain routers. One subfolder per service | **Exists.** Incident domain uses a router, service, schemas and pure analysis module | Add endpoints to the same API. A new subfolder only for a worker that must run separately. Each service gets a README |
| `uis/<other>` | Other UIs, each covering a different concern | No separate internal tracker | **Don't add new internal tools as siblings.** New internal features go into `uis/backoffice`. Adding a new `uis/` subfolder needs developer confirmation |

**Forbidden parallel trees.** Never create `apps/`, `frontend/`, `backend/`, `web/`, `client/`, `server/`, `api/` (at root), `src/` (at root), `uis/frontend`, `uis/admin`, `services/backend` or similar folders. Product code also never goes at the repo root.

## Rest of the monorepo

| Need | Folder |
| --- | --- |
| Shared domain logic / types used by 2+ projects | `packages/` (`brasaland-operations`, `shared` → `@repo/shared-types`) |
| Schemas, OpenAPI specs, templates, design tokens (non-code or too small for a package) | `shared/` |
| Raw → pipelines → processed data, eval sets | `data/raw`, `data/pipelines`, `data/process`, `data/eval` |
| **Product** AI agents for Brasaland (support bot, exec assistant…) | `agents/<agent-name>/`, starting from `agents/_template/` |
| **Product** reusable AI capabilities used by those agents | `skills/<skill>/SKILL.md`, starting from `skills/_template/` |
| MCP servers | `mcps/<server>/` |
| n8n / scheduled automations (e.g. Monday 7am report, no-sales alert) | `workflows/` |
| Docker, deploy, CI | `infra/`; production Compose and its Caddyfile are at the repo root (`docker-compose.yml` goes there if created for local development) |
| One-off scripts / internal CLIs | `scripts/` / `internal/` |
| Cross-cutting docs, ADRs | `docs/` |

## Two different kinds of "agents" and "skills"

| | Coding-agent configuration (how we **work**) | Product code (what we **ship**) |
| --- | --- | --- |
| Agents | `AGENTS.md` (root) | `agents/` |
| Rules | `.agents/rules/*.md` | — |
| Skills | `.agents/skills/<skill>/SKILL.md` | `skills/<skill>/SKILL.md` |
| Context | `memory-bank/*.md` | `CONTEXT.md`, `data/` |

Never put development rules in `agents/` or `skills/`, and never put product agents in `.agents/`.

## Data flow (target architecture)

```text
POS (CO) ─┐                                   ┌─> uis/backoffice (ops, exec, HR, procurement dashboards)
POS (US) ─┼─> data/pipelines ─> services/api ─┼─> uis/website (public: menu, locations, loyalty signup)
Sheets   ─┘        │              │           ├─> agents/ (exec assistant, forecasting, personalisation)
                   v              v           └─> workflows/ (Monday 7am report, no-sales alerts)
             data/process   packages/brasaland-operations (pure domain logic)
```

## Domain model (current contract)

Defined in `packages/brasaland-operations/src/types/models.ts`, following `BRIEFING.md`:

- `MenuItem` (`ITEM-…`), `SaleTransaction` (`TXN-YYYY-NNNNN`), `Location` (`LOC-CITY-NN`), `WasteRecord`. All money fields are `Price { USD; COP }`.
- Enum strings are exact and case-sensitive: `"Credit card"`, `"Digital wallet"`, `"Temporarily closed"`, `"Under renovation"`, `"Cooking error"`, `"Customer return"`.
- Validation rules (prices > 0 in both currencies, prepTime 1–60, openingYear 2008–current year, etc.) live in `utils/validations.ts`. The API and backoffice must **reuse** them, not re-implement them.
- Supplier directory records are a separate contract: `rate_per_unit` is a
  positive amount in COP for Colombia or USD for USA, with a UTC last-rate
  update timestamp. This approved supplier-specific exception does not alter
  the operations `Price` model (D11 in `techContext.md`).
- API users and their one-to-one profiles live in TinyDB, not PostgreSQL.
  The user's stored UUID is the JWT subject and the `user_uuid` reference for
  future inventory records. Supplier and incident routes require staff roles;
  each uploader's latest incident analysis is isolated in process memory.
- The talent API stores candidates and notes in a separate TinyDB file and
  requires manager or admin access. The backoffice talent page uses this API;
  external records were not automatically imported or deleted.
- Backoffice auth is a client context and shared transport in the existing app:
  `/login` and `/register` call the API; `/account/profile` edits the linked
  profile. Tokens persist in localStorage and are validated through `/auth/me`.
  All staff routes stay manager/admin-only; ordinary users can manage their
  profile. The public website has no token checks or auth redirects.
- Password recovery stays in the existing auth domain and backoffice, not a
  separate service/app. `app/password_recovery.py` handles signed reset tokens
  and Resend delivery; the auth store atomically consumes the stored token
  digest while rotating the password hash and credential version.
  Password hashes and reset digests are excluded from API responses.
  User/profile responses exclude credential versions; signed JWTs carry the version.
  Reset/change revoke all sessions; admin updates cannot bypass current-password
  verification when administrators change their own password.
