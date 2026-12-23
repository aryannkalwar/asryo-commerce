// Concurrency, duplicate-request, rate-limit and restart tests for the Cloudflare backend
// (Durable Object SQLite in workerd via Miniflare, persisted to a temporary directory).
// Synthetic data only; outbound requests are intercepted locally.
//
// Usage: MINIFLARE_DIR=/path/with/miniflare node cloudflare/test/run-backend-stress.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const { Miniflare } = createRequire(join(process.env.MINIFLARE_DIR || root, 'package.json'))('miniflare');
const probe = createServer();
await new Promise(r => probe.listen(0, '127.0.0.1', r));
const port = probe.address().port;
await new Promise(r => probe.close(r));
const base = `http://127.0.0.1:${port}`;
const persist = await mkdtemp(join(tmpdir(), 'asryo-do-stress-'));

const env = {
  NODE_ENV: 'test', APP_ORIGIN: base, STORE_READY: 'true', HIDE_PUBLIC_PRODUCTS: 'false',
  PUBLIC_BUSINESS_NAME: 'Synthetic QA', PUBLIC_SUPPORT_EMAIL: 'support@example.test', PUBLIC_SUPPORT_PHONE: '+919876543210',
  PUBLIC_RETURN_ADDRESS: 'Synthetic address', FULFILMENT_APPROVED: 'true', POLICIES_APPROVED: 'true', NOTIFICATIONS_APPROVED: 'true',
  RESEND_API_KEY: 'synthetic-not-real', MAIL_FROM: 'synthetic@example.test', COD_APPROVED: 'true', COD_PINCODES: '302001',
  SHIPPING_FEE_PAISE: '0', SHIPPING_GST_BPS: '0', PAYMENTS_MODE: 'disabled', ADMIN_EMAIL: 'admin@example.test',
  ADMIN_PASSWORD: 'synthetic-qa-password-more-than-24-characters',
};
let lastMail = null;
const start = () => new Miniflare({
  host: '127.0.0.1', port,
  modules: [{ type: 'ESModule', path: join(root, 'deploy/cloudflare-worker/build/backend/backend-test.mjs') }],
  modulesRoot: join(root, 'deploy/cloudflare-worker/build/backend'),
  compatibilityDate: '2025-09-15', compatibilityFlags: ['nodejs_compat'], bindings: env,
  durableObjects: { STORE: { className: 'TestAsryoStore', useSQLite: true } },
  durableObjectsPersist: persist,
  outboundService: async request => {
    if (request.url === 'https://api.resend.com/emails') { lastMail = await request.text(); return Response.json({ id: 'synthetic-delivery' }); }
    return new Response('Blocked in test', { status: 599 });
  },
});
const hook = async (path, payload) => {
  const r = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  if (!r.ok) throw Error(`${path} failed: ${r.status} ${await r.text()}`);
  return (await r.json()).value;
};
const sql = (query, ...params) => hook('/__test/sql', { query, params, mode: 'get' });
const run = (query, ...params) => hook('/__test/sql', { query, params, mode: 'run' });
const request = (path, body, cookie, extra = {}) => fetch(base + path, { method: body ? 'POST' : 'GET', headers: { Origin: base, ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...extra }, ...(body ? { body: JSON.stringify(body) } : {}) });
const listing = { mode: 'ready_stock', cancellationTerms: 'Synthetic cancellation terms', refundTerms: 'Synthetic refund terms', approved: true, specificationsVerified: true, imagesVerified: true, stockVerified: true, taxConfirmed: true, fabric: 'Synthetic fixture', gsm: 240, fit: 'Synthetic', sizeGuide: 'Synthetic measurements', images: ['/assets/asryo-speed-division-front.webp', '/assets/asryo-speed-division-back.webp'], gstBps: 500, deliveryMinDays: 3, deliveryMaxDays: 7, approvalReference: 'SYNTHETIC TEST', expectedRevision: 0 };
const order = id => ({ email: 'stress@example.test', phone: '9876543210', address: { name: 'Synthetic customer', line1: '1 Synthetic Road', city: 'Jaipur', region: 'Rajasthan', postalCode: '302001', country: 'India' }, items: [{ id, quantity: 1 }], paymentMethod: 'cash_on_delivery', termsAccepted: true });
const tally = statuses => statuses.reduce((m, s) => (m[s] = (m[s] || 0) + 1, m), {});
const results = {};

