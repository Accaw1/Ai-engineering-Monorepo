# Frontend performance report

**Audit date:** 2026-12-23  
**Lighthouse:** 13.9.1  
**Validation:** Production builds and automated tests passed for both frontends. Before/after Lighthouse JSON, HTML, and final-screen screenshots are included in [`audit/`](./audit/).

## Measured comparison

| App / route | Mode | Metric | Before | After | Delta |
| --- | --- | --- | ---: | ---: | ---: |
| Website `/` | Desktop | Performance | 100 | 100 | 0 |
| Website `/` | Desktop | Accessibility | 95 | 100 | +5 |
| Website `/` | Desktop | Best Practices | 96 | 100 | +4 |
| Website `/` | Desktop | SEO | 92 | 100 | +8 |
| Website `/` | Desktop | LCP | 0.8 s | 0.6 s | −0.2 s |
| Website `/` | Desktop | CLS | 0.014 | 0.014 | 0 |
| Website `/` | Desktop | TBT | 0 ms | 0 ms | 0 |
| Website `/` | Mobile | Performance | 99 | 99 | 0 |
| Website `/` | Mobile | Accessibility | 95 | 100 | +5 |
| Website `/` | Mobile | Best Practices | 96 | 100 | +4 |
| Website `/` | Mobile | SEO | 92 | 100 | +8 |
| Website `/` | Mobile | LCP | 1.5 s | 1.5 s | 0 |
| Website `/` | Mobile | CLS | 0.04 | 0.04 | 0 |
| Website `/` | Mobile | TBT | 0 ms | 0 ms | 0 |
| Backoffice `/` → `/login` | Desktop | Performance | 98 | 100 | +2 |
| Backoffice `/` → `/login` | Desktop | Accessibility | 95 | 100 | +5 |
| Backoffice `/` → `/login` | Desktop | Best Practices | 96 | 100 | +4 |
| Backoffice `/` → `/login` | Desktop | SEO | 91 | 63 | −28* |
| Backoffice `/` → `/login` | Desktop | LCP | 1.2 s | 0.5 s | −0.7 s |
| Backoffice `/` → `/login` | Desktop | CLS | 0 | 0 | 0 |
| Backoffice `/` → `/login` | Desktop | TBT | 0 ms | 0 ms | 0 |


data: Scores are Lighthouse 0–100. Changes in scores and timing are single-run lab results and are susceptible to run-to-run variability. Lighthouse was run against the same production preview origins, with the same form factors and simulated throttling as the baselines. Exact timestamps, configuration, and audit details are retained in the corresponding `.json` reports.

\* The backoffice SEO score is deliberately not optimized for public discovery. A valid `robots.txt` now returns `User-agent: *` / `Disallow: /`, appropriate for an internal app and fixing the invalid-robots audit. Lighthouse consequently flags the login page as blocked from indexing. Do not treat this as a corporate-site SEO regression or remove the crawl restriction merely to inflate Lighthouse's SEO score.

## Changes applied

### Corporate site

- Replaced the single unresponsive hero/story asset usage with 640w and 900w WebP variants, `srcSet`/`sizes`, correct 900 × 1350 intrinsic dimensions, and asynchronous decoding in the new shared `FoodImage` component. The homepage hero explicitly uses eager/high-priority loading; the second occurrence remains lazy. Added a responsive, high-priority hero preload matching the candidate sources.
- Lighthouse's image-delivery opportunity on the home page reduced from **280 KiB to 101 KiB estimated desktop savings** and from **259 KiB to 81 KiB mobile savings**. This is the remaining *estimated* opportunity, not the amount already saved. The image files provide the main transfer-weight optimization; the matching responsive markup allows the browser to select the smaller candidate on narrow screens.
- Captured production LCP decreased by 0.2 s on desktop. Mobile LCP was unchanged at 1.5 s; baseline mobile already had no blocking time and the run-to-run result does not show an LCP win there. CLS remained 0.014 desktop / 0.04 mobile, so no layout-stability improvement is claimed.
- Extracted `FoodImage` and the tone-aware `SectionEyebrow` and applied them to repeated homepage/story/app/contact patterns. Corrected low-contrast eyebrow colors and mismatched accessible names for brand links.
- Added the SVG favicon and valid public-site robots.txt. Removed an unrelated Unsplash preconnect because the key hero is locally hosted.

### Backoffice

- Added an explicit SVG favicon, eliminating the Lighthouse-reported implicit `/favicon.ico` 404 / browser console error.
- Darkened flame text and adjusted the active-nav text token; the login view's color-contrast audit now passes.
- Added a valid robots.txt that explicitly disallows crawling of this internal app. Lighthouse's robots syntax audit passes; the remaining SEO score of 63 is the intentional crawlability tradeoff described above.
- The login-route comparison remains `/` → `/login`: Performance improved from 98 to 100 and LCP from 1.2 s to 0.5 s. Separately, an authenticated desktop Lighthouse run was captured on `/incidents` after the targeted loading-state height reservation: Performance 80, Accessibility 100, Best Practices 100, SEO 63, LCP 1.3 s, CLS 0.301, and TBT 0 ms. This is a post-change diagnostic sample only; no comparable dashboard baseline was captured, so it does not prove a performance improvement. The high CLS indicates the dashboard still warrants layout-stability work. Timings are lab values, and the login route is not representative of authenticated data-heavy screens.

## Impact assessment and caveats

The highest-confidence outcome is that the concrete audit failures were addressed: color contrast, missing favicon/console 404, and invalid robots responses pass on both apps; website accessibility, Best Practices, and SEO each rose to 100 in both tested form factors. The most relevant transfer optimization is the responsive image pipeline, which reduced Lighthouse's remaining image-delivery savings estimate by 179 KiB desktop and 178 KiB mobile. The corporate desktop LCP improved modestly; mobile LCP and CLS did not change materially.

The backoffice SEO score went down because search indexing is intentionally blocked. Since this is an internal, authenticated app, crawlability is not a user-facing SEO objective. Lighthouse SEO is not a proxy for the private application's usability.

TBT is 0 ms in all audited reports, but it is not INP and does not establish real-user responsiveness. These reports are Lighthouse lab samples, not field Core Web Vitals. The authenticated `/incidents` dashboard now has one authorized production-mode diagnostic run, but its CLS of 0.301 is high and no pre-fix dashboard baseline exists. Further work should capture comparable runs and inspect the final content geometry/data loading before claiming an improvement; other high-complexity routes still need auditing. No architecture rewrite or broad performance claim is made.

## Validation and evidence

- `uis/website`: `npm test` — 12 tests passed; `npm run build` — passed.
- `uis/backoffice`: `npm test` — 17 Node tests and 6 Jest tests passed; `npm run build` (including TypeScript check) — passed.
- Before evidence: [`audit/before/`](./audit/before/) — baseline reports/screenshots captured before source edits.
- After evidence: [`audit/after/`](./audit/after/) — production reports/screenshots captured on 2026-12-23. Website and login-route runs include JSON/HTML reports, Lighthouse page screenshots (`*.jpg`), and rendered-report screenshots (`*-report.jpg`). The authenticated `/incidents` dashboard has its post-change JSON/HTML report and Lighthouse page screenshot; its separate rendered-report screenshot was not captured.
