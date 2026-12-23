# ASRYO development tracker

Branch: `staging`. Production (`main`, Railway) is untouched. No merge to `main`, no deploy, no DNS change, no live payments, no real shipments, customer ordering closed (`STORE_READY` unset), repo visibility unchanged.

Status labels: **Done** = implemented and checked here. **Tested (simulated)** = passes automated tests with mocked or synthetic data only. **Pending** = not started or not finished. **Blocked** = needs something this session cannot access.

## Done
- [x] Repository cloned with push access; `staging` created from `main` (57989a3).
- [x] Baseline and every later commit: `npm run check` exit 0 (latest run after Shiprocket tests: 10 pass, 0 fail in the Shiprocket suite; full check passes).
- [x] Palette: black, off-white and restrained red (#b8322a) on editorial.css and style.css accents and --wine tokens. Checked at 1440px, 768px and 390px.
- [x] Hero: price-bearing product sheet replaced with price-free celestial concept artwork (also og:image). Prices of ₹899–₹1,299 were displayed while shopping is closed.
- [x] Lookbook section removed (duplicated two featured garments). Anchors on index, about, celestial-001, dream-future and speed-division repointed.
- [x] Shree Vasstram wording removed from two inactive catalogue descriptions (records kept).
- [x] Security audit of all branches and history; written up in `docs/SECURITY_AUDIT_2026-12-23.md`.
- [x] Dependency audit: `npm audit --omit=dev --audit-level=high`: 0 vulnerabilities.
- [x] Accessibility basics on homepage and archive: every img has alt, one h1, lang set, meta description and canonical present.
- [x] Visibility plan written, not applied: `docs/REPOSITORY_PRIVATISATION_PLAN.md`.
- [x] Razorpay and Shiprocket setup and verification steps: `docs/PAYMENT_AND_SHIPPING_TEST_SETUP.md`. Variable names only; no values.
- [x] Live verification checklist: `docs/LIVE_VERIFICATION_CHECKLIST.md`.
- [x] `.env.example` lists Shiprocket variables with empty values.

## Tested (simulated)
- [x] Shiprocket adapter `shiprocket.mjs` (standalone, not wired into checkout): 10 tests with mocked fetch in `scripts/test-shiprocket.mjs`. Covers: everything off by default with no network call; rates and shipments gated separately; cheapest serviceable courier; unserviceable pincode returns null; validation before network; shipment and AWB blocked unless approved; token refresh on 401; AWB format check on tracking.
- [x] Razorpay gateway refusal logic: existing `scripts/test-commerce.mjs` with synthetic keys. Simulated only.
- [x] Customer HTTP order flow with cash on delivery: `scripts/test-customer-flow.mjs`. HTTP level, not browser.
- [x] Responsive screenshots (local, synthetic data): homepage at 1440px, 768px and 390px; shop page at 390px. Admin page at 390px captured only as the login view.

## COD (staging only)
- [x] COD workflow reviewed from code: placement, reservation, shipping and totals, cancellation, fulfilment states, return-to-origin, collection on delivery.
- [x] `scripts/test-cod-lifecycle.mjs`: 15 tests pass (synthetic, in-process, in the npm check). Covers placement and totals with shipping, pincode gating, sold-out refusal, idempotent replay, cancellation restock, role gating, shipping details required, delivery collects cash, return-to-origin, redelivery, no expiry for COD, Shiprocket COD payload.
- [x] `docs/COD_STAGING_ENABLEMENT.md`: staging-only settings, not committed as code defaults. Production ordering remains closed.
- [x] Shiprocket COD payload builder (`buildAdhocOrder`) with a prepaid counterpart; simulated only.

## Measurements (local build, synthetic data)
- Homepage HTML: 21.4 KB.
- Referenced same-origin assets (CSS, JS, images): about 397 KiB transferred, excluding images loaded from CSS backgrounds.
- Largest assets: hero celestial artwork 98.9 KB (webp), wordmark 52.5 KB, Shadowbound front 32.4 KB, Speed Division front 22.4 KB.
- Not measured in a browser: LCP, CLS, Lighthouse score. Lighthouse is not installed.

## Pending
- [ ] Design archive consolidation into one gallery: not started. Blocked for now (see Blockers).
- [ ] Copy rewrite across customer pages: not started beyond the existing homepage copy.
- [ ] COD browser checkout on the staging host (needs the host reachable).
- [ ] Browser-based checkout test (drive the cart and checkout in a real browser): not started.
- [ ] Early-access registration end-to-end with a test mailbox: not started; needs `RESEND_API_KEY`.
- [ ] Admin signed-in screens at desktop and mobile widths, using a synthetic admin account: not started.
- [ ] Tablet and mobile review of product, cart, account and checkout pages: not started.
- [ ] Image optimisation: no conversion or resizing yet; sizes measured only.
- [ ] SEO review of titles, structured data and sitemap against asryo.com: not started.
- [ ] Performance: Lighthouse or equivalent measurement: not run.
- [ ] Wire Shiprocket rates into checkout and shipment creation after approval.
- [ ] Remove or relocate the sourcing document with supplier names (see security finding 1).

## COD and returns (decided, implemented on staging)
- [x] Undelivered COD returned to origin: payment_status `not_collected`; fulfilment status `returned` kept separate. Not counted as revenue (operations sales include only delivered orders with paid or collected payment).
- [x] Returned stock goes to pending QC (`inventory_returns`, state `pending_qc`). It is not sellable and is not restored automatically.
- [x] QC outcome: `restocked` adds stock once; `damaged` is recorded as non-sellable and never restored. Every step writes an inventory movement (`return_received`, `return_restocked`, `return_damaged`).
- [x] Tests: 18 COD and QC tests pass (synthetic, in-process).
- [ ] Not yet built: courier remittance ledger, forward and RTO shipping charge tracking, COD reconciliation and profitability report, return and refund management screens.

## Blockers
1. **Live site unreachable from this session.** asryo.com and the Railway host are blocked by the network proxy (HTTP 403). Live verification needs your check or an allowlist change. Checklist: `docs/LIVE_VERIFICATION_CHECKLIST.md`.
2. **29 archive images are unrecoverable from this session.** They exist on Vercel deployment `dpl_DrTbm8nQWG7rmUrLvAzYEDDSoKUj`, but the connected tools return them truncated or corrupted. Details and recovery steps: `docs/MISSING_ASSETS.md`. Earlier note: `design-archive.html` (and `raven-collection.html`) load 57 images from `https://asryo-vercel-storefront.vercel.app`. 29 of those files are not in the repo, and no commit on any branch contains them. Their only copy is on that Vercel deployment, or on your machine. Consolidating the archive needs those original files. I haven't changed those references, so nothing is lost.
3. **Razorpay test keys** are needed for simulated-to-real test verification.
4. **Shiprocket credentials and a pickup pincode** are needed for rate checks. Shipment creation stays blocked until you approve.
5. **Shiprocket scope** is not confirmed. No storefront integration existed before this pass.
6. **Repository privacy:** the sourcing document and historical competitor references need a decision before the repo can be made private. History rewrite needs your approval.

## Test results summary
- `npm run check`: exit 0 on `staging`.
- `scripts/test-shiprocket.mjs`: 10 pass, 0 fail (mocked).
- `npm audit --omit=dev`: 0 high or critical vulnerabilities.

## 2026-12-23 — Premium homepage pass (staging only)
- Completed: added `public/premium.css` (loaded after editorial.css) for a calmer hero scrim, headline scale, section rhythm, focus states and reduced-motion handling. Palette stays black, off-white and one red accent.
- Tested: local render at 1440px and 390px (Chrome headless screenshots). Build checks: `npm run check` exit code recorded in the session log.
- Not done: the duplicated product grids (Signature Six and "Find your expression") still repeat designs; removal is pending.
- Blocked: asryo.com is served by the Cloudflare Worker `asryo-public-storefront`, not from this branch. These changes do not reach the live site until the Worker source is verified and deployment is approved.

## 2026-12-23 — Cloudflare source verification (read-only)
- Completed: read deployment and version metadata for `asryo-public-storefront` through the Cloudflare API (GET only).
- Live deployment: version 53 (`003f4ac9-53bc-4018-92e7-ca8e27af9999`), 100% traffic, created 22 Dec 2026 19:43 UTC, uploaded by the account owner via API (`workers/triggered_by: version_upload`).
- Finding: no git commit, branch or repository annotation on any of the 53 versions. The Worker was therefore published from local files, not from a commit in GitHub. The repository does not contain its exact source.
- Earlier evidence: the text "Signature Six" appears on `asryo-wardrobe-30-20261223` and `feature/concept-cart-20261223`; "Summit Edition" and "Cosmic Edition" appear only on `feature/concept-cart-20261223`. Those branches are candidates, not proven sources.
- Blocked: Railway storefront could not be reached from this session. The Worker's exact source must be exported from the Cloudflare account, or taken from the owner's local machine, before a consolidation plan can be finalised.
- No Cloudflare, DNS, deployment or ordering changes were made.

## 2026-12-23 — Production source recovery (partial)
- Completed: read-only inventory of `asryo-public-storefront` version 53 (bindings, observability, 33 bundled modules). Recorded on branch `recovery/asryo-public-storefront-v53` (commit 4d83627) in `docs/RECOVERY_PUBLIC_STOREFRONT_V53.md`. No existing branch was changed.
- Completed: the bundled `storefront-original.mjs` (141,163 bytes) is the closest match to `deploy/feedback/storefront-original.mjs` on main, staging and feature/concept-cart (141,527 bytes). They are not identical; the diff is still unresolved.
- Blocked: the full bundle (about 10.4 MB) cannot be exported through the Cloudflare tool. Its 32 other modules are not on any GitHub branch under those names.
- Needs the owner: export the Worker version from the Cloudflare dashboard, or from the machine where the upload was built, and commit it under `deploy/storefront-v53/` on the recovery branch.
- Not done: consolidation plan, unified architecture, page styling, COD/Shiprocket/admin test runs in this session. No production, DNS, ordering or payment changes.
