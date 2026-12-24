// Guarded deploy for the isolated PREVIEW commerce backend (used as the Workers Builds
// deploy command). It refuses to deploy unless the configuration can only reach the
// preview: the right Worker name, no routes or custom domains, no bindings other than its
// own Durable Object, ordering and payments off, and the exact tested bundle.
//
//   node scripts/deploy-backend-preview.mjs           check, then wrangler deploy
//   node scripts/deploy-backend-preview.mjs --check   check only
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const configPath = join(root, 'deploy/cloudflare-worker/backend-preview.wrangler.jsonc');
export const PREVIEW_NAME = 'asryo-private'; // Named by Cloudflare after the connected repository.
export const PRODUCTION_NAMES = ['asryo-public-storefront'];
const ALLOWED_KEYS = new Set(['name', 'main', 'no_bundle', 'compatibility_date', 'compatibility_flags', 'workers_dev', 'preview_urls', 'durable_objects', 'migrations', 'vars', 'observability']);
// NODE_ENV "preview" lets test payment keys and simulated shipping be used later; production refuses both.
const REQUIRED_VARS = { NODE_ENV: 'preview', STORE_READY: 'false', PAYMENTS_MODE: 'disabled', COD_APPROVED: 'false', HIDE_PUBLIC_PRODUCTS: 'true' };

export function parseJsonc(text) {
  return JSON.parse(text.split('\n').filter(line => !/^\s*\/\//.test(line)).join('\n'));
}

export function checkPreviewConfig(config, { bundle, manifest, branch, overrideName } = {}) {
  const problems = [];
  if (config.name !== PREVIEW_NAME) problems.push(`Worker name must be ${PREVIEW_NAME}, found ${config.name}`);
  if (PRODUCTION_NAMES.includes(config.name)) problems.push('refusing to deploy over a production Worker');
  for (const key of Object.keys(config)) if (!ALLOWED_KEYS.has(key)) problems.push(`unexpected setting "${key}" (routes, domains and extra bindings are not allowed in the preview)`);
  if (config.workers_dev !== true) problems.push('the preview must run on workers.dev only');
  if (config.preview_urls !== false) problems.push('version preview URLs must stay off');
  const dos = config.durable_objects?.bindings || [];
  if (dos.length !== 1 || dos[0].name !== 'STORE' || dos[0].class_name !== 'AsryoStore' || dos[0].script_name) problems.push('the only binding allowed is its own STORE Durable Object');
  for (const [name, value] of Object.entries(REQUIRED_VARS)) if (config.vars?.[name] !== value) problems.push(`${name} must be "${value}"`);
  if (!['disabled', 'simulated', 'readonly'].includes(config.vars?.SHIPROCKET_MODE)) problems.push('SHIPROCKET_MODE must be disabled, simulated or readonly');
  if (/true/i.test(config.vars?.LIVE_SHIPPING_APPROVED || '') || /true/i.test(config.vars?.LIVE_PAYMENTS_APPROVED || '')) problems.push('live shipping and payments cannot be approved in the preview');
  for (const name of Object.keys(config.vars || {})) if (/RAZORPAY|SECRET|PASSWORD|TOKEN|API_KEY/i.test(name)) problems.push(`${name} must not be a plain variable (use a secret)`);
  if (!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(config.vars?.APP_ORIGIN || '')) problems.push('APP_ORIGIN must be a workers.dev preview origin');
  if (bundle && manifest) {
    const sha = createHash('sha256').update(bundle).digest('hex');
    if (sha !== manifest.sha256) problems.push(`bundle sha256 ${sha} does not match the tested build ${manifest.sha256}`);
    for (const name of PRODUCTION_NAMES) if (bundle.includes(name)) problems.push(`bundle references production Worker ${name}`);
  }
  // Workers Builds deploys to this name instead of the one in the file, so it is checked too.
  if (overrideName && overrideName !== PREVIEW_NAME) problems.push(`Cloudflare would deploy to ${overrideName}, not ${PREVIEW_NAME}`);
  if (branch && branch !== 'canonical') problems.push(`deploys run only from branch canonical, not ${branch}`);
  return problems;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const config = parseJsonc(readFileSync(configPath, 'utf8'));
  const bundlePath = resolve(join(root, 'deploy/cloudflare-worker'), config.main);
  const bundle = readFileSync(bundlePath);
  const manifest = JSON.parse(readFileSync(bundlePath + '.json', 'utf8'));
  const problems = checkPreviewConfig(config, { bundle: bundle.toString('utf8'), manifest, branch: process.env.WORKERS_CI_BRANCH, overrideName: process.env.WRANGLER_CI_OVERRIDE_NAME });
  if (problems.length) { console.error('Preview deploy refused:\n- ' + problems.join('\n- ')); process.exit(1); }
  console.log(`Preview deploy checks passed: ${PREVIEW_NAME}, bundle ${manifest.sha256.slice(0, 12)}…, ordering and payments off.`);
  if (process.argv.includes('--check')) process.exit(0);
  const result = spawnSync('npx', ['--yes', 'wrangler@4', 'deploy', '-c', configPath], { stdio: 'inherit', cwd: root });
  process.exit(result.status ?? 1);
}
