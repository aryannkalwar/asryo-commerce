const cookieName = '__Host-asryo-design-vote';
const ids = new Set(['speed-division','dream-future','shadowbound']);
const security = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'};
const json=(data,status=200,extra={})=>Response.json(data,{status,headers:{...security,'X-Robots-Tag':'noindex, nofollow',...extra}});
function visitor(req){const match=(req.headers.get('Cookie')||'').match(/(?:^|;\s*)__Host-asryo-design-vote=([0-9a-f-]{36})(?:;|$)/);return match&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(match[1])?match[1]:null;}
async function readInput(req){
  const reader=req.body?.getReader(); if(!reader)throw Error('Empty request');let bytes=0;const chunks=[];
  while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>1024){await reader.cancel();throw Error('Request too large');}chunks.push(value);}
  const body=new Uint8Array(bytes);let offset=0;for(const chunk of chunks){body.set(chunk,offset);offset+=chunk.length;}return JSON.parse(new TextDecoder().decode(body));
}
async function vote(req,env){
  const id=visitor(req), now=Math.floor(Date.now()/1000), cutoff=now-7776000;
  if(req.method==='GET'){
    const row=id?await env.FEEDBACK.prepare('SELECT design FROM design_preferences WHERE visitor_id = ? AND updated_at >= ?').bind(id,cutoff).first():null;
    return json({design:row?.design||null});
  }
  if(!['POST','DELETE'].includes(req.method))return json({error:'Method not allowed'},405,{'Allow':'GET, POST, DELETE'});
  if(req.headers.get('Origin')!=='https://asryo.com')return json({error:'Please submit from asryo.com.'},403);
  if(req.method==='DELETE'){
    if(id)await env.FEEDBACK.prepare('DELETE FROM design_preferences WHERE visitor_id = ?').bind(id).run();
    return json({ok:true},200,{'Set-Cookie':cookieName+'=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0'});
  }
  if(!req.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return json({error:'Use JSON'},415);
  let body;try{body=await readInput(req);}catch{return json({error:'Invalid or oversized request'},400);}
  if(!body||!ids.has(body.design)||body.website)return json({error:'Choose one of the three concepts.'},400);
  const source=['linkedin','instagram','whatsapp','share','direct'].includes(body.source)?body.source:'other';
  const key=id||crypto.randomUUID();
  const results=await env.FEEDBACK.batch([
    env.FEEDBACK.prepare('DELETE FROM design_preferences WHERE updated_at < ?').bind(cutoff),
    env.FEEDBACK.prepare('INSERT INTO design_preferences (visitor_id, design, source, updated_at) SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM design_preferences) < 10000 OR EXISTS (SELECT 1 FROM design_preferences WHERE visitor_id = ?) ON CONFLICT(visitor_id) DO UPDATE SET design = excluded.design, source = excluded.source, updated_at = excluded.updated_at').bind(key,body.design,source,now,key)
  ]);
  if(!results[1].meta.changes)return json({error:'Feedback collection is currently full. Please try later.'},503);
  return json({ok:true,design:body.design},200,{'Set-Cookie':cookieName+'='+key+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=7776000'});
}
function enhanceHomepage(html){
  const css="/* ASRYO homepage edition — independent, premium, and preview-safe */\nbody.editorial-home{--ed-night:#0d0d0d;--ed-ink:#171717;--ed-paper:#f5f2ed;--ed-parchment:#f4f1eb;--ed-gold:#b9a68c;background:#0d0d0d}\n.editorial-home .announce{display:none}\n.editorial-home .site-header{min-height:78px;padding:14px clamp(22px,5vw,80px);background:#0e0e0e;border-bottom:1px solid #ffffff25}\n.editorial-home .site-header nav.editorial-nav{gap:clamp(18px,3.2vw,48px)}\n.editorial-home .site-header nav.editorial-nav .nav-access{color:#f5f2ed;border-bottom:1px solid #b9a68c}\n.editorial-home .editorial-hero{min-height:clamp(590px,calc(100svh - 118px),860px);padding:clamp(64px,8vw,108px) clamp(24px,6.5vw,112px);background:#101010;align-items:center}\n.editorial-home .editorial-hero-image{inset:0 0 0 48%;background:#242121}\n.editorial-home .editorial-hero-image img{object-position:50% 40%;filter:saturate(.8) contrast(1.04) brightness(.9)}\n.editorial-home .editorial-hero-scrim{background:linear-gradient(90deg,#101010 0%,#101010 43%,rgba(16,16,16,.7) 48%,transparent 67%),linear-gradient(0deg,rgba(0,0,0,.35),transparent 32%)}\n.editorial-home .editorial-hero-content{max-width:min(620px,53%);padding:0 4vw 0 0}\n.editorial-home .editorial-hero .editorial-eyebrow{color:#b9a68c;letter-spacing:.17em;margin:0 0 24px}\n.editorial-home .editorial-hero h1{font-size:clamp(58px,7.2vw,112px);letter-spacing:-.065em;line-height:.9;margin-bottom:28px;color:#f4f0e9}\n.editorial-home .editorial-hero h1 em{color:#c6b39a;letter-spacing:-.075em}\n.editorial-home .editorial-hero-sub{font-size:clamp(14px,1.25vw,17px);color:#e1ded8;max-width:360px;margin:0 0 26px}\n.editorial-home .editorial-hero-buttons{gap:10px}\n.editorial-home .editorial-button-light{background:#f5f1e9;border-color:#f5f1e9;color:#111}\n.editorial-home .editorial-button-ghost{border-color:#9c9182;color:#f5f1e9;background:transparent}\n.editorial-home .editorial-availability{letter-spacing:0;color:#c4c0b9;font-size:12px;line-height:1.65;margin-top:22px}\n.editorial-home .hero-image-caption{position:absolute;bottom:24px;right:clamp(20px,4vw,64px);color:white;background:#131313bf;padding:9px 11px;font:600 10px/1.4 Arial,sans-serif;letter-spacing:.08em;z-index:2}\n.editorial-home .editorial-section{padding:clamp(60px,7vw,105px) clamp(22px,6vw,96px)}\n.editorial-home .editorial-featured{background:#f4f1eb;color:#171717}\n.editorial-home .editorial-featured .editorial-eyebrow,.editorial-home .editorial-section-top h2 em,.editorial-home .editorial-craft-header h2 em{color:#766552}\n.editorial-home .editorial-product-grid{gap:clamp(14px,2.3vw,32px)}\n.editorial-home .editorial-product-image{background:#ded9d1;aspect-ratio:4/5}\n.editorial-home .editorial-product-image img{mix-blend-mode:normal;object-fit:cover}\n.editorial-home .editorial-product-badge{background:#111c;letter-spacing:.08em;font-size:9px}\n.editorial-home .editorial-product-info{min-height:0;padding-top:16px;gap:17px}\n.editorial-home .editorial-product-info h3{margin:4px 0 7px;letter-spacing:-.035em;color:#171717}\n.editorial-home .editorial-product-info a,.editorial-home .editorial-product-info a span{color:#171717}\n.editorial-home .editorial-section-footer{margin-top:42px}\n.editorial-home .editorial-manifesto{background:#171717;color:#f4f0e9;padding:clamp(80px,10vw,140px) 5vw}\n.editorial-home .editorial-manifesto h2 em{color:#c6b39a}\n.editorial-home .editorial-manifesto>p:not(.editorial-eyebrow){color:#d3d0ca}\n.editorial-home .editorial-manifesto .editorial-eyebrow{color:#b9a68c}\n.editorial-home .editorial-manifesto-line{display:none}\n.editorial-home .editorial-lookbook-copy h2 em{color:#c6b39a}\n.editorial-home .editorial-craft{background:#e8e4dc}\n.editorial-home .editorial-craft-header .editorial-eyebrow,.editorial-home .editorial-craft-columns span{color:#766552}\n.editorial-home .editorial-early{display:flex;justify-content:space-between;align-items:center;gap:36px;background:#111;color:#f4f0e9;padding:clamp(50px,6vw,92px) clamp(22px,6vw,96px);border-top:1px solid #ffffff26}\n.editorial-home .editorial-early h2{font:400 clamp(37px,5vw,65px)/1 Georgia,serif;letter-spacing:-.04em;margin:0 0 13px}\n.editorial-home .editorial-early .editorial-eyebrow{color:#b9a68c;margin-bottom:14px}\n.editorial-home .editorial-early p:not(.editorial-eyebrow){font:400 14px/1.6 Arial,sans-serif;color:#d3d0ca;max-width:560px;margin:0}\n.editorial-home .editorial-early a{flex:none}\n.editorial-home .editorial-faq{background:#1b1b1b}\n.editorial-home .editorial-faq h2 em{color:#c6b39a}\n@media(max-width:980px){.editorial-home .site-header{min-height:68px}.editorial-home .site-header nav.editorial-nav{gap:0}.editorial-home .editorial-hero-content{max-width:58%}.editorial-home .editorial-hero h1{font-size:clamp(57px,8vw,82px)}}\n@media(max-width:720px){\n.editorial-home .site-header{min-height:66px;padding:12px 18px}\n.editorial-home .editorial-hero{display:flex;flex-direction:column;align-items:stretch;min-height:0;padding:0;overflow:hidden}\n.editorial-home .editorial-hero-image{position:relative;inset:auto;z-index:0;width:100%;height:clamp(270px,94vw,430px)}\n.editorial-home .editorial-hero-image img{object-position:50% 35%;filter:saturate(.85) brightness(.95)}\n.editorial-home .editorial-hero-scrim{display:none}\n.editorial-home .editorial-hero-content{max-width:none;padding:30px 22px 36px}\n.editorial-home .editorial-hero h1{font-size:clamp(48px,12.5vw,78px);line-height:.91;margin-bottom:20px;overflow-wrap:normal}\n.editorial-home .editorial-hero-sub{font-size:14px;margin-bottom:22px}\n.editorial-home .editorial-hero-buttons{display:grid;grid-template-columns:1fr 1fr;gap:8px}\n.editorial-home .editorial-hero-buttons .editorial-button{min-width:0;gap:7px;font-size:10px;letter-spacing:0;padding:13px 12px;min-height:48px}\n.editorial-home .hero-image-caption{top:12px;bottom:auto;right:12px;font-size:9px}\n.editorial-home .editorial-availability{font-size:12px}\n.editorial-home .editorial-product-grid{grid-template-columns:1fr;gap:34px}\n.editorial-home .editorial-product-image{aspect-ratio:4/4.5}\n.editorial-home .editorial-early{display:block}.editorial-home .editorial-early a{margin-top:22px}\n}\n@media(max-width:340px){.editorial-home .editorial-hero h1{font-size:43px}.editorial-home .editorial-hero-buttons{grid-template-columns:1fr}.editorial-home .site-header .asryo-logo-wordmark{width:95px}}\n";
  const nav='<a class="nav-access" id="launchNav" href="#featured">Collection</a><a href="#lookbook">Lookbook</a><a href="/about.html">About</a><a href="/contact">Support</a>';
  const concept='<div class="editorial-hero-image"><img src="/assets/shadowbound-back.webp" width="561" height="701" alt="Shadowbound streetwear design concept, back view" fetchpriority="high" decoding="async"></div>';
  const voteSection='<section class="editorial-early" id="early-access" aria-labelledby="earlyTitle"><div><p class="editorial-eyebrow">DROP 001</p><h2 id="earlyTitle">Help shape the first drop.</h2><p>Choose your favourite design concept. No email, purchase or reservation is required.</p></div><a class="editorial-button editorial-button-light" href="/vote">Choose your favourite <span aria-hidden="true">↗</span></a></section>';
  return html
    .replace('</head>','<style id="asryo-home-edition">'+css+'</style></head>')
    .replace(/<nav class="editorial-nav" id="editorialNav"[^>]*>[\s\S]*?<\/nav>/,'<nav class="editorial-nav" id="editorialNav" aria-label="Main navigation">'+nav+'</nav>')
    .replace(/<div class="editorial-hero-image">[\s\S]*?<\/div>/,concept)
    .replace('ASRYO / CHAPTER ONE — DROP 001','DROP 001 — COLLECTION PREVIEW')
    .replace('Independent Indian streetwear. Original graphics, oversized silhouettes and a style of your own.','Independent Indian streetwear. Original graphics and oversized silhouettes, made to stand apart.')
    .replace('id="heroPrimary" href="/shop"','id="heroPrimary" href="#featured"')
    .replace('Explore the collection <span','Explore DROP 001 <span')
    .replace(/<p class="editorial-hero-index">[\s\S]*?<\/p>\s*<a class="editorial-scroll"[^>]*>[\s\S]*?<\/a>/,'<span class="hero-image-caption">SHADOWBOUND — DESIGN CONCEPT</span>')
    .replace(/<nav class="ed-quick-links"[^>]*>[\s\S]*?<\/nav>/,'')
    .replace('CHAPTER 01 / THE COLLECTION','DROP 001')
    .replace('THE FIRST <em>EDIT.</em>','THE FIRST <em>DROP.</em>')
    .replace('Three ideas. One point of view. Explore the concept details before the first ASRYO production samples are finalised.','Explore three original design concepts. Physical samples and release details are still being confirmed.')
    .replace(/DESIGN CONCEPT · 00[123]/g,'CONCEPT PREVIEW')
    .replace(/<span>0[123] \/ (?:MOTORSPORT GRAPHICS|TYPOGRAPHIC EXPRESSION|DARK GRAPHIC WORLD)<\/span>/g,'')
    .replace(/<section class="editorial-early" id="early-access"[\s\S]*?<\/section>/,voteSection)
    .replace(/<details><summary>Will early access send me marketing emails\?<\/summary>[\s\S]*?<\/details>/,'<details><summary>Does voting reserve a product?</summary><p>No. Design feedback is informal research and does not create an order, reservation or marketing subscription.</p></details>')
    .replace('href="#early-access">Launch Interest','href="/vote">Design feedback')
    .replace('https://asryo.com/assets/asryo-drop-001-lookbook.webp','https://asryo.com/assets/shadowbound-back.webp')
    .replace('<link rel="manifest" href="/manifest.webmanifest">','')
    .replace('/editorial.js?v=drop-001-refresh','/homepage-editorial.js?v=edition-20261219');
}
export default {async fetch(req,env,ctx){
  const url=new URL(req.url),p=url.pathname;
  if(url.hostname!=='asryo.com')return storefront.fetch(req,env,ctx);
  try{
    if(Object.hasOwn(assets,p)&&['GET','HEAD'].includes(req.method))return new Response(req.method==='HEAD'?null:Uint8Array.from(atob(assets[p]),c=>c.charCodeAt(0)),{headers:{...security,'Content-Type':p.endsWith('.png')?'image/png':'image/webp','Cache-Control':'public, max-age=86400'}});
    if(Object.hasOwn(previewPages,p)){
      if(!['GET','HEAD'].includes(req.method))return new Response('Method not allowed',{status:405,headers:{...security,Allow:'GET, HEAD'}});
      const type=p.endsWith('.css')?'text/css; charset=utf-8':p.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8';
      const body=type.startsWith('text/html')?previewPages[p].replace(/<body(?:\s[^>]*)?>/i,m=>m+'<div role="status" style="background:#f5dfae;color:#181818;text-align:center;padding:12px;font:600 14px Arial,sans-serif">DROP 001 — COLLECTION PREVIEW. Online orders and customer accounts are not open yet.</div>'):previewPages[p];
      return new Response(req.method==='HEAD'?null:body,{headers:{...security,'Content-Type':type,'X-Robots-Tag':'noindex, nofollow'}});
    }
    if(p==='/api/design-vote')return await vote(req,env);
    if(Object.hasOwn(pages,p)){
      if(!['GET','HEAD'].includes(req.method))return new Response('Method not allowed',{status:405,headers:{...security,Allow:'GET, HEAD'}});
      return new Response(req.method==='HEAD'?null:pages[p],{headers:{...security,'Content-Type':p.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8','X-Robots-Tag':p.endsWith('.js')?'noindex':'index, follow, max-image-preview:large'}});
    }
    if(p==='/sitemap.xml'&&['GET','HEAD'].includes(req.method))return new Response(req.method==='HEAD'?null:'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://asryo.com/</loc></url><url><loc>https://asryo.com/about.html</loc></url><url><loc>https://asryo.com/vote</loc></url></urlset>',{headers:{...security,'Content-Type':'application/xml; charset=utf-8'}});
    if(p==='/homepage-editorial.js'&&['GET','HEAD'].includes(req.method)){
      const original=await storefront.fetch(new Request('https://asryo.com/editorial.js'),env,ctx);
      if(!original.ok)return original;
      const script=(await original.text()).replace("setLink(hero,'Explore the collection','/shop');setLink(nav,'The collection','/shop');","setLink(hero,'Explore DROP 001','#featured');setLink(nav,'Collection','#featured');");
      return new Response(req.method==='HEAD'?null:script,{headers:{...security,'Content-Type':'text/javascript; charset=utf-8'}});
    }
    const response=await storefront.fetch(req,env,ctx);
    if(p==='/'&&req.method==='GET'&&response.ok){
      const headers=new Headers(response.headers);
      headers.delete('content-length');headers.delete('content-encoding');headers.delete('etag');
      return new Response(enhanceHomepage(await response.text()),{status:response.status,headers});
    }
    return response;
  }catch(error){console.error(JSON.stringify({event:'feedback_failure',path:p,name:error.name}));return json({error:'Feedback is temporarily unavailable. Please try again later.'},503);}
}};