let mf = start();
try {
  await mf.ready;
  for (const [id, stock] of [['stress-a', 3], ['stress-b', 5]]) {
    await run(`INSERT INTO products VALUES(?,?,'clothing','T-Shirt','asryo-speed-division-front.webp','Isolated test fixture',105000,?,1,'[]',?)`, id, 'SYNTHETIC ' + id, stock, new Date().toISOString());
    await hook('/__test/listing', { id, profile: listing });
  }
  const password = 'synthetic-customer-password-123';
  assert.equal((await request('/api/auth/register', { email: 'stress@example.test', password })).status, 202);
  const verify = JSON.parse(lastMail).html.match(/href="([^"]+)"/)[1];
  assert.equal((await fetch(verify, { redirect: 'manual' })).status, 303);
  const login = await request('/api/auth/login', { email: 'stress@example.test', password });
  assert.equal(login.status, 200);
  const customer = login.headers.get('set-cookie').split(';')[0];

  // A. Eight simultaneous orders for a product with three units: no overselling.
  const a = await Promise.all(Array.from({ length: 8 }, () => request('/api/checkout/orders', order('stress-a'), customer, { 'Idempotency-Key': randomUUID() })));
  results.concurrentOrders = tally(a.map(r => r.status));
  assert.equal(a.filter(r => r.status === 201).length, 3, 'exactly the available stock is sold');
  assert.equal((await sql("SELECT stock FROM products WHERE id='stress-a'")).stock, 0);
  assert.equal((await sql("SELECT COUNT(*) n FROM orders")).n, 3);
  assert.equal((await sql("SELECT COALESCE(SUM(quantity),0) q FROM order_items WHERE product_id='stress-a'")).q, 3, 'order lines match stock taken');

  // B. Restart: the Durable Object is discarded and recreated from persisted storage.
  await mf.dispose(); mf = start(); await mf.ready;
  assert.equal((await sql("SELECT COUNT(*) n FROM orders")).n, 3, 'orders survive a restart');
  assert.equal((await sql("SELECT stock FROM products WHERE id='stress-a'")).stock, 0, 'stock survives a restart');
  assert.equal((await request('/api/auth/me', null, customer)).status, 200, 'sessions survive a restart');
  results.restart = 'orders, stock and sessions intact';

  // C. Six simultaneous retries of one checkout (same Idempotency-Key): one order only.
  const key = randomUUID();
  const c = await Promise.all(Array.from({ length: 6 }, () => request('/api/checkout/orders', order('stress-b'), customer, { 'Idempotency-Key': key })));
  const ids = new Set(await Promise.all(c.map(async r => (await r.json()).orderId)));
  results.duplicateRequests = tally(c.map(r => r.status));
  assert.equal(c.filter(r => r.status === 201).length, 1);
  assert.equal(ids.size, 1, 'every retry returns the same order');
  assert.equal((await sql("SELECT stock FROM products WHERE id='stress-b'")).stock, 4);

  // D. Rate limit: checkout allows 10 attempts per 15 minutes per client; 6 were used in C.
  const d = [];
  for (let i = 0; i < 6; i++) d.push((await request('/api/checkout/orders', order('stress-b'), customer, { 'Idempotency-Key': randomUUID() })).status);
  results.rateLimit = d.join(',');
  assert.deepEqual(d, [201, 201, 201, 201, 429, 429]);
  assert.equal((await sql("SELECT stock FROM products WHERE id='stress-b'")).stock, 0);

  // E. Integrity after all of the above.
  const fk = await hook('/__test/sql', { query: 'PRAGMA foreign_key_check', mode: 'all' });
  assert.deepEqual(fk, [], 'no orphaned rows');
  const negative = await sql('SELECT COUNT(*) n FROM products WHERE stock < 0');
  assert.equal(negative.n, 0, 'no negative stock');
  results.integrity = 'foreign keys clean, no negative stock';
  console.log(JSON.stringify({ ok: true, ...results }, null, 1));
} finally {
  await mf.dispose();
  await rm(persist, { recursive: true, force: true });
}
