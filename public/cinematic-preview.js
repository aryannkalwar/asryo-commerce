'use strict';
const products={
 shadowbound:{url:'/shadowbound.html',name:'Shadowbound',description:'A black oversized T-shirt concept with original violet artwork.',views:[['Front','shadowbound-front.webp'],['Back','shadowbound-back.webp'],['Artwork detail','shadowbound-artwork-detail.webp'],['Sleeve detail','shadowbound-sleeve-detail.webp']]},
 speed:{url:'/speed-division.html',name:'Speed Division',description:'A red motorsport-inspired oversized T-shirt concept.',views:[['Front','asryo-speed-division-front.webp'],['Back','asryo-speed-division-back.webp']]},
 dream:{url:'/dream-future.html',name:'Dream Future',description:'A red oversized T-shirt concept shaped by typography.',views:[['Front','asryo-dream-front.webp'],['Back','asryo-dream-back.webp']]}
};
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const imgPath=file=>'/assets/'+file;
const menu=$('.menu'),nav=$('#navlinks');
menu.addEventListener('click',()=>{const expanded=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(expanded));nav.classList.toggle('open',expanded)});
nav.addEventListener('click',e=>{if(e.target.closest('a')){menu.setAttribute('aria-expanded','false');nav.classList.remove('open')}});
for(const button of $$('[data-filter]'))button.addEventListener('click',()=>{
 const filter=button.dataset.filter;for(const b of $$('[data-filter]'))b.setAttribute('aria-pressed',String(b===button));
 let count=0;for(const p of $$('.product')){p.hidden=filter!=='all'&&p.dataset.category!==filter;if(!p.hidden)count++}
 $('#hoodie-empty').hidden=filter!=='hoodie';$('#collection-status').textContent=count?count+' designs shown':'No approved hoodie concepts available';
});
const dialog=$('#gallery');let current=null,index=0,trigger=null;
function renderView(){const [label,file]=current.views[index];let image=$('#gallery-image');image.src=imgPath(file);image.alt=current.name+' — '+label;$('#gallery-caption').textContent=label+' · '+(index+1)+' / '+current.views.length;for(const [n,b] of $$('#thumbnails button').entries())b.setAttribute('aria-pressed',String(n===index))}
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
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
let activeStop=null;
for(const card of $$('[data-motion]')){
 const product=products[card.dataset.motion],button=card.querySelector('.play'),img=card.querySelector('img'),label=card.querySelector('.frame-label');let frame=0,timer=null;
 function setFrame(n){frame=n%product.views.length;const [view,file]=product.views[frame];img.src=imgPath(file);img.alt=product.name+' — '+view;label.textContent=view}
 function stop(){if(timer!==null){clearInterval(timer);timer=null}button.setAttribute('aria-pressed','false');button.innerHTML='▶<span>Play study</span>';button.setAttribute('aria-label','Play '+product.name+' image study');if(activeStop===stop)activeStop=null}
 button.addEventListener('click',()=>{if(timer!==null){stop();return}if(motionPreference.matches){setFrame(frame+1);return}if(activeStop)activeStop();activeStop=stop;setFrame(frame+1);timer=setInterval(()=>setFrame(frame+1),1800);button.setAttribute('aria-pressed','true');button.innerHTML='Ⅱ<span>Pause study</span>';button.setAttribute('aria-label','Pause '+product.name+' image study')});
 function preference(){stop();if(motionPreference.matches){button.innerHTML='↻<span>Next view</span>';button.setAttribute('aria-label','Next '+product.name+' image study view')}}
 motionPreference.addEventListener('change',preference);preference();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)activeStop?.()});

