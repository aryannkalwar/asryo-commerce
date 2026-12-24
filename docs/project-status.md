# ASRYO project status (24 Dec 2026)

## Restart checkpoint

- Branch `cloudflare-integration` (public repository) = `canonical` (private repository). `main` is untouched.
- Live site: Worker `asryo-public-storefront` v53 `003f4ac9`, unchanged. Preview storefront: `cf-integration-20261224f`.
- Run all tests: `npm run check` and, with `MINIFLARE_DIR`, `ESBUILD_DIR` and `CHROME` set, `npm run test:cloudflare`. GitHub runs both on every push to `cloudflare-integration`.
- **Next task when the backend is deployed:** run `scripts/verify-backend.mjs`, add the service binding `COMMERCE` → `asryo-cf-backend-preview` to `asryo-cf-preview`, then repeat the browser journey there.
- **Next tasks that need nobody:** the "Not built" list in `docs/admin-and-integrations.md`, product structured data and social previews, image weight on the homepage, and a rehearsal of the full release on `asryo-release-drill`.

## What works

| Area | State | Evidence |
|---|---|---|
| Customer pages in one design | On the preview | 36 page checks; one failure (Shadowbound title width) fixed and rechecked |
| Shop, bag, checkout, account, password reset, contact form, PIN check | Works on the Cloudflare build locally | Browser journey, 13 steps |
| Admin dashboard and roles | Works on the Cloudflare build locally | Same journey, every section at 1360 and 390 px |
| Backend routes | Bundle ready, not deployed | 15 route checks, 63 tests in the Cloudflare runtime |
| Shipping | Simulator only; no real Shiprocket account tested | `scripts/test-business.mjs` |
| Razorpay | Imitated replies only; no real test keys tested | `test-commerce`, `test-business` |
| Scheduled jobs, alerts, reports | Tested; not running anywhere | Same |
| Data migration | Tested with synthetic data | `run-migration-test.mjs` |
| Site monitor | Written; GitHub runs schedules only from `main` | `scripts/test-monitor.mjs` |

Corrections made on 24 Dec: the store pages are served by the live Worker itself, so no routing change is needed. The Cofounder automations and Design Studio would have failed on Cloudflare; both are fixed and now tested there.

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

**F. Connect GitHub so the preview backend can deploy** (about 5 minutes; approved 24 Dec)
0. *Plan check first:* Cloudflare dashboard → Manage account → Billing → Subscriptions. Tell me whether it says Workers Free or Workers Paid. If Paid, also add Notifications → Add → Billing → Usage-based billing, so any usage above the included amounts is emailed to you.
1. Workers & Pages → Create → Import a repository → Connect GitHub. On GitHub's screen choose **Only select repositories** → `aryannkalwar/asryo-private` (not "All repositories").
2. Select `asryo-private`. Project name: `asryo-cf-backend-preview` (exactly).
3. Production branch: `canonical`. Turn **off** builds for non-production branches.
4. Build command: leave empty. Deploy command: `node scripts/deploy-backend-preview.mjs`. Root directory: `/`.
5. Don't add variables or secrets now. Save and deploy.
The deploy command checks the configuration first and refuses anything that could touch the live site (see `docs/cloudflare-backend.md`). Tell me when it shows "Success" and I'll verify every route.
