// Tests the Cloudflare release layer and the preview layer against a stand-in for the v53 chain.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,cp,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const HOME = `<!doctype html><html><head><title>ASRYO</title></head><body><main id="main">
<section class="hero"><a href="#collection">Explore the drop</a></section><section id="edits">six</section>
<section class="shell collection section" id="collection"><p class="eyebrow">THE FIRST EDIT</p><article>Shadowbound</article></section><section id="journal"><p class="eyebrow">CRAFT</p></section>
<div class="six-grid">${['core-logo','motion','balance','bloom','horizon','shadows'].map(k=>`<figure><a href="/assets/signature-gallery-v1/${k}.webp" aria-label="Open">x</a><p class="six-full"><a href="/assets/signature-gallery-v1/${k}.webp">View full image ↗</a></p></figure>`).join('')}</div>
</main></body></html>`;

async function load(){
  const dir=await mkdtemp(join(tmpdir(),'asryo-cf-'));
  await cp('deploy/cloudflare-worker/integration/release-entry.mjs',join(dir,'release-entry.mjs'));
  await cp('deploy/cloudflare-worker/preview/preview-entry.mjs',join(dir,'preview-entry.mjs'));
  await cp('deploy/cloudflare-worker/integration/policy-pages.mjs',join(dir,'policy-pages.mjs'));
  await cp('deploy/cloudflare-worker/integration/store-frame.mjs',join(dir,'store-frame.mjs'));
  for(const f of ['store-frame-css.mjs','site-frame.mjs','commerce-gate.mjs','early-access.mjs'])await cp('deploy/cloudflare-worker/integration/'+f,join(dir,f));
  await writeFile(join(dir,'store.html'),await readFile('public/store.html','utf8'));
  await writeFile(join(dir,'qa-page.mjs'),'export const QA_PAGE="<p>qa</p>";');
  await writeFile(join(dir,'signature-gallery-entry.mjs'),`
    export const calls=[];
    export default {async fetch(req,env){const u=new URL(req.url);calls.push({url:req.url,method:req.method,db:env&&env.FEEDBACK});
      if(u.hostname!=='asryo.com')return new Response('bare base',{status:200,headers:{'content-type':'text/html'}});
      if(u.pathname==='/')return new Response(globalThis.__home??${JSON.stringify(HOME)},{headers:{'content-type':'text/html; charset=utf-8','content-length':'1','etag':'x','cache-control':'no-cache'}});
      if(u.pathname==='/old')return new Response(null,{status:301,headers:{location:'https://asryo.com/new'}});
      if(u.pathname==='/api/design-vote'){const body=await req.text();return Response.json({origin:req.headers.get('origin'),referer:req.headers.get('referer'),body},{headers:{'set-cookie':'asryo_vote=abc; Domain=asryo.com; Path=/; Secure; HttpOnly'}});}
      if(['/shop','/hoodies'].includes(u.pathname))return new Response(globalThis.__store??globalThis.__storeHtml,{headers:{'content-type':'text/html; charset=utf-8','content-length':'1'}});
      if(['/cart','/speed-division.html'].includes(u.pathname))return new Response(globalThis.__pdp,{headers:{'content-type':'text/html; charset=utf-8','etag':'x'}});
      if(u.pathname==='/style.css')return new Response('a{}',{headers:{'content-type':'text/css'}});
      return new Response('nf',{status:404});}};`);
  const release=await import(join(dir,'release-entry.mjs'));
  const preview=await import(join(dir,'preview-entry.mjs'));
  const base=await import(join(dir,'signature-gallery-entry.mjs'));
  return {release,preview,base};
}
const m=await load();
globalThis.__storeHtml=(await readFile('public/store.html','utf8')).replace('<body>','<body><div role="status" style="background:#f5dfae;color:#181818">DROP 001</div>');
globalThis.__pdp='<!doctype html><html><head><title>Bag</title><style id="a">.x{}</style></head><body><div role="status" style="background:#f5dfae;color:#181818">DROP 001</div><header class="pdp-top"><nav><a href="/#lookbook">Lookbook</a></nav></header><main id="main"><h1>Shopping bag.</h1><p>costs $& $1</p></main><footer class="pdp-footer">old</footer></body></html>';

test('homepage gets the contrast style and distinct link names', async()=>{
  const r=await m.release.default.fetch(new Request('https://asryo.com/'),{},{});
  const html=await r.text();
  assert.match(html,/id="asryo-release-a11y"/);
  assert.match(html,/#collection \.eyebrow[^}]*color:#735f41/);
  for(const n of ['Core Logo','Motion','Balance','Bloom','Horizon','Shadows'])assert.ok(html.includes(`View full image<span class="six-sr"> of ${n}</span> ↗`),n);
  assert.equal(r.headers.get('content-length'),null);
  assert.equal(r.headers.get('etag'),null);
  assert.equal(r.headers.get('cache-control'),'no-cache');
});
test('transform is idempotent and leaves unknown keys alone', ()=>{
  const once=m.release.transformHome(HOME);
  assert.equal(m.release.transformHome(once),once);
  const odd='<head></head><a href="/assets/signature-gallery-v1/other.webp">View full image ↗</a>';
  assert.ok(m.release.transformHome(odd).includes('other.webp">View full image ↗</a>'));
});
test('other paths, methods and hosts pass through unchanged', async()=>{
  const css=await m.release.default.fetch(new Request('https://asryo.com/style.css'),{},{});
  assert.equal(await css.text(),'a{}');
  const post=await m.release.default.fetch(new Request('https://asryo.com/',{method:'POST'}),{},{});
  assert.ok(!(await post.text()).includes('asryo-release-a11y'));
  const other=await m.release.default.fetch(new Request('https://preview.example/'),{},{});
  assert.equal(await other.text(),'bare base');
});
test('homepage with no </head> is returned as is (fail open)', async()=>{
  globalThis.__home='<p>changed markup</p>';
  const r=await m.release.default.fetch(new Request('https://asryo.com/'),{},{});
  assert.equal(await r.text(),'<p>changed markup</p>');
  delete globalThis.__home;
});
test('preview presents requests as asryo.com, passes its own D1 and marks noindex', async()=>{
  const env={FEEDBACK:'preview-db'};
  const r=await m.preview.default.fetch(new Request('https://asryo-cf-preview.x.workers.dev/?a=1'),env,{});
  assert.match(await r.text(),/asryo-release-a11y/);
  const call=m.base.calls.at(-1);
  assert.equal(call.url,'https://asryo.com/?a=1');
  assert.equal(call.db,'preview-db');
  assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');
  assert.equal(r.headers.get('x-asryo-preview'),m.release.RELEASE_ID);
});
test('preview rewrites redirects back to the preview host', async()=>{
  const r=await m.preview.default.fetch(new Request('https://p.workers.dev/old'),{},{});
  assert.equal(r.headers.get('location'),'https://p.workers.dev/new');
});
test('preview robots.txt disallows everything', async()=>{
  const r=await m.preview.default.fetch(new Request('https://p.workers.dev/robots.txt'),{},{});
  assert.equal(await r.text(),'User-agent: *\nDisallow: /\n');
});
test('release layer imports only the v53 entry module', async()=>{
  const src=await readFile('deploy/cloudflare-worker/integration/release-entry.mjs','utf8');
  assert.deepEqual([...src.matchAll(/^import .* from '(.+)';$/gm)].map(x=>x[1]),['./signature-gallery-entry.mjs','./policy-pages.mjs','./commerce-gate.mjs','./store-frame.mjs']);
  const pol=await readFile('deploy/cloudflare-worker/integration/policy-pages.mjs','utf8');
  assert.ok(!/fetch\(/.test(pol),'policy pages make no requests');
  assert.deepEqual([...pol.matchAll(/^import .* from '(.+)';$/gm)].map(x=>x[1]),['./site-frame.mjs']);
  assert.ok(!/fetch\(\s*['"`]http/.test(src),'no outbound requests');
});
test('preview presents its own origin as asryo.com on posts and strips cookie domains', async()=>{
  const r=await m.preview.default.fetch(new Request('https://p.workers.dev/api/design-vote',{method:'POST',headers:{origin:'https://p.workers.dev',referer:'https://p.workers.dev/vote','content-type':'application/json'},body:'{"design":"shadowbound"}'}),{FEEDBACK:'preview-db'},{});
  const j=await r.json();
  assert.equal(j.origin,'https://asryo.com');
  assert.equal(j.referer,'https://asryo.com/vote');
  assert.equal(j.body,'{"design":"shadowbound"}');
  assert.equal(m.base.calls.at(-1).db,'preview-db');
  assert.equal(r.headers.get('set-cookie'),'asryo_vote=abc; Path=/; Secure; HttpOnly');
});
test('a foreign origin is passed through unchanged (still refused by the vote handler)', async()=>{
  const r=await m.preview.default.fetch(new Request('https://p.workers.dev/api/design-vote',{method:'POST',headers:{origin:'https://evil.example'},body:'{}'}),{},{});
  assert.equal((await r.json()).origin,'https://evil.example');
});
test('repeated campaign grid is removed and its links point to the Signature Six', ()=>{
  const out=m.release.transformHome(HOME);
  assert.ok(!out.includes('id="collection"'));
  assert.ok(!out.includes('href="#collection"'));
  assert.ok(out.includes('href="#edits"'));
  assert.ok(out.includes('id="journal"')&&out.includes('id="edits"'));
});
test('grid removal fails open on nested or unexpected markup', ()=>{
  const nested='<section id="edits"></section><section id="collection"><section>x</section></section>';
  assert.equal(m.release.removeRepeatedGrid(nested),nested);
  const noEdits='<section id="collection">x</section>';
  assert.equal(m.release.removeRepeatedGrid(noEdits),noEdits);
});
test('policy pages render approved wording in the homepage frame', async()=>{
  for(const [path,h1,phrase] of [['/contact','Contact ASRYO.','Customer support details are being confirmed'],['/shipping-policy','Shipping &amp; delivery.','We do not fabricate dispatch or delivery updates.'],['/returns','Returns &amp; refunds.','Statutory consumer rights apply.'],['/privacy','Your privacy.','We do not sell your details.'],['/terms','Terms &amp; conditions.','not offers of ready stock']]){
    const r=await m.release.default.fetch(new Request('https://asryo.com'+path),{},{});
    const html=await r.text();
    assert.equal(r.status,200,path);
    assert.ok(html.includes(`<h1>${h1}</h1>`),path+' h1');
    assert.ok(html.includes(phrase),path+' wording');
    assert.ok(html.includes('/asryo-flagship.css')&&html.includes('class="nav shell site-nav"'),path+' frame');
    assert.ok(!/SHOP ALL|pdp-top|topline/.test(html),path+' old shop header gone');
    assert.equal(r.headers.get('x-content-type-options'),'nosniff');
  }
  const head=await m.release.default.fetch(new Request('https://asryo.com/terms/',{method:'HEAD'}),{},{});
  assert.equal(head.status,200); assert.equal(await head.text(),'');
  const other=await m.release.default.fetch(new Request('https://preview.example/contact'),{},{});
  assert.equal(await other.text(),'bare base');
});

