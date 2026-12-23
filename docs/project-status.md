# ASRYO project status (24 Dec 2026)

Status words: **Done** (built and verified), **Partial** (part built and verified, the rest named),
**Blocked** (needs the owner, step listed), **Not started**, **Untested**.
Production (Worker v53), DNS, `main`, payment settings and customer data are unchanged. Ordering is off.

Preview: https://asryo-cf-preview.aryanjaiswal7379.workers.dev/ (release layer `cf-integration-20261224b`)
Code: `asryo-commerce` branch `cloudflare-integration` @ `0e3a88b`; mirrored to the private repository
`asryo-private`, branch `canonical`.

## 1. Source code and infrastructure

| Item | Status | Evidence / next step |
|---|---|---|
| Worker v53 source recovery | **Blocked** (partial) | All 32 modules verified server-side against the manifest and copied intact into the preview Worker. A full byte copy can't leave Cloudflare through this connector (~22 KB per call; the bundle is 10 MB). Owner step A |
| Private canonical repository | **Partial** | `asryo-private` branch `canonical` holds the full commerce history plus the Worker integration. The v53 modules arrive with owner step A. `main` of both repos untouched. The public repo stays public: the live site loads files from its commit `ff14cfee` |
| External dependencies | **Done** | `docs/infrastructure.md`, `docs/cloudflare-release.md` §5: Vercel production images, GitHub raw files, Railway (unused by the live site), Razorpay (Railway API only), Shiprocket (not integrated), Resend (not configured) |
| Railway availability and backup | **Blocked** | Both Railway hosts return "Not Found". No Railway access from here. Owner step B |
| D1 backups | **Done** | Production votes copied into `asryo-design-feedback-restore-test`; identical row count and content hash; Time Travel bookmark kept |
| DNS verification | **Blocked** | The read was refused by auto mode twice. Owner step C |
| Billing of new Cloudflare resources | **Done** (plan inferred) | New: Workers `asryo-cf-preview` and `asryo-release-drill`; D1 `asryo-preview-feedback` and `asryo-design-feedback-restore-test` (24 KB each, 4 of 10 free-plan databases). Standard Workers have no per-script fee (the $0.02/script fee applies only to Workers for Platforms). Free allowances: 100k requests/day (Free) or 10M/month included (Paid); D1 5 GB, 5M rows read and 100k written per day. The plan itself can't be read by the connector (403). The 10 MB live Worker exceeds the 3 MB Free limit, so the account is almost certainly on Workers Paid ($5/month, already being paid); preview traffic is negligible within its allowance. Owner can confirm in Dashboard → Billing |

## 2. Website redesign (on the Cloudflare preview)

| Item | Status | Evidence / next step |
|---|---|---|
| Approved Vercel improvements | **Partial** | Carried over: accessibility (labels 5.65:1, distinct link names), declutter (repeated grid removed), premium information pages. Not applicable: the Vercel homepage layout (different design) and its service worker |
| Consistent premium styling | **Partial** | Done: homepage, Contact, Shipping, Returns, Privacy, Terms. Still in the old shop frame: `/shop`, `/oversized-t-shirts`, `/hoodies`, `/tracksuits`, `/collections`, `/size-guide`, `/cart`, `/account`. These belong with the commerce work in §3 |
| Remove repetitive product appearances | **Done** (homepage) | The "Find your expression" grid repeated the six hero campaigns; removed. Nav, footer and hero links now go to the Signature Six. No JS errors |
| Preserve designs, artwork, branding | **Done** | No artwork, image or brand asset changed; v53 modules unchanged (hash-verified) |
| Image optimisation | **Partial** | Mobile layouts verified at 390 px. Remaining: ~595 KiB (mobile) / ~3.8 MB (desktop) of image savings in the HD hero images embedded in the Worker and in Vercel-hosted images. Re-encoding needs the image files (owner step A gives them) |

## 3. E-commerce functionality

