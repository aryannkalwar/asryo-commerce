import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseJsonc, checkPreviewConfig } from './deploy-backend-preview.mjs';

const config = parseJsonc(readFileSync(new URL('../deploy/cloudflare-worker/backend-preview.wrangler.jsonc', import.meta.url), 'utf8'));
const variant = change => { const c = structuredClone(config); change(c); return checkPreviewConfig(c); };

test('the committed preview configuration passes', () => assert.deepEqual(checkPreviewConfig(config, { branch: 'canonical' }), []));
test('a production Worker name is refused', () => assert.match(variant(c => { c.name = 'asryo-public-storefront'; }).join(), /production Worker/));
test('routes and custom domains are refused', () => {
  assert.match(variant(c => { c.routes = [{ pattern: 'asryo.com/*' }]; }).join(), /unexpected setting "routes"/);
  assert.match(variant(c => { c.route = 'asryo.com/api/*'; }).join(), /unexpected setting "route"/);
});
test('extra bindings are refused', () => {
  assert.match(variant(c => { c.d1_databases = [{ binding: 'FEEDBACK', database_id: 'x' }]; }).join(), /d1_databases/);
  assert.match(variant(c => { c.services = [{ binding: 'X', service: 'asryo-public-storefront' }]; }).join(), /services/);
  assert.match(variant(c => { c.durable_objects.bindings[0].script_name = 'asryo-public-storefront'; }).join(), /own STORE/);
});
test('ordering and payments must stay off', () => {
  assert.match(variant(c => { c.vars.STORE_READY = 'true'; }).join(), /STORE_READY/);
  assert.match(variant(c => { c.vars.PAYMENTS_MODE = 'live'; }).join(), /PAYMENTS_MODE/);
  assert.match(variant(c => { c.vars.RAZORPAY_KEY_SECRET = 'x'; }).join(), /must not be a plain variable/);
});
test('a non-preview origin and other branches are refused', () => {
  assert.match(variant(c => { c.vars.APP_ORIGIN = 'https://asryo.com'; }).join(), /APP_ORIGIN/);
  assert.match(checkPreviewConfig(config, { branch: 'main' }).join(), /branch canonical/);
});
test('an untested bundle is refused', () => assert.match(checkPreviewConfig(config, { bundle: 'changed', manifest: { sha256: '0' } }).join(), /does not match/));
test('live shipping and a production environment are refused', () => {
  assert.match(variant(c => { c.vars.SHIPROCKET_MODE = 'live'; }).join(), /SHIPROCKET_MODE/);
  assert.match(variant(c => { c.vars.LIVE_SHIPPING_APPROVED = 'true'; }).join(), /live shipping/);
  assert.match(variant(c => { c.vars.NODE_ENV = 'production'; }).join(), /NODE_ENV/);
});
test('a different target chosen by Cloudflare is refused', () => {
  assert.match(checkPreviewConfig(config, { overrideName: 'asryo-public-storefront' }).join(), /would deploy to asryo-public-storefront/);
  assert.deepEqual(checkPreviewConfig(config, { overrideName: 'asryo-private' }), []);
});
