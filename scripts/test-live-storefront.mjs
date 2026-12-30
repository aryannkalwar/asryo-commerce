import test from 'node:test';
import assert from 'node:assert/strict';
import {interestAPI} from '../deploy/storefront/source/interest-api.mjs';
import {makeHandler} from '../deploy/storefront/source/site-handler.mjs';
import {localD1} from './lib/storefront-d1-local.mjs';
import {LOOKS} from '../deploy/storefront/source/looks.mjs';
import {Script} from 'node:vm';
import {withArchiveRetirement} from '../deploy/storefront/source/archive-retirement.mjs';

const request=(path,body,extra={})=>new Request('https://asryo.com'+path,{method:'POST',headers:{Origin:'https://asryo.com','Content-Type':'application/json',...extra},body:JSON.stringify(body)});
const env=()=>({FEEDBACK:localD1()});
const good={email:'review@example.invalid',consent:true,website:''};
const fallback={async fetch(req){return new Response('legacy:'+new URL(req.url).pathname,{headers:{'Content-Type':'text/plain'}});}};
const handler=makeHandler(fallback);

test('interest is persisted with explicit consent, hashed token and no active subscription',async t=>{
  const e=env();t.after(()=>e.FEEDBACK.close());
  const response=await interestAPI(request('/api/early-access',{...good,email:' REVIEW@example.invalid '}),e);
  assert.equal(response.status,201);const body=await response.json();assert.equal(body.saved,true);
  const row=e.FEEDBACK.sqlite.prepare('SELECT * FROM storefront_launch_interest').get();
  assert.equal(row.email,'review@example.invalid');assert.equal(row.status,'pending_verification');assert.equal(row.consent_version,'2026-12-27');
  assert.match(body.cancelUrl,/^\/unsubscribe\.html\?token=[a-f0-9]{64}$/);assert.ok(!JSON.stringify(row).includes(body.cancelUrl.split('=')[1]));
});
test('reject missing consent, invalid email, honeypot, wrong origin and oversized input without saving',async t=>{
  const e=env();t.after(()=>e.FEEDBACK.close());
  for(const body of [{...good,consent:false},{...good,email:'invalid'},{...good,website:'spam'},null,{...good,email:'x'.repeat(3000)}])assert.equal((await interestAPI(request('/api/early-access',body),e)).status,400);
  assert.equal((await interestAPI(request('/api/early-access',good,{Origin:'https://other.invalid'}),e)).status,403);
  assert.equal(e.FEEDBACK.sqlite.prepare('SELECT COUNT(*) AS n FROM storefront_launch_interest').get().n,0);
});
test('duplicates stay one entry and all previously issued withdrawal links still work',async t=>{
  const e=env();t.after(()=>e.FEEDBACK.close());
  const a=await (await interestAPI(request('/api/early-access',good),e)).json();
  await interestAPI(request('/api/early-access',good),e);
  assert.equal(e.FEEDBACK.sqlite.prepare('SELECT COUNT(*) AS n FROM storefront_launch_interest').get().n,1);
  const cancel={token:a.cancelUrl.split('=')[1]};
  assert.equal((await interestAPI(request('/api/early-access/unsubscribe',cancel),e)).status,200);
  assert.equal(e.FEEDBACK.sqlite.prepare('SELECT COUNT(*) AS n FROM storefront_launch_interest').get().n,0);
  assert.equal(e.FEEDBACK.sqlite.prepare('SELECT COUNT(*) AS n FROM storefront_interest_tokens').get().n,0);
  assert.equal((await interestAPI(request('/api/early-access/unsubscribe',cancel),e)).status,200);
});
test('rate limit and expired-record cleanup run in actual SQLite',async t=>{
  const e=env();t.after(()=>e.FEEDBACK.close());
  for(let i=0;i<10;i++)assert.equal((await interestAPI(request('/api/early-access',good),e)).status,201);
  assert.equal((await interestAPI(request('/api/early-access',good),e)).status,429);
  e.FEEDBACK.sqlite.exec('UPDATE storefront_launch_interest SET expires_at=0');
  await interestAPI(request('/api/early-access',{...good,email:'another@example.invalid'},{'CF-Connecting-IP':'192.0.2.2'}),e);
  const rows=e.FEEDBACK.sqlite.prepare('SELECT email FROM storefront_launch_interest').all();assert.deepEqual(rows.map(r=>r.email),['another@example.invalid']);
});
test('database failures never report a saved entry and API is private',async()=>{
  const failing={FEEDBACK:{prepare(){throw Error('offline');}}};
  const response=await interestAPI(request('/api/early-access',good),failing);
  assert.equal(response.status,503);assert.equal(response.headers.get('Cache-Control'),'no-store');assert.ok(!(await response.json()).saved);
  assert.equal((await interestAPI(new Request('https://asryo.com/api/early-access'),env())).status,405);
});
test('homepage has one six-design selector, a real form, preserved anchors and valid inline scripts',async()=>{
  const response=await handler.fetch(new Request('https://asryo.com/'),{},{}),html=await response.text();
  assert.equal((html.match(/aria-label="Choose a design"/g)||[]).length,1);
  assert.match(html,/Explore Drop 001/);assert.match(html,/id="launch-interest"/);assert.doesNotMatch(html,/Eight more on the rail|Which should we make|240 GSM/);
  for(const anchor of ['featured','collection','edits','fit','story','lookbook','early-access'])assert.ok(html.includes(`id="${anchor}"`),anchor);
  for(const d of LOOKS)assert.ok(html.includes(`href="/${d.id}.html"`));
  for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(!match[0].includes('application/ld+json'))assert.doesNotThrow(()=>new Script(match[1]));
});
test('all six design pages and About omit GSM; support, shop and delivery copy are updated',async()=>{
  for(const path of [...LOOKS.map(d=>`/${d.id}.html`),'/about.html'])assert.doesNotMatch(await (await handler.fetch(new Request('https://asryo.com'+path),{},{})).text(),/240\s*GSM/);
  const shop=await (await handler.fetch(new Request('https://asryo.com/shop'),{},{})).text();assert.match(shop,/Drop 001 — Coming Soon/);assert.match(shop,/Get early access/);
  const contact=await (await handler.fetch(new Request('https://asryo.com/contact'),{},{})).text();assert.match(contact,/mailto:support@asryo.com/);
  const shipping=await (await handler.fetch(new Request('https://asryo.com/shipping-policy'),{},{})).text();assert.doesNotMatch(shipping,/server-calculated|fabricate/);
});
test('GET and HEAD pages agree; fallback routes and design-vote API stay untouched',async()=>{
  for(const path of ['/','/shop','/wishlist','/cart','/checkout','/contact','/unsubscribe.html','/preorders.html']){
    const get=await handler.fetch(new Request('https://asryo.com'+path),{},{}),head=await handler.fetch(new Request('https://asryo.com'+path,{method:'HEAD'}),{},{});
    assert.equal(head.status,get.status);assert.equal(await head.text(),'');assert.equal(head.headers.get('Content-Type'),get.headers.get('Content-Type'));
  }
  for(const path of ['/api/design-vote','/unknown'])assert.equal(await (await handler.fetch(new Request('https://asryo.com'+path),{},{})).text(),'legacy:'+path);
});

