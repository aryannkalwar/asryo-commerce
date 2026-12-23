# ASRYO development tracker

Branch: `staging` (from `main` @ 57989a3). Production (`main`, Railway) is untouched. No merge to `main`, no deploy, no DNS change, no live payments, customer ordering still closed (`STORE_READY` unset).

## Completed
- [x] Phase 0: repo cloned with push access; `staging` branch created.
- [x] Phase 0: baseline `npm ci --ignore-scripts` and `npm run check` pass on `main` tip (exit 0).
- [x] Phase 0: secret audit of full git history (all branches, 145 commits on `main`) and working tree. No live credentials found. Matches were synthetic test strings (`rzp_test_synthetic`, `synthetic-secret`) and "backup"-named source files, not data. `.env` is git-ignored; `.env.example` holds placeholders only.
- [x] Homepage: removed the duplicate lookbook section, which repeated Dream Future and Shadowbound garments already in the featured grid. Repointed its anchors on index, about, celestial-001, dream-future and speed-division.

## Completed (round 2, staging)
- [x] Palette: black, off-white and restrained red (#b8322a) applied to editorial.css and style.css accents and --wine tokens. Verified in screenshots at 1440px and 390px.
- [x] Hero: replaced the lookbook background, which showed ten T-shirts with prices ₹899–₹1,299 while shopping is closed, with the price-free celestial concept artwork (also og:image).
- [x] Supplier content: removed Shree Vasstram wording from two inactive catalogue descriptions (records kept). `grep -i shree|vasstram data/catalog.json` now returns 0.
- [x] Dependency audit: `npm audit --omit=dev --audit-level=high` reports 0 vulnerabilities.
- [x] Shop page mobile check at 390px: layout and drop-status notice render correctly.
- [x] Local staging server run with synthetic data in /tmp (not the live DATA_DIR).

## Pending
- [ ] Verify the live deployment against `main` (asryo.com, Railway production). Blocked from this session; needs manual check or host allowlist.
- [ ] Verify Vercel dependency: `vercel.json` proxies `/api` to Railway and a Vercel storefront snapshot exists. Confirm whether Vercel still serves anything.
- [ ] Repeated concepts: the Speed Division, Dream Future and Shadowbound cards appear on the homepage and again in the design archive; review whether the archive is intended.
- [ ] Admin dashboard mobile: only the login view was captured; signed-in views untested.
- [ ] Shiprocket: no storefront integration found. Only cofounder.mjs and deploy/feedback reference it, so it is not verified.
- [ ] Phase 1 homepage copy: tighten premium copy around the tagline BEYOND ORDINARY using existing assets only.
- [ ] Phase 2: catalogue, product page, cart, checkout, account and admin UI review on mobile widths.
- [ ] Early-access signup: code exists (double opt-in, `RESEND_API_KEY` required). Verify end-to-end on staging with a test mailbox only.
- [ ] Razorpay and Shiprocket: verify with isolated test credentials and synthetic orders only. Live keys stay unset.
- [ ] SEO: check canonical URLs and sitemap against the live domain.
- [ ] Performance: measure LCP and image weight for the homepage.

## Blockers
- Live hosts (asryo.com, asryo-web-production.up.railway.app) are not reachable from this session (proxy 403). Live comparison needs your check or an allowlist change.
- Public repos `asryo-website` (empty) and `asryo-commerce` should be confirmed private before launch; `asryo-commerce` is public on GitHub now.

## Test results
- `npm run check` on `staging` after the homepage change: exit 0. Unit suites 5/5 pass; smoke, customer-flow, PWA and Worker checks pass.
