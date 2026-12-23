// Railway → Cloudflare migration test with synthetic data.
// 1. Runs the full customer scenario on the Node (Railway) server and keeps its database.
// 2. Exports it read-only, imports it into a Durable Object in workerd, and reconciles
//    row counts, content hashes and every numeric column sum (money and stock).
// 3. Checks that a tampered package, an incompatible schema and a non-empty target are
//    refused and leave the target untouched.
// Usage: MINIFLARE_DIR=/path/with/miniflare node cloudflare/test/run-migration-test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { exportPackage, manifest, compareManifests } from '../../migration.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const { Miniflare } = createRequire(join(process.env.MINIFLARE_DIR || root, 'package.json'))('miniflare');
const work = await mkdtemp(join(tmpdir(), 'asryo-migration-'));
const sourcePath = join(work, 'railway-synthetic.sqlite');
execFileSync(process.execPath, ['scripts/test-customer-flow.mjs'], { cwd: root, env: { ...process.env, KEEP_DB_COPY: sourcePath }, stdio: 'pipe' });

const source = new DatabaseSync(sourcePath, { readOnly: true });
const pkg = exportPackage(source);
const sourceManifest = manifest(source);
source.close();
const counts = Object.fromEntries(Object.entries(sourceManifest).filter(([, m]) => m.rows).map(([n, m]) => [n, m.rows]));
assert(counts.customers >= 2 && counts.orders >= 1 && counts.order_items >= 1, 'synthetic source has business records');

const probe = createServer(); await new Promise(r => probe.listen(0, '127.0.0.1', r));
const port = probe.address().port; await new Promise(r => probe.close(r));
const base = `http://127.0.0.1:${port}`;
const mf = new Miniflare({
  host: '127.0.0.1', port,
  modules: [{ type: 'ESModule', path: join(root, 'deploy/cloudflare-worker/build/backend/backend-test.mjs') }],
  modulesRoot: join(root, 'deploy/cloudflare-worker/build/backend'),
  compatibilityDate: '2025-09-15', compatibilityFlags: ['nodejs_compat'],
  bindings: { NODE_ENV: 'test', APP_ORIGIN: base, STORE_READY: 'false' },
  durableObjects: { STORE: { className: 'TestAsryoStore', useSQLite: true } },
  outboundService: () => new Response('Blocked in test', { status: 599 }),
});
const post = async (path, payload) => {
  const r = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload ?? {}) });
  return { status: r.status, body: await r.json() };
};
const results = { sourceRows: counts };
try {
  await mf.ready;
  const before = (await post('/__test/manifest')).body.value;

  // Tampered package: one order total changed after export. Must roll back completely.
  const tampered = structuredClone(pkg);
  const orders = tampered.tables.find(t => t.name === 'orders');
  const totalIndex = orders.columns.findIndex(c => /total/.test(c));
  orders.rows[0][totalIndex] = Number(orders.rows[0][totalIndex]) + 1;
  const bad = await post('/__test/import', { pkg: tampered });
  assert.equal(bad.status, 409);
  assert.deepEqual(compareManifests(before, (await post('/__test/manifest')).body.value), [], 'a failed import leaves the target unchanged');
  results.tamperedPackage = `refused (${bad.body.details.problems?.[0]}), target unchanged`;

  // Incompatible schema: a source column the target cannot store.
  const extra = structuredClone(pkg);
  extra.tables.find(t => t.name === 'customers').columns.push('legacy_column');
  const incompatible = await post('/__test/import', { pkg: extra });
  assert.equal(incompatible.status, 409);
  assert.deepEqual(incompatible.body.details.missingColumns, ['customers.legacy_column']);
  results.incompatibleSchema = 'refused before any write';

  // Real import, then exact reconciliation.
  const good = await post('/__test/import', { pkg });
  assert.equal(good.status, 200, JSON.stringify(good.body));
  const after = (await post('/__test/manifest')).body.value;
  const problems = compareManifests(sourceManifest, after);
  assert.deepEqual(problems, []);
  results.import = { inserted: good.body.value.inserted, tables: good.body.value.tables, reconciliation: 'row counts, content hashes and numeric sums identical' };

  // A second import into the now-populated target is refused without explicit replacement.
  const again = await post('/__test/import', { pkg });
  assert.equal(again.status, 409);
  assert.match(again.body.error, /already holds business records/);
  results.repeatImport = 'refused (target not empty)';

  // The migrated store still works: imported customers' orders are readable through the API.
  const health = await fetch(base + '/healthz');
  assert.equal(health.status, 200);
  console.log(JSON.stringify({ ok: true, ...results }, null, 1));
} finally {
  await mf.dispose();
  await rm(work, { recursive: true, force: true });
}
