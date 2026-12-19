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
for (const asset of ["/assets/asryo-speed-division-front.webp","/assets/asryo-dream-front.webp","/assets/shadowbound-front.webp","/assets/asryo-black-monogram.webp","/assets/asryo-metallic-wordmark.webp","/assets/asryo-drop-001-lookbook.webp","/assets/asryo-dream-back.webp","/assets/shadowbound-back.webp","/assets/asryo-speed-division-back.webp","/assets/shadowbound-chest-detail.webp","/assets/shadowbound-label-detail.webp","/assets/shadowbound-artwork-detail.webp","/assets/shadowbound-sleeve-detail.webp","/assets/asryo-black-favicon.png","/assets/asryo-beyond-ordinary-celestial.webp","/assets/asryo-essential-front.webp","/assets/asryo-essential-back.webp","/assets/asryo-minimal-front.webp","/assets/asryo-minimal-back.webp","/assets/asryo-vision-front.webp","/assets/asryo-vision-back.webp","/assets/asryo-ascend-front.webp","/assets/asryo-ascend-back.webp","/assets/asryo-midnight-front.webp","/assets/asryo-midnight-back.webp","/assets/asryo-rebel-front.webp","/assets/asryo-rebel-back.webp","/assets/asryo-static-front.webp","/assets/asryo-static-back.webp","/assets/asryo-eclipse-front.webp","/assets/asryo-eclipse-back.webp","/assets/asryo-after-hours-front.webp","/assets/asryo-after-hours-back.webp","/assets/asryo-origin-limited-front.webp","/assets/asryo-origin-limited-back.webp"]) {
  const response = await request(asset);
  assert.equal(response.status, 200, asset);
  assert.equal(response.headers.get('content-type'), asset.endsWith('.png')?'image/png':'image/webp', asset);
  const bytes = Buffer.from(await response.arrayBuffer());
  if(asset.endsWith('.png')) assert.equal(bytes.subarray(1,4).toString(), 'PNG', asset);
  else { assert.equal(bytes.subarray(0,4).toString(), 'RIFF', asset); assert.equal(bytes.subarray(8,12).toString(), 'WEBP', asset); }
  assert.ok(bytes.length > 100, asset);
  const head = await request(asset, 'HEAD');
  assert.equal(head.status, 200, asset);
  assert.equal((await head.arrayBuffer()).byteLength, 0, asset);
}
for(const path of ["/speed-division.html","/dream-future.html","/shadowbound.html","/design-archive.html","/policies.html","/preorders.html","/track.html","/product.css","/shadowbound-gallery.js","/policies.js","/preorders.js","/track.js"]){
  const response=await request(path);
  assert.equal(response.status,200,path);
  assert.match(response.headers.get('x-robots-tag'),/noindex/);
  if(path.endsWith('.html')) assert.match(await response.text(),/COLLECTION PREVIEW/);
  assert.equal((await request(path,'POST')).status,405);
  const head=await request(path,'HEAD');
  assert.equal(head.status,200,path);
  assert.equal(await head.text(),'');
}
const home=await request('/');
assert.equal(home.status,200);
const html=await home.text();
assert.match(html,/asryo-home-edition/);
assert.match(html,/SHADOWBOUND — DESIGN CONCEPT/);
assert.match(html,/id="launchNav" href="#featured"/);
assert.match(html,/id="heroPrimary" href="#featured"/);
assert.match(html,/href="\/vote"/);
assert.match(html,/COLLECTION PREVIEW/);
assert.match(html,/id="checkoutOpen" type="button" disabled/);
assert.doesNotMatch(html,/homeEarlyEmail/);
assert.match(html,/https:\/\/asryo\.com\//);
const js=await request('/homepage-editorial.js');
assert.match(await js.text(),/setLink\(hero,'Explore DROP 001','#featured'\)/);
for(const [slug,count] of [['speed-division',2],['dream-future',2],['shadowbound',6]]){
  const response=await request('/'+slug+'.html');
  assert.equal(response.status,200);
  const html=await response.text();
  assert.match(html,/asryo-pdp-edition/);
  assert.match(html,/Design preview — not for sale/);
  assert.match(html,/Size &amp; fit guide/);
  assert.match(html,/href="\/vote"/);
  assert.match(html,/concept-gallery\.js/);
  assert.equal([...html.matchAll(/data-photo="/g)].length,count);
  assert.doesNotMatch(html,/Add to cart|Buy now|type="email"/i);
}
const galleryScript=await request('/concept-gallery.js');
assert.equal(galleryScript.status,200);
assert.match(await galleryScript.text(),/showModal/);
assert.equal((await (await request('/concept-gallery.js','HEAD')).text()).length,0);
console.log('Premium concept page gallery counts, size guidance, and closed-order presentation verified.');
for(const path of ['/cart','/checkout']){
  const response=await request(path);
  assert.equal(response.status,200,path);
  assert.match(response.headers.get('x-robots-tag'),/noindex/);
  const html=await response.text();
  assert.match(html,/asryo-shopping-edition/);
  assert.match(html,/Order summary/);
  assert.match(html,/Not available/);
  assert.match(html,/No amount is due/);
  assert.doesNotMatch(html,/<form|name="email"|name="phone"|Place order|Add to bag|Buy now/i);
  assert.equal((await request(path,'POST')).status,405);
  assert.equal(await (await request(path,'HEAD')).text(),'');
}
assert.match(await (await request('/cart')).text(),/href="\/checkout"/);
assert.match(await (await request('/checkout')).text(),/Ordering is closed/);
assert.ok((await request('/api/checkout/quote','POST')).status>=400);
assert.ok((await request('/api/payments/verify','POST')).status>=400);
console.log('Premium bag and checkout preview: no data forms, order placement, or payment writes.');
console.log('Homepage preview, collection links, vote access and checkout safety verified.');
console.log('Bundled preview pages and their request gates verified.');
console.log('Bundled logo, lookbook and concept assets verified.');
console.log('Public Worker: closed commerce, canonical redirect, robots, sitemap and HEAD responses verified.');
