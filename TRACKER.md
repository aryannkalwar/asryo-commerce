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

## Open COD decisions (found by testing)
- A returned COD order keeps payment_status `due_on_delivery`. Nothing was collected, but the record does not say so.
- Stock is not restored automatically on return; it waits for an Inventory QC receipt. Confirm that is the intended process.

## Blockers
1. **Live site unreachable from this session.** asryo.com and the Railway host are blocked by the network proxy (HTTP 403). Live verification needs your check or an allowlist change. Checklist: `docs/LIVE_VERIFICATION_CHECKLIST.md`.
2. **29 archive images are not in this repository or its history.** `design-archive.html` (and `raven-collection.html`) load 57 images from `https://asryo-vercel-storefront.vercel.app`. 29 of those files are not in the repo, and no commit on any branch contains them. Their only copy is on that Vercel deployment, or on your machine. Consolidating the archive needs those original files. I haven't changed those references, so nothing is lost.
3. **Razorpay test keys** are needed for simulated-to-real test verification.
4. **Shiprocket credentials and a pickup pincode** are needed for rate checks. Shipment creation stays blocked until you approve.
5. **Shiprocket scope** is not confirmed. No storefront integration existed before this pass.
6. **Repository privacy:** the sourcing document and historical competitor references need a decision before the repo can be made private. History rewrite needs your approval.

## Test results summary
- `npm run check`: exit 0 on `staging`.
- `scripts/test-shiprocket.mjs`: 10 pass, 0 fail (mocked).
- `npm audit --omit=dev`: 0 high or critical vulnerabilities.
