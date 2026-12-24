// Read-only verification of a deployed commerce backend (preview or, later, production).
// It never creates records: every write it sends is one the backend must refuse.
//   node scripts/verify-backend.mjs https://asryo-private.<subdomain>.workers.dev
// The same checks run in the browser QA page and against a local Miniflare instance.
export const ADMIN_GETS = ['/api/admin/me', '/api/admin/products', '/api/admin/orders', '/api/admin/inventory', '/api/admin/commerce',
  '/api/admin/commerce/orders', '/api/admin/operations', '/api/admin/early-access', '/api/admin/designs',
  '/api/admin/dashboard', '/api/admin/customers', '/api/admin/enquiries', '/api/admin/payments', '/api/admin/logistics', '/api/admin/automation', '/api/admin/audit', '/api/admin/catalogue', '/api/admin/export/customers.csv'];

export async function verifyBackend(base, { origin = base, fetchImpl = fetch } = {}) {
  const results = [];
  const check = async (name, run) => {
    try { const detail = await run(); results.push({ name, ok: true, detail }); }
    catch (error) { results.push({ name, ok: false, detail: error.message }); }
  };
  const get = (path, headers = {}) => fetchImpl(base + path, { headers, redirect: 'manual' });
  const post = (path, body, headers = {}) => fetchImpl(base + path, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const expect = (cond, message) => { if (!cond) throw Error(message); };
  const noindex = r => expect(/noindex/.test(r.headers.get('x-robots-tag') || ''), `missing noindex on ${r.url}`);

  await check('health', async () => { const r = await get('/healthz'); expect(r.status === 200, `status ${r.status}`); noindex(r); const jobs = (await r.json()).jobs; expect(jobs && !['late', 'failing'].includes(jobs.state), 'scheduled jobs: ' + JSON.stringify(jobs)); return 'jobs ' + jobs.state; });
  await check('robots.txt blocks crawlers', async () => { const r = await get('/robots.txt'); expect(/Disallow: \//.test(await r.text()), 'no Disallow'); return 'Disallow: /'; });
  await check('non-API paths are not served', async () => { const r = await get('/shop'); expect(r.status === 404, `status ${r.status}`); noindex(r); return 404; });
  await check('store status reports ordering closed', async () => {
    const r = await get('/api/status'); expect(r.status === 200, `status ${r.status}`); noindex(r);
    const body = await r.json(); expect(body.storeReady === false || body.readiness?.storeReady === false || body.ready === false || JSON.stringify(body).includes('"storeReady":false'), 'store not reported closed: ' + JSON.stringify(body).slice(0, 200));
    return 'closed';
  });
  await check('public catalogue answers', async () => { const r = await get('/api/products'); expect(r.status === 200, `status ${r.status}`); const b = await r.json(); return `${(b.products || b).length ?? 0} public products`; });
  await check('storefront settings answer', async () => { const r = await get('/api/storefront'); expect(r.status === 200, `status ${r.status}`); return 200; });
  await check('customer endpoints need a session', async () => {
    for (const path of ['/api/auth/me', '/api/account/orders']) { const r = await get(path); expect(r.status === 401, `${path} → ${r.status}`); }
    return '401';
  });
  await check('admin endpoints need an admin session', async () => {
    for (const path of ADMIN_GETS) { const r = await get(path); expect(r.status === 401, `${path} → ${r.status}`); noindex(r); }
    return `${ADMIN_GETS.length} × 401`;
  });
  await check('admin login fails closed', async () => {
    const r = await post('/api/admin/login', { email: 'verify@example.test', password: 'not-a-real-password-for-verification' }, { Origin: origin });
    expect(r.status === 401 || r.status === 429, `status ${r.status}`); return r.status;
  });
  await check('writes from another origin are refused', async () => {
    const r = await post('/api/checkout/orders', {}, { Origin: 'https://attacker.example' }); expect(r.status === 403, `status ${r.status}`); return 403;
  });
  await check('checkout is refused while ordering is closed', async () => {
    const r = await post('/api/checkout/orders', { items: [{ id: 'verification-only', quantity: 1 }] }, { Origin: origin, 'Idempotency-Key': '00000000-0000-4000-8000-000000000000' });
    expect(r.status >= 400 && r.status !== 429 ? true : r.status === 429, `status ${r.status}`); expect(r.status !== 201 && r.status !== 200, 'an order was accepted'); return r.status;
  });
  await check('unsigned payment webhook is refused', async () => {
    const r = await post('/api/payments/webhook', { event: 'payment.captured' }); expect(r.status >= 400, `status ${r.status}`); return r.status;
  });
  await check('unsigned courier update is refused', async () => {
    const r = await post('/api/courier/updates', { awb: 'x', current_status: 'Delivered' }); expect([401, 503].includes(r.status), `status ${r.status}`); return r.status;
  });
  await check('admin pages load without data and are not indexed', async () => {
    const r = await get('/admin-dashboard'); expect(r.status === 200, `status ${r.status}`); noindex(r); return 200;
  });
  await check('tracking an unknown order reveals nothing', async () => {
    const r = await get('/api/orders/track?id=00000000-0000-4000-8000-000000000000'); expect(r.status >= 400 && r.status < 500, `status ${r.status}`); return r.status;
  });
  return { ok: results.every(r => r.ok), results };
}

if (process.argv[1]?.endsWith('verify-backend.mjs') && process.argv[2]) {
  const report = await verifyBackend(process.argv[2].replace(/\/$/, ''), { origin: process.argv[3] });
  for (const r of report.results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  (${r.detail})`);
  process.exit(report.ok ? 0 : 1);
}
