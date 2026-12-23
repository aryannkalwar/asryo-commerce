# Release readiness: homepage-declutter (`e306ea8`), 24 Dec 2026

**Staging URL:** https://asryo-vercel-storefront-indane156025-8656.vercel.app/
**Staging deployment:** `dpl_EPz5MgdTDocUFog2STWF4iW1xuZv` (target `staging`): exactly the 135-file `e306ea8` payload, checked file by file (0 mismatches, no QA pages; `/qa-homepage-check.html` returns 404).
**Production:** unchanged. **main:** `57989a3`, unchanged. **DNS, payments, ordering, data:** unchanged. `STORE_READY=false`.

## Decision needed before release

**This branch changes the Vercel storefront, but asryo.com is served by the Cloudflare Worker `asryo-public-storefront` (v53).** Promoting this build in Vercel would not change what visitors see. The owner must choose one:

1. **Keep the Worker site live** (Cosmic Edit / Signature Six) and treat this branch as Vercel-only work. Only P3-03 matters for the live site: the Worker's `/contact` already shows the approved pre-launch text.
2. **Move asryo.com to Vercel:** remove the Worker custom domains and point DNS at Vercel. This is a DNS change and a visual change for every visitor, and it needs the Railway API back first, or signup on Vercel stays disabled.
3. **Port these changes into the Worker:** this needs v53's source recovered first (see Blockers).

## Change summary (`57989a3` → `e306ea8`, Vercel front end)

| Area | Change | Commits |
|---|---|---|
| Homepage (P1-03) | Removed the Live Edit and Collection sections; three unique concept cards; launch-list CTAs point to `#early-access` | `d7e450a`, `965debb` |
| Broken links (P3-03) | New `/contact`, `/shipping-policy`, `/returns` pages using the existing approved pre-launch wording verbatim, labelled "Provisional pre-launch information. Ordering is not open." No prices, delivery times or contacts invented | `f76d2c5` |
| Early-access API | A replaced or cancelled-in-error cancellation link now returns 400 with a clear message, instead of a false "unsubscribed" while the record stayed active | `592e1aa` |
| Accessibility | Drawers use `role="dialog"`; removed accessible names that didn't match the visible text; footer heading order fixed → Lighthouse accessibility 100 | `fd0bd4d`, `e306ea8` |
| Service worker | Shell cache `v15`; `editorial.js?v=a11y-20261224` | `fd0bd4d` |
| Release tooling | Root-level upload paths, binary-safe base64, `add` list, byte-for-byte tests | `9e81b7c`, `2b80805` |
| Recovery tooling | Worker v53 manifest (32 module hashes) and read-only recovery script with tests | `6114389` |
| QA | Staging-only regression and cache pages (never in the release payload) | `15a7b21`, `5efaeb7`, `ea4687a` |
| Deferred | 768 px hero image (LCP 3.3 → 2.5 s locally) reverted: binary upload not possible from this environment. Re-apply steps are in the `e306ea8` commit message | `6c04b46` (reverted) |

## Test evidence

### Regression on staging (QA build `dpl_DPNaqfndbAUmu7iYPg6sEdEEcFfy`: same payload plus QA pages)
`/`, `/contact`, `/shipping-policy`, `/returns` × 1440×900 and 390×844: **every check PASS**.
- No JS errors, no console errors or warnings, no failed resources except the four expected `/api` 404s on the homepage.
- Every same-origin nav and footer link returns 200 (11 on the homepage, 8 on each policy page).
- No horizontal overflow; Live Edit and Collection sections absent; 3 concept cards; FAQ opens.
- Mobile menu opens and closes on Escape; desktop nav visible.
- Shop controls hidden while ordering is closed.

### PageSpeed Insights on staging (Lighthouse 13.9, Vercel CDN)
| | Performance | Accessibility | Best practices | SEO | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|
| Mobile | 100 | 100 | 96 | 100 | 0.9 s | 1.9 s | 0 ms | 0 |
| Desktop | 100 | 100 | 96 | 100 | 0.2 s | 0.4 s | 0 ms | 0 |

