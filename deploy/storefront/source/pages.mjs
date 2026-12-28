// The design pages, shop, lookbook and About. The shop page is served only while the store is closed
// (STORE_OPEN is not 'true'); after that the store's own page returns.
import { siteHeader, SITE_FOOTER, SITE_STYLE, NOTICE } from './site-frame.mjs';
import { LOOKS, DROP } from './looks.mjs';

// Owner-approved planning price. Orders remain closed until launch readiness is confirmed.
export const DROP_PRICE = 799;
const plannedPrice = `<p class="planned-price">Planned price · ₹${DROP_PRICE}</p>`;

const STYLE = `*{box-sizing:border-box}body{font-size:17px;line-height:1.55}img{display:block;max-width:100%}main{--x:clamp(18px,3.4vw,52px);--gap:clamp(72px,10vw,170px);display:block}main p{margin:0 0 1em}main h1{margin:0 0 .35em}main h2{margin:0 0 .5em;font-size:clamp(28px,3.6vw,56px);line-height:1.04}
.skip{position:absolute;left:-999px;background:#fff;padding:12px;z-index:9}.skip:focus{left:8px;top:8px}
.act{display:inline-flex;align-items:center;min-height:52px;padding:0 24px;background:#000;color:#fff;border:1px solid #000;font:600 16px/1.2 Archivo,Arial,sans-serif;text-decoration:none;cursor:pointer}.act:hover{background:none;color:#000}.act.quiet{background:none;color:#000}.act.quiet:hover{background:#000;color:#fff}
.two{display:grid;grid-template-columns:1fr 1fr}.two img{width:100%;height:min(94vh,62vw);object-fit:cover;object-position:50% 20%}
.tell{display:grid;grid-template-columns:1.1fr 1fr;gap:clamp(20px,5vw,90px);padding:clamp(34px,5vw,84px) var(--x) var(--gap)}.tell p{max-width:34em;font-size:clamp(18px,1.5vw,22px)}.tell div>div{display:flex;flex-wrap:wrap;gap:10px;margin-top:26px}.tell [role=status]{margin:12px 0 0;font-size:15px;min-height:1.5em}
.detail{display:grid;grid-template-columns:1fr 1fr;align-items:center;background:#ebebe8}.zoom{overflow:hidden;aspect-ratio:1}.zoom img{width:100%;height:100%;object-fit:cover}.detail>div+div{padding:clamp(32px,6vw,110px) clamp(18px,5vw,90px)}
.facts{display:grid;grid-template-columns:auto 1fr;margin:26px 0;border-top:1px solid #bdbdb8}.facts :is(dt,dd){margin:0;padding:13px 0;border-bottom:1px solid #bdbdb8}.facts dt{color:#55554f;padding-right:28px}.small{font-size:15px;color:#55554f;max-width:38em}
.others{padding:var(--gap) var(--x)}.others ul{display:grid;grid-template-columns:repeat(5,1fr);gap:clamp(8px,1vw,16px);margin:0;padding:0;list-style:none}.others img{width:100%;aspect-ratio:4/5;object-fit:cover;object-position:50% 25%}
.name{display:block;padding-top:11px;font-size:16px;font-weight:650;color:#000;text-decoration:none}a:hover>.name{text-decoration:underline;text-underline-offset:5px}.name small{display:block;font-size:15px;font-weight:400;color:#55554f}li a,.piece{color:inherit;text-decoration:none}
.top{padding:clamp(40px,6vw,100px) var(--x) clamp(28px,4vw,64px)}.top p{max-width:36em;font-size:clamp(18px,1.5vw,22px)}
.wall{display:grid;grid-template-columns:repeat(3,1fr);gap:clamp(30px,4vw,64px) clamp(8px,1vw,16px);margin:0;padding:0 var(--x) var(--gap);list-style:none}.wall span.pic{display:block;position:relative;aspect-ratio:4/5;overflow:hidden}.wall img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 22%;transition:opacity .3s}.wall img+img{opacity:0}@media(hover:hover){.wall a:hover img+img{opacity:1}}
.look{display:grid;grid-template-columns:repeat(12,1fr);column-gap:clamp(8px,1vw,16px);padding:0 0 var(--gap);align-items:end}.look img{width:100%;height:100%;object-fit:cover}.look .big{grid-column:1/8;aspect-ratio:4/5}.look .side{grid-column:8/13;padding-right:var(--x)}.look .side a{display:block;aspect-ratio:4/5;margin-bottom:22px}.look:nth-of-type(even) .big{grid-column:6/13;order:2}.look:nth-of-type(even) .side{grid-column:1/6;padding:0 0 0 var(--x)}.look p{max-width:26em}.look h2{margin-bottom:.25em}
.story{display:grid;grid-template-columns:1fr 1.4fr;gap:20px clamp(20px,6vw,110px);padding:var(--gap) var(--x)}.story p{max-width:36em}.story h2{font-size:clamp(24px,2.4vw,38px)}.end{padding:0 var(--x) var(--gap);display:flex;flex-wrap:wrap;gap:10px}
@media(max-width:760px){.two{grid-template-columns:1fr}.two img{height:auto;aspect-ratio:4/5}.tell,.detail,.story{grid-template-columns:1fr}.others ul{display:flex;overflow-x:auto;margin-right:calc(var(--x)*-1);scrollbar-width:none}.others li{flex:0 0 46vw}.wall{grid-template-columns:1fr 1fr}.look,.look:nth-of-type(even){display:block}.look .big{display:block;aspect-ratio:4/5}.look .side,.look:nth-of-type(even) .side{display:grid;grid-template-columns:40% 1fr;gap:16px;align-items:start;padding:12px var(--x) 0 0}.look:nth-of-type(even) .side{padding:12px var(--x) 0 0}.look .side a{margin:0}.look .side p{font-size:16px}.look h2{font-size:25px}}
@media(prefers-reduced-motion:reduce){.wall img{transition:none}}`;

