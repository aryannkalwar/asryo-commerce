export const catalog = {
 shadowbound:['Shadowbound','/assets/shadowbound-front.webp','/shadowbound.html'],
 speed:['Speed Division','/assets/asryo-speed-division-front.webp','/speed-division.html'],
 dream:['Dream Future','/assets/asryo-dream-front-monogram-221226.webp','/dream-future.html'],
 cosmic:['Cosmic Edition','/assets/asryo-cosmic-front-hd.webp','/cosmic-edition.html'],
 horizon:['Horizon Edition','/assets/asryo-horizon-front-hd.webp','/horizon-edition.html'],
 summit:['Summit Edition','/assets/asryo-summit-front-original.webp','/summit-edition.html'],
 'six-core-logo':['Core Logo','/assets/signature-gallery-v1/core-logo.webp','/design-archive/core-logo-additional-01'],
 'six-motion':['Motion','/assets/signature-gallery-v1/motion.webp','/design-archive/motion-additional-05'],
 'six-balance':['Balance','/assets/signature-gallery-v1/balance.webp','/design-archive/balance-additional-08'],
 'six-bloom':['Bloom','/assets/signature-gallery-v1/bloom.webp','/design-archive/bloom-003'],
 'six-horizon':['Horizon','/assets/signature-gallery-v1/horizon.webp','/design-archive/horizon-006'],
 'six-shadows':['Shadows','/assets/signature-gallery-v1/shadows.webp','/design-archive/shadows-002']
};
export function normalize(value, products) {
 const clean = {};
 if (!value || typeof value !== 'object' || Array.isArray(value)) return clean;
 for (const [id, qty] of Object.entries(value)) {
  if (Object.hasOwn(products,id) && Number.isSafeInteger(qty) && qty > 0 && qty <= 10) clean[id] = qty;
 }
 return clean;
}
export function install(products, sanitize) {
 const key='asryo-concept-cart-v1';
 let bag={},memoryOnly=false;
 try { bag=sanitize(JSON.parse(localStorage.getItem(key)),products); } catch { memoryOnly=true; }
 const count=()=>Object.values(bag).reduce((a,b)=>a+b,0);
 const style=document.createElement('style');
 style.textContent=`.ac-button{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 16px;border:1px solid #222;background:#171717;color:#fff;font:600 13px Arial,sans-serif;cursor:pointer;text-decoration:none;gap:6px}.ac-button:focus-visible,.ac-cart a:focus-visible,.ac-cart input:focus-visible{outline:3px solid #a26630;outline-offset:3px}.ac-add{margin:12px 0}.ac-nav{margin-left:auto;white-space:nowrap}.ac-status{font:13px/1.5 Arial,sans-serif}.ac-cart{max-width:900px;margin:auto;padding:36px 18px;font:16px/1.5 Arial,sans-serif;color:#171717}.ac-line{display:grid;grid-template-columns:80px 1fr;gap:18px;padding:20px 0;border-bottom:1px solid #ccc}.ac-line img{width:80px;height:105px;object-fit:contain}.ac-line h2{font-size:18px;margin:0 0 8px}.ac-line input{width:64px;min-height:44px;font:inherit}.ac-line button{margin-left:12px}.ac-note{padding:16px;background:#f3ede5}.ac-cart a{color:inherit}.ac-cart [disabled]{opacity:.6;cursor:not-allowed}`;
 document.head.append(style);
 const status=document.createElement('p');status.className='ac-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 function persist(){try{localStorage.setItem(key,JSON.stringify(bag));memoryOnly=false;}catch{memoryOnly=true;} sync();}
 function sync(){document.querySelectorAll('[data-ac-count]').forEach(x=>x.textContent=String(count()));}
 function button(id){const b=document.createElement('button');b.type='button';b.className='ac-button ac-add';b.dataset.acAdd=id;b.textContent='Add to Cart';b.setAttribute('aria-label','Add '+products[id][0]+' to cart');return b;}
 const header=document.querySelector('header,.or-nav');
 if(header){const a=document.createElement('a');a.className='ac-button ac-nav';a.href='/cart';a.innerHTML='Cart (<span data-ac-count>0</span>)';header.append(a);}
 for(const card of document.querySelectorAll('.product')){const id=card.querySelector('[data-gallery]')?.dataset.gallery;if(Object.hasOwn(products,id))card.append(button(id));}
 for(const card of document.querySelectorAll('.six-gallery figure')){const src=card.querySelector('img')?.getAttribute('src')||'';const id='six-'+src.split('/').pop()?.replace('.webp','');if(Object.hasOwn(products,id))card.append(button(id));}
 const path=location.pathname.replace(/\/$/,'');
 const product=Object.entries(products).find(([,p])=>p[2]===path);
 if(product)document.querySelector('main')?.append(button(product[0]));
 const main=document.querySelector('main')||document.body;
 main.append(status);
 function render(){
  if(path!=='/cart')return;
  main.className='ac-cart';main.replaceChildren();
  const title=document.createElement('h1');title.textContent='Your cart';main.append(title);
  const note=document.createElement('p');note.className='ac-note';note.textContent='Concept selections only. Prices, sizes and stock are not confirmed. Adding to cart does not reserve stock or create an order.';main.append(note);
  if(!count()){const empty=document.createElement('p');empty.textContent='Your cart is empty.';main.append(empty);}
  for(const [id,qty] of Object.entries(bag)){
   const [name,image,url]=products[id],row=document.createElement('article');row.className='ac-line';
   const img=document.createElement('img');img.src=image;img.alt=name+' concept';row.append(img);
   const body=document.createElement('div'),heading=document.createElement('h2'),link=document.createElement('a');link.href=url;link.textContent=name;heading.append(link);body.append(heading);
   const label=document.createElement('label');label.textContent='Quantity ';const input=document.createElement('input');input.type='number';input.min='1';input.max='10';input.step='1';input.value=String(qty);input.setAttribute('aria-label','Quantity for '+name);
   input.addEventListener('change',()=>{const value=Number(input.value);if(!Number.isSafeInteger(value)||value<1||value>10){input.value=String(bag[id]);status.textContent='Choose a quantity from 1 to 10.';return;}bag[id]=value;persist();status.textContent='Quantity updated.';});label.append(input);body.append(label);
   const remove=document.createElement('button');remove.type='button';remove.className='ac-button';remove.textContent='Remove';remove.setAttribute('aria-label','Remove '+name);remove.addEventListener('click',()=>{delete bag[id];persist();render();status.textContent=name+' removed.';main.querySelector('button,input,a')?.focus();});body.append(remove);row.append(body);main.append(row);
  }
  const total=document.createElement('p');total.textContent='Total: pricing to be confirmed.';main.append(total);
  const checkout=document.createElement('button');checkout.className='ac-button';checkout.disabled=true;checkout.textContent='Checkout — not open yet';main.append(checkout);
  const back=document.createElement('p');back.innerHTML='<a href="/#collection">Continue exploring →</a>';main.append(back,status);
 }
 document.addEventListener('click',e=>{const b=e.target.closest('[data-ac-add]');if(!b)return;const id=b.dataset.acAdd;if(!Object.hasOwn(products,id))return;if((bag[id]||0)>=10){status.textContent='Maximum quantity is 10 per design.';return;}bag[id]=(bag[id]||0)+1;persist();status.textContent=products[id][0]+' added to cart.'+(memoryOnly?' Storage is unavailable; this selection lasts only on this page.':'');b.textContent='Added ✓';});
 const gallery=document.querySelector('#gallery');
 if(gallery){const link=gallery.querySelector('#concept-link');if(link){const target=document.createElement('div');link.after(target);const update=()=>{const id=Object.entries(products).find(([,p])=>p[2]===link.getAttribute('href'))?.[0];target.replaceChildren();if(id){target.append(button(id));target.append(status);}};new MutationObserver(update).observe(link,{attributes:true,attributeFilter:['href']});gallery.addEventListener('close',()=>main.append(status));update();}}
 window.addEventListener('storage',e=>{if(e.key===key||e.key===null){try{bag=sanitize(JSON.parse(localStorage.getItem(key)),products);sync();render();}catch{}}});
 sync();render();
}
export const client = `(${install.toString()})(${JSON.stringify(catalog)},${normalize.toString()});`;
