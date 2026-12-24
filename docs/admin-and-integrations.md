# Administration, shipping, payments and automation

Built and tested with synthetic data. It runs on the preview only (24 Dec 2026): ordering is closed, payments are off and the live site is not connected.

## Dashboard: `/admin-dashboard`

Overview, orders, shipping and returns, products, inventory, collections, customers, enquiries, payments, automation and alerts, activity history. Suppliers, purchase orders, expenses, garment costs, coupons and staff stay in `/operations-admin`; release approvals in `/commerce-admin`. Both are linked from the dashboard.

| Role | Can do |
|---|---|
| Owner | Everything, including refunds, staff, publishing collections and data exports |
| Manager | Everything except refunds, staff, payment reconciliation by order, exports, and approving expenses |
| Operator | Orders, shipping, return inspection, stock (read) |
| Finance | Overview, payments, reports, expenses, courier charges, costs |
| Designer | Design Studio drafts |
| Viewer | Products and inventory (read) |

The server enforces these; the page only hides what a role cannot use.

## Shipping (`logistics.mjs`)

| `SHIPROCKET_MODE` | Effect |
|---|---|
| `disabled` (default) | Nothing is contacted |
| `simulated` | No network. Refused in production and on an open store |
| `readonly` | Real account, PIN code checks and tracking only. The safe first test of real credentials |
| `live` | Books real, chargeable parcels. Also needs `LIVE_SHIPPING_APPROVED=true` |

- I found no Shiprocket test environment, so real booking can only be proven with one approved live parcel.
- If Shiprocket's reply to a booking is unclear, the system stops and asks staff to check. It never books again by itself.
- Courier updates arrive at `/api/courier/updates` with the token in `x-api-key`. Shiprocket's documentation forbids webhook addresses containing "sr", and **asryo.com contains "sr"**. If their dashboard refuses the address, tracking still updates every 30 minutes by polling.
- Return parcels do not restock by themselves. Staff inspect the goods and enter sellable and damaged pieces.

## Payments (`commerce.mjs`, `payments.mjs`)

- Order creation, signature checks, webhooks, duplicate protection and refunds existed already. Added: recovery of payments whose webhook was lost, daily settlement download, and a list of differences.
- An unpaid order is released after 30 minutes, but only after Razorpay confirms that no payment was made.
- Test keys work only when `NODE_ENV` is not `production`. The preview uses `NODE_ENV=preview`.

## Scheduled jobs (`automation.mjs`)

Release unpaid orders and send emails (every minute while work is waiting, otherwise every 15) · courier tracking (30 min) · low stock (hourly) · data consistency (6 h) · settlements (11:00) · daily report (07:00) · weekly report (Monday 07:00) · suggestions (08:00) · cleanup (04:00). Times are India time. On Cloudflare they run from the Durable Object's alarm; on Node from a timer. They run only where the backend is running, so **none is active today**.

Failed jobs retry with growing delays, and three failures in a row raise an alert. No job spends money, issues refunds, changes prices or sends marketing.

## Settings

Plain settings go in `backend-preview.wrangler.jsonc`. Secrets are typed by the owner in Cloudflare → the Worker → Settings → Variables and Secrets → **Secret**. Never in chat, code or GitHub.

| Secret | For |
|---|---|
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` (24+ characters) | Owner sign-in. Without them nobody can sign in |
| `RESEND_API_KEY`, `MAIL_FROM` | Account, reset and order emails |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Test payments |
| `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD` (a separate API user), `SHIPROCKET_WEBHOOK_TOKEN` (24+ characters) | Shipping |

Other settings: `PICKUP_PINCODE`, `PICKUP_LOCATION`, `PICKUP_CITY`, `PICKUP_STATE`, `ENQUIRIES_ENABLED`, `ADMIN_ALERT_EMAILS`, `AUTOMATION_ENABLED`.

## Not built

Size exchanges (a return plus a new order works today) · GST tax invoices (needs the GSTIN, state and an accountant's review) · WhatsApp, abandoned-bag and back-in-stock messages (need consent wording and a provider) · visitor analytics and conversion tracking (need a consent decision) · saved customer addresses.
