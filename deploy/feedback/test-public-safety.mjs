import assert from 'node:assert/strict';
import worker from './worker.mjs';

// Exercise the exact public release code, not the mocked storefront.
const request = (path, method = 'GET', host = 'asryo.com') => worker.fetch(new Request(`https://${host}${path}`, {method}), {});
const status = await request('/api/status');
assert.equal(status.status, 200);
const readiness = await status.json();
assert.equal(readiness.storeReady, false);
assert.equal(readiness.availableProducts, 0);
assert.equal(readiness.accountVerification, false);
const redirect = await request('/vote?source=share', 'GET', 'www.asryo.com');
assert.equal(redirect.status, 301);
assert.equal(redirect.headers.get('location'), 'https://asryo.com/vote?source=share');
const robots = await request('/robots.txt');
assert.equal(robots.status, 200);
assert.match(await robots.text(), /Sitemap: https:\/\/asryo\.com\/sitemap\.xml/);
const sitemap = await request('/sitemap.xml');
assert.equal(sitemap.status, 200);
assert.match(sitemap.headers.get('content-type'), /application\/xml/);
const xml = await sitemap.text();
const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
assert.deepEqual(urls, ['https://asryo.com/', 'https://asryo.com/about.html', 'https://asryo.com/vote']);
for (const path of ['/sitemap.xml', '/about.html', '/vote']) {
  const response = await request(path, 'HEAD');
  assert.equal(response.status, 200);
  assert.equal(await response.text(), '');
}
for (const path of ['/api/checkout/orders', '/api/auth/register']) {
  const response = await request(path, 'POST');
  assert.ok(response.status >= 400, `${path} must reject real writes in public preview`);
}
for (const asset of ["/assets/asryo-speed-division-front.webp","/assets/asryo-dream-front.webp","/assets/shadowbound-front.webp","/assets/asryo-black-monogram.webp","/assets/asryo-metallic-wordmark.webp","/assets/asryo-drop-001-lookbook.webp","/assets/asryo-dream-back.webp","/assets/shadowbound-back.webp"]) {
  const response = await request(asset);
  assert.equal(response.status, 200, asset);
  assert.equal(response.headers.get('content-type'), 'image/webp', asset);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(bytes.subarray(0,4).toString(), 'RIFF', asset);
  assert.equal(bytes.subarray(8,12).toString(), 'WEBP', asset);
  assert.ok(bytes.length > 100, asset);
  const head = await request(asset, 'HEAD');
  assert.equal(head.status, 200, asset);
  assert.equal((await head.arrayBuffer()).byteLength, 0, asset);
}
console.log('Bundled logo, lookbook and concept assets verified.');
console.log('Public Worker: closed commerce, canonical redirect, robots, sitemap and HEAD responses verified.');
