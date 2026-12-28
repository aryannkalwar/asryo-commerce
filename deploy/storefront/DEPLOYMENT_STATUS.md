# Deployment status — 27 December 2026

Status: PUBLISHED to https://asryo.com/ under the owner's existing approval.

- Worker version 58: `8b9e2196-6f21-4e04-a286-550dbca3ff39`.
- Deployment: `931c7e59-2534-403d-8755-12da8c088bdd` (100% traffic).
- Source commit: `d98ac049af219ac009565d3382e0f23088878001`, PR #37 (based on the previously deployed improvement branch; neither PR changes main).
- Rollback: version 57, `abf8617e-478e-4f88-a5e6-95731e0f5fce`. Keep additive tables and any genuine entries during rollback.

## Changes and verification

All six design pages have direct early-access buttons. Navigation says Fit Guide; its optional measurement form is collapsed by default. Desktop expansion and the 390px review layout were inspected, followed by the live homepage and Cosmic Edition-to-signup interaction.

The full local suite passed 67 tests, including 11 storefront tests using isolated SQLite. Confirmation-provider responses were mocked; no real verification email was sent. Tests cover single-use and expired tokens, GET without confirmation, email cooldown, failure messaging and withdrawal cascades.

All 51 uploaded modules match the intended source or the unchanged v57 originals. ARCHIVE_IMAGES, FEEDBACK and ASRYO_HD_ASSETS bindings and asset routing are retained. All 40 original image hashes were accepted with no missing upload buckets, and every live image was compared against the original manifest after publishing (size and SHA-256 truncated to 32 hex characters).

The additive migration created separate confirmation/cooldown tables without modifying existing votes or interest records. Live checks passed for the homepage, six early-access links, published support address and accepting-interest status. Orders remain closed.

## Email delivery activation — 27 December 2026

Email confirmation is now ACTIVE. Resend domain asryo.com is verified; three requested DNS records were added while preserving GoDaddy inbox routing. The owner saved RESEND_API_KEY as a Worker secret; MAIL_FROM=support@asryo.com and MAIL_VERIFICATION_ENABLED=true are configured.

Current Worker version: 5e24f3c8-2b6d-47a7-beec-2f34f59acdb0; deployment 7bd457c8-9a56-4711-aae8-308bab16682b. Code and original assets are inherited from the published source; settings-only updates follow v58. Pre-activation rollback is cb410617-9fc3-42a2-8bb7-f617222de9ee (includes the key, sending disabled).

Real end-to-end test passed: signup accepted, confirmation email received in the owner's Gmail INBOX from support@asryo.com, SPF/DKIM/DMARC all passed, confirmation POST returned verified=true, withdrawal returned ok=true, and the test registration was removed. No bulk mail, campaign or paid subscription was activated. Status reports emailVerificationAvailable=true.


## SEO upgrade — 28 December 2026

**Production published** at https://asryo.com/ following explicit owner approval. Worker version 62 `06f74f5b-48b8-46bb-bed5-690e1c6f73c9` is at 100% traffic in deployment `fe46d22c-73c5-4bab-82e3-1b2d54dc53a4`. Source: PR #41, exact code commit `cde0f13a6e4f89ee296fb931379f3d7725b0b8f2`. Rollback version 61: `35d9fde1-86e4-46da-a9a7-d50851682330`. Rollback preserves all data and does not require a schema migration.

Version-specific API confirmed all 49 unchanged modules byte-for-byte, 2 changed modules and 1 new SEO module matched reviewed source, 6 bindings unchanged (including existing secret by inheritance), and identical asset configuration. The 40-item original asset manifest was accepted with zero missing hashes. The 15 focused local storefront tests passed in staging; the preview code matched the production patch. No schema, inventory, price, payment or DNS changes. Orders stay closed.

The search reader returned an older homepage and shop snapshot and did not retrieve the founder, sitemap or robots endpoints after deployment. Direct post-deployment HTTP rendering, live image-byte comparison and Search Console submission remain unverified. Existing verification meta tag is retained. Do not claim that Google has accepted or indexed the new sitemap yet. The published deployment was verified through Cloudflare's deployment API.


