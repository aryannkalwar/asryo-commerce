# Mobile shopping improvements — 29 December 2026

The six featured Drop 001 concepts now have collection search, exact colour filtering, name sorting, a useful empty state, and a device-local saved-design list. Every featured concept can be saved or removed. Existing saved IDs are preserved; invalid storage is handled without injecting content or claiming a failed save succeeded.

Product pages add front/back/both image selection, full-image links with a native zoom dialog where supported, sharing with a copy/link fallback, fit and delivery disclosures, and a mobile early-access action. The header exposes saved designs. Closed cart and checkout pages explain the launch status and offer collection, saved-design and early-access links. Configured commerce still owns checkout when a COMMERCE binding exists, and owns shop/saved pages when STORE_OPEN is true.

## Confirmed boundaries

- ₹799 remains a planning price, pending samples and production costing.
- There are no confirmed stock, garment measurements, dispatch estimates, shipping charges or return/exchange terms in this release. The owner has been asked for these facts. No stock, promises, ratings or product photographs have been invented.
- The live storefront has no COMMERCE or Razorpay bindings. The existing Razorpay-only implementation is separately prepared in PR 39; it still needs secure merchant configuration, provider test transactions/webhooks, backend connection and operational approvals before sales can open.
- Production privacy, access controls, databases, email bindings, artwork and the existing Punah design remain intact. This change adds no marketing campaign, customer email, payment or order.

## Validation

`npm run check` passed, including the existing backend, order, stock, security, smoke and PWA checks. `npm run check:storefront` runs 26 tests, including seven DOM interaction tests for filtering, saving/navigation, malformed/blocked storage, cross-tab synchronisation, image selection, share fallback, private indexing and commerce fallthrough. Tests use synthetic data and never call a live payment or email provider.

The cloud browser could not reach the local review server; a rendered mobile layout and native image-dialog behaviour have not been visually verified. DOM interactions are tested, not a substitute for a live authenticated device check.

## Release procedure

Base production version: v68, `08999b3c-9ffd-4fe7-959a-3068d99b70cd`, at 100% traffic. Its main module is `punah-entry.mjs`, with 58 modules and the existing ASRYO_HD_ASSETS collection. Re-read latest and active IDs before upload; stop if either changed.

Apply a JSON Merge Patch to `/workers/workers/asryo-public-storefront/versions/latest` with `deploy=false`. Preserve all original modules byte-for-byte except `pages.mjs`, `site-frame.mjs`, `site-handler.mjs`; add `shopping.mjs`. Omit all other configuration fields so Cloudflare inherits the existing version's assets, bindings, entrypoint and compatibility settings. Verify these on the candidate before switching traffic. Do not merge this branch into main or replace the complete live Worker with the Node backend.

Rollback returns traffic to v68. Presentation rollback does not require data deletion.
