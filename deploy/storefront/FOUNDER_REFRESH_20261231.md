# Founder page refresh — no photo

Published 31 December 2026, Asia/Kolkata. The owner's latest instruction, “No photo”, supersedes the earlier portrait approval.

- Live URL: https://asryo.com/founder
- Code commit: 28d30b742083c643586a9caf76be04ec09da28a8
- Active Worker version: v74, 5f02d632-7915-4532-bf5c-e9b51397b773, 100% traffic.
- Deployment: e781d633-fadd-4372-b5e8-5a1b17a07f66.
- Previous version: v73, 0dcb74ed-78b2-4b65-aa78-37a6d44c5bfe. Restoring it would restore the portrait and would conflict with the current preference.

## Result

- Removed the portrait and all portrait styling from the founder page. The text uses one column with no reserved image space.
- Kept the short introduction and About Aryan, Building ASRYO and Contact sections, readable typography and mobile spacing.
- Removed the portrait from Person structured data on the founder page and homepage. Founder sharing metadata now uses the ASRYO brand monogram.
- The old public portrait URL returns HTTP 410 with no-store and noindex headers. The portrait file is removed from the current source tree; the earlier Git history is retained.
- Existing name, canonical URL and LinkedIn identity remain consistent.

## Validation

- npm run check:storefront: 29 passed, zero failed, including absence of a founder photo and GET/HEAD retirement of the old image route.
- Syntax checks and git diff --check passed.
- Candidate download matched all three reviewed replacement modules exactly. All other 56 modules, six bindings, asset settings, environment and runtime settings matched v73.

## Repository

Maintain the approved source on improve/founder-page-20261231 in aryannkalwar/asryo-commerce. The owner approved GitHub synchronization in this conversation. Use the connected GitHub app for synchronization because the direct Git HTTPS connection reports a certificate error.