The commerce backend exists in this repository (`server.mjs`, `commerce.mjs`, `inventory.mjs`, `operations.mjs`;
Node + SQLite, built for Railway). Its tests pass locally with mocked email and a mocked payment gateway.
**It is not hosted anywhere today** and the live Worker answers every `/api/*` route with "store closed".

| Feature | Status | Evidence |
|---|---|---|
| Catalogue | Partial | Listings with approval gates; unapproved metadata can't become purchasable (test-commerce) |
| Inventory | Partial | Size SKUs, stale-count and duplicate-adjustment protection, alerts (test-inventory 2/2) |
| Size and variant selection | Partial | Size SKUs per product; preorder capacity shared across sizes |
| Cart and checkout | Partial | Idempotent checkout, no overselling, GST quote, COD gating (test-commerce 20/20) |
| Customer registration and accounts | Partial | Verify email → activate → log in → history (test-customer-flow) |
| Order management and tracking | Partial | Lifecycle, cancellations, fulfilment with real courier fields, private tracking (test-commerce) |
| Early-access registration | Partial | 34/34 isolated tests (P1-12); switched off on the live Worker |
| Razorpay (test mode) | Blocked | Order creation, signature and webhook verification and refunds pass against a mock. A real test-mode run needs a hosted backend and test keys (owner step D) |
| Shiprocket (isolated test) | Not started | Not integrated anywhere. Needs a Shiprocket test account (owner step E) and an integration module |
| Secure admin dashboard | Partial | Staff sessions, revocation, CSV-injection guard (test-operations 10/10); `admin.html` exists |

"Partial" here means implemented and tested locally, but not deployed or connected to the storefront.

## 4. Consolidation: decision made (24 Dec): move the backend to Cloudflare

Owner replied "yes" to the recommendation (B). Design: one Durable Object with built-in SQLite holds the
commerce database. It is synchronous, single-threaded and transactional like the current SQLite, so the
business modules run unchanged. Plain D1 was ruled out because it has no interactive transactions, which the
checkout, webhook and stock code relies on.

Step 1 done (commit below):
- `db-transaction.mjs`: the ten `BEGIN … COMMIT/ROLLBACK` blocks now go through `runTransaction()`. Node
  behaviour is identical: commerce 20/20, inventory 2/2, operations 10/10, customer flow, early access 34/34,
  `npm run check`.
- `cloudflare/do-sqlite.mjs`: a node:sqlite-compatible adapter over Durable Object SQLite. Probed in workerd:
  foreign keys enforced, rollback on error, multi-statement scripts, upserts, `PRAGMA table_info`; explicit
  `BEGIN` refused.
- `cloudflare/test/run-workerd-tests.mjs`: runs the unchanged test files in Cloudflare's runtime (Miniflare 4).
  **32/32 pass** on Durable Object SQLite.

Step 2 done (commit `4dd21b4` and the migration commit after it); details and test results in `docs/cloudflare-backend.md`:
- All ~70 API routes run unchanged in a SQLite Durable Object (`cloudflare/backend-worker.mjs`); Node/Railway behaviour unchanged.
- Same end-to-end customer flow passes on Node and in workerd. Concurrency (no overselling), duplicate requests,
  rate limiting, restart persistence and integrity verified.
- Railway → Cloudflare migration with reconciliation of counts, hashes and money/stock sums; tested with synthetic data.
- Limits and costs evaluated: expected extra cost $0 within the Workers Paid allowances.

Next steps:
1. Upload the isolated preview backend (blocked: owner step F).
2. Point the preview storefront's `/api/*` at it through a service binding.
3. Build the shop pages in the premium frame; make early access functional.
4. Razorpay test mode (owner keys as secrets) and a Shiprocket module against a mock.

Previous options, for the record:

The backend needs a host before §3 can be finished end to end. Two options:

- **A. Restore Railway.** Fastest: the code runs as it is. Likely needs a paid Railway plan, an extra provider and extra cost.
- **B. Move the backend to Cloudflare (Workers + D1).** One platform and one deployment process; no new provider. Requires porting about 1,500 lines from synchronous SQLite to D1 and re-running the tests. More engineering, over several sessions.

