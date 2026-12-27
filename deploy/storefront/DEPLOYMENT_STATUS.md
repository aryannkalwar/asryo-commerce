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

## Email delivery blocker

Confirmation code is deployed but sending is disabled. No RESEND_API_KEY or MAIL_FROM exists in the production Worker or checked Railway environments. Cloudflare sending currently allows verified destinations only and has no sending domain configured. See EMAIL_SETUP.md for secure sender configuration.

Live status correctly reports emailVerificationAvailable=false. Pending interest can still be saved, and the form states the limitation. A verified sender, provider secret and real owner-controlled inbox test are required before enabling delivery. No paid plan was activated.