test('store pages get the shared frame and keep store.js hooks', async()=>{
  for(const path of ['/shop','/hoodies']){
    const r=await m.release.default.fetch(new Request('https://asryo.com'+path),{},{});
    const html=await r.text();
    assert.equal(r.headers.get('content-length'),null);
    assert.match(html,/<header class="nav shell site-nav">/);assert.match(html,/href="\/asryo-flagship\.css"/);
    assert.ok(!html.includes('href="/store.css"')&&!html.includes('class="topline"')&&!html.includes('#f5dfae'),'old frame removed');
    for(const id of ['bagCount','toast','year','main'])assert.equal(html.split('id="'+id+'"').length,2,id+' appears once');
    assert.match(html,/<script type="module" src="\/store\.js"><\/script>/,'store application unchanged');
    assert.equal((html.match(/<header/g)||[]).length,1);assert.equal((html.match(/<footer/g)||[]).length,1);
  }
});
test('bag, account and concept pages get the same frame with their content unchanged', async()=>{
  const html=await (await m.release.default.fetch(new Request('https://asryo.com/cart'),{},{})).text();
  assert.match(html,/<header class="nav shell site-nav">/);assert.match(html,/href="\/cart" aria-current="page"/);
  assert.ok(!html.includes('pdp-top')&&!html.includes('pdp-footer')&&!html.includes('/#lookbook'));
  assert.match(html,/<main id="main"><h1>Shopping bag\.<\/h1><p>costs \$& \$1<\/p><\/main>/);
  assert.ok(html.indexOf('/asryo-flagship.css')<html.indexOf('<style id="a">'),'page styles still override the flagship sheet');
  const concept=await (await m.release.default.fetch(new Request('https://asryo.com/speed-division.html'),{},{})).text();
  const head=h=>h.match(/<header[\s\S]*?<\/header>/)[0].replace(' aria-current="page"','');
  assert.equal(head(concept),head(html),'identical header on every page');
});
test('information pages use the same header and footer', async()=>{
  const html=await (await m.release.default.fetch(new Request('https://asryo.com/contact'),{},{})).text();
  assert.match(html,/<header class="nav shell site-nav">/);assert.match(html,/site-footer/);
});
test('frame fails open on unexpected markup and leaves other paths alone', async()=>{
  globalThis.__store='<html><head></head><body><main id="main">x</main></body></html>';
  const r=await m.release.default.fetch(new Request('https://asryo.com/shop'),{},{});
  assert.equal(await r.text(),globalThis.__store);delete globalThis.__store;
  const css=await m.release.default.fetch(new Request('https://asryo.com/style.css'),{},{});
  assert.equal(await css.text(),'a{}');
});
test('generated store CSS has no old-frame rules and keeps product styles', async()=>{
  const {STORE_CSS}=await import('../deploy/cloudflare-worker/integration/store-frame-css.mjs');
  assert.ok(!/(^|[},])\s*(header|footer|nav|\.topline|\.wordmark|\.tools)\b/.test(STORE_CSS));
  assert.ok(!/:root\{[^}]*font-family/.test(STORE_CSS));
  const src=await readFile('public/store.css','utf8');
  for(const sel of ['.product','.bag','.checkout'])if(src.includes(sel+'{')||src.includes(sel+' '))assert.ok(STORE_CSS.includes(sel),sel);
});

