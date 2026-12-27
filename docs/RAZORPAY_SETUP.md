# ASRYO Razorpay setup

Owner decision: 28 December 2026, Razorpay online payments only. Cash on delivery is unavailable for new checkouts.

## Prepared code

- The existing Node commerce server creates provider orders from server-calculated INR totals, reserves stock once, verifies checkout signatures and captured payments, and handles signed raw-body webhooks.
- New checkout requests accept only `razorpay`; old COD settings cannot re-enable COD. Historical COD records and lifecycle handling are retained.
- Customer checkout explains secure online payment; customer policy wording reflects the same payment method.
- Production rejects test credentials. Provider and ordering gates remain closed by default.

## Activation prerequisites

The current public domain is served by the separate Cloudflare `asryo-public-storefront` Worker. Its checkout is a closed concept preview. This Node change does not install a commerce backend into that Worker and must not replace the recovered live storefront. Establish and verify the intended backend connection and isolated persistent storage before deployment.

The ASRYO Payment Operations connector reports `configured=false`. Live Worker settings contain no Razorpay credentials. These observations do not establish the merchant account's activation status. The Razorpay dashboard returned HTTP 403 in the connected browser on 28 December 2026, preventing account configuration.

Set merchant credentials only in the chosen backend host's private environment settings. Never put secrets in source, browser code, a URL, screenshots or chat:

| Setting | Test staging | Live after verification |
| --- | --- | --- |
| `NODE_ENV` | `test` or `development` | `production` |
| `PAYMENTS_MODE` | `test` | `live` |
| `RAZORPAY_KEY_ID` | Merchant test key | Merchant live key |
| `RAZORPAY_KEY_SECRET` | Corresponding test secret | Corresponding live secret |
| `RAZORPAY_WEBHOOK_SECRET` | Test webhook secret | Live webhook secret |
| `LIVE_PAYMENTS_APPROVED` | `false` | Owner approval required |
| `PAYMENT_PRODUCTION_VERIFIED` | `false` | Set only after verification |

Register the deployed backend's HTTPS `/api/payments/webhook` for `payment.captured`, `order.paid`, `payment.failed`, `refund.processed` and `refund.failed`. Use the same webhook secret as the backend. Verify payment capture settings and actual enabled methods in the merchant dashboard; do not promise every payment option before verification.

`STORE_READY`, verified products and stock, `SERVICEABLE_PINCODES`, approved fulfilment/policies/support, shipping/GST and confirmation email remain independent requirements. Do not open the concept gallery for purchases or perform a live charge to test the integration.

## Verification

Run `npm run check` for the complete suite, including 56 unit tests and the customer HTTP and smoke flows. Focused checks are `node --test scripts/test-commerce.mjs scripts/test-operations.mjs` and `node scripts/test-customer-flow.mjs`. These use disposable SQLite databases and synthetic provider responses. They verify COD rejection, a default Razorpay quote, missing-configuration closure, duplicate requests, stock reservations, payment signatures/capture, webhook replay handling, cancellation/refund state and account access.

Passing these checks is not a merchant sandbox transaction or live-payment verification. Next: verified backend staging, securely configured test merchant, a real Razorpay sandbox checkout and webhook delivery, then review the live configuration before activation.

Reference: https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/
