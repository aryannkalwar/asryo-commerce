// Runs scripts/verify-backend.mjs against the exact deployable bundle and the preview's
// own wrangler variables, locally in workerd (Miniflare). Outbound requests are blocked.
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { verifyBackend } from '../../scripts/verify-backend.mjs';
import { parseJsonc } from '../../scripts/deploy-backend-preview.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const { Miniflare } = createRequire(join(process.env.MINIFLARE_DIR || root, 'package.json'))('miniflare');
const config = parseJsonc(readFileSync(join(root, 'deploy/cloudflare-worker/backend-preview.wrangler.jsonc'), 'utf8'));
const probe = createServer(); await new Promise(r => probe.listen(0, '127.0.0.1', r));
const port = probe.address().port; await new Promise(r => probe.close(r));
const base = `http://127.0.0.1:${port}`;
const mf = new Miniflare({
  host: '127.0.0.1', port,
  modules: [{ type: 'ESModule', path: join(root, 'deploy/cloudflare-worker/build/backend/backend.mjs') }],
  modulesRoot: join(root, 'deploy/cloudflare-worker/build/backend'),
  compatibilityDate: config.compatibility_date, compatibilityFlags: config.compatibility_flags,
  bindings: { ...config.vars, NODE_ENV: 'test' },
  durableObjects: { STORE: { className: 'AsryoStore', useSQLite: true } },
  outboundService: () => new Response('Blocked in test', { status: 599 }),
});
try {
  await mf.ready;
  // APP_ORIGIN is the preview storefront; local requests present that origin as the browser would.
  const report = await verifyBackend(base, { origin: config.vars.APP_ORIGIN });
  for (const r of report.results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  (${r.detail})`);
  if (!report.ok) process.exitCode = 1;
} finally { await mf.dispose(); }
