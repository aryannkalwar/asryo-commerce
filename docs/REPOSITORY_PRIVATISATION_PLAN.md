# Plan: make asryo-commerce private (not yet approved)

Status: plan only. No visibility change has been made. Requires your explicit approval.

## Why
The repo is public. It includes a sourcing document naming third-party suppliers and advertised prices, and historical references to a competitor catalogue. See `docs/SECURITY_AUDIT_2026-12-23.md`.

## Before switching visibility, verify deployment dependencies
1. **Railway** builds from the `main` branch of this repo. Confirm the Railway GitHub integration has access to a private repo (the installed GitHub app or a deploy key). Test on the staging Railway service first.
2. **Vercel** `vercel.json` proxies `/api` to Railway. Confirm no Vercel project builds from this repo directly. Check the Vercel project settings for a Git connection.
3. **Cloudflare** feedback Worker (`deploy/feedback`) is deployed from files in this repo. Confirm whether it is built from Git or uploaded manually.
4. **GitHub Actions** workflows (`verify.yml`, `verify-brand-live.yml`, `verify-shadowbound-live.yml`, `generate-shadowbound-gallery.yml`) run in the repo. Private repos use Actions minutes. Check the plan's included minutes.
5. **Public URLs** that point at raw GitHub files (none found in the tree, but confirm in external docs or links).
6. **Collaborators and forks**: list who has access now and remove anyone who should not.

## Steps once approved
1. Remove or relocate the sourcing document with supplier names, or confirm it is acceptable inside a private repo.
2. Decide on history rewrite for competitor references. This is optional and destructive.
3. Switch visibility to private (owner action on GitHub, only after approval).
4. Re-run the Railway staging deploy and the `npm run check` workflow to confirm nothing depended on public access.
5. Record the change in `TRACKER.md`.

## Rollback
Visibility can be switched back to public on GitHub at any time. Git history is not changed by this step.
