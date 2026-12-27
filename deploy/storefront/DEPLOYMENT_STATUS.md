# Deployment status — 27 December 2026

Status: PUBLISHED to https://asryo.com/ under the owner's existing approval.

- Worker version 57: `abf8617e-478e-4f88-a5e6-95731e0f5fce`.
- Deployment: `587f6500-3d85-4261-ab60-81a59f04a80c` (100% traffic).
- Deployed code matches reviewed source commit `70223b60ffc6769aacd4d7124b664063cca0c3a4`; subsequent commits add the recovered asset manifest and release records only.
- Rollback version: 55, `485e3e99-5085-4a23-a4e5-74edb8895d1a`.

## Asset recovery

The original images were found inside the saved `ASRYO_Master_Data_Backup.zip`, in `Original files/ASRYO_20_Designs_HD_Mockups.zip`. All 40 WebP originals matched their live `/assets/design-hd/` files byte for byte before deployment. `assets-manifest.json` was rebuilt from those exact bytes (SHA-256 truncated to 32 hex characters, plus original size). Cloudflare accepted all 40 hashes with zero missing upload buckets; no image was generated, altered or re-uploaded. All 40 were verified again after publication.

The new version preserves the original asset routing, ARCHIVE_IMAGES KV namespace, FEEDBACK D1 binding and all unchanged legacy modules. All 50 deployed code modules were hash-verified before deployment. The signup migration creates separate tables without changing votes or commerce records.

## Live validation

Passed: homepage CTA/form, Coming Soon shop, support email, shipping copy, all six design pages without GSM, 40 image checks, signup status, ordering still closed, synthetic signup persistence and withdrawal. The synthetic `.invalid` test address was withdrawn; no test email remains. Existing vote count remained one.

The full local suite passed 64 tests before deployment; the eight new storefront tests use isolated SQLite. Desktop and mobile-width layouts were reviewed before publication, and the live homepage and active signup section were inspected afterward.

The email registry records pending-verification interest only. Email verification/delivery is not connected, and no active newsletter, account, order or payment is created. Orders remain closed.