Recommended: **B**. It matches "one canonical codebase" and adds no new charges beyond the existing Workers plan.

## 5. Testing done this session

- Unit: Worker integration 13/13; commerce 20/20, inventory 2/2, operations 10/10, customer flow passes; `npm run check` passes.
- Preview browser QA: homepage + 5 information pages × 2 widths, 12/12 runs all checks PASS; earlier 10-page run 20/20; link crawl 68/68.
- Data isolation: preview vote → preview D1 only; production unchanged.
- PageSpeed (preview, mobile): 99 / 100 / 100 (SEO 69 only because the preview is noindex), LCP 2.3 s, CLS 0.
- Release and rollback rehearsed on a throwaway Worker.
- **Untested:** a real phone, end-to-end commerce on a hosted backend, real Razorpay test mode, Shiprocket.

## Owner steps

**A. Recover Worker v53 into the private repository** (about 10 minutes)
1. Cloudflare dashboard → My Profile → API Tokens → Create Token → Create Custom Token. Permission: Account · Workers Scripts · Read. Account resources: your ASRYO account. Create and copy it (don't paste it into chat).
2. On your computer (Node 22 or newer): `git clone https://github.com/aryannkalwar/asryo-private && cd asryo-private && git checkout canonical`
3. macOS/Linux: `CLOUDFLARE_API_TOKEN=<token> node scripts/recover-worker-version.mjs deploy/feedback/live-worker-v53.manifest.json worker-v53`
   Windows PowerShell: `$env:CLOUDFLARE_API_TOKEN="<token>"; node scripts/recover-worker-version.mjs deploy/feedback/live-worker-v53.manifest.json worker-v53`
   It stops with an error if any of the 32 modules doesn't match its hash.
4. `git add worker-v53 && git commit -m "Worker v53 source (003f4ac9)" && git push origin canonical`
5. Delete the token in API Tokens.

**B. Railway**
1. Sign in at railway.app and open the ASRYO project.
2. For `asryo-web-production` and the staging service, note each status (Active, Crashed, Removed, Sleeping) and what Settings → Usage/Plan says. Tell me what you see. Don't upgrade yet: if you choose option B above, Railway isn't needed.
3. If the service has a volume (mounted at its `DATA_DIR`), open it. If there's a Backups tab, create a backup; if a download is offered, save `asryo.sqlite` outside any repository.

**C. DNS**
Either approve the read-only DNS check when I next ask, or go to Cloudflare → asryo.com → DNS → Records → Import and Export → Export, and attach the file.

**D. Razorpay test mode** (after the hosting decision)
Razorpay Dashboard → switch to Test Mode → Account & Settings → API Keys → Generate Test Key. Don't send the keys in chat. I'll give you the exact place to enter them as secrets on the preview backend once it exists.

**E. Shiprocket**
Tell me whether you already have a Shiprocket account. Its API works with your account credentials, which you'd enter as secrets in the same way. I'll build the integration against a local mock until then.

**F. Let the preview backend be uploaded** (pick one)
The backend bundle (188 KB) is too large for my Cloudflare connection to upload, and the account has no GitHub build connection.
1. *Recommended, no token needed:* Cloudflare dashboard → Workers & Pages → Create → Import a repository → connect GitHub → choose `aryannkalwar/asryo-private`, branch `canonical`. Project name `asryo-cf-backend-preview`. Build command: leave empty. Deploy command: `npx wrangler deploy -c deploy/cloudflare-worker/backend-preview.wrangler.jsonc`. Save and deploy. Later pushes to `canonical` redeploy only this preview backend; the live site is a different Worker and is not affected.
2. *Or, on your computer:* with Node 22, in the `asryo-private` clone on branch `canonical`, run `npx wrangler@4 login`, then `npx wrangler@4 deploy -c deploy/cloudflare-worker/backend-preview.wrangler.jsonc`.
Either way it creates one new Worker and one Durable Object namespace, expected to stay within your plan's included usage. Tell me when it's done and I'll verify it and connect the preview storefront.

