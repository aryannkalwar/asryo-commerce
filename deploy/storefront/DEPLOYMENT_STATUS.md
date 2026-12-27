# Deployment status — 27 December 2026

Status: PUBLISHED to https://asryo.com/ under the owner's existing approval.

## Latest release — owner-approved planning price

- Current version 61: `35d9fde1-86e4-46da-a9a7-d50851682330`, 100% traffic; deployment `bfa02da2-47b8-4da9-aacf-8bc6e0e57204`.
- Source commit `355135bd031287aeb3171e15e6d2f03281587a8b`, PR #38.
- Shop and all six main Drop 001 designs show “Planned price · ₹799”, pending final sample approval and production costing. No ₹699/₹899 tier assigned, discount/MRP, stock or checkout claim added. Orders stay closed.
- Twelve storefront tests passed. The live shop was inspected in the browser. All unchanged production modules and asset bindings were preserved; the original 40 image hashes were accepted with no upload required. Active Resend secret and sender configuration were inherited.
- Rollback: version 60, `5e24f3c8-2b6d-47a7-beec-2f34f59acdb0`, which retains working email confirmation.

## Earlier release records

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
