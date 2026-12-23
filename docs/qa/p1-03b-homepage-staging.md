# P1-03b: homepage check on staging (24 Dec 2026)

## What was tested

- Commit: `9e81b7c` on `homepage-declutter`. `main` stays at `57989a3`.
- Staging alias: https://asryo-vercel-storefront-indane156025-8656.vercel.app
- Release-candidate deployment: `dpl_FZnyagCsqDFkh7d3KSx9nGoa7mjv`. It holds exactly the 131 files that `node scripts/prepare-vercel-release.mjs` builds from `9e81b7c`.
- Test run: `dpl_Hj1uGj3MVZhUsAKXkWyNwUgmJnYd`. Same 131 files plus `scripts/qa/homepage-check.html`, served as `/qa-homepage-check.html`. It was replaced by the clean release candidate straight after the run.

## Method

`scripts/qa/homepage-check.html` loads the homepage in same-origin frames at 1440×900 and 390×844. It hooks each frame before the page scripts run and records:

- uncaught errors and unhandled rejections
- `console.error` and `console.warn`
- resource load errors
- every `fetch` with its status
- the status of every resource in the Resource Timing list

It then runs DOM and interaction checks. A negative control (homepage with the pre-change `app.js`) was caught as `TypeError ... reading 'addEventListener'` at `app.js:81`, so the page does detect the failure the guards prevent.

## Results (both widths)

| Check | 1440 px | 390 px |
|---|---|---|
| JavaScript errors | 0 | 0 |
| console.error / console.warn | 0 | 0 |
| Failed images, styles, scripts | 0 | 0 |
| Failed requests | 4 `/api` calls, 404 (expected) | same |
| `#liveEdit` and `#collection` and their children removed | yes | yes |
| Hero, concepts, story, craft, launch list and FAQ sections present | yes | yes |
| Concept cards | 3 | 3 |
| In-page links (`#featured`, `#story`, `#early-access`) resolve | yes | yes |
| Horizontal overflow | 0 px | 0 px |
| `app.js` finished (bag panel rendered, year set) | yes | yes |
| Bag and assistant buttons hidden while the store is closed | yes | yes |
| Desktop nav visible / mobile menu opens and Escape closes | yes | yes |
| FAQ item opens | yes | yes |
| Hero and nav buttons | `#early-access` "Join the launch list", `#featured` "See the concepts" | same |

Page links: `/`, `/speed-division.html`, `/dream-future.html`, `/shadowbound.html`, `/design-archive.html`, `/about.html`, `/policies.html` and `/track.html` return 200. `/contact`, `/shipping-policy` and `/returns` return 404. They already did before this branch; see P3-03.

Expected failures on staging: `/api/products`, `/api/status`, `/api/storefront` and `/api/early-access/status` return 404 because P0-05 cut staging off from the production API. Each script handles this: the page shows the closed-store state and the signup box says "Signup is temporarily unavailable".

## Not covered

- Early-access registration end to end. Staging has no API by design, and the form must not be submitted to the production database. Covered so far: the form fields, the `required` email and consent fields, and the disabled button with its fallback message. A full test needs a non-production API behind staging.
- The open-store state with live data. It was tested locally with mocked responses only. With the store open, the approved-product grid no longer appears; the hero and nav still switch to the shop.
- A real phone. 390 px was tested in a frame in desktop Chrome.

## Rollback

Production is not changed by this branch until a promotion is approved.

- After a promotion: in Vercel, use Instant Rollback, or run `request_rollback`, to production deployment `dpl_DrTbm8nQWG7rmUrLvAzYEDDSoKUj`, the current production and a rollback candidate. This restores the old homepage and the unscoped `/api` rewrite. No database change is involved.
- Code: `main` is untouched at `57989a3`. If the branch is merged later, revert the merge commit.
- Service worker: the new `sw.js` uses shell cache `v14`. After a rollback, the production `sw.js` (`v9`) should install on the next visit and clear the newer caches, the same way each new version clears older ones. Only the first part of the production copy could be read, so confirm this once after any rollback: load the site and check in DevTools → Application → Cache storage that only `v9` caches remain.
