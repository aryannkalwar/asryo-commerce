import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSite, PAGES } from './monitor-site.mjs';
const site = change => async url => { const p = new URL(url).pathname; return change?.(p) ?? new Response(p === '/' ? 'BEYOND ORDINARY.' : 'ok'); };
test('a healthy site passes', async () => { const r = await checkSite('https://x.test', { fetchImpl: site(), certificateDays: async () => 60, backend: 'https://b.test' }); assert.equal(r.ok, true, r.problems.join()); assert.equal(r.rows.length, PAGES.length + 2, "pages, certificate, scheduled jobs"); });
test('missing pages, a blank homepage, leaked keys, an ending certificate and a dead backend are reported', async () => {
  const run = (change, days = 60) => checkSite('https://x.test', { fetchImpl: site(change), certificateDays: async () => days, backend: 'https://b.test' }).then(r => r.problems.join('\n'));
  assert.match(await run(p => p === '/shop' ? new Response('', { status: 500 }) : null), /\/shop answered 500/);
  assert.match(await run(p => p === '/' ? new Response('') : null), /without its headline/);
  assert.match(await run(p => p === '/' ? new Response('BEYOND rzp_live_x') : null), /looks like a key/);
  assert.match(await run(null, 5), /ends in 5 days/); assert.match(await run(p => p === '/healthz' ? new Response('', { status: 503 }) : null), /Backend health answered 503/);
  assert.match(await run(p => p === '/healthz' ? Response.json({ ok: true, jobs: { state: 'late', lastRunAt: 'x' } }) : null), /Scheduled jobs are late/);
});
