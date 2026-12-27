// The homepage rail: tees hang on one line, swing when it moves, and step forward when chosen.
// Without script every tee is an ordinary link to its design page.
const six = slug => '/design-archive/' + slug, first = id => '/design-archive.html#drop-' + id;
const TEES = [
  ['core-logo-additional-01', 'Core Logo', 'Black', 'Just the name, small and silver. The quietest tee we have drawn.', six],
  ['midnight', 'Midnight', 'Navy', 'The phases of the moon as a clock, stopped at twelve. Same sky, different stories.', first],
  ['bloom-003', 'Bloom', 'Black', 'One peach flower stem, off to the side.', six],
  ['ascend', 'Ascend', 'Beige', 'Nine steps up to a rust sun. Explore, dream, exist.', first],
  ['shadows-002', 'Shadows', 'White', 'A face you only find after a second look at the ink.', six],
  ['after-hours', 'After Hours', 'Burgundy', 'An office block at night. The windows still lit make a moon.', first],
  ['eclipse', 'Eclipse', 'Olive', 'A dark sun with a ring of fine rays. Better than yesterday.', first],
  ['rebel', 'Rebel', 'Washed brown', 'Five letters, and one that will not stand in line.', first],
];

export const RAIL_STYLE = `.rack{--w:clamp(240px,25vw,420px);--top:26px;position:relative;background:#dcdad5;min-height:calc(var(--w)*1.291 + 150px);overflow:hidden}
.rack::before{content:"";position:absolute;left:0;right:0;top:calc(var(--top) + var(--w)*.0445);height:5px;background:linear-gradient(#f1efeb,#8f8a83 55%,#5d5953)}
.rail{position:relative;display:flex;margin:0;padding:var(--top) calc(var(--x) - 12px) 28px;list-style:none;overflow-x:auto;scrollbar-width:none;cursor:grab}.rail::-webkit-scrollbar{display:none}.rail.held{cursor:grabbing}
.rail li{flex:0 0 var(--w);margin-right:calc(var(--w)*-.07);transition:opacity .35s}.rail a{display:block;color:inherit;text-decoration:none;-webkit-user-drag:none;user-select:none}
.rail img{width:100%;height:auto;aspect-ratio:760/981;transform-origin:50% 4%;transform:rotate(calc(var(--t,0)*1deg));pointer-events:none}.rail li:nth-child(3n) img{transform:rotate(calc(var(--t,0)*1.35deg))}.rail li:nth-child(3n+1) img{transform:rotate(calc(var(--t,0)*.7deg))}
.rail strong,.rail small{display:block;text-align:center}.rail strong{padding-top:12px;font-size:18px;font-weight:700;font-stretch:112%}.rail small{font-size:15px;color:#4c4b47}.rail a:hover strong{text-decoration:underline;text-underline-offset:5px}
.rack.near .rail li{opacity:.13}.rack.near .rail{overflow:hidden;-webkit-mask-image:linear-gradient(90deg,#000 40%,transparent 58%);mask-image:linear-gradient(90deg,#000 40%,transparent 58%)}.rack.near .rail :is(strong,small){visibility:hidden}.rail li.out img{visibility:hidden}
.stage{position:absolute;inset:0;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(300px,1fr);align-items:center;gap:clamp(12px,3vw,60px);padding:var(--top) var(--x) 26px}.stage[hidden]{display:none}
.stage>img{justify-self:center;height:calc(var(--w)*1.291 + 98px);width:auto;max-width:100%;object-fit:contain}
.stage h2{margin:0 0 .3em;font-size:clamp(34px,4.4vw,72px);outline:0}.stage p{max-width:26em;font-size:18px}.stage dl{display:grid;grid-template-columns:auto 1fr;gap:6px 22px;margin:20px 0 14px;font-size:16px}.stage dt{color:#4c4b47}.stage dd{margin:0}
.stage .move{margin-top:18px}.stage .shut{width:auto;padding:0 18px;font-size:16px}
@media(max-width:760px){.rack{--w:66vw;min-height:0}.rack.near .rail{position:absolute;inset:0 0 auto;-webkit-mask-image:none;mask-image:none}.stage{position:relative;display:block;padding-bottom:34px}.stage>img{display:block;width:88%;height:auto;margin:0 auto}.stage .move{display:flex}}
@media(prefers-reduced-motion:reduce){.rail img{transform:none!important}.rail li{transition:none}}`;

export const RAIL_HTML = `<section class="rack" id="edits"><ul class="rail" tabindex="0" aria-label="The rail">${TEES.map(([id, name, colour, idea, link], i) => `<li><a href="${link(id)}" data-idea="${idea}"><img src="/assets/asryo-rail-${id}.webp" width="760" height="981" draggable="false" alt="${name}, ${colour.toLowerCase()} oversized T-shirt on a hanger"${i > 4 ? ' loading="lazy"' : ''}><strong>${name}</strong><small>${colour}</small></a></li>`).join('')}</ul>
<div class="stage" role="group" aria-label="Chosen design" hidden><img width="760" height="981" alt=""><div><h2 tabindex="-1"></h2><p></p><dl><dt>Colour</dt><dd></dd><dt>Fit</dt><dd>Oversized, dropped shoulders</dd><dt>Status</dt><dd>In development, not for sale yet</dd></dl><a class="go" href="/design-archive.html">Open the design page</a><div class="move"><button type="button" aria-label="Previous design">←</button><button type="button" aria-label="Next design">→</button><button type="button" class="shut">Back to the rail</button></div></div></div></section>`;

