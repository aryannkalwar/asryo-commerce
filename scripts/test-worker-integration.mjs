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
  await cp('deploy/cloudflare-worker/integration/store-frame-css.mjs',join(dir,'store-frame-css.mjs'));
  await writeFile(join(dir,'store.html'),await readFile('public/store.html','utf8'));
  await writeFile(join(dir,'qa-page.mjs'),'export const QA_PAGE="<p>qa</p>";');
  await writeFile(join(dir,'signature-gallery-entry.mjs'),`
    export const calls=[];
    export default {async fetch(req,env){const u=new URL(req.url);calls.push({url:req.url,method:req.method,db:env&&env.FEEDBACK});
      if(u.hostname!=='asryo.com')return new Response('bare base',{status:200,headers:{'content-type':'text/html'}});
      if(u.pathname==='/')return new Response(globalThis.__home??${JSON.stringify(HOME)},{headers:{'content-type':'text/html; charset=utf-8','content-length':'1','etag':'x','cache-control':'no-cache'}});
      if(u.pathname==='/old')return new Response(null,{status:301,headers:{location:'https://asryo.com/new'}});
      if(u.pathname==='/api/design-vote'){const body=await req.text();return Response.json({origin:req.headers.get('origin'),referer:req.headers.get('referer'),body},{headers:{'set-cookie':'asryo_vote=abc; Domain=asryo.com; Path=/; Secure; HttpOnly'}});}
      if(u.pathname==='/style.css')return new Response('a{}',{headers:{'content-type':'text/css'}});
      return new Response('nf',{status:404});}};`);
  const release=await import(join(dir,'release-entry.mjs'));
  const preview=await import(join(dir,'preview-entry.mjs'));
  const base=await import(join(dir,'signature-gallery-entry.mjs'));
  return {release,preview,base};
}
const m=await load();
const storeHtml=await readFile('public/store.html','utf8');
const assets={ASRYO_HD_ASSETS:{fetch:async r=>{const p=new URL(r.url).pathname;return ['/shop','/cart','/account'].includes(p)?new Response(globalThis.__store??storeHtml,{headers:{'content-type':'text/html; charset=utf-8','content-length':'1'}}):new Response('nf',{status:404});}}};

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
  assert.deepEqual([...src.matchAll(/^import .* from '(.+)';$/gm)].map(x=>x[1]),['./signature-gallery-entry.mjs','./policy-pages.mjs','./store-frame.mjs']);
  const pol=await readFile('deploy/cloudflare-worker/integration/policy-pages.mjs','utf8');
  assert.ok(!/fetch\(|import /.test(pol),'policy pages make no requests and import nothing');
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
    const r=await m.release.default.fetch(new Request('https://asryo.com'+path),assets,{});
    const html=await r.text();
    assert.equal(r.status,200,path);
    assert.ok(html.includes(`<h1>${h1}</h1>`),path+' h1');
    assert.ok(html.includes(phrase),path+' wording');
    assert.ok(html.includes('/asryo-flagship.css')&&html.includes('class="nav shell"'),path+' frame');
    assert.ok(!/SHOP ALL|\/cart|\/hoodies|₹|INR \d/.test(html),path+' no shop links or prices');
    assert.equal(r.headers.get('x-content-type-options'),'nosniff');
  }
  const head=await m.release.default.fetch(new Request('https://asryo.com/terms/',{method:'HEAD'}),{},{});
  assert.equal(head.status,200); assert.equal(await head.text(),'');
  const other=await m.release.default.fetch(new Request('https://preview.example/contact'),{},{});
  assert.equal(await other.text(),'bare base');
});

test('store pages get the homepage frame and keep store.js hooks', async()=>{
  for(const path of ['/shop','/cart','/account']){
    const r=await m.release.default.fetch(new Request('https://asryo.com'+path),assets,{});
    const html=await r.text();
    assert.equal(r.headers.get('content-length'),null);
    assert.match(html,/<header class="nav shell store-nav">/);
    assert.match(html,/asryo-black-monogram\.webp/);
    assert.match(html,/href="\/asryo-flagship\.css"/);
    assert.ok(!html.includes('href="/store.css"'),'old store stylesheet replaced');
    assert.ok(!html.includes('class="topline"'),'old topline removed');
    for(const id of ['bagCount','toast','year','main'])assert.match(html,new RegExp('id="'+id+'"'),id);
    assert.match(html,/<script type="module" src="\/store\.js"><\/script>/,'store application unchanged');
    assert.equal((html.match(/<header/g)||[]).length,1);assert.equal((html.match(/<footer/g)||[]).length,1);
  }
});
test('store frame fails open on unexpected markup and leaves other paths alone', async()=>{
  globalThis.__store='<html><head></head><body><main id="main">x</main></body></html>';
  const r=await m.release.default.fetch(new Request('https://asryo.com/shop'),assets,{});
  assert.equal(await r.text(),globalThis.__store);delete globalThis.__store;
  const noAssets=await m.release.default.fetch(new Request('https://asryo.com/shop'),{},{});
  assert.equal(noAssets.status,404,'without the assets binding the v53 chain answers as before');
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
