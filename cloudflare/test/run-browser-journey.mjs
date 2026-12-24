// Full journey in a real browser against the Cloudflare backend build (workerd), through the
// storefront's own commerce gate and page frame. Synthetic data, mocked email, simulated courier,
// no outside network. Usage:
//   MINIFLARE_DIR=<dir with miniflare and playwright-core> CHROME=/usr/bin/google-chrome \
//   [FLAGSHIP_CSS=file] [SHOTS=dir] node cloudflare/test/run-browser-journey.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve, extname } from 'node:path';
import { commerce } from '../../deploy/cloudflare-worker/integration/commerce-gate.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const require = createRequire(join(process.env.MINIFLARE_DIR || root, 'package.json'));
const { Miniflare } = require('miniflare'), { chromium } = require('playwright-core');
const shots = process.env.SHOTS; if (shots) mkdirSync(shots, { recursive: true });
const css = process.env.FLAGSHIP_CSS && existsSync(process.env.FLAGSHIP_CSS) ? readFileSync(process.env.FLAGSHIP_CSS) : '';
const TYPES = { '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.js': 'text/javascript', '.css': 'text/css' };

const site = createServer(async (q, s) => {
  try {
    const url = new URL(q.url, base), chunks = []; for await (const c of q) chunks.push(c);
    const headers = new Headers(Object.entries(q.headers).flatMap(([k, v]) => Array.isArray(v) ? v.map(x => [k, x]) : [[k, v]]));
    const answer = await commerce(new Request(url, { method: q.method, headers, ...(chunks.length ? { body: Buffer.concat(chunks) } : {}) }), { COMMERCE: backend, STORE_OPEN: 'true' });
    if (answer) { s.statusCode = answer.status; for (const [k, v] of answer.headers) if (k !== 'set-cookie') s.setHeader(k, v); const c = answer.headers.getSetCookie(); if (c.length) s.setHeader('set-cookie', c); return s.end(Buffer.from(await answer.arrayBuffer())); }
    if (url.pathname === '/asryo-flagship.css') { s.setHeader('content-type', 'text/css'); return s.end(css); }
    const file = join(root, 'public', url.pathname);
    if (file.startsWith(join(root, 'public') + '/') && existsSync(file) && extname(file)) { s.setHeader('content-type', TYPES[extname(file)] || 'text/html'); return s.end(readFileSync(file)); }
    s.statusCode = 404; s.end('Not found');
  } catch (error) { s.statusCode = 500; s.end(String(error)); }
});
await new Promise(r => site.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + site.address().port;

const mails = []; const TOKEN = 'synthetic-courier-token-123456';
const mf = new Miniflare({
  modules: [{ type: 'ESModule', path: join(root, 'deploy/cloudflare-worker/build/backend/backend-test.mjs') }], modulesRoot: join(root, 'deploy/cloudflare-worker/build/backend'),
  compatibilityDate: '2025-09-15', compatibilityFlags: ['nodejs_compat'], durableObjects: { STORE: { className: 'TestAsryoStore', useSQLite: true } },
  bindings: { NODE_ENV: 'test', APP_ORIGIN: base, STORE_READY: 'true', HIDE_PUBLIC_PRODUCTS: 'false', PUBLIC_BUSINESS_NAME: 'Synthetic QA', PUBLIC_SUPPORT_EMAIL: 'support@example.test', PUBLIC_SUPPORT_PHONE: '+919876543210', PUBLIC_RETURN_ADDRESS: 'Synthetic address',
    FULFILMENT_APPROVED: 'true', POLICIES_APPROVED: 'true', NOTIFICATIONS_APPROVED: 'true', RESEND_API_KEY: 'synthetic', MAIL_FROM: 's@example.test', COD_APPROVED: 'true', COD_PINCODES: '302001', SHIPPING_FEE_PAISE: '5000', SHIPPING_GST_BPS: '0', PAYMENTS_MODE: 'disabled',
    ADMIN_EMAIL: 'owner@example.test', ADMIN_PASSWORD: 'synthetic-owner-password-0001', SHIPROCKET_MODE: 'simulated', PICKUP_PINCODE: '302001', SHIPROCKET_WEBHOOK_TOKEN: TOKEN, ENQUIRIES_ENABLED: 'true' },
  outboundService: async r => { if (r.url === 'https://api.resend.com/emails') { mails.push(JSON.parse(await r.text())); return Response.json({ id: 'x' }); } return new Response('blocked', { status: 599 }); },
});
const backend = { fetch: async request => { const r = await mf.dispatchFetch(request.url, { method: request.method, headers: Object.fromEntries(request.headers), body: ['GET', 'HEAD'].includes(request.method) ? undefined : Buffer.from(await request.arrayBuffer()), redirect: 'manual' });
  return new Response([204, 303, 304].includes(r.status) ? null : await r.arrayBuffer(), { status: r.status, headers: r.headers }); } };
const hook = async (path, body) => { const r = await mf.dispatchFetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw Error(path + ' ' + await r.text()); return (await r.json()).value; };
const done = []; const step = async (name, run) => { try { await run(); done.push(name); console.log('PASS ', name); } catch (error) { console.log('FAIL ', name); throw error; } };
const mail = async subject => { for (let i = 0; i < 40; i++) { const m = mails.findLast(x => x.subject.includes(subject)); if (m) return m; await new Promise(r => setTimeout(r, 100)); } throw Error('no email: ' + subject); };

const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const problems = [];
const open = async (width, height) => { const c = await browser.newContext({ viewport: { width, height } }), p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => problems.push('page error: ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/status of 401/.test(m.text())) problems.push('console: ' + m.text()); }); return p; };
const look = async (p, name) => { await p.waitForLoadState('networkidle'); await p.waitForFunction(() => !document.querySelector('.loading')); const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert(over <= 1, `${name}: ${over}px sideways overflow`); if (shots) await p.screenshot({ path: join(shots, name + '.png'), fullPage: true }); };
try {
  await mf.ready;
  await hook('/__test/sql', { mode: 'run', query: "INSERT INTO products VALUES('tee','SYNTHETIC SPEED TEE','clothing','T-Shirt','asryo-speed-division-front.webp','Synthetic fixture',NULL,NULL,0,'[]','2026-01-01')" });
  const listing = { mode: 'ready_stock', cancellationTerms: 'Synthetic', refundTerms: 'Synthetic', approved: true, specificationsVerified: true, imagesVerified: true, stockVerified: true, taxConfirmed: true, fabric: 'Synthetic', gsm: 240, fit: 'Synthetic', sizeGuide: 'Synthetic', images: ['/assets/asryo-speed-division-front.webp', '/assets/asryo-speed-division-back.webp'], gstBps: 500, deliveryMinDays: 3, deliveryMaxDays: 7, approvalReference: 'SYNTHETIC', expectedRevision: 0 };
  await hook('/__test/listing', { id: 'tee', profile: listing });

  const a = await open(1360, 900);
  await step('owner signs in to the dashboard', async () => { await a.goto(base + '/admin-dashboard'); await a.fill('#login [name=email]', 'owner@example.test'); await a.fill('#login [name=password]', 'synthetic-owner-password-0001'); await a.click('#login button'); await a.getByRole('heading', { name: 'Overview' }).waitFor(); });
  const go = async (section, heading) => { await a.click(`[data-section=${section}]`); await a.getByRole('heading', { name: heading, level: 1, exact: true }).waitFor(); };
  const saved = async text => { await a.locator('#note', { hasText: text }).waitFor(); };
  await step('owner adds a size with stock, prices and publishes it', async () => {
    await go('inventory', 'Inventory'); const f = a.locator('[data-form=sku]'); await f.locator('[name=parentProductId]').selectOption('tee'); await f.locator('[name=sku]').fill('SYN-SPD-M'); await f.locator('[name=size]').fill('M'); await f.locator('[name=colour]').fill('Red'); await f.locator('[name=reorderPoint]').fill('2'); await f.locator('button').click(); await saved('Size added');
    const row = a.locator('tr', { hasText: 'SYN-SPD-M' }).first(); await row.locator('summary').click(); await row.locator('[name=delta]').fill('3'); await row.locator('[name=note]').fill('Synthetic receipt'); await row.locator('form button').click(); await saved('Stock updated');
    await go('products', 'Products'); const p = a.locator('tr', { hasText: 'SYN-SPD-M' }); await p.locator('summary').click(); await p.locator('[name=price]').fill('1050'); await p.locator('[name=active]').check(); await p.locator('button', { hasText: 'Save' }).click(); await saved('Product saved');
  });

  const c = await open(390, 844), password = 'synthetic-customer-password-1', fresh = 'synthetic-customer-password-2';
  await step('customer registers and confirms the email address', async () => { await c.goto(base + '/account'); await c.click('summary:has-text("Create an account")'); await c.fill('#register [name=email]', 'buyer@example.test'); await c.fill('#register [name=password]', password); await c.click('#register button'); await c.locator('#register .message', { hasText: 'Check your email' }).waitFor(); await look(c, 'account-mobile');
    await c.goto((await mail('Verify')).html.match(/href="([^"]+)"/)[1]); await c.waitForURL('**/account?verified=1'); });
  await step('customer resets a forgotten password; the old one stops working', async () => { await c.goto(base + '/account'); await c.click('summary:has-text("Forgot your password")'); await c.fill('#forgot [name=email]', 'buyer@example.test'); await c.click('#forgot button'); await c.locator('#forgot .message', { hasText: 'reset link' }).waitFor();
    const link = (await mail('Reset')).html.match(/href="([^"]+)"/)[1]; await c.goto('about:blank'); await c.goto(link); await c.fill('#reset [name=password]', fresh); await c.fill('#reset [name=again]', fresh); assert(!c.url().includes('reset='), 'token leaves the address bar'); await c.click('#reset button'); await c.locator('#login .message', { hasText: 'Password changed' }).waitFor();
    await c.fill('#login [name=email]', 'buyer@example.test'); await c.fill('#login [name=password]', password); await c.click('#login button'); await c.locator('#login .message', { hasText: 'incorrect' }).waitFor();
    await c.fill('#login [name=password]', fresh); await c.click('#login button'); await c.getByText('No orders yet').waitFor(); });
  await step('customer finds the product, saves it, checks a PIN code and picks a size', async () => { await c.goto(base + '/shop'); await c.getByRole('heading', { name: /SYNTHETIC SPEED TEE/ }).waitFor(); await look(c, 'shop-mobile'); await c.locator('.product-card', { hasText: 'SYNTHETIC' }).locator('[data-save]').click(); await c.goto(base + '/wishlist'); await c.getByRole('heading', { name: /SYNTHETIC SPEED TEE/ }).waitFor(); await c.locator('.product-card h2 a', { hasText: 'SYNTHETIC' }).click();
    await c.fill('#pin', '799001'); await c.click('#pinForm button'); await c.locator('#pinMessage', { hasText: 'do not deliver' }).waitFor(); await c.fill('#pin', '302001'); await c.click('#pinForm button'); await c.locator('#pinMessage', { hasText: 'Delivery is available' }).waitFor();
    const size = await c.locator('#variant option', { hasText: 'M / RED' }).getAttribute('value'); await c.selectOption('#variant', size); await c.waitForURL('**chosen=1'); await c.locator('#productForm').waitFor(); await look(c, 'product-mobile'); const wide = await open(1360, 900); await wide.goto(c.url()); await wide.locator('#productForm').waitFor(); await look(wide, 'product-desktop'); const box = await wide.locator('.product-info').boundingBox(); assert(box.width > 300 && (await wide.locator('.product-info h1').boundingBox()).width > 250, 'product details have room'); await wide.context().close(); await c.click('#productForm button[type=submit], #productForm button:not([type])'); await c.locator('#bagCount', { hasText: '1' }).waitFor(); });
  let orderId;
  await step('customer checks out with cash on delivery', async () => { await c.goto(base + '/cart'); await look(c, 'cart-mobile'); await c.click('text=Continue to checkout'); const v = { email: 'buyer@example.test', phone: '9876543210', name: 'Synthetic Buyer', line1: '1 Synthetic Road', city: 'Jaipur', region: 'Rajasthan', postalCode: '302001' }; for (const [k, x] of Object.entries(v)) await c.fill(`#checkout [name=${k}]`, x); await c.check('#checkout [name=terms]'); await c.locator('#checkout button').first().click(); await c.locator('#quoteSummary', { hasText: '1,100.00' }).waitFor(); await look(c, 'checkout-mobile'); await c.click('#placeOrder'); await c.waitForURL('**/my-orders?**'); await c.getByRole('heading', { name: /confirmed/i, level: 1 }).waitFor(); orderId = new URL(c.url()).searchParams.get('id'); });
  await step('staff book a courier in practice mode', async () => { await go('shipping', 'Shipping and returns'); const f = a.locator('[data-form=ship]').first(); await f.locator('[name=weightGrams]').fill('450'); await f.locator('[name=lengthCm]').fill('30'); await f.locator('[name=breadthCm]').fill('25'); await f.locator('[name=heightCm]').fill('4'); await f.locator('button').click(); await saved('Courier booked'); await look(a, 'shipping-desktop'); });
  const courier = async (status, time) => { const awb = (await hook('/__test/sql', { query: "SELECT awb FROM logistics_shipments WHERE direction='forward'" })).awb; const r = await fetch(base + '/api/courier/updates', { method: 'POST', headers: { 'x-api-key': TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ awb, current_status: status, current_timestamp: time }) }); assert.equal(r.status, 200); };
  await step('courier updates reach the customer', async () => { await courier('In Transit', '1'); await c.reload(); await c.getByRole('heading', { name: /shipped/i, level: 1 }).waitFor(); await courier('Delivered', '2'); await c.reload(); await c.getByRole('heading', { name: /delivered/i, level: 1 }).waitFor(); await look(c, 'order-mobile'); });
  await step('customer asks for a return; staff inspect it and stock comes back', async () => { await c.locator('[data-action=return_requested]').click(); await c.getByRole('heading', { name: /return requested/i, level: 1 }).waitFor(); await go('overview', 'Overview'); await go('shipping', 'Shipping and returns'); await a.click('summary:has-text("Inspect returned goods")'); const f = a.locator('[data-form=inspect]'); await f.locator('[name=sellable]').fill('1'); await f.locator('[name=note]').fill('As new'); await f.locator('button').click(); await saved('Inspection saved');
    assert.equal((await hook('/__test/sql', { query: "SELECT p.stock FROM products p JOIN inventory_skus s ON s.product_id=p.id" })).stock, 3); });
  await step('customer sends a message; staff answer it in the dashboard', async () => { await c.goto(base + '/contact'); await c.fill('#enquiry [name=name]', 'Synthetic Buyer'); await c.fill('#enquiry [name=email]', 'buyer@example.test'); await c.fill('#enquiry [name=message]', 'Is this a synthetic question?'); await c.click('#enquiry button'); await c.locator('#enquiry .message', { hasText: 'Thank you' }).waitFor(); await go('enquiries', 'Enquiries'); await a.getByText('Is this a synthetic question?').waitFor(); await a.locator('[data-form=enquiry] [name=state]').selectOption('closed'); await a.locator('[data-form=enquiry] button').click(); await saved('Enquiry saved'); });
  await step('scheduled jobs run and raise a low-stock alert', async () => { await hook('/__test/sql', { mode: 'run', query: 'UPDATE products SET stock=1 WHERE id=(SELECT product_id FROM inventory_skus)' }); await go('automation', 'Automation and alerts'); for (const j of ['stock', 'integrity', 'orders']) { await a.click(`[data-do=run][data-id=${j}]`); await saved('Job finished'); await a.evaluate(() => { document.querySelector('#note').hidden = true; }); } await a.getByText('Low stock: SYN-SPD-M').waitFor(); await a.getByText('Stock does not match its movement history').waitFor(); await look(a, 'automation-desktop'); });
  await step('every dashboard section opens on desktop and phone', async () => { const m = await a.context().newPage(); await m.setViewportSize({ width: 390, height: 844 }); m.on('pageerror', e => problems.push('page error: ' + e.message)); await m.goto(base + '/admin-dashboard'); await m.locator('#nav button').first().waitFor();
    for (const p of [a, m]) for (const b of await p.locator('#nav button').all()) { const name = await b.textContent(); await b.click(); await p.getByRole('heading', { name, level: 1, exact: true }).waitFor(); await look(p, `admin-${name.toLowerCase().replaceAll(' ', '-')}-${p === a ? 'desktop' : 'mobile'}`); } await m.close(); });
  await step('a viewer sees only products and stock, and the server refuses the rest', async () => { const s = await a.evaluate(async () => (await fetch('/api/admin/operations/staff', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Viewer', email: 'viewer@example.test', password: 'synthetic-viewer-1', role: 'viewer', enabled: true, expectedRevision: 0 }) })).status); assert.equal(s, 200);
    const v = await open(1360, 900); await v.goto(base + '/admin-dashboard'); await v.fill('#login [name=email]', 'viewer@example.test'); await v.fill('#login [name=password]', 'synthetic-viewer-1'); await v.click('#login button'); await v.locator('#nav button').first().waitFor(); assert.deepEqual(await v.locator('#nav button').allTextContents(), ['Products', 'Inventory']);
    const codes = await v.evaluate(async () => Promise.all(['dashboard', 'customers', 'payments', 'export/customers.csv'].map(p => fetch('/api/admin/' + p).then(r => r.status)))); assert.deepEqual(codes, [403, 403, 403, 403]); });
  const real = problems.filter(p => !/status of 40[03]/.test(p)); assert.deepEqual(real, [], 'browser problems');
  console.log(`\nBrowser journey: ${done.length} steps passed. Order ${orderId.slice(0, 8)}. No script errors, no sideways scrolling. Emails were captured locally.`);
} finally { await browser.close(); await mf.dispose(); site.close(); }