test('Fit Guide is collapsed and every design has a direct early-access button',async()=>{
  const html=await (await handler.fetch(new Request('https://asryo.com/'),{},{})).text();
  assert.match(html,/<section class="fit" id="fit"><details><summary>/);
  assert.match(html,/>Fit Guide</);assert.doesNotMatch(html,/Size Guide/);
  for(const d of LOOKS){const page=await(await handler.fetch(new Request(`https://asryo.com/${d.id}.html`),{},{})).text();assert.match(page,/<a class="act" href="\/#early-access">Get early access<\/a>/);}
});
test('verification is gated; accepted emails contain private expiring tokens and confirm once',async t=>{
  const e=env();t.after(()=>e.FEEDBACK.close());
  assert.equal((await(await interestAPI(new Request('https://asryo.com/api/early-access/status'),e)).json()).emailVerificationAvailable,false);
  e.MAIL_VERIFICATION_ENABLED='true';e.MAIL_FROM='support@asryo.com';e.RESEND_API_KEY='test-only';
  let mail,count=0;const original=globalThis.fetch;t.after(()=>globalThis.fetch=original);
  globalThis.fetch=async(url,options)=>{assert.equal(url,'https://api.resend.com/emails');count++;mail=JSON.parse(options.body);return Response.json({id:'mock-id'});};
  const signup=await(await interestAPI(request('/api/early-access',good),e)).json();assert.equal(signup.emailSent,true);assert.equal(count,1);
  const verifyToken=mail.text.match(/verify-email\.html\?token=([a-f0-9]{64})/)[1];assert.ok(!JSON.stringify(signup).includes(verifyToken));
  const page=await handler.fetch(new Request('https://asryo.com/verify-email.html?token='+verifyToken),e,{});assert.equal(page.headers.get('referrer-policy'),'no-referrer');
  assert.equal(e.FEEDBACK.sqlite.prepare('SELECT COUNT(*) AS n FROM storefront_verified_interest').get().n,0);
  assert.equal((await interestAPI(request('/api/early-access/verify',{token:verifyToken}),e)).status,200);
  assert.equal((await interestAPI(request('/api/early-access/verify',{token:verifyToken}),e)).status,400);
  const repeat=await(await interestAPI(request('/api/early-access',good),e)).json();assert.equal(repeat.emailStatus,'cooldown');assert.equal(count,1);
  await interestAPI(request('/api/early-access/unsubscribe',{token:signup.cancelUrl.split('=')[1]}),e);
  assert.equal(e.FEEDBACK.sqlite.prepare('SELECT COUNT(*) AS n FROM storefront_verified_interest').get().n,0);
  assert.equal(e.FEEDBACK.sqlite.prepare('SELECT COUNT(*) AS n FROM storefront_interest_verifications').get().n,0);
});
test('expired confirmation and provider failure never activate interest or claim delivery',async t=>{
  const e=env();t.after(()=>e.FEEDBACK.close());Object.assign(e,{MAIL_VERIFICATION_ENABLED:'true',MAIL_FROM:'support@asryo.com',RESEND_API_KEY:'test-only'});
  const original=globalThis.fetch;t.after(()=>globalThis.fetch=original);let mail;
  globalThis.fetch=async(url,options)=>{mail=JSON.parse(options.body);return Response.json({id:'mock-id'});};
  await interestAPI(request('/api/early-access',good),e);const token=mail.text.match(/verify-email\.html\?token=([a-f0-9]{64})/)[1];
  e.FEEDBACK.sqlite.exec('UPDATE storefront_interest_verifications SET expires_at=0');
  assert.equal((await interestAPI(request('/api/early-access/verify',{token}),e)).status,400);
  globalThis.fetch=async()=>Response.json({error:'unavailable'},{status:503});
  const failed=await(await interestAPI(request('/api/early-access',{...good,email:'another@example.invalid'}),e)).json();assert.equal(failed.saved,true);assert.equal(failed.emailSent,false);assert.equal(failed.emailStatus,'failed');
  assert.equal(e.FEEDBACK.sqlite.prepare('SELECT COUNT(*) AS n FROM storefront_verified_interest').get().n,0);
  assert.equal(e.FEEDBACK.sqlite.prepare("SELECT COUNT(*) AS n FROM storefront_interest_verifications WHERE email='another@example.invalid'").get().n,0);
});

