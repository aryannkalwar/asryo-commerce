# Recovery inventory: asryo-public-storefront, version 53

Status: PARTIAL. The full production bundle could not be exported. This file records what was recovered and what is missing. No credentials or account identifiers are included.

## Deployed version
- Worker: asryo-public-storefront
- Version: 53 (version id 003f4ac9-53bc-4018-92e7-ca8e27af9999), 100% traffic
- Uploaded 2026-12-22 19:43 UTC via API by the account owner (no git commit annotation)
- Earlier versions 44 to 52 are listed by the API; none carries a commit reference

## Bindings (configuration)
- Assets binding: ASRYO_HD_ASSETS (assets; contents not listable through the API)
- D1 binding: FEEDBACK, database asryo-design-feedback (id in deploy/feedback/wrangler.jsonc)
- Observability: logs and traces enabled
- Routes: none attached to this Worker directly; custom domains asryo.com and www.asryo.com point to it

## Bundle modules (33 ES modules inside the uploaded bundle)
signature-gallery-images, film-dream, horizon-back, origin-entry, six-front, experience-entry, gallery-ui, summit-back, summit-front, cache-entry, cosmic-front, horizon-front, lookbook-entry, signature-gallery-entry, auto-entry, film-shadowbound, horizon-entry, archive-data, film-speed, storefront-original, archive-ui, cosmic-back, flagship-entry, origin-ui, summit-entry, worker, cinematic-entry, individual-archive-entry, showroom, wardrobe, archive-entry, cosmic-entry

## Matching against GitHub
- Modules named like cinematic-entry.mjs exist only in deploy/cinematic/ on feature/asryo-cinematic-preview-dec21.
- storefront-original.mjs exists in deploy/feedback/ on main, staging, feature/concept-cart-20261223 and others. The bundled copy is 141,163 bytes; the repository copy is 141,527 bytes. They are not byte-identical. A full diff was not possible.
- The remaining modules (signature-gallery-*, archive-data, showroom, wardrobe, film-*, summit-*, cosmic-*, horizon-*, etc.) do not exist on any remote branch under those names.
- Interpretation: the bundle was generated from source that is largely absent from GitHub. The storefront-original module is the closest match.

## Missing
1. Full text of the 32 modules other than storefront-original, including the Signature Six gallery and showroom code.
2. The ASRYO_HD_ASSETS contents (images served through the assets binding).
3. The exact diff between the bundled storefront-original.mjs and the repository copy.

## Recovery route
- Export the bundle from the Cloudflare dashboard (Worker > Versions, download) or from the owner's machine where the upload was built.
- Commit the exported modules to this branch under deploy/storefront-v53/, then diff them against deploy/feedback/.
