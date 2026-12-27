'use strict';
const products={
 shadowbound:{url:'/shadowbound.html',name:'Shadowbound',description:'A black oversized T-shirt concept with original violet artwork.',views:[['Front','shadowbound-front.webp'],['Back','shadowbound-back.webp'],['Artwork detail','shadowbound-artwork-detail.webp'],['Sleeve detail','shadowbound-sleeve-detail.webp']]},
 speed:{url:'/speed-division.html',name:'Speed Division',description:'A red motorsport-inspired oversized T-shirt concept.',views:[['Front','asryo-speed-division-front.webp'],['Back','asryo-speed-division-back.webp']]},
 dream:{url:'/dream-future.html',name:'Dream Future',description:'A red oversized T-shirt concept shaped by typography.',views:[['Front','asryo-dream-front.webp?v=hd1122'],['Back','asryo-dream-back.webp']]}
};
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const imgPath=file=>'/assets/'+file;
const menu=$('.menu'),nav=$('#navlinks');
menu.addEventListener('click',()=>{const expanded=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(expanded));nav.classList.toggle('open',expanded)});
nav.addEventListener('click',e=>{if(e.target.closest('a')){menu.setAttribute('aria-expanded','false');nav.classList.remove('open')}});
for(const button of $$('[data-filter]'))button.addEventListener('click',()=>{
 const filter=button.dataset.filter;for(const b of $$('[data-filter]'))b.setAttribute('aria-pressed',String(b===button));
 let count=0;for(const p of $$('.product')){p.hidden=filter!=='all'&&p.dataset.category!==filter && !(filter==='graphic'&&p.dataset.category==='typography');if(!p.hidden)count++}
 $('#collection-status').textContent=count+' designs shown';
});
const dialog=$('#gallery');let current=null,index=0,trigger=null;
function renderView(){resetZoom();const [label,file]=current.views[index];let image=$('#gallery-image');image.src=imgPath(file);image.alt=current.name+' — '+label;$('#gallery-caption').textContent=label+' · '+(index+1)+' / '+current.views.length;for(const [n,b] of $$('#thumbnails button').entries())b.setAttribute('aria-pressed',String(n===index))}
function openGallery(id,source){
 current=products[id];if(!current)return;index=0;trigger=source;$('#concept-link').href=current.url;$('#gallery-title').textContent=current.name;$('#gallery-description').textContent=current.description;
 const list=$('#thumbnails');list.replaceChildren();
 for(const [n,[label,file]] of current.views.entries()){const button=document.createElement('button');button.type='button';button.setAttribute('aria-label','View '+label.toLowerCase());const img=document.createElement('img');img.src=imgPath(file);img.alt='';button.append(img);button.addEventListener('click',()=>{index=n;renderView()});list.append(button)}
 renderView();if(!dialog.open)dialog.showModal();$('.close').focus();
}
for(const button of $$('[data-gallery]'))button.addEventListener('click',()=>openGallery(button.dataset.gallery,button));
function move(delta){if(current){index=(index+delta+current.views.length)%current.views.length;renderView()}}
$('#gallery-prev').addEventListener('click',()=>move(-1));$('#gallery-next').addEventListener('click',()=>move(1));
dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){e.preventDefault();move(-1)}if(e.key==='ArrowRight'){e.preventDefault();move(1)}});
for(const b of $$('.close,.close-secondary'))b.addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>trigger?.focus());

function resetZoom(){const z=$('#zoom');if(z){z.setAttribute('aria-pressed','false');z.textContent='Zoom artwork +';$('.gallery-visual').classList.remove('zoomed')}}
$('#zoom').addEventListener('click',()=>{const z=$('#zoom'),on=z.getAttribute('aria-pressed')!=='true';z.setAttribute('aria-pressed',String(on));z.textContent=on?'Reset zoom −':'Zoom artwork +';$('.gallery-visual').classList.toggle('zoomed',on)});
const campaign={shadowbound:{label:'THE SHADOW EDIT',copy:'Original graphic expression. Oversized proportions. A world of your own.',colour:'#66509c'},speed:{label:'THE SPEED EDIT',copy:'Track-inspired graphics. High-energy expression. Built around motion.',colour:'#be4535'},dream:{label:'THE TYPOGRAPHY EDIT',copy:'Bold messages and original graphic expression. Make your own statement.',colour:'#c0493d'}};
for(const b of $$('[data-campaign]'))b.addEventListener('click',()=>{const k=b.dataset.campaign,p=products[k],c=campaign[k];for(const el of $$('[data-campaign]'))el.setAttribute('aria-pressed',String(el===b));$('#campaignLabel').textContent='ASRYO / DROP 001 · '+c.label;$('#campaignDescription').textContent=c.copy;$('#campaignName').textContent=p.name.toUpperCase()+' / DESIGN CONCEPT';$('.flagship-hero').style.setProperty('--campaign-accent',c.colour);for(const [sel,n] of [['#heroBack',1],['#heroFront',0]]){const im=$(sel);im.src=imgPath(p.views[n][1]);im.alt=p.name+' '+p.views[n][0].toLowerCase()+' concept';im.classList.remove('campaign-in');requestAnimationFrame(()=>im.classList.add('campaign-in'))}});
const films=$$('.motion-frame video');for(const v of films){const play=v.parentElement.querySelector('.film-play');play.addEventListener('click',()=>{v.play().catch(()=>{play.textContent='Retry';play.setAttribute('aria-label','Retry film playback')})});v.addEventListener('play',()=>play.hidden=true);v.addEventListener('ended',()=>{play.hidden=false;play.textContent='↻'});v.addEventListener('error',()=>{play.hidden=false;play.textContent='Retry'});}for(const v of films)v.addEventListener('play',()=>{for(const other of films)if(other!==v)other.pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden)for(const v of films)v.pause()});
const fit=$('#fit-form'),unit=$('#fit-unit');let prevUnit='cm';try{const m=JSON.parse(localStorage.getItem('asryo-fit-measurements')||'null');if(m&&['cm','in'].includes(m.unit)&&['chest','length','shoulder'].every(k=>Number.isFinite(m[k])&&m[k]>0)){unit.value=prevUnit=m.unit;for(const k of ['chest','length','shoulder'])fit.elements.namedItem(k).value=m[k];$('#fit-result').textContent='Your saved garment measurements are shown.'}}catch{}
unit.addEventListener('change',()=>{if(unit.value!==prevUnit){for(const k of ['chest','length','shoulder']){const e=fit.elements.namedItem(k);if(e.value&&Number(e.value)>0)e.value=(Number(e.value)*(unit.value==='cm'?2.54:1/2.54)).toFixed(1)}prevUnit=unit.value}});
fit.addEventListener('submit',e=>{e.preventDefault();const m={unit:unit.value};for(const k of ['chest','length','shoulder'])m[k]=Number(fit.elements.namedItem(k).value);if(!['chest','length','shoulder'].every(k=>Number.isFinite(m[k])&&m[k]>0))return;try{localStorage.setItem('asryo-fit-measurements',JSON.stringify(m));$('#fit-result').textContent='Saved on this device. Compare with the ASRYO garment chart once approved.'}catch{$('#fit-result').textContent='Measurements entered. Local storage unavailable.'}});