test('approved planning price appears on six designs and shop while orders remain closed',async()=>{
  const shop=await(await handler.fetch(new Request('https://asryo.com/shop'),{},{})).text();
  assert.equal((shop.match(/Planned price · ₹799/g)||[]).length,6);
  assert.match(shop,/Final pricing will follow sample approval and production costing/);
  for(const path of ['/shop',...LOOKS.map(d=>`/${d.id}.html`)]){
    const page=await(await handler.fetch(new Request('https://asryo.com'+path),{},{})).text();
    assert.match(page,/Planned price.*₹799/);assert.match(page,/Orders are not open yet/);
    assert.doesNotMatch(page,/Add to cart|Buy now|₹699|₹899|itemprop="price"|"@type":"Offer"/i);
  }
});

test('SEO metadata is unique, canonical and honest on the homepage, founder and six concepts', async()=>{
  const paths=['/','/shop','/experience','/about.html','/founder',...LOOKS.map(d=>'/'+d.id+'.html')];
  const titles=new Set();
  for (const path of paths){
    const res=await handler.fetch(new Request('https://asryo.com'+path),{},{});
    assert.equal(res.status,200,path);
    const body=await res.text(),head=body.match(/<head>([\s\S]*?)<\/head>/)[1];
    const title=head.match(/<title>([^<]+)<\/title>/)[1];assert.ok(!titles.has(title));titles.add(title);
    assert.equal((head.match(/name="description"/g)||[]).length,1);
    assert.equal((head.match(/property="og:title"/g)||[]).length,1);
    assert.match(head,/name="twitter:card" content="summary_large_image"/);
    assert.ok(head.includes('rel="canonical" href="https://asryo.com'+path+'"'));
    const ld=[...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
    assert.equal(ld.length,1);assert.doesNotMatch(JSON.stringify(ld),/"@type":"Offer"|aggregateRating|priceCurrency/);
    if(path==='/')assert.match(head,/google-site-verification/);
    if(path==='/founder')assert.match(body,/Founder of ASRYO/);
  }
});
test('XML sitemap lists public canonical routes, never customer or token URLs, and supports HEAD',async()=>{
  const req=new Request('https://asryo.com/sitemap.xml');
  const response=await handler.fetch(req,{},{}); assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/application\/xml/);
  const xml=await response.text(),urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  assert.equal(urls.length,new Set(urls).size);assert.equal(urls.length,16);
  for(const d of LOOKS)assert.ok(urls.includes('https://asryo.com/'+d.id+'.html'));
  for(const path of ['/founder','/shop','/vote','/contact','/journal','/journal/oversized-t-shirt-fit','/journal/style-graphic-t-shirts'])assert.ok(urls.includes('https://asryo.com'+path));
  assert.doesNotMatch(xml,/checkout|account|unsubscribe|verify-email|\/api\//);
  const head=await handler.fetch(new Request(req.url,{method:'HEAD'}),{},{});assert.equal(await head.text(),'');assert.equal(head.headers.get('content-type'),response.headers.get('content-type'));
});
test('private verification endpoints retain noindex and referrer protection',async()=>{
  for(const path of ['/verify-email.html?token=test','/unsubscribe.html?token=test']){
    const r=await handler.fetch(new Request('https://asryo.com'+path),{},{});assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');assert.equal(r.headers.get('referrer-policy'),'no-referrer');
  }
});

test('removed archive routes and images return Gone without reaching legacy or storage',async()=>{
  const h=makeHandler({async fetch(){throw Error('Deleted archive must not reach legacy');}});
  const e={ARCHIVE_IMAGES:{async get(){throw Error('Deleted archive must not read storage');}}};
  const paths=['/design-archive.html','/design-archive','/design-archive/','/design-archive/punah','/design-archive/celestial-001/','/originals','/originals/essential','/raven-collection.html','/beyond-ordinary.html','/assets/design-hd/celestial-001-front.webp','/assets/asryo-archive-punah-model-front-20261229.webp','/assets/asryo-design-celestial-001.webp','/assets/asryo-ten-essential.webp','/assets/asryo-rail-midnight.webp','/assets/asryo-essential-back.webp','/asryo-origin.js','/asryo-experience-v3.js','/design%2Darchive.html'];
  for(const path of paths)for(const method of ['GET','HEAD']){
    const r=await h.fetch(new Request('https://asryo.com'+path+'?v=old',{method}),e,{});
    assert.equal(r.status,410,path);assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');
    assert.equal(r.headers.get('cache-control'),'no-store');
    const body=await r.text();if(method==='HEAD')assert.equal(body,'');
    else assert.doesNotMatch(body,/Punah|Celestial|<img|CreativeWork/);
  }
});
test('archive removal precedes product access gates and retains unrelated routes and scheduled work',async()=>{
  let calls=0;const scheduled=()=>{};
  const h=withArchiveRetirement({scheduled,async fetch(){calls++;return new Response('Product access gate');}});
  for(const path of ['/design-archive/punah','/design-archive/celestial-001','/assets/design-hd/celestial-001-front.webp']){
    const r=await h.fetch(new Request('https://asryo.com'+path),{},{});assert.equal(r.status,410);assert.doesNotMatch(await r.text(),/Product access gate/);
  }
  assert.equal(calls,0);assert.equal(h.scheduled,scheduled);
  const current=await h.fetch(new Request('https://asryo.com/horizon-edition.html'),{},{});
  assert.equal(await current.text(),'Product access gate');assert.equal(calls,1);
});
test('current collection, founder and sitemap contain no archived links or designs',async()=>{
  for(const path of ['/','/shop','/experience','/about.html','/founder','/wishlist',...LOOKS.map(d=>'/'+d.id+'.html')]){
    const r=await handler.fetch(new Request('https://asryo.com'+path),{},{});assert.equal(r.status,200,path);
    assert.doesNotMatch(await r.text(),/href=["']\/design-archive|href=["']\/originals|asryo-archive-|assets\/design-hd\//);
  }
  const xml=await(await handler.fetch(new Request('https://asryo.com/sitemap.xml'),{},{})).text();
  assert.doesNotMatch(xml,/design-archive|originals|punah/);
  for(const d of LOOKS)assert.ok(xml.includes('/'+d.id+'.html'));
});
test('shared font and featured artwork remain available while legacy archive links disappear',async()=>{
  const bytes=new Uint8Array([1,2,3]);
  const font=await handler.fetch(new Request('https://asryo.com/assets/archivo-wdth-v1.woff2'),{ARCHIVE_IMAGES:{async get(name){assert.equal(name,'archivo-wdth-v1.woff2');return bytes;}}},{});
  assert.equal(font.status,200);assert.equal(font.headers.get('content-type'),'font/woff2');
  for(const d of LOOKS)for(const side of ['front','back']){
    const p='/assets/'+d[side];assert.match(await(await handler.fetch(new Request('https://asryo.com'+p),{},{})).text(),/^legacy:/);
  }
  const h=makeHandler({async fetch(){return new Response('<html><head></head><body><a href="/design-archive.html">Archive</a><a href="/shop">Collection</a></body></html>',{headers:{'content-type':'text/html'}});}});
  const body=await(await h.fetch(new Request('https://asryo.com/unknown'),{},{})).text();
  assert.doesNotMatch(body,/href="\/design-archive/);assert.match(body,/href="\/shop"/);
});
test('founder page uses verifiable collection and brand context, not sales or manufactured claims',async()=>{
  const body=await(await handler.fetch(new Request('https://asryo.com/founder'),{},{})).text();
  const main=body.match(/<main[^>]*>([\s\S]*?)<\/main>/)[1];
  assert.deepEqual([...main.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].map(m=>m[1]),['About Aryan','Building ASRYO','Contact']);
  assert.match(main,/href="\/contact"/);assert.match(main,/creative direction, product development and online presence/);
  assert.doesNotMatch(main,/Horizon Edition|\/experience|\/design-archive|pre-launch development stage/);
  assert.doesNotMatch(body,/Buy now|Add to cart|"@type":"Offer"/i);
});

test('founder profile connects the visible person to the same LinkedIn identity and ASRYO',async()=>{
  const body=await(await handler.fetch(new Request('https://asryo.com/founder'),{},{})).text();
  const ld=JSON.parse(body.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(ld['@type'],'ProfilePage');
  assert.equal(ld.mainEntity.name,'Aryan Jaiswal');
  assert.equal(ld.mainEntity['@id'],'https://asryo.com/founder#person');
  assert.equal(ld.mainEntity.worksFor['@id'],ld.publisher['@id']);
  assert.equal(ld.publisher.founder['@id'],ld.mainEntity['@id']);
  assert.deepEqual(ld.mainEntity.sameAs,['https://www.linkedin.com/in/aryan-jaiswal-b5255b202/']);
  assert.ok(body.includes('href="'+ld.mainEntity.sameAs[0]+'" rel="me"'));
  assert.match(body,/Lucknow, Uttar Pradesh, India/);
  assert.equal(ld.mainEntity.image,undefined);
  assert.doesNotMatch(body,/aryan-jaiswal-founder-v1|founder-portrait/);
  assert.doesNotMatch(body.match(/<main[^>]*>([\s\S]*?)<\/main>/)[1],/<img\b/);
});

test('homepage and shared footer visibly link to the founder referenced by the organization',async()=>{
  const body=await(await handler.fetch(new Request('https://asryo.com/'),{},{})).text();
  const graph=JSON.parse(body.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const person=graph.find(x=>x['@type']==='Person');
  assert.equal(graph.find(x=>x['@type']==='Organization').founder['@id'],person['@id']);
  assert.match(body,/<section class="story-copy"[\s\S]*?href="\/founder">Aryan Jaiswal<\/a>/);
  for(const path of ['/','/about.html','/shop','/founder']){
    const page=await(await handler.fetch(new Request('https://asryo.com'+path),{},{})).text();
    assert.match(page,/<footer\b[\s\S]*?href="\/founder">Aryan Jaiswal — Founder<\/a>/);
  }
});


test('journal articles are linked and indexable, with Article schema and honest prelaunch text',async()=>{
 for(const path of ['/journal','/journal/oversized-t-shirt-fit','/journal/style-graphic-t-shirts']){
  const r=await handler.fetch(new Request('https://asryo.com'+path),{},{});assert.equal(r.status,200);
  const h=await r.text();assert.match(h,/Orders are not open yet/);assert.ok(h.includes('rel="canonical" href="https://asryo.com'+path+'"'));
  assert.match(h,path==='/journal'?/"@type":"CollectionPage"/:/"@type":"Article"/);
  assert.doesNotMatch(h,/"@type":"Offer"|Buy now|Add to cart/i);
 }
 const home=await(await handler.fetch(new Request('https://asryo.com/'),{},{})).text();assert.match(home,/href="\/journal"/);
});
test('contact and shop SEO content remains factual; gallery art has descriptive alts',async()=>{
 const contact=await(await handler.fetch(new Request('https://asryo.com/contact'),{},{})).text();assert.match(contact,/"@type":"ContactPage"/);assert.match(contact,/Business and design enquiries/);
 const shop=await(await handler.fetch(new Request('https://asryo.com/shop'),{},{})).text();assert.doesNotMatch(shop,/<img[^>]*alt=""/);assert.match(shop,/Explore the collection/);
 for(const d of LOOKS){const h=await(await handler.fetch(new Request('https://asryo.com/'+d.id+'.html'),{},{})).text();assert.match(h,/Art direction/);assert.match(h,/Styling notes/);}
});

// The owner removed the portrait; old direct links must not expose it.
test('removed founder portrait returns Gone for GET and HEAD without reading storage',async()=>{
  const e={ARCHIVE_IMAGES:{async get(){throw Error('Removed portrait must not be read');}}};
  for(const method of ['GET','HEAD']){
    const r=await handler.fetch(new Request('https://asryo.com/assets/aryan-jaiswal-founder-v1.jpg',{method}),e,{});
    assert.equal(r.status,410);assert.equal(await r.text(),'');
    assert.equal(r.headers.get('cache-control'),'no-store');
    assert.equal(r.headers.get('x-robots-tag'),'noindex');
  }
  const fallback=await handler.fetch(new Request('https://asryo.com/assets/other-private-key.jpg'),e,{});
  assert.equal(await fallback.text(),'legacy:/assets/other-private-key.jpg');
});
