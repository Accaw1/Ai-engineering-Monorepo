---
name: frontend-uis
description: Conventions for the frontends under uis/ - public website vs internal backoffice, honest copy, per-app checks.
scope: file-pattern
alwaysApply: false
globs:
  - "uis/**"
---

# Rule: Frontends in `uis/`

**Scope: file-pattern.** Active when reading or editing anything under `uis/**`.

Read [`uis/README.md`](../../uis/README.md) and the app's own README first.

## `uis/website`: public corporate site

- Stack: **Vite 7 + Tailwind CSS 4 + semantic HTML + vanilla JS**. No framework, no backend. Don't add React/Next here without confirmation.
- Routes: `/` (landing, `index.html`), `/application.html` (Brasa Points signup), `/contact.html`. The home route stays `/`.
- Forms validate in the browser (`src/validation.js`) and only show local confirmations. **Don't send or store personal data** until a `services/` endpoint exists and the developer approves the wiring.
- Copy must match the Brasaland brand in `CONTEXT.md`: 14 locations, Colombia + Florida, warm/fast/consistent. Don't claim online ordering or features that don't exist. Mark illustrative images as illustrative.
- Checks: `npm test && npm run build`.

## `uis/backoffice`: internal company app

- Created **only** at `uis/backoffice`, with its **own layout**, separate from the public site, and an entry view on `/`.
- Home for internal dashboards (operations, executive, procurement, HR, training). Don't create `uis/admin`, `uis/dashboard` or similar siblings.
- Shows money in **both USD and COP** (or with an explicit currency toggle), using the domain logic from `packages/brasaland-operations`, not re-implemented formulas.
- Must not import code from `uis/website` (or the reverse). Share through `packages/`.
- Talent uses Vite, React, TypeScript and the protected Brasaland API. Incident and supplier pages are still vanilla during the transition.
- Never show raw talent API values (`in_progress`, `personal_interview`). Map them through `src/lib/labels.ts`.
- Talent and supplier pages use separate in-memory staff sessions. Configure remote API origins only through trusted page configuration, never a URL parameter.
- Checks: `npm test && npm run build && node --check app.js && node --check suppliers.js`.

## All UIs

- Accessible, semantic markup. Every async action shows loading, success and error states.
- No secrets in client code. Only `NEXT_PUBLIC_*` / `VITE_*` variables reach the browser.