test('with a commerce binding, API and store pages reach the backend; votes and other pages do not', async()=>{
  const seen=[];const env={COMMERCE:{fetch:async r=>{const p=new URL(r.url);seen.push(r.method+' '+p.host+p.pathname+p.search);return p.pathname==='/store.html'?new Response(globalThis.__storeHtml,{headers:{'content-type':'text/html'}}):Response.json({ok:true},{headers:{'set-cookie':'asryo_session=x; Path=/; HttpOnly'}});}}};
  const api=await m.preview.default.fetch(new Request('https://p.workers.dev/api/auth/login',{method:'POST',headers:{origin:'https://p.workers.dev'},body:'{}'}),env,{});
  assert.equal((await api.json()).ok,true);assert.match(api.headers.get('set-cookie'),/^asryo_session=x/);assert.equal(seen[0],'POST p.workers.dev/api/auth/login','the backend sees the preview address');
  const cart=await (await m.preview.default.fetch(new Request('https://p.workers.dev/cart'),env,{})).text();assert.match(cart,/src="\/store\.js"/);assert.match(cart,/site-nav/);
  await m.preview.default.fetch(new Request('https://p.workers.dev/product?id=x%26y&z=1'),env,{});assert.deepEqual(seen.slice(-2),['GET p.workers.dev/store.html?path=%2Fcart','GET p.workers.dev/store.html?path=%2Fproduct&id=x%26y'],'the backend knows which page to describe');
  seen.length=0;const vote=await m.preview.default.fetch(new Request('https://p.workers.dev/api/design-vote',{method:'POST',body:'{}'}),env,{});assert.equal((await vote.json()).body,'{}');await m.preview.default.fetch(new Request('https://p.workers.dev/'),env,{});assert.deepEqual(seen,[]);
  const without=await (await m.preview.default.fetch(new Request('https://p.workers.dev/cart'),{},{})).text();assert.match(without,/Shopping bag\./,'no binding: closed-store page as today');
  const broken=await (await m.preview.default.fetch(new Request('https://p.workers.dev/cart'),{COMMERCE:{fetch:async()=>new Response('x',{status:500})}},{})).text();assert.match(broken,/Shopping bag\./,'backend down: closed-store page');
});