const src = file => '/assets/' + file, plain = d => src(d.front.split('?')[0]);
const shell = (path, title, description, image, body, script = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><meta name="description" content="${description}"><meta name="robots" content="index, follow, max-image-preview:large"><link rel="canonical" href="https://asryo.com${path}"><meta property="og:type" content="website"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="https://asryo.com${path}"><meta property="og:image" content="https://asryo.com${image}"><meta name="theme-color" content="#000000"><link rel="icon" href="/assets/asryo-black-monogram.webp"><link rel="preload" href="/assets/archivo-wdth-v1.woff2" as="font" type="font/woff2" crossorigin><style>${SITE_STYLE}${STYLE}</style></head><body><a class="skip" href="#main">Skip to content</a>${NOTICE}${siteHeader(path)}<main id="main">${body}</main>${SITE_FOOTER}${script && `<script>${script}</script>`}</body></html>`;

// Saves to the same list the Saved page reads.
const SAVE = `(()=>{const b=document.querySelector('[data-save]');if(!b)return;const s=document.querySelector('.tell [role=status]'),K='asryo_wishlist',read=()=>{try{const v=JSON.parse(localStorage.getItem(K)||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string'):[]}catch{return[]}},paint=()=>{const on=read().includes(b.dataset.save);b.textContent=on?'Saved':'Save this design';b.setAttribute('aria-pressed',on)};b.onclick=()=>{const l=read(),id=b.dataset.save,on=l.includes(id);try{localStorage.setItem(K,JSON.stringify(on?l.filter(x=>x!==id):[...l,id]));s.textContent=on?'Removed from your saved designs.':'Saved on this device.'}catch{s.textContent='Your browser is blocking storage, so this was not saved.'}paint()};paint()})()`;

const design = d => shell(`/${d.id}.html`, `${d.name} | ASRYO`, `${d.line} An oversized ${d.colour.toLowerCase()} T-shirt design by ASRYO, in development.`, plain(d),
  `<div class="two" style="background:${d.ground}"><img src="${src(d.back)}" alt="${d.name}, back" fetchpriority="high"><img src="${src(d.front)}" alt="${d.name}, front" fetchpriority="high"></div>
<section class="tell"><h1>${d.name}</h1><div>${plannedPrice}<p>${d.story}</p><a class="act" href="/#early-access">Get early access</a>${d.save ? `<div><button class="act" type="button" data-save="${d.id}" aria-pressed="false">Save this design</button><a class="act quiet" href="/vote">Vote for it</a></div><p role="status"></p>` : ''}</div></section>
<section class="detail"><div class="zoom"><img src="${src(d.back)}" loading="lazy" alt="Close view of the ${d.name} artwork" style="object-position:${d.close[0]};transform:scale(${d.close[1]});transform-origin:${d.close[0]}"></div><div><h2>How we plan to make it</h2>
<dl class="facts"><dt>Colour</dt><dd>${d.colour}</dd><dt>Fit</dt><dd>Oversized, dropped shoulders</dd><dt>Fabric</dt><dd>To be confirmed after sample approval</dd><dt>Status</dt><dd>In development, not for sale yet</dd></dl><p class="small">These are plans, not promises. The pictures are design concepts, and we will publish the final fabric, sizes and price once real samples are approved.</p></div></section>
<section class="others"><h2>The other five</h2><ul>${LOOKS.filter(o => o !== d).map(o => `<li><a href="/${o.id}.html"><img src="${src(o.back)}" loading="lazy" alt="${o.name}, back"><span class="name">${o.name}<small>${o.colour}</small></span></a></li>`).join('')}</ul></section>`, d.save ? SAVE : '');

const SHOP = shell('/shop', 'Shop | ASRYO', 'Six oversized T-shirt designs by ASRYO. The first drop is in development and orders are not open yet.', plain(LOOKS[0]),
  `<section class="top"><h1>Drop 001 — Coming Soon</h1><p>${DROP} Explore the six designs shaping our first release.</p><p class="small">Planned price: ₹${DROP_PRICE} per T-shirt. Final pricing will follow sample approval and production costing.</p><a class="act" href="/#early-access">Get early access</a></section>
<ul class="wall">${LOOKS.map((d, i) => `<li><a href="/${d.id}.html"><span class="pic"><img src="${src(d.back)}" alt="${d.name}, back"${i > 2 ? ' loading="lazy"' : ''}><img src="${src(d.front)}" alt="" loading="lazy"></span><span class="name">${d.name}<small>${d.colour}</small><small>Planned price · ₹${DROP_PRICE}</small></span></a></li>`).join('')}</ul>
<div class="end"><a class="act" href="/vote">Vote for a design</a><a class="act quiet" href="/design-archive.html">Design archive</a></div>`);

const LOOKBOOK = shell('/experience', 'Lookbook | ASRYO', 'The ASRYO lookbook: six oversized T-shirt designs, front and back.', plain(LOOKS[1]),
  `<section class="top"><h1>Lookbook</h1><p>Six shirts that say little from the front and everything from the back.</p></section>
${LOOKS.map((d, i) => `<section class="look"><a class="big" href="/${d.id}.html"><img src="${src(d.back)}" alt="${d.name}, back"${i ? ' loading="lazy"' : ''}></a><div class="side"><a href="/${d.id}.html"><img src="${src(d.front)}" alt="${d.name}, front" loading="lazy"></a><div><h2>${d.name}</h2><p>${d.line}</p></div></div></section>`).join('\n')}
<section class="top"><p class="small">The pictures are design concepts, not photos of finished clothes.</p></section><div class="end"><a class="act" href="/#edits">Explore Drop 001</a><a class="act quiet" href="/design-archive.html">Design archive</a></div>`);

const summit = LOOKS[2];
const ABOUT = shell('/about.html', 'About ASRYO | Independent Indian streetwear', 'ASRYO is an independent Indian streetwear label making oversized T-shirts around one strong idea at a time.', plain(summit),
  `<section class="top"><h1>One strong idea at a time</h1><p>ASRYO is an independent Indian streetwear label. We start with an oversized shirt, leave the front quiet, and give the back to a single idea.</p></section>
<div class="two" style="background:${summit.ground}"><img src="${src(summit.back)}" alt="${summit.name}, back"><img src="${src(summit.front)}" alt="${summit.name}, front"></div>
<section class="story"><h2>What we make</h2><p>Wide, dropped-shoulder T-shirts in heavy cotton. Mountains, moons, race cars, a serpent: each design gets its own world, and we would rather make a few well than many quickly.</p>
<h2>Founder</h2><p>ASRYO was founded by <a href="/founder">Aryan Jaiswal</a>.</p>
<h2>Where we are</h2><p>${DROP} Final fabric details will follow sample approval. We will check the stitching, shrinkage and print on real shirts before anything goes on sale.</p>
<h2>What you see here</h2><p>The pictures on this site are design concepts, not photos of finished clothes. We will replace them with real photographs when we have real samples, and publish final prices, sizes and delivery times at the same time.</p></section>
<div class="end"><a class="act" href="/shop">See the six designs</a><a class="act quiet" href="/contact">Contact</a></div>`);

const FOUNDER = shell('/founder', 'Aryan Jaiswal | Founder of ASRYO', 'Meet Aryan Jaiswal, founder of ASRYO.', plain(summit),
  `<section class="top"><h1>Aryan Jaiswal</h1><p>Founder of ASRYO, an independent Indian streetwear label developing its first collection, Drop 001.</p><p>ASRYO is built around a simple brand idea: BEYOND ORDINARY. The label brings original graphic concepts and oversized silhouettes together, with the goal of making apparel that has a distinct visual identity.</p><a class="act" href="/about.html">About ASRYO</a></section>
<section class="story"><h2>Building ASRYO</h2><p>Aryan Jaiswal leads the development of ASRYO’s brand and first collection. The focus is on choosing designs, working through sourcing and sampling, and preparing the online storefront for the brand’s eventual launch. The initial direction centres on oversized graphic T-shirts.</p>
<h2>Drop 001</h2><p>The first collection preview brings together six featured concepts: Horizon Edition, Cosmic Edition, Summit Edition, Speed Division, Dream Future and Shadowbound. Each has its own graphic direction. Explore the <a href="/shop">collection</a> and <a href="/experience">lookbook</a> to see the artwork and silhouette from different views.</p>
<h2>Design before production</h2><p>ASRYO is currently in its pre-launch development stage. The images on the website show design concepts rather than finished garments. The plan is to evaluate the fabric, fit, print quality, stitching and shrinkage through physical samples before confirming production specifications, final prices and ordering availability.</p>
<h2>Follow the brand</h2><p>The official website is the place to explore ASRYO's <a href="/design-archive.html">design archive</a>, learn about the brand's plans and register early interest. For business enquiries, visit the <a href="/contact">contact page</a>. The <a href="https://www.linkedin.com/company/asryo/">ASRYO LinkedIn company page</a> shares the brand's professional updates.</p></section>
<div class="end"><a class="act quiet" href="/shop">Explore Drop 001</a><a class="act quiet" href="https://www.linkedin.com/company/asryo/">ASRYO on LinkedIn</a></div>`);
const PAGES = new Map([['/founder', FOUNDER], ['/experience', LOOKBOOK], ['/about.html', ABOUT], ...LOOKS.map(d => [`/${d.id}.html`, design(d)])]);
export const ownPage = (path, env) => path === '/shop' ? (String(env?.STORE_OPEN).toLowerCase() === 'true' ? null : SHOP) : PAGES.get(path) ?? null;

// The vote keeps its form, script and privacy details; only the words around them get shorter.
export function calmVote(html) {
  if (!html.includes('id="designVote"')) return html;
  return html
    .replace('<title>Choose the First ASRYO Drop | Streetwear Design Vote</title>', '<title>Vote for a design | ASRYO</title>')
    .replace('<p class="eyebrow">ASRYO / Beyond Ordinary</p><h1>Choose our<br>first drop.</h1>', '<h1>Which would you wear?</h1>')
    .replace(/<p class="intro">Three concepts\.[\s\S]*?<\/p><p class="intro"><strong>[\s\S]*?<\/p>/, `<p class="intro">Pick one of these three. Your vote helps us choose what to make. The pictures are design concepts, and nothing is for sale yet.</p>`)
    .replaceAll('<span>AI-generated design preview</span>', '').replaceAll('AI-generated T-shirt design concept', 'T-shirt concept')
    .replace('Motorsport-inspired graphic energy.', 'A race car in white linework.').replace('Expressive typography with a bold back design.', 'Quiet in front, big words behind.').replace('Dark graphics with violet and electric-blue accents.', 'A violet serpent and a warrior.')
    .replace('<legend>Choose your favourite concept</legend>', '<legend class="six-sr">Choose a design</legend>')
    .replace('<h2>Bring another point of view.</h2><p>Share the concepts with someone who enjoys streetwear.</p>', '<h2>Ask a friend</h2>')
    .replace('Share the design vote', 'Share this vote').replace('Save my choice', 'Vote')
    .replace(/<section id="privacy" class="privacy"><h2>[^<]*<\/h2>([\s\S]*?)<\/section>/, '<section id="privacy" class="privacy"><h2>How voting works</h2>$1</section>')
    .replace('</head>', '<style>body.asryo-page .card{border:0;padding:0;background:none}body.asryo-page .card:has(input:checked){border:0;padding:0;outline:3px solid #000;outline-offset:6px;background:none}body.asryo-page .card img{height:auto!important;aspect-ratio:4/5;object-fit:cover!important;max-height:none!important;object-position:50% 20%}body.asryo-page main{max-width:none;padding-inline:clamp(18px,3.4vw,52px)}body.asryo-page main h2{color:#000}body.asryo-page .privacy p{font-size:15px}body.asryo-page .cards{gap:clamp(8px,1vw,16px)}@media(max-width:700px){body.asryo-page .cards{gap:34px}}</style></head>');
}

// Policies: one privacy text (the Privacy page), no sign-up section while there is no sign-up, and no payment promise.
export function calmPolicies(html, open) {
  let out = html.replace(/(<h2[^>]*>Privacy<\/h2>)<p>[\s\S]*?<\/p>/, '$1<p>We keep very little while the store is closed. <a href="/privacy">Read what we save and how to remove it</a>.</p>')
    .replace(/The planned checkout is cash on delivery only; no online card or bank payment will be collected\. /, '');
  return open ? out : out.replace(/<(section|article|div)[^>]*id="early-access"[^>]*>[\s\S]*?<\/\1>/, '');
}
