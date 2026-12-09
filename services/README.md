# `services` folder

This folder contains **all the backend services** (APIs and background workers) related to the company for the cross-functional AI Engineering project.

Each subfolder inside `services/` must correspond to **one specific service** (for example: `admin-api`, `data-processor-worker`) and include its own technical and functional documentation.

- **Main purpose**: to centralize all the backend logic, APIs, and queue consumers that support the company's use cases.
- **Recommendation**: document in this file (or in sub-READMEs) the services you add, their objective, the technology used, and how to run them.

> _Spanish version: [README.es.md](./README.es.md)._

## Projects

- [`api/`](./api/README.md) — centralized FastAPI service. It currently
  provides incident CSV validation, summary metrics, and CSV export.
- [`api/`](./api/README.md#supplier-directory) also provides the TinyDB-backed
  supplier directory and its seeder.
- [`api/`](./api/README.md#authentication-and-accounts) provides JWT
  authentication, TinyDB accounts and profiles, and staff-only internal routes.
- [`api/`](./api/README.md#supplier-directory) returns 404 when deleting a
  supplier that does not exist.
- [`api/`](./api/README.md#talent-pipeline-api) provides manager/admin-only
  candidate and note endpoints backed by an initially empty TinyDB database.
- [`api/`](./api/README.md#password-recovery-and-change-auth-03) provides
  Resend password-reset emails, single-use expiring links, verified password
  changes and session revocation. Configure the provider key in the environment.
- [`api/`](./api/README.md) returns sanitized structured errors and reports
  local admin and seeding failures without exposing storage details.
