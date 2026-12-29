import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM, VirtualConsole} from 'jsdom';
import {makeHandler} from '../deploy/storefront/source/site-handler.mjs';
import {LOOKS} from '../deploy/storefront/source/looks.mjs';

const handler=makeHandler({async fetch(req){return new Response('legacy:'+new URL(req.url).pathname);}});
async function page(path, {stored,blocked=false}={}) {
  const html=await(await handler.fetch(new Request('https://asryo.com'+path),{},{})).text();
  const errors=[];
  const virtualConsole=new VirtualConsole();virtualConsole.on('jsdomError',e=>{if(e.type!=='css parsing')errors.push(e.message);});
  const dom=new JSDOM(html,{url:'https://asryo.com'+path,runScripts:'dangerously',virtualConsole,beforeParse(window){
    if(stored!==undefined)window.localStorage.setItem('asryo_wishlist',stored);
    if(blocked)Object.defineProperty(window,'localStorage',{get(){throw Error('Storage disabled');}});
  }});
  assert.deepEqual(errors,[], 'client scripts run without errors');
  return dom;
}
const visible = dom => [...dom.window.document.querySelectorAll('#design-grid li')].filter(x=>!x.hidden).map(x=>x.dataset.design);
const input = (dom,selector,value,type='input') => {const el=dom.window.document.querySelector(selector);el.value=value;el.dispatchEvent(new dom.window.Event(type,{bubbles:true}));};

test('collection search, exact colour, sort, zero-results and reset work together',async t=>{
  const dom=await page('/shop');t.after(()=>dom.window.close());const d=dom.window.document;
  assert.equal(visible(dom).length,6);assert.equal(d.querySelector('.shop-tools').hidden,false);
  input(dom,'#design-search','moon');assert.deepEqual(visible(dom),['cosmic-edition']);
  input(dom,'#design-search','');input(dom,'#design-colour','Red','change');assert.deepEqual(visible(dom),['speed-division','dream-future']);
  input(dom,'#design-sort','name','change');assert.deepEqual(visible(dom),['dream-future','speed-division']);
  input(dom,'#design-search','not-a-design');assert.equal(visible(dom).length,0);assert.equal(d.querySelector('#design-empty').hidden,false);
  d.querySelector('#design-reset').click();assert.equal(visible(dom).length,6);assert.equal(d.querySelector('#design-empty').hidden,true);assert.equal(d.activeElement.id,'design-search');
  input(dom,'#design-colour','White','change');assert.deepEqual(visible(dom),['horizon-edition','cosmic-edition']);
});

test('every featured design can be saved, survives navigation, and can be removed',async t=>{
  const dom=await page('/horizon-edition.html');t.after(()=>dom.window.close());const button=dom.window.document.querySelector('[data-design-save]');
  button.click();assert.equal(button.getAttribute('aria-pressed'),'true');
  const stored=dom.window.localStorage.getItem('asryo_wishlist');assert.deepEqual(JSON.parse(stored),['horizon-edition']);
  const saved=await page('/wishlist',{stored});t.after(()=>saved.window.close());assert.deepEqual(visible(saved),['horizon-edition']);
  saved.window.document.querySelector('[data-design-save="horizon-edition"]').click();assert.deepEqual(visible(saved),[]);
  assert.equal(saved.window.document.querySelector('#design-empty').hidden,false);
  assert.equal(saved.window.document.activeElement.id,'design-search');
  const collection=await page('/shop');t.after(()=>collection.window.close());
  for(const b of collection.window.document.querySelectorAll('[data-design-save]'))b.click();
  assert.equal(JSON.parse(collection.window.localStorage.getItem('asryo_wishlist')).length,LOOKS.length);
});

test('saved designs handles corrupt data, unknown values, and disabled storage honestly',async t=>{
  for(const stored of ['broken JSON','{}','null','[null,4,"<img src=x onerror=alert(1)>"]']){
    const dom=await page('/wishlist',{stored});t.after(()=>dom.window.close());assert.deepEqual(visible(dom),[]);
    assert.equal(dom.window.document.querySelectorAll('img[onerror]').length,0);
  }
  const dom=await page('/shop',{blocked:true});t.after(()=>dom.window.close());
  const button=dom.window.document.querySelector('[data-design-save]');button.click();assert.equal(button.getAttribute('aria-pressed'),'false');
  assert.match(dom.window.document.querySelector('#design-result').textContent,/could not be saved/);
});

test('saving preserves unrelated existing entries and synchronises browser storage events',async t=>{
  const dom=await page('/shop',{stored:'["legacy-concept-id"]'});t.after(()=>dom.window.close());
  dom.window.document.querySelector('[data-design-save="horizon-edition"]').click();
  assert.deepEqual(JSON.parse(dom.window.localStorage.getItem('asryo_wishlist')),['legacy-concept-id','horizon-edition']);
  dom.window.localStorage.setItem('asryo_wishlist','["cosmic-edition"]');
  dom.window.dispatchEvent(new dom.window.StorageEvent('storage',{key:'asryo_wishlist'}));
  assert.equal(dom.window.document.querySelector('[data-design-save="horizon-edition"]').getAttribute('aria-pressed'),'false');
  assert.equal(dom.window.document.querySelector('[data-design-save="cosmic-edition"]').getAttribute('aria-pressed'),'true');
});

test('front/back/both controls select the requested image and preserve non-JavaScript image links',async t=>{
  const dom=await page('/cosmic-edition.html');t.after(()=>dom.window.close());const d=dom.window.document;
  d.querySelector('[data-gallery-view="front"]').click();assert.equal(d.querySelector('[data-image-side="front"]').hidden,false);assert.equal(d.querySelector('[data-image-side="back"]').hidden,true);
  d.querySelector('[data-gallery-view="back"]').click();assert.equal(d.querySelector('[data-image-side="front"]').hidden,true);assert.equal(d.querySelector('[data-image-side="back"]').hidden,false);
  d.querySelector('[data-gallery-view="both"]').click();assert.equal(d.querySelectorAll('[data-image-side][hidden]').length,0);
  for(const link of d.querySelectorAll('[data-image-side]'))assert.equal(link.getAttribute('href'),link.querySelector('img').getAttribute('src'));
});

test('share fallback shows the canonical product link when clipboard is unavailable',async t=>{
  const dom=await page('/summit-edition.html');t.after(()=>dom.window.close());
  dom.window.document.querySelector('[data-design-share]').click();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(dom.window.document.querySelector('#shopping-message a').href,'https://asryo.com/summit-edition.html');
});

test('private shortlists and closed checkout use noindex; configured commerce remains in charge',async()=>{
  for(const path of ['/wishlist','/cart','/checkout']){
    const get=await handler.fetch(new Request('https://asryo.com'+path),{},{}), html=await get.text();assert.match(html,/content="noindex, nofollow"/);
    const head=await handler.fetch(new Request('https://asryo.com'+path,{method:'HEAD'}),{},{});assert.equal(await head.text(),'');
    assert.doesNotMatch(html,/<form[^>]*(?:checkout|payment)|data-add-to-cart|"@type":"Offer"/);
  }
  const env={COMMERCE:{async fetch(){return new Response('BACKEND OWNER',{headers:{'content-type':'text/plain'}});}},STORE_OPEN:'true'};
  assert.match(await(await handler.fetch(new Request('https://asryo.com/checkout'),env,{})).text(),/BACKEND OWNER/);
  assert.match(await(await handler.fetch(new Request('https://asryo.com/wishlist'),env,{})).text(),/BACKEND OWNER/);
});
