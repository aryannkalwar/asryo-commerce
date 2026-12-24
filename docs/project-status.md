# ASRYO project status (24 Dec 2026)

## Restart checkpoint

- Branch `cloudflare-integration` (public repository) = `canonical` (private repository). `main` is untouched.
- Live site: Worker `asryo-public-storefront` v53 `003f4ac9`, unchanged. Preview storefront: `cf-integration-20261224h`, connected to the preview backend `asryo-private` through the service binding `COMMERCE`.
- Run all tests: `npm run check` and, with `MINIFLARE_DIR`, `ESBUILD_DIR` and `CHROME` set, `npm run test:cloudflare`. GitHub runs both on every push to `cloudflare-integration`.
- The preview backend is live (24 Dec, Cloudflare build `12e06c40`): own database, ordering closed, payments off. Every push to private `canonical` redeploys it through the guarded command. Plan: Workers Free (owner, 24 Dec), so limits stop the service instead of billing.
- **Next with the owner:** preview secrets (step G) so admin sign-in, verification emails and the full order journey can run on the hosted preview.
- **Next tasks that need nobody:** the "Not built" list in `docs/admin-and-integrations.md`, product structured data and social previews, image weight on the homepage, and a rehearsal of the full release on `asryo-release-drill`.

## What works

| Area | State | Evidence |
|---|---|---|
| Customer pages in one design | On the preview | 36 page checks; one failure (Shadowbound title width) fixed and rechecked |
| Shop, bag, checkout, account, password reset, contact form, PIN check | Pages load on the hosted preview; full journey only on the local Cloudflare build | Browser journey, 13 steps |
| Admin dashboard and roles | Works on the Cloudflare build locally | Same journey, every section at 1360 and 390 px |
| Backend routes | Live on the preview | 15 route checks and 63 tests on the same bundle locally; hosted: health, storefront, admin lock and store pages checked in a browser |
| Early access | Works on the hosted preview | Registered and withdrew a synthetic address in a browser; no confirmation emails until an email service is set |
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

**F. Connect GitHub: done 24 Dec.** Connected as `asryo-private`, branch `canonical`, deploy command `node scripts/deploy-backend-preview.mjs`.

**G. Preview admin password: done 24 Dec** (secrets `ADMIN_EMAIL`, `ADMIN_PASSWORD`; 24+ characters).

**H. Preview email** (about 5 minutes, free plan)
1. Create an account at resend.com with an address whose inbox you can open. Don't add a domain or a card.
2. API Keys -> Create API Key -> permission **Sending access** -> copy it once. Never send it in chat.
3. Cloudflare -> `asryo-private` -> Settings -> Variables and Secrets -> Add: key `RESEND_API_KEY`, **Secret**, then deploy.
Until a domain is verified (DNS, needs approval) mail reaches only that one address.