Report: https://pagespeed.web.dev/analysis/https-asryo-vercel-storefront-indane156025-8656-vercel-app/ft6xfseeyfzkah1b7ir9wo
Best practices 96 comes only from the console 404s for `/api` (Railway down on staging by design). The remaining insight is image delivery (~140 KiB), which the deferred hero image addresses.

Local Lighthouse 12.8 (no CDN): home mobile 92/100/96/100, desktop 100/100/96/100, contact and returns mobile 99/100/100/100.

### Early-access registration (isolated)
`scripts/qa/early-access-isolated.py`: the real `server.mjs` with a temporary `DATA_DIR`, outbound `fetch` blocked and logged, and the browser limited to 127.0.0.1. **34/34 pass.**
- Signup and duplicates: valid signup creates an unverified record; a duplicate in a different case updates the same row.
- Validation: consent is required (browser and API); malformed email, unknown design, non-object, malformed JSON and oversized body are refused; the honeypot returns 202 and stores no row.
- Abuse controls: the fifth request in an hour returns 429; a cross-origin request returns 403.
- Cancellation: an invalid, unknown or replaced cancel token is refused; mobile cancellation withdraws.
- Isolation: no outbound fetches and no non-local requests. **No record touched any production database.** The temporary directory was deleted.

`npm run check` passes at `e306ea8` (smoke, routing 6/6, recovery 3/3).

### Cache invalidation and Vercel rollback (staging)
1. Release candidate → shell `v14`, assets `v12`, data `v4`.
2. Rollback simulation (production front-end files, `dpl_CmtNz…`) → after one visit only `shell-v9` and `data-v4` remain, the newer caches are deleted, and the old homepage is back.
3. Forward again (`e306ea8`) → `shell-v15` and `data-v4` only; `v9` gone; new `editorial.js` and `app.js` versions cached; Live Edit and Collection absent.

Result: service-worker caches move correctly in both directions with no manual cache clearing.

### Product grid
Not restored. `data/catalog.json` has 61 records, 0 active, 0 with stock; the 17 priced records are old non-ASRYO items. The grid only renders purchasable API products, so filling it would mean inventing prices or stock. The homepage shows 3 unique concept cards and no duplicates.

## Rollback

**Live site (Cloudflare Worker):** Cloudflare → Workers & Pages → `asryo-public-storefront` → Deployments → select v52 `ee3d286d…` (or v53 `003f4ac9…` to restore the current state) → Deploy. Takes effect in seconds; the D1 data is untouched. Owner only. Nothing in this branch changes the Worker, so no Worker rollback is needed for it.

**Vercel (if this build is ever promoted):** Vercel → `asryo-vercel-storefront` → Deployments → `dpl_DrTbm8nQWG7rmUrLvAzYEDDSoKUj` → Instant Rollback. Verified on staging: the old `sw.js` clears the new caches on the next visit.

**Data:** no migrations in this branch. D1 restore point: bookmark `0000000c-00000000-0000514a-decfd3f1520e31cf64ce8f27f919ad26`.

## Blockers (need the owner)

| # | Item | Why it's blocked | What to do |
|---|---|---|---|
| 1 | P0-01 DNS verification | The DNS read was blocked here as oversight-sensitive | Export the asryo.com records from Cloudflare (DNS → Export) and share them, or approve the read |
| 2 | P0-02 Railway SQLite backup | Both Railway services return "Not Found"; no access from here | Restore the Railway service or download its volume; run `node scripts/database-snapshot.mjs backup <sqlite file> <new private folder outside the repo>` |
| 3 | Worker v53 source | The repo copy does not match live; the bundle is too large to pull through this connector | With a read-only token in `CLOUDFLARE_API_TOKEN`, run `node scripts/recover-worker-version.mjs deploy/feedback/live-worker-v53.manifest.json ../asryo-worker-v53`; it checks all 32 modules |
| 4 | Real-phone test (P1-09) | No physical device here | Open the staging URL on a phone: menu, FAQ, the three policy pages, landscape |
| 5 | Release target | See "Decision needed" above | Choose option 1, 2 or 3 |
