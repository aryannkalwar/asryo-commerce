# ASRYO concept cart

Prepared 23 December 2026. Not deployed.

The live site is Cloudflare Worker `asryo-public-storefront`, currently entering through `signature-gallery-entry.mjs`. GitHub public/index.html is older than the live homepage. Do not replace the live site with that homepage.

Add these two modules to the current Worker multipart upload and set main_module to cart-entry.mjs. Preserve every original module, ASRYO_HD_ASSETS asset binding and uploaded assets, FEEDBACK D1 binding, compatibility date, observability and domains. Take a version snapshot and recheck the active version before applying. These modules must live next to the existing signature-gallery-entry.mjs. They are an additive release overlay, not a standalone Worker.

Behavior: Add to Cart on six featured designs, six Signature Six images, matching product details and gallery dialog. Header cart count; /cart supports quantity 1–10 and removal. Selections persist in a separate localStorage key, asryo-concept-cart-v1. Malformed/unknown stored entries are rejected. Storage failures fall back to page-local memory and disclose the limitation. No prices, sizes, stock, reservations or orders are invented; checkout stays disabled. Existing accounts, inventory, payments and stored saved-design data are untouched.

Validation: Node syntax checks passed. jsdom integration checks against the actual live homepage passed for 12 card buttons, add/count, maximum quantity, reloaded persistence, quantity validation, removal, disabled checkout and denied browser storage. No visual desktop/mobile browser test or deployed verification has been completed. Production publishing still requires approval under the existing project instruction.
