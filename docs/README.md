# `docs` folder

This folder holds **cross-cutting documentation** for the monorepo: architecture guides, technical decisions, conventions, processes, and any material shared across applications, pipelines, agents, and workflows.

- **Main purpose**: provide a single place for “global” project documentation (not tied to one app or agent only).
- **Recommendation**: organize docs by topic (architecture, deployment, data, security, observability, etc.) and keep links from each component’s README to these guides.

## Documents

| Document | Topic | Status |
| --- | --- | --- |
| [`ARCHITECTURE_PROPOSAL.md`](./ARCHITECTURE_PROPOSAL.md) | Backend architecture for the central FastAPI API (`services/api`): pattern, folder structure, routers, frontend/backend separation, risks | Draft for CTO review |
| [`screenshots/incidents-cli.png`](./screenshots/incidents-cli.png) | Milestone 6 terminal analysis with the 100-row Brasaland fixture | Verified output |
| [`screenshots/incidents-backoffice.png`](./screenshots/incidents-backoffice.png) | Milestone 6 backoffice upload and loaded-analysis view | Verified UI |

> _Spanish version: [README.es.md](./README.es.md)._
