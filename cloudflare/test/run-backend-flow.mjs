// Runs the shared end-to-end customer scenario against the Cloudflare build of the backend
// (Durable Object + SQLite in workerd via Miniflare). All data and mail are synthetic;
// outbound requests are intercepted locally and nothing leaves this machine.
//
// Usage: MINIFLARE_DIR=/path/with/miniflare node cloudflare/test/run-backend-flow.mjs
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { runCustomerFlow } from '../../scripts/customer-flow-scenario.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const { Miniflare } = createRequire(join(process.env.MINIFLARE_DIR || root, 'package.json'))('miniflare');

const probe = createServer();
await new Promise(r => probe.listen(0, '127.0.0.1', r));
const port = probe.address().port;
await new Promise(r => probe.close(r));
const base = `http://127.0.0.1:${port}`;

export const SYNTHETIC_ENV = {
  NODE_ENV: 'test', APP_ORIGIN: base, STORE_READY: 'true', HIDE_PUBLIC_PRODUCTS: 'false',
  PUBLIC_BUSINESS_NAME: 'Synthetic QA', PUBLIC_SUPPORT_EMAIL: 'support@example.test', PUBLIC_SUPPORT_PHONE: '+919876543210',
  PUBLIC_RETURN_ADDRESS: 'Synthetic address', FULFILMENT_APPROVED: 'true', POLICIES_APPROVED: 'true', NOTIFICATIONS_APPROVED: 'true',
  RESEND_API_KEY: 'synthetic-not-real', MAIL_FROM: 'synthetic@example.test', COD_APPROVED: 'true', COD_PINCODES: '302001',
  SHIPPING_FEE_PAISE: '0', SHIPPING_GST_BPS: '0', PAYMENTS_MODE: 'disabled', ADMIN_EMAIL: 'admin@example.test',
  ADMIN_PASSWORD: 'synthetic-qa-password-more-than-24-characters',
};

let lastMail = null;
const outbound = [];
const mf = new Miniflare({
  host: '127.0.0.1', port,
  modules: [{ type: 'ESModule', path: join(root, 'deploy/cloudflare-worker/build/backend/backend-test.mjs') }],
  modulesRoot: join(root, 'deploy/cloudflare-worker/build/backend'),
  compatibilityDate: '2025-09-15',
  compatibilityFlags: ['nodejs_compat'],
  bindings: SYNTHETIC_ENV,
  durableObjects: { STORE: { className: 'TestAsryoStore', useSQLite: true } },
  outboundService: async request => {
    outbound.push(new URL(request.url).host);
    if (request.url === 'https://api.resend.com/emails') { lastMail = await request.text(); return Response.json({ id: 'synthetic-delivery' }); }
    return new Response('Blocked in test', { status: 599 });
  },
});

const hook = async (path, payload) => {
  const r = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  if (!r.ok) throw Error(`${path} failed: ${r.status} ${await r.text()}`);
  return (await r.json()).value;
};

try {
  await mf.ready;
  const health = await fetch(base + '/healthz');
  if (!health.ok) throw Error('healthz ' + health.status + ' ' + await health.text());
  const notApi = await fetch(base + '/');
  if (notApi.status !== 404) throw Error('backend must not serve storefront pages');
  await runCustomerFlow({
    base,
    sql: {
      get: async (query, ...params) => (await hook('/__test/sql', { query, params, mode: 'get' })) ?? undefined,
      run: async (query, ...params) => hook('/__test/sql', { query, params, mode: 'run' }),
    },
    saveListing: (id, profile) => hook('/__test/listing', { id, profile }),
    readMail: async () => { if (!lastMail) throw Error('no mail captured'); return lastMail; },
  });
  // Scheduled jobs: the alarm is armed, sends the queued order emails and re-arms itself.
  const count = async state => (await hook('/__test/sql', { query: 'SELECT COUNT(*) n FROM commerce_notifications WHERE state=?', params: [state], mode: 'get' })).n;
  const queued = await count('pending'), alarm = await hook('/__test/alarm', {});
  if (!queued || !(alarm.before > Date.now()) || alarm.before > Date.now() + 61_000) throw Error('alarm was not armed for the new order: ' + JSON.stringify({ queued, alarm }));
  if (!(alarm.after > Date.now()) || await count('pending') !== 0 || await count('sent') < queued) throw Error('alarm did not finish the queued work: ' + JSON.stringify(alarm));
  const failed = await hook('/__test/sql', { query: "SELECT name,last_detail FROM automation_jobs WHERE last_status='failed'", mode: 'all' });
  if (failed.length) throw Error('jobs failed: ' + JSON.stringify(failed));
  const unexpected = outbound.filter(host => host !== 'api.resend.com');
  if (unexpected.length) throw Error('unexpected outbound hosts: ' + [...new Set(unexpected)].join(', '));
  console.log('Cloudflare customer flow verified (Durable Object SQLite in workerd): registration → verification → login → idempotent order → account history → cancellation → admin roles → finance void → logout. Outbound: mocked mail only.');
} finally {
  await mf.dispose();
}
