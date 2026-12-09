# `scripts` folder

This folder contains **helper scripts** for the monorepo: development automation, maintenance utilities, repetitive tasks (setup, lint, migrations, data generation, etc.), and internal tooling.

- **Main purpose**: group support tools that do not belong to a specific app, agent, or pipeline but make the team’s work easier.
- **Recommendation**: document each script (what it does, parameters, requirements, usage examples) and keep them reproducible (and safe) across environments.

> _Spanish version: [README.es.md](./README.es.md)._

## Incident analysis

Run the shared Brasaland incident validator from the repository root:

```sh
python scripts/analyze.py scripts/incidents-brasaland.csv
```

The script prints record, category, status, validation, and satisfaction
metrics. Confirm the interactive CSV prompt with `y` to create `results.csv`.
Unreadable input, invalid CSV, or a failed export is reported on stderr with
a non-zero exit status. Missing interactive input skips export with a notice.
