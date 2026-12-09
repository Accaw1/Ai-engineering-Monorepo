# `skills` folder

This folder contains **agent skills** (reusable capabilities) that help you work consistently across the monorepo: research, data analysis, code review, scraping, math, and more.

- **Main purpose**: standardize how AI agents assist the team across the cross-functional project milestones.
- **Recommendation**: document each skill you add (when to use it, expected inputs/outputs, examples) and keep a clear subfolder structure so skills are easy to discover.

> _Spanish version: [README.es.md](./README.es.md)._

The existing [`data-analysis` cleaner](./data-analysis/scripts/pandas_clean.py)
reads `data.csv` using pandas, reports file/CSV errors on stderr with a non-zero
exit, and prints aggregate counts rather than sample rows.
