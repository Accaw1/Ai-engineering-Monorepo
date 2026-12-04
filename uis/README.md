# `uis` folder

This folder contains **all projects with a user interface** for the cross-functional AI Engineering company project — for example: a public website, admin dashboard frontend, ecommerce UI, customer portals, Streamlit/Gradio app or other frontend-only tools.

The two main projects stored here are:

- **`website`** — the company's public-facing web presence.
- **`backoffice`** — the internal admin application. This is the ideal place to develop multiple solutions within a single project: authentication, people management, operations management, internal communication, and other back-office capabilities.

The Brasaland public website is in [`website/`](./website/README.md). It provides the landing page and a locally simulated contact form; see its README for Codespaces run instructions.

The **Talent Pipeline Tracker** is in [`talent-pipeline-tracker/`](./talent-pipeline-tracker/README.md). It is the internal People & Culture tool for managing candidates in the Executive Assistant search (Next.js + TypeScript, consuming the Talent Tracker API); see its README for setup.

The **Brasaland Backoffice** is in [`backoffice/`](./backoffice/README.md). Its
first Operations page uploads incident CSV files, shows validation and summary
metrics, and downloads the analyzed results.

The backoffice also includes a supplier directory with country and category
filters, registration, rate updates, and supplier suspension.
Its supplier page supports manager/admin sign-in; the incident page does not yet
send authentication tokens.

Organize `uis/` by **different concerns** — each subfolder covers a distinct area of the company (for example, public web vs internal operations) and includes its own technical and functional documentation.

- **Main purpose**: to centralize in a single place all frontend applications that support the company's use cases.
- **Recommendation**: document in this file (or in sub-READMEs) the applications you add, their objective, the technology used, and how to run them.

> _Estas instrucciones también están disponibles en [español](./README.es.md)._
