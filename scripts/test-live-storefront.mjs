import test from 'node:test';
import assert from 'node:assert/strict';
import {interestAPI} from '../deploy/storefront/source/interest-api.mjs';
import {makeHandler} from '../deploy/storefront/source/site-handler.mjs';
import {localD1} from './lib/storefront-d1-local.mjs';
import {LOOKS} from '../deploy/storefront/source/looks.mjs';
import {Script} from 'node:vm';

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
  for(const path of ['/','/shop','/contact','/unsubscribe.html','/preorders.html']){
    const get=await handler.fetch(new Request('https://asryo.com'+path),{},{}),head=await handler.fetch(new Request('https://asryo.com'+path,{method:'HEAD'}),{},{});
    assert.equal(head.status,get.status);assert.equal(await head.text(),'');assert.equal(head.headers.get('Content-Type'),get.headers.get('Content-Type'));
  }
  for(const path of ['/cart','/checkout','/api/design-vote','/unknown'])assert.equal(await (await handler.fetch(new Request('https://asryo.com'+path),{},{})).text(),'legacy:'+path);
});