### Post-release verification (28 December 2026, 15:40 IST)

Search Console connected to the verified URL-prefix property https://asryo.com/ with owner/full permissions. GSC Wizard live-sitemap fetch extracted all 14 expected URLs; previously Google reported 4 submitted. Resubmission of https://asryo.com/sitemap.xml was accepted and confirmed at 2026-12-28T10:10:28.683Z, pending Google's next download (0 warnings/errors reported at submission, not yet a parse verification).

Live on-page audit: 14/14 URLs returned HTTP 200 and self-canonicals. 13/14 currently indexable; the legacy /design-archive.html still has noindex/nofollow, a sitemap consistency issue requiring a separate scoped fix or exclusion decision. Homepage, shop, founder, about, lookbook and all six design pages showed the new title and structured data (11 pages total). Shop currently indexable despite Google's older noindex verdict from 21 Dec. URL Inspection API: 8 indexed, 5 unknown to Google, 1 historically excluded by noindex (shop). Founder is new and indexable. Google’s recorded inspection results predate this deployment; do not confuse them with live on-page checks. No new production changes made in verification. No real user registrations or payments tested.


## Archive and founder SEO follow-up — 28 December 2026

**Published** Worker v63 `2158dd5c-f34b-478e-be0a-d2bbb332cfac` at 100% traffic, deployment `9d7ccfbd-e074-41f1-9422-42b0565ae1c6`. Code commit `39c4b0adc061830fa5c5e40632d960d635cb0aad`, PR #42. Rollback v62 `06f74f5b-48b8-46bb-bed5-690e1c6f73c9`. All 17 focused tests passed. All 52 modules matched intended bytes (49 unchanged, 3 modified); six bindings and original asset config retained; all 40 manifest hashes accepted. No DNS, payment, storage or customer-data changes. Orders remain closed.

Archive robots correction is limited to canonical archive GET/HEAD HTTP 200 HTML responses; founder bio expanded with verified brand context and internal navigation. GSC Wizard live on-page audit on 28 December: 14/14 HTTP 200, self-canonical and indexable; no critical or high issues; 1 medium (contact thin content), 31 low. Archive title and CollectionPage schema verified, noindex=false; founder 281 words and Person/AboutPage schema, indexable. 12 pages with structured data. Live sitemap fetch extracted all 14 URLs. Sitemap resubmitted successfully and confirmed at 2026-12-28T10:16:03.008Z (15:46 IST); pending next Google download, 0 errors/warnings at submission, not a parse result. Existing Google URL inspection records predate this deployment; actual indexing/recrawl pending. No real transaction or signup tests were performed in this SEO follow-up.


## Content SEO and journal release — 28 December 2026

Published Worker v64 `b26cb3f3-92da-4341-b31f-b340b54a6ca6` in deployment `7d5455c2-08ac-41a8-aae3-23875e01cf41`, 100% traffic. Code commit `df5de52a34eb974195d9b01a9c0cd1c507be3feb`, PR #43; rollback v63 `2158dd5c-f34b-478e-be0a-d2bbb332cfac`. All 19 local tests passed. Verified all 52 modules (47 unchanged, 5 exact updated bytes), identical six bindings, assets and runtime settings. All 40 manifest hashes accepted, none missing. No order activation, data, payment or DNS changes.

Published original journal and two practical guides; improved product descriptions, shop image alt text, contact content and contact/vote schema. Post-release live audit: all 17 sitemap URLs HTTP 200, indexable and self-canonical, all have structured data; 7 low-severity issues remain versus 32 old issues (0 critical/high/medium). About and homepage retained image-alt flags; contact, about and journal index flagged short content; Article schema recommended datePublished on both new articles. No content padding for utilitarian pages. Sitemap resubmission accepted 2026-12-28T10:30:57.868Z. Google actual indexing remains subject to recrawl. Bing Webmaster Tools not configured in GSC Wizard. No real order or signup tests.
