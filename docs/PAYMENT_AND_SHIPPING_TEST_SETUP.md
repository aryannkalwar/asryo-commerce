# Razorpay and Shiprocket: test setup and final verification

No live payments, live shipments or real credentials are configured. Ordering stays closed (`STORE_READY` unset). Credentials are never committed. Set them only in the hosting provider's environment, or in a local `.env` that stays git-ignored.

## What is tested today (simulated)
- **Razorpay:** `scripts/test-commerce.mjs` covers gateway readiness and refusal logic with synthetic keys (`rzp_test_synthetic`). The gateway is not called. These tests do not prove a merchant transaction works.
- **Shiprocket:** `scripts/test-shiprocket.mjs` (10 tests) covers readiness gates, rate selection, unserviceable pincodes, validation, shipment gating, AWB payload and token retry. All network calls are mocked.
- **Customer flow:** `scripts/test-customer-flow.mjs` covers the HTTP order flow with cash on delivery. It does not drive a browser.

## Variables (names only; values come from the host)
Razorpay (test mode):
- `PAYMENTS_MODE=test`
- `RAZORPAY_KEY_ID` (test key, starts `rzp_test_`)
- `RAZORPAY_KEY_SECRET` (test secret)
- `RAZORPAY_WEBHOOK_SECRET` (test webhook secret)
- `REFUNDS_APPROVED` (keep `false` until refunds are reviewed)
- `LIVE_PAYMENTS_APPROVED` and `PAYMENT_PRODUCTION_VERIFIED`: keep unset. Live activation is out of scope.

Shiprocket:
- `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD` (API user, from the Shiprocket dashboard)
- `SHIPROCKET_PICKUP_PINCODE` (6-digit pickup pincode)
- `SHIPROCKET_RATES_APPROVED=true` only when rate lookups should run against the live account
- `SHIPROCKET_SHIPMENTS_APPROVED`: keep unset. Creating shipments and AWBs is blocked until you approve.

## Final verification steps (need your authorisation)
1. **Razorpay test mode, staging only:** create one order of a test product, pay with the Razorpay test card for success, then confirm the webhook marks the order paid. Use Razorpay's published test cards only.
2. **Razorpay failure:** repeat with the published failure card and confirm no stock is consumed.
3. **Shiprocket rates:** with `SHIPROCKET_RATES_APPROVED=true`, request rates for two known serviceable pincodes and one unserviceable pincode. No shipment is created.
4. **Shiprocket shipment:** only after you approve creating one test shipment to your own address. Cancel it afterwards.
5. **Tracking:** track the test AWB and confirm the status appears on the order page.

## Blocked until provided
- Razorpay test keys and webhook secret (needed for steps 1-2).
- Shiprocket API user credentials and a confirmed pickup pincode (needed for steps 3-5).
- Confirmation that Shiprocket is in scope for the storefront. No storefront shipping integration exists yet. `shiprocket.mjs` is a standalone adapter, not yet wired into checkout.