test('early access: registration, cancellation and confirmation pages exist whenever the backend can issue their links', async()=>{
  const env={COMMERCE:{fetch:async()=>{throw Error('static page must not call the backend');}}},get=p=>m.preview.default.fetch(new Request('https://p.workers.dev'+p),env,{});
  for(const [p,h1,script] of [['/preorders.html','Early access.','/api/early-access'],['/unsubscribe.html?token='+'a'.repeat(64),'Leave the list.','/api/early-access/unsubscribe'],['/early-access-confirmed.html','on the list.',null]]){
    const res=await get(p),html=await res.text();assert.equal(res.status,200,p);assert.ok(html.includes(h1),p);assert.match(html,/site-nav/);assert.match(html,/<\/footer><\/body><\/html>$/);
    if(script)assert.ok(html.includes("'"+script+"'"),p);assert.ok(!html.includes('a'.repeat(64)),'the token is not echoed into the page');
    for(const [,code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(code);
  }
  const server=await readFile('server.mjs','utf8');for(const p of ['/unsubscribe.html','/early-access-confirmed.html'])assert.ok(server.includes(p),'backend link changed: '+p);
});

test('store.html still has the exact places the page details go',async()=>{
  const {renderStorePage}=await import('../store-page.mjs'),html=renderStorePage(await readFile('public/store.html','utf8'),'/cart');
  assert.ok(html.includes('<title>ASRYO | Shopping bag</title>'));assert.ok(html.includes('rel="canonical" href="https://asryo.com/cart"'));assert.match(html,/<meta name="robots" content="noindex,nofollow"><\/head>/);
});
