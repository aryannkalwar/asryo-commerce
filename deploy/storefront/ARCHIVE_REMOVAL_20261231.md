# Public design archive removal

Published 31 December 2026, Asia/Kolkata, at the owner's request to delete all archived designs from the public ASRYO design archive.

- Active Worker: asryo-public-storefront, version 76, 90281cdb-0444-485f-9380-6e0dc14b69d5, 100% traffic.
- Deployment: d9289077-e447-42eb-a335-340035a5125f.
- Reviewed code commit: ff78b3c99856ba4e6064f43c8f346c75a5d596f4, branch remove/design-archive-20261231.
- Entrypoint: archive-cleanup-entry.mjs. It retains gated-entry.mjs and bypasses the retired Punah extension and its sitemap injection.

## Removed from the public site

- Archive listing, nested studio and Punah pages, the originals aliases, Raven collection and Beyond Ordinary archive pages return HTTP 410 and noindex.
- Archive-only artwork paths and retired archive browser bundles return HTTP 410, including the first ten originals and twenty studio designs.
- Removed archive navigation and calls to action from the homepage, collection, lookbook and shared footer. Legacy archive links are stripped from remaining public HTML.
- Removed the archive from the sitemap. The Punah extension no longer adds an entry.
- Detached all 40 archived studio HD assets and their ASRYO_HD_ASSETS binding. The current assets manifest is empty.
- Deleted 57 archive-only images from the existing KV namespace. Only the shared font and previously retired founder image remain there. The founder image continues to return HTTP 410.
- Cloudflare accepted cache purge requests covering 151 specific archive, artwork and updated page URLs.

## Preserved and checked

- Six featured DROP 001 designs: Horizon, Cosmic, Summit, Speed Division, Dream Future and Shadowbound.
- Founder page without a photo, owner access controls, signup and email verification, D1 records and scheduled work.
- Five retained bindings: ARCHIVE_IMAGES, FEEDBACK, MAIL_FROM, MAIL_VERIFICATION_ENABLED and RESEND_API_KEY. No customer, payment or signup records were deleted.
- All seven replacement modules matched the reviewed source; 53 other modules matched v74 byte for byte. The retired Punah module was omitted.
- npm run check:storefront: 32 passed, zero failed. Syntax and git diff checks passed.
- Live browser confirmed the archive removal message, six collection cards, no archive links and all 13 collection images loaded.
- Final live checks confirmed 16 sitemap entries without archive or Punah URLs, the nested Punah URL showing the removal page without asking for email verification, and a retired studio HD image returning HTTP 410. The removal check now runs before the product access gate. The final two-module correction preserved all 58 other modules and all five remaining bindings.

## Recovery and future releases

v74 is the previous code version, but a code rollback alone cannot restore the 57 deleted KV images. Do not restore archive references or the old HD manifest in routine releases. Historical Git/Worker versions and the user's separate saved artwork files were not erased by this public-site removal. Any restoration of archived designs requires a new owner instruction.
