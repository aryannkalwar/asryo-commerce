# ASRYO pre-launch improvements

The public design archive was removed on 31 December 2026. Current production uses `archive-cleanup-entry.mjs`, an empty static-asset manifest and no `ASRYO_HD_ASSETS` binding. See `ARCHIVE_REMOVAL_20261231.md` for the active version, retired routes, deleted archive images and verification. The historical release procedure below predates this removal; do not use it to republish the archived designs.

This is the source for the Cloudflare site, separate from the Node storefront in `public/`.
The editable modules were recovered from deployed version 55, `485e3e99-5085-4a23-a4e5-74edb8895d1a`, using the version-specific Workers API with `include=modules`. `baseline-v55.json` records every module hash and the original bindings. The legacy script-download endpoint returns the latest uploaded version (56), which is **not** deployed and must not be confused with version 55.

## Changes

- One six-design homepage selector; the additional rail and repeated voting cards are removed. All designs remain in the archive. Existing homepage anchors remain valid.
- Explore Drop 001 button, Collection / Story / Size Guide / Contact navigation, and existing account, saved and bag links in the footer.
- Fabric and fit explanation without a GSM promise; a clearly provisional measurement guide with optional device-only saving; a short brand story.
- Email interest form, explicit consent, durable pending-verification records, hashed withdrawal tokens, duplicate handling, rate limiting and withdrawal. No email is sent, and no active newsletter subscription, account, order or payment is created.
- `support@asryo.com`, supplied by the owner on 27 December 2026. Mailbox delivery itself has not been tested.
- Coming Soon shop wording and shorter delivery copy. GSM removed from all six design pages and About.

## Review and validation

Visual preview: https://asryo-review-20261227.aryanjaiswal7379.workers.dev/

390px layout review: https://asryo-review-20261227.aryanjaiswal7379.workers.dev/__review/mobile

The review Worker has **no bindings**. Signup controls are disabled and every write returns 503. It reads public artwork from asryo.com and cannot write to production. It sends noindex headers. This is a visual review, not an end-to-end signup service.

`npm run check` runs the existing project checks and `scripts/test-live-storefront.mjs`. The new tests exercise the real SQL against isolated SQLite, consent and origin validation, duplicate registration and withdrawal links, rate limits, expiry cleanup, storage failure, GET/HEAD behavior, the six product pages and legacy fallthrough. `node scripts/preview-live-storefront.mjs` runs a local review with an in-memory database. No tests use customer data.

## Production release

Production was published on 27 December 2026 under the owner's existing approval. See `DEPLOYMENT_STATUS.md` for version, checks and rollback. The procedure below records this release.

1. Re-read the live deployment; stop if version 55 is no longer at 100%.
2. Recover **version 55**, not latest, through `/accounts/{account_id}/workers/workers/asryo-public-storefront/versions/485e3e99-5085-4a23-a4e5-74edb8895d1a?include=modules`; verify all 47 module hashes against `baseline-v55.json`.
3. Preserve every original module; replace only the matching files in `source/` and add the new source modules. Keep `release-entry.mjs` as the entrypoint. No legacy source or artwork should be reconstructed from the Node repository.
4. Preserve `ASRYO_HD_ASSETS`, `ARCHIVE_IMAGES` and `FEEDBACK`. Use `assets-manifest.json`, rebuilt from the 40 original images recovered from the saved master backup and byte-verified against the live site. Submit it to assets-upload-session and attach the returned completion token with the original asset configuration. Version 56 lacks assets, so do not inherit blindly from latest or rely on `keep_assets`. Inspect the uploaded version's bindings and assets before switching traffic.
5. Apply `schema.sql` to the existing FEEDBACK database only after approval. It creates separate tables and does not alter design votes or commerce records. Check that the production schema matches the tested migration. Do not submit a real person's email to test.
6. Verify the uploaded version and representative assets, then deploy with an annotation linking the reviewed commit. Check homepage, all six designs, support/policies, signup status and mobile layout. Orders must remain closed.
7. Rollback: direct traffic back to version 55. The additive interest tables may stay in place; retain any genuine signups and never reset or delete them to roll back presentation changes.

Pending-interest records expire after 90 days and are removed when another registration is processed. Rate records are daily hashes, not raw IP addresses; their expired rows are removed on registration. The privacy page states these limits. A verification email service and launch-email campaign are separate work and must not be implied to exist.
