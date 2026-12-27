# Cinematic homepage release

This adapter imports the verified current Cloudflare production `worker.mjs` unchanged, including its existing `storefront-original.mjs` and all data bindings. The deployed pre-release version was `6a96dd28-ecaf-4c9c-8c63-1a5eadfd96d1`. Do not use an older repository snapshot to replace the current Cloudflare modules. `cinematic-entry.mjs` intercepts only GET/HEAD for the apex homepage and its two new CSS/JS resources. All other paths, methods, www redirects, vote, wishlist, checkout and commerce APIs are delegated. No DB writes or payment changes.

Desktop review: filters, no overflow, all loaded images valid, gallery navigation, play/pause passed. 390px iframe review: mobile menu, collection navigation and Dream Future gallery passed. Review was via an unlisted temporary route on the existing preview Worker, with no customer data. Restore preview to previous version after testing. Production rollback: redeploy the pre-release Worker version at 100% if smoke test fails. Never roll back or overwrite D1 data.

The repo static draft also remains available; this adapter includes the current site's monogram and retained navigation/feedback links. Motion studies are still-image sequences, not product videos. Sizes remain unconfirmed.
