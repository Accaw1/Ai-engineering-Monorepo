# Brasaland Website

The public Brasaland website lives in `uis/website/`. It contains a company landing page, a Brasa Points application page, and a separate contact-request page. It uses Vite, React, React Router, and Tailwind CSS 4; it has no backend.

All pages share a responsive React navbar and footer. Client-side navigation
preserves the existing `/`, `/index.html`, `/application.html`, and
`/contact.html` URLs, browser history, and home-section links. Each existing
HTML entry remains in the production build for direct links and refreshes.

## Run in GitHub Codespaces

From the repository root, install dependencies and start the Vite development server:

```sh
cd uis/website
npm install
npm run dev -- --host 0.0.0.0
```

Vite serves on port **5173** by default. In Codespaces, open the **Ports** tab and open the forwarded port 5173 URL. The landing page is `/`, the Brasa Points application is `/application.html`, and the contact page is `/contact.html`.

## Build and test

```sh
npm run build
npm test
```

The React contact and Brasa Points forms reuse `src/validation.js` and display
accessible field errors and local confirmations. Country changes reset the
city and favorite location; dialing codes and dietary choices remain
country-aware and mutually consistent. Clear form resets values and errors.
Neither form sends or stores submitted details or promises a confirmation email.
Online ordering is not available yet. The bundled hero photograph is an illustrative image sourced from Unsplash; it does not depict a verified Brasaland restaurant.
Unexpected rendering failures offer a reload or a return to the home page.

Use Node 22.12+. The test command runs the existing country, contact, and
signup validation tests; the build compiles all three React entry pages.