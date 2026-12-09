# `uis` folder

This folder contains **all projects with a user interface** for the cross-functional AI Engineering company project — for example: a public website, admin dashboard frontend, ecommerce UI, customer portals, Streamlit/Gradio app or other frontend-only tools.

The two main projects stored here are:

- **`website`** — the company's public-facing web presence.
- **`backoffice`** — the internal admin application. This is the ideal place to develop multiple solutions within a single project: authentication, people management, operations management, internal communication, and other back-office capabilities.

The Brasaland public website is in [`website/`](./website/README.md). Its
Vite/React app provides the landing, Brasa Points, and locally simulated contact
pages with shared navigation; see its README for Codespaces run instructions.

The **Talent Pipeline Tracker** is part of the [`backoffice`](./backoffice/README.md#talent-pipeline). It supports the People & Culture candidate workflow through the protected Brasaland API.

The **Brasaland Backoffice** is in [`backoffice/`](./backoffice/README.md). Its
first Operations page uploads incident CSV files, shows validation and summary
metrics, and downloads the analyzed results.

The backoffice also includes a supplier directory with country and category
filters, registration, rate updates, and supplier suspension.
Incidents, suppliers, and talent are React views with a shared navbar and
one persistent JWT session, including authenticated incident exports.
The existing Vite/React backoffice includes `/login`, `/register`, and an
editable `/account/profile`. New accounts have profile access only; staff tools
remain manager/admin-only. Protected requests send bearer tokens; logout and
401 responses clear the session and return to login. The website stays public.
Password recovery is integrated through `/forgot-password`, emailed
`/reset-password` links, and guarded `/account/change-password`. Successful
password updates sign out all sessions; the API uses Resend for reset emails.
Both React apps offer recovery from unexpected rendering failures. The
backoffice also shows safe request errors and retry for supplier loading.

Organize `uis/` by **different concerns** — each subfolder covers a distinct area of the company (for example, public web vs internal operations) and includes its own technical and functional documentation.

- **Main purpose**: to centralize in a single place all frontend applications that support the company's use cases.
- **Recommendation**: document in this file (or in sub-READMEs) the applications you add, their objective, the technology used, and how to run them.

> _Estas instrucciones también están disponibles en [español](./README.es.md)._
