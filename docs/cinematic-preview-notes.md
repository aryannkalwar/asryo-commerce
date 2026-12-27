# ASRYO cinematic storefront — isolated review

Source: ASRYO's uploaded Instagram reference (149714.mp4) was reviewed for layout and interaction patterns. No third-party assets, text or site code are copied. Existing ASRYO images are reused, not added or modified.

## Review
- On a local checkout, run `python3 -m http.server 8765 --bind 127.0.0.1 --directory public` and open `http://127.0.0.1:8765/cinematic-preview.html`.
- The preview is additive: it does not replace `public/index.html` or the deployed homepage yet. It is intentionally noindex and has no forms, API requests, payment handlers, customer-data access or database operations.
- Existing concept pages are linked from the gallery by their existing paths. Do not open transactions during testing. The hoodie filter explicitly indicates development, not available products. Motion studies use ASRYO-owned front/back stills with play/pause; no unreleased footage or third-party reel is hosted. The measurement guide is generic because the actual size chart is unapproved.
- Dream Future source images in main are only 300x375, so replace with approved high-resolution assets before launch; do not upscale as a substitute.

## Deployment gate
The Vercel storefront project has custom domains registered but repo documentation says the live custom domain uses the Cloudflare Worker. Live HTML was verified to be structurally different from public/index.html. Vercel project protection is reported disabled; private preview and free-plan status must be verified before any hosted deployment. Do not point the Vercel preview at the Railway API or production environment. Do not change domain aliases, Cloudflare routes, environment variables, or production deployments. Integrate with the actual serving source only after the current homepage and asset recovery work are reconciled.

## Verification
Static checks: unique IDs, valid in-page navigation, available and decodable source assets, gallery identifiers, noindex, no network / API calls, and JS syntax passed. The local Chromium binary was missing, so browser layout, keyboard interaction and link destination rendering have not been verified. Before launch review 390, 768, and 1440 px viewports, gallery next/previous and focus return, collection filter empty state, reduced motion and play/pause; verify all three concept page destinations. No production smoke test that writes data is allowed.
