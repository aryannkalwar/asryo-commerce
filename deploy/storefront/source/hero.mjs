// The homepage opening: six tees, each shown big from the back and the front. Choosing a name swaps the pair.
// Without script the names are ordinary links to the design pages.
import { LOOKS } from './looks.mjs';
const SIX = LOOKS.map(d => [d.id, d.name, d.back, d.front, d.line, d.ground, d.ink]);
const [page, name, back, front, line, ground, ink] = SIX[0];

export const HERO_STYLE = `.six{--b:${ground};--i:${ink};--n:#000;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);min-height:min(86vh,52vw);background:var(--b);color:var(--i);transition:background .35s,color .35s}
.six .say{display:flex;flex-direction:column;align-items:flex-start;padding:clamp(28px,3.4vw,60px) clamp(16px,2vw,34px) clamp(24px,2.6vw,44px) var(--x)}
main .six h1{margin:0 0 auto -.03em;font-size:clamp(46px,5.5vw,118px)!important;line-height:.93!important;letter-spacing:-.045em!important}
.six .what{margin-top:34px;min-height:7.6em}.six .what strong{display:block;font-size:24px;font-stretch:112%;margin-bottom:4px}.six .what p{max-width:25em}
.six ul{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;max-width:420px;margin:20px 0 0;padding:0;list-style:none}.six li a{display:flex;align-items:center;justify-content:center;min-height:48px;padding:4px 6px;border:1px solid;color:inherit;font-size:15px;line-height:1.2;text-align:center;text-decoration:none}.six li a:hover{box-shadow:inset 0 0 0 1px}.six li a[aria-current]{background:var(--i);border-color:var(--i);color:var(--n);font-weight:700}
.six .pair{display:grid;grid-template-columns:1fr 1fr;position:relative}.six .pair img{position:absolute;top:0;width:50%;height:100%;object-fit:cover;object-position:50% 22%}.six .pair img+img{left:50%}
@media(max-width:760px){.six{display:flex;flex-direction:column;min-height:0}.six .pair{order:-1;height:84vw}main .six h1{font-size:14.6vw!important}.six .say{padding:22px var(--x) 26px}.six .what{margin-top:16px;min-height:6.6em}.six ul{max-width:none}}
@media(prefers-reduced-motion:reduce){.six{transition:none}}`;

export const HERO_HTML = `<section class="six" id="featured"><div class="say"><h1>Beyond ordinary</h1><div class="what" role="status"><strong>${name}</strong><p>${line}</p></div>
<a class="hero-cta" href="/shop">Explore Drop 001 <span aria-hidden="true">↗</span></a>
<ul aria-label="Choose a design">${SIX.map(([p, n, b, f, l, g, i], k) => `<li><a href="/${p}.html" data-b="${b}" data-f="${f}" data-l="${l}" data-g="${g}" data-i="${i}"${k ? '' : ' aria-current="true"'}>${n}</a></li>`).join('')}</ul></div>
<a class="pair" href="/${page}.html" aria-label="Open the ${name} design page"><img src="/assets/${back}" alt="${name} T-shirt concept, back" fetchpriority="high"><img src="/assets/${front}" alt="${name} T-shirt concept, front" fetchpriority="high"></a></section>`;

export const HERO_SCRIPT = `(()=>{const six=document.querySelector('.six'),pics=[...six.querySelectorAll('.pair img')],names=[...six.querySelectorAll('li a')],still=matchMedia('(prefers-reduced-motion:reduce)').matches,src=a=>['/assets/'+a.dataset.b,'/assets/'+a.dataset.f],load=u=>{const i=new Image;i.src=u;return i.decode().catch(()=>{})};let turn=0;
const show=async a=>{const mine=++turn,pair=src(a);names.forEach(n=>n.toggleAttribute('aria-current',n===a));a.setAttribute('aria-current','true');await Promise.all(pair.map(load));if(mine!==turn)return;
six.style.setProperty('--b',a.dataset.g);six.style.setProperty('--i',a.dataset.i);six.style.setProperty('--n',a.dataset.i==='#000'?'#fff':'#000');pics.forEach((p,k)=>{p.src=pair[k];p.alt=a.textContent+' T-shirt concept, '+(k?'front':'back');if(!still)p.animate([{opacity:0},{opacity:1}],{duration:320,easing:'ease-out'})});
six.querySelector('strong').textContent=a.textContent;six.querySelector('.what p').textContent=a.dataset.l;const p=six.querySelector('.pair');p.href=a.href;p.ariaLabel='Open the '+a.textContent+' design page'};
names.forEach(a=>{a.onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();show(a)};a.onpointerenter=()=>src(a).forEach(load)});
let x=null,y;const pair=six.querySelector('.pair');pair.addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true});pair.addEventListener('touchend',e=>{if(x===null)return;const d=e.changedTouches[0].clientX-x,v=e.changedTouches[0].clientY-y;x=null;if(Math.abs(d)<45||Math.abs(d)<Math.abs(v)*1.5)return;const k=names.findIndex(n=>n.hasAttribute('aria-current'));show(names[(k+(d<0?1:-1)+names.length)%names.length])},{passive:true})})()`;
