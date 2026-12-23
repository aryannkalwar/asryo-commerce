# Cash on delivery: staging-only enablement

Status: **staging only, for internal testing with synthetic orders.** Production ordering stays closed. Nothing here is committed as a code default, so `main` and production are unaffected.

## Settings for the Railway staging service only
Set these in the staging service's environment, never in production:

- `STORE_READY=true`
- `HIDE_PUBLIC_PRODUCTS=false` (staging only; keep products to synthetic test items)
- `FULFILMENT_APPROVED=true`, `POLICIES_APPROVED=true`, `NOTIFICATIONS_APPROVED=true` (staging only; these are approvals for the test environment, not launch approvals)
- `COD_APPROVED=true`
- `COD_PINCODES=<test pincode>` (use a single synthetic pincode for testing)
- `SHIPPING_FEE_PAISE=<test fee>` and `SHIPPING_GST_BPS=<test rate>`
- `PUBLIC_BUSINESS_NAME`, `PUBLIC_SUPPORT_EMAIL`, `PUBLIC_SUPPORT_PHONE`, `PUBLIC_RETURN_ADDRESS`: synthetic values for staging
- Keep `PAYMENTS_MODE` unset or `disabled`, `LIVE_PAYMENTS_APPROVED` unset, `SHIPROCKET_SHIPMENTS_APPROVED` unset.

## Rules
- Use synthetic customers (`example.test` addresses) and test products only.
- Do not point `asryo.com` at staging. Do not share the staging URL publicly.
- Reset the staging database after testing. Do not copy staging orders to production.

## Verified locally (synthetic, in-process)
`scripts/test-cod-lifecycle.mjs`, 15 tests, all passing: placement and totals with shipping, pincode and approval gating, sold-out and over-quantity refusal, idempotent replay, cancellation restock, role gating on fulfilment, shipping requires carrier and tracking, delivery collects cash, return-to-origin behaviour, redelivery, no expiry for COD orders, order detail without internal cost, and the Shiprocket COD payload.

## Not verified
- Browser-based checkout on the staging host (requires the staging host to be reachable).
- Live Shiprocket COD behaviour (all Shiprocket responses are simulated).
- Admin order screens in a browser.

## Open issues found by testing (need a decision)
1. A returned COD order keeps `payment_status = due_on_delivery`. No cash was collected, but the record does not say so.
2. Stock is not restored automatically when a COD order returns. It waits for an Inventory QC receipt. Confirm this is the intended process.

## Launch gate
COD can be considered for launch only after: staging browser checkout passes, both open issues above are decided, and you give explicit final approval.
