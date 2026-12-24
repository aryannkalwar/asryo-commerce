# ASRYO commerce backend on Cloudflare

Status: **built and tested locally in workerd; not yet deployed.** The current bundle and its sha256 are in `build/backend/backend.mjs.json`. Dashboard, shipping, payments and jobs: `docs/admin-and-integrations.md`. Production, DNS, `main`,
Railway and live payment settings are untouched.

## Architecture

| Piece | File | Role |
|---|---|---|
| Routes and business logic | `server.mjs` (+ `commerce.mjs`, `inventory.mjs`, `operations.mjs`, …) | Unchanged route code. The database is now handed in through `configure({db})`; Node start-up (listen, timers, file backups) runs only for `node server.mjs`, so Railway behaviour is identical. |
| Transactions | `db-transaction.mjs` | `runTransaction()` uses `BEGIN IMMEDIATE` on Node and `storage.transactionSync` in a Durable Object. |
| Database adapter | `cloudflare/do-sqlite.mjs` | Presents Durable Object SQLite as the `prepare/get/all/run/exec` API the code already uses. |
| Worker + Durable Object | `cloudflare/backend-worker.mjs` | One SQLite Durable Object (`AsryoStore`, name `asryo-store`) holds the whole store, so every order, stock change and refund is serialised through one transactional database, like the single Node process. Only `/api/*` and `/healthz` are served. |
| Migration | `migration.mjs`, `scripts/migration-export.mjs` | Railway → Cloudflare copy with reconciliation (below). |
| Build | `scripts/build-backend-worker.mjs` | Bundles to `deploy/cloudflare-worker/build/backend/backend.mjs` (about 380 KB, including the dashboard). |
| Guarded deploy | `scripts/deploy-backend-preview.mjs` | The only deploy command. Refuses unless: name `asryo-cf-backend-preview`, workers.dev only, no routes/domains, no bindings except its own Durable Object, `STORE_READY=false`, `PAYMENTS_MODE=disabled`, no secrets as plain variables, branch `canonical`, bundle hash = tested build. 7 guard tests. |
| Route check | `scripts/verify-backend.mjs` | Read-only: health, robots, noindex on every response, store closed, 9 admin endpoints 401, admin login fails closed, foreign-origin writes 403, checkout refused, unsigned webhook refused. 15/15 on the deployable bundle locally. |

## Tests (all passing, 24 Dec 2026)

Run: `ESBUILD_DIR=… MINIFLARE_DIR=… npm run test:cloudflare` (Miniflare 4 / workerd), and `npm run check` (Node).

| Suite | Result |
|---|---|
| Commerce, inventory, operations unit tests in workerd on Durable Object SQLite | 32/32 |
| Full customer flow (shared with Node): registration → mocked verification email → login → idempotent order → account-scoped history → cancellation restores stock → admin and staff roles (viewer/finance denied writes) → finance void → logout revokes session | Pass; only outbound call was the mocked mail |
| 8 simultaneous orders for 3 units | 3 sold, 5 refused, stock 0, order lines = stock taken |
| 6 simultaneous retries with one Idempotency-Key | 1 order, 5 replays of the same order |
| Rate limit (10 checkouts / 15 min / client) | 429 exactly from the 11th attempt |
| Restart (object discarded and recreated from storage) | Orders, stock and sessions intact |
| Integrity after load | `foreign_key_check` clean, no negative stock |
| Node regression (`npm run check`, early-access 34/34) | Pass, unchanged |

## Data migration (Railway → Cloudflare)

1. `node scripts/migration-export.mjs <railway backup>.sqlite <secure dir>/asryo-migration.json` — opens the backup read-only, runs `integrity_check` and `foreign_key_check`, writes the package and a manifest (row counts, content sha256 and the sum of every numeric column per table: totals, payments, refunds, expenses, quantities). Refuses to write inside the repository.
2. `importPackage()` runs inside the Durable Object in **one transaction**: clears the target, inserts parents before children, checks foreign keys, recomputes the manifest and compares it with the source's. Any difference rolls everything back.
3. It refuses: a target that already holds customers/orders/signups (unless replacement is explicitly requested), and source columns the target schema cannot store.

Synthetic test (`cloudflare/test/run-migration-test.mjs`): a database produced by the full customer flow on the Node server (customers, sessions, orders, checkouts, events, notifications, staff, expenses, audit log, 63 products) → 85 rows across 25 tables imported, counts/hashes/sums identical. A package with one order total altered was refused with the target unchanged; an incompatible schema and a repeat import were refused.

Railway is never written to or deleted. The real run waits for the Railway backup (owner step B).

## Limits (Cloudflare docs, checked 24 Dec 2026)

| Limit | Value | ASRYO exposure |
|---|---|---|
| Storage per SQLite Durable Object | 10 GB (Paid); docs state 1 GB on Free | Current data is kilobytes; studio images are capped at 1 MB each |
| Row / string / BLOB size | 8 MB | Largest request body is 3 MB (design studio) |
| Bound parameters per query | 100 | No query builds variable parameter lists |
| SQL statement length | 100 KB | Schema statements are far below |
| CPU per request | 30 s default | Password hashing (scrypt) is the heaviest step; passed in workerd |
| Requests per object | ~1,000/s soft limit | Far above store traffic; the catalogue can be cached at the edge if ever needed |

## Operating cost estimate

Workers Paid includes per month: 1M Durable Object requests, 400,000 GB-s duration, 25 billion rows read, 50 million rows written, 5 GB-month SQLite storage.

| Metric | Worst case for one object | Included | Extra cost |
|---|---|---|---|
| Duration | Awake all month: ~2.6M s × 0.125 GB ≈ 324,000 GB-s | 400,000 GB-s | $0 |
| Requests | ~100k API calls/month at early-launch traffic (assumption) | 1M | $0 |
| Rows written | ~50 per order incl. indexes; 10k orders ≈ 0.5M | 50M | $0 |
| Storage | < 100 MB for years of orders | 5 GB | $0 |

**The account's plan is not confirmed.** The billing API refuses this connection (HTTP 403), and the earlier inference (the live Worker is too large for Free) is wrong: Cloudflare now measures Worker size uncompressed with a 64 MiB limit on both plans. The owner must read the plan in the dashboard (Manage account → Billing → Subscriptions) before deployment:

- **Workers Free:** no charges are possible. SQLite Durable Objects run within daily caps (100,000 requests, 13,000 GB-s, 5M rows read, 100,000 rows written, 5 GB stored); beyond a cap, operations fail instead of billing. Workers Builds: 3,000 build minutes/month.
- **Workers Paid ($5/month, already being paid if this is the plan):** the table above applies, and usage beyond the allowances is billed. Workers Builds: 6,000 minutes/month, then $0.005/minute. A deploy here runs no build step (about a minute per push), so tens of pushes a month use well under 1% of that.

Before relying on automatic deploys on Paid, set a billing notification (Notifications → Billing → Usage-based billing) so any usage above the allowances is reported.

## Deployment status and blocker

The deployable bundle is 192 KB. The Cloudflare connector only accepts uploads that are typed into it, and the account has no Workers Builds (GitHub) connection, so the backend cannot be uploaded from here without transcribing the whole bundle by hand. Options are listed in `project-status.md` (owner step F). Once uploaded, it becomes a separate Worker `asryo-cf-backend-preview` with its own Durable Object namespace and no production bindings, with `STORE_READY=false` and `PAYMENTS_MODE=disabled`.
