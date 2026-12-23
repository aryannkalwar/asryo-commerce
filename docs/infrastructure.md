# ASRYO infrastructure map

Last verified: 2026-12-23/24 (UTC), read-only. No secrets are recorded here.

## What serves asryo.com today

| Hostname | Served by | Evidence |
|---|---|---|
| `asryo.com`, `www.asryo.com` | Cloudflare Worker **`asryo-public-storefront`** (Workers Custom Domains) | Cloudflare API: custom-domain bindings on account `a1f9dff8…77d6f`; live HTML shows the Cosmic Edit hero and the Signature Six gallery, which exist only in the Worker |
| `asryo.com/tshirts*`, `asryo.com/signature-six`, `asryo.com/wardrobe*` | Worker **`asryo-wardrobe-30`** (zone routes) | Cloudflare Workers routes |
| `preview.asryo.com` | Worker **`asryo-hosting-preview`** | Custom-domain binding |
| (no route) | Worker `asryo-wardrobe-model-preview` | Not reachable publicly |

**Vercel does not serve the public site.** Project `asryo-vercel-storefront` (`prj_EgFyx9LqgSpbWAkYEGHPPY7eNEKA`) has `asryo.com` and `www` attached as domains, but traffic goes to Cloudflare. Promoting or rolling back a Vercel deployment **does not change what visitors to asryo.com see**.

## Live Worker version

- Script `asryo-public-storefront`, live version **v53** `003f4ac9-53bc-4018-92e7-ca8e27af9999`, deployment `faf90154-8506-4009-a225-9a613b42afe0` (2026-12-22 19:44Z, 100 %).
- Previous: v52 `ee3d286d-398e-4978-8b4a-d132619f16cf`; v51 `9cb7c100-…`.
- 32 modules (~10.4 MB, about 9.8 MB of it inline base64 media). Main module `signature-gallery-entry.mjs`; full chain and per-module sha256 in `deploy/feedback/live-worker-v53.manifest.json`.
- Bindings: static assets `ASRYO_HD_ASSETS`; D1 `FEEDBACK`.
- **The repo does not hold v53's source.** `deploy/feedback/worker.mjs` and `storefront-original.mjs` do not match the live modules. Recover it with `scripts/recover-worker-version.mjs` (read-only; needs the owner's `CLOUDFLARE_API_TOKEN`; writes outside `public/` and Git; checks every module against the manifest).

## Data stores

| Store | Purpose | State | Backup |
|---|---|---|---|
| Cloudflare D1 `asryo-design-feedback` (`5fe1026f-50a5-456d-9e3f-3d4ea83dd188`) | Design-preference votes from the live Worker | 1 table `design_preferences`, 2 rows, 24 KB | Time Travel bookmark `0000000c-00000000-0000514a-decfd3f1520e31cf64ce8f27f919ad26` (2026-12-23 19:06:50Z). Restore point only; rows not copied out |
| Railway SQLite (`server.mjs`: orders, customers, early-access) | Commerce API | **Down**: `asryo-web-production.up.railway.app` and `asryo-storefront-staging-staging.up.railway.app` return Railway "Not Found" | **Not taken.** Needs the owner's Railway access; `scripts/database-snapshot.mjs` is the tool |

## API routing

- Vercel `vercel.json` rewrites `/api/*` to Railway **only** for `asryo.com`, `www.asryo.com` and `asryo-vercel-storefront.vercel.app`. Staging and preview hosts get a Vercel 404 for `/api/*`, by design, so staging can never write to the production database.
- Because Railway is down, the Vercel front end shows "Signup is temporarily unavailable" and the four `/api` calls 404. The live Worker site does not use Railway for its pages.

## DNS and email

- DNS is on Cloudflare (Workers Custom Domains need a Cloudflare zone).
- **Not verified:** the full DNS record set (MX/SPF/DKIM for the GoDaddy mailbox, any leftover Vercel CNAMEs). The read was blocked in this session as an oversight-sensitive action. The owner must export it: Cloudflare dashboard → asryo.com → DNS → Records → Export.

## Repositories and branches

- `github.com/aryannkalwar/asryo-commerce` (public; never commit customer data or backups).
- `main` = `57989a3` (unchanged). Work branch `homepage-declutter` = `e306ea8`. QA branch `qa/homepage-p1-03b` = `15a7b21`.

## Who can change what

| Change | Where | Needs |
|---|---|---|
| Live site content | Cloudflare Workers → `asryo-public-storefront` → Deployments | Owner |
| Live rollback | Same page → choose v52 or an earlier version → Deploy | Owner |
| Vercel staging | Vercel project, target `staging` | Done here, staging only |
| API / database | Railway | Owner (service currently down) |
| DNS | Cloudflare zone asryo.com | Owner |