export const RAIL_SCRIPT = `(()=>{const $=(s,e=document)=>e.querySelector(s),rack=$('.rack'),rail=$('.rail'),stage=$('.stage'),big=$('img',stage),still=matchMedia('(prefers-reduced-motion:reduce)').matches,items=[...rail.children],[prev,next]=document.querySelectorAll('.open .move button'),[back,on,shut]=stage.querySelectorAll('button');
const at=()=>{prev.disabled=rail.scrollLeft<4;next.disabled=rail.scrollLeft>rail.scrollWidth-rail.clientWidth-4},go=d=>rail.scrollBy({left:d*items[1].offsetLeft*2,behavior:still?'auto':'smooth'});
prev.onclick=()=>{close();go(-1)};next.onclick=()=>{close();go(1)};
let last=rail.scrollLeft,angle=0,speed=0,run=0;
const swing=()=>{const x=rail.scrollLeft,push=Math.max(-60,Math.min(60,x-last));last=x;speed=(speed+push*.02-angle*.07)*.9;angle=Math.max(-7,Math.min(7,angle+speed));if(Math.abs(angle)+Math.abs(speed)<.02&&!push){run=angle=speed=0;rail.style.setProperty('--t',0);return}rail.style.setProperty('--t',angle.toFixed(2));run=requestAnimationFrame(swing)};
rail.addEventListener('scroll',()=>{at();if(!still&&!run)run=requestAnimationFrame(swing)},{passive:true});addEventListener('resize',at);at();
let from=null,moved=0;
rail.addEventListener('pointerdown',e=>{moved=0;if(e.pointerType==='mouse'&&!e.button&&current<0)from=[e.clientX,rail.scrollLeft]});
addEventListener('pointermove',e=>{if(!from)return;const d=e.clientX-from[0];if(Math.abs(d)>5)moved=1;if(moved){rail.classList.add('held');rail.scrollLeft=from[1]-d}});
addEventListener('pointerup',()=>{from=null;rail.classList.remove('held');setTimeout(()=>moved=0)});rail.addEventListener('dragstart',e=>e.preventDefault());
let current=-1,play,after=null;
const fly=(a,b,done)=>{if(play)play.cancel();if(still||!a.width){done&&done();return}const r=big.getBoundingClientRect(),t=q=>'translate('+(q.left+q.width/2-r.left-r.width/2)+'px,'+(q.top+q.height/2-r.top-r.height/2)+'px) scale('+q.width/r.width+')';play=big.animate([{transform:t(a)},{transform:t(b)}],{duration:480,easing:'cubic-bezier(.2,.8,.2,1)'});if(done)play.onfinish=done};
const thumb=i=>$('img',items[i]).getBoundingClientRect();
const centre=i=>{rail.scrollLeft=items[i].offsetLeft+items[i].offsetWidth/2-rail.clientWidth/2;last=rail.scrollLeft};
function show(i){if(after){play.cancel();after()}const first=current<0;if(!first)items[current].classList.remove('out');current=(i+items.length)%items.length;if(!first)centre(current);const li=items[current],a=$('a',li),img=$('img',li),start=thumb(current);
big.src=img.src;big.alt=img.alt;$('h2',stage).textContent=$('strong',li).textContent;$('p',stage).textContent=a.dataset.idea;$('dd',stage).textContent=$('small',li).textContent;$('.go',stage).href=a.href;
stage.hidden=false;rack.classList.add('near');rail.inert=true;li.classList.add('out');fly(start,big.getBoundingClientRect());$('h2',stage).focus({preventScroll:true});
if(first)rack.scrollIntoView({block:innerWidth<761?'start':'nearest',behavior:still?'auto':'smooth'})}
function close(){if(current<0)return;const i=current,end=()=>{after=null;items[i].classList.remove('out');stage.hidden=true;stage.style.pointerEvents=''};current=-1;const full=big.getBoundingClientRect();stage.style.pointerEvents='none';rack.classList.remove('near');rail.inert=false;
if(innerWidth<761){if(play)play.cancel();end()}else{fly(full,thumb(i),end);if(!stage.hidden)after=end}$('a',items[i]).focus({preventScroll:true})}
rail.addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;if(moved){e.preventDefault();return}if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();show(items.indexOf(a.parentNode))});
back.onclick=()=>show(current-1);on.onclick=()=>show(current+1);shut.onclick=close;
addEventListener('keydown',e=>{if(current<0)return;if(e.key==='Escape')close();if(e.key==='ArrowLeft')show(current-1);if(e.key==='ArrowRight')show(current+1)})})()`;
