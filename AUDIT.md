# Frontend performance audit

**Audit date:** 2026-12-23  
**Lighthouse:** 13.9.1  
**Audited applications:** `uis/website` and `uis/backoffice`  
**Method:** Production Vite builds served with preview servers; Lighthouse ran against the same local production URLs before and after the source changes. No development server was used.

## Scope and baseline

Lighthouse scores are from the captured production reports in [`audit/before/`](./audit/before/). The public website was audited at `/` in desktop and mobile emulation. The backoffice was audited at `/` (which resolves to `/login` when unauthenticated) and, after setting up a disposable local administrator session against isolated API data, the protected data-heavy `/incidents` page in desktop mode. The original before/after backoffice comparison remains specifically the unauthenticated login route; the dashboard has a valid post-change measurement but no comparable pre-change baseline, so no dashboard score delta is claimed.

| App / page | Mode | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Website `/` | Desktop | 100 | 95 | 96 | 92 | 0.8 s | 0.014 | 0 ms |
| Website `/` | Mobile | 99 | 95 | 96 | 92 | 1.5 s | 0.04 | 0 ms |
| Backoffice `/` → `/login` | Desktop | 98 | 95 | 96 | 91 | 1.2 s | 0 | 0 ms |
| Backoffice `/incidents` (authenticated) | Desktop, post-change only | 80 | 100 | 100 | 63 | 1.3 s | 0.301 | 0 ms |

The reports were captured on 2026-12-23 (Lighthouse `fetchTime` is recorded in each JSON report). The public-site and login-page reports include the Lighthouse `final-screenshot` image (`*.jpg`) and a captured view of the Lighthouse HTML report (`*-report.jpg`), plus the full interactive HTML and JSON report. The authenticated dashboard report includes the final page screenshot and the full JSON/HTML report; no separate screenshot of its report UI is included. Scores are lab results for one route and one run, and can vary slightly between runs. TBT is a lab responsiveness proxy; it is not field INP. The authenticated dashboard has no comparable pre-change baseline, so no dashboard score delta is claimed.

## Findings and causes

### Corporate website

1. **Hero image delivery was the clearest performance opportunity.** The home page used one 900 × 1350 WebP source at all viewport sizes, but the image element declared incorrect intrinsic dimensions (900 × 720) and lacked responsive candidates. Lighthouse's image-delivery insight estimated 280 KiB of savings on desktop and 259 KiB on mobile. The hero is the largest above-the-fold visual and an LCP candidate, so sending an oversized asset to narrower screens wastes transfer and can delay its presentation.
2. **The image pattern was duplicated.** The same grill photograph was rendered in the hero and the story section as separately handwritten `<img>` elements. That makes responsive sources, correct dimensions, decoding, alt text, and loading policy easy to drift. A shared `FoodImage` component is a suitable abstraction; the hero can opt into eager/high-priority loading while the below-the-fold copy remains lazy.
3. **Repeated section eyebrow markup had inconsistent contrast.** Similar uppercase, small-text `<p>` labels were repeated throughout the home page and on the application/contact views, with light-on-olive and flame-on-paper variants. Lighthouse flagged three low-contrast examples, including the story/menu light labels and contact flame label. Shared tone-aware markup plus corrected palette values prevent the same contrast issue from recurring.
4. **A missing favicon generated a browser console 404.** There was no explicit favicon asset/reference, and the browser requested `/favicon.ico`. Lighthouse consequently failed the browser-errors Best Practices audit. The website also lacked a valid robots.txt; Lighthouse parsed the HTML fallback as 56 invalid robots directives, failing the SEO robots check.
5. **Mobile lab metrics were already comparatively healthy.** Baseline mobile Performance was 99, with LCP 1.5 s, CLS 0.04, and TBT 0 ms. These numbers did not indicate a JavaScript long-task bottleneck; the high-value target was image delivery and the audit's concrete contrast/console/robots failures, not an architectural rewrite.

### Backoffice

1. **The baseline console error had a simple asset root cause.** Lighthouse logged a 404 for `/favicon.ico`, which failed Best Practices. Adding an explicit SVG favicon and reference removes the missing-resource request.
2. **Navigation flame text did not meet contrast.** Lighthouse identified the active login navigation link using the old flame color. Adjusting the flame palette and using the darker token for the active navigation state addresses the reported text contrast issue while preserving the visual system.
3. **The robots response was invalid.** There was no robots.txt, so the server returned the HTML document (18 lines Lighthouse could not parse as robots syntax). A valid file fixes that error. The backoffice is an internal authenticated application, so its robots policy explicitly disallows crawling. This intentionally prevents indexing; it is not a public SEO optimization.
4. **The authenticated dashboard has a post-change lab measurement, but no baseline for comparison.** The desktop `/incidents` report records Performance 80, Accessibility 100, Best Practices 100, SEO 63, LCP 1.3 s, CLS 0.301, and TBT 0 ms. Its elevated CLS is a concrete layout-stability issue: the incident page transitions from loading states to data-bearing content, while reserving a minimum height only in the shared loading state does not guarantee that the final rendered layout occupies the same space. The single post-change run is diagnostic evidence only; without a comparable pre-change run it cannot establish whether the `min-h-40` mitigation improved CLS. The SEO score reflects the intentional `Disallow: /` policy on this internal application. The login-route results must not be generalized to dashboard interactions or visual stability.

## Refactor candidates and implemented abstractions

| Repeated pattern | Where it appeared | Why it qualifies | Abstraction implemented |
| --- | --- | --- | --- |
| Grill-photo `<img>` markup | `uis/website/src/Home.jsx`: homepage hero and story section | Same local asset was manually described twice, with image behavior and dimensions liable to diverge. Hero and below-fold use cases need common responsive source/dimension/decoding defaults but distinct loading priority. | `uis/website/src/FoodImage.jsx`, integrated at both sites in `Home.jsx`; exposes alt/className and loading/fetchPriority options. |
| Section eyebrow `<p>` markup | Repeated across `Home.jsx`, `Application.jsx`, and `Contact.jsx` | Repeated typography and color styles caused drift, including the contrast failures reported by Lighthouse. These are semantically and visually the same small section-label pattern, with two surface tones. | `uis/website/src/SectionEyebrow.jsx`, integrated across the three pages; centralizes typography and flame/light tone classes. |

## Skill guidance and process

The Core Web Vitals skill was installed in `.agents/skills/core-web-vitals/` and its guidance was reviewed to prioritize LCP/image delivery, CLS, accessibility, and measurement. The skill was not run as an autonomous agent against both frontends, so this audit does not claim agent-generated findings. Corrections are tied to Lighthouse evidence and code inspection. The process followed the measure → analyze → fix → measure loop, with post-change reports captured from production previews in [`audit/after/`](./audit/after/).
