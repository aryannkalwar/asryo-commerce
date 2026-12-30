// The site's shared parts: notice, header, footer, typeface and theme, for every customer page.
// Measurement instructions only. Final garment sizes remain unpublished until sample approval.
export const SIZE_GUIDE = true;
export const NOTICE = '<div class="announcement" role="status">Drop 001 is in development. Orders are not open yet.</div>';
const BRAND = '<a class="brand" href="/" aria-label="ASRYO home"><img src="/assets/asryo-black-monogram.webp" width="34" height="34" alt="ASRYO monogram">ASRYO</a>';
const NAV = '<a href="/shop">Collection</a><a href="/#story">Story</a><a href="/#fit">Fit Guide</a><a href="/contact">Contact</a>';
// Order tracking returns to the footer when ordering opens; /track.html itself stays reachable.
const FOOT = [
  ['Explore', '<a href="/shop">Shop</a><a href="/experience">Lookbook</a><a href="/design-archive.html">Design archive</a><a href="/vote">Vote</a><a href="/journal">Journal</a>'],
  ['Help', (SIZE_GUIDE ? '<a href="/#fit">Fit guide</a>' : '') + '<a href="/contact">Contact</a><a href="/shipping-policy">Shipping</a><a href="/returns">Returns</a>'],
  ['ASRYO', '<a href="/about.html">About</a><a href="/founder">Aryan Jaiswal — Founder</a><a href="/wishlist">Saved designs</a><a href="/account">Account</a><a href="/cart">Bag</a><a href="/policies.html">Policies</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a>'],
];

// The bag count is filled by store.js where it runs; other pages show the plain link.
export function siteHeader(path, { bagCount = false } = {}) {
  const mark = html => html.replace(`href="${path}"`, `href="${path}" aria-current="page"`);
  return `<header class="site-nav">${BRAND}<nav aria-label="Main navigation">${mark(NAV)}</nav>`
    + '<div class="site-tools"><a href="/wishlist" aria-label="View saved designs">Saved designs</a><a href="/#early-access">Early access</a>'
    + `${bagCount ? '<span id="bagCount" class="six-sr">0</span>' : ''}</div></header>`;
}
export const SITE_FOOTER = `<footer class="site-footer"><p class="site-line">Beyond ordinary</p>`
  + FOOT.map(([name, links]) => `<nav aria-label="${name}"><h2>${name}</h2>${links}</nav>`).join('')
  + '<p class="footer-note">© <span id="year">2026</span> ASRYO, India</p></footer>';

export const FONT = "@font-face{font-family:Archivo;src:url(/assets/archivo-wdth-v1.woff2) format('woff2');font-weight:100 900;font-stretch:62% 125%;font-display:swap}";
const H = 'body .site-nav', F = 'body .site-footer', T = "Archivo,Arial,Helvetica,sans-serif";
// Older pages style bare header, nav and a elements, so the shared parts reset first.
const PARTS = `${H},${H} *,${F},${F} *{all:revert;box-sizing:border-box}`
  + `body .announcement{background:#000;color:#fff;font:500 13px/1.4 ${T};letter-spacing:0;text-transform:none;text-align:center;padding:9px 16px}`
  + `${H}{display:flex;align-items:center;gap:12px 40px;padding:16px clamp(18px,3.4vw,52px);background:#f7f7f5;color:#000;font:500 15px/1.3 ${T}}`
  + `${H} a,${F} a{color:inherit;text-decoration:none;min-height:44px;display:inline-flex;align-items:center}${H} a:hover,${F} a:hover,${H} a[aria-current]{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:6px}`
  + `${H} .brand{display:flex;align-items:center;gap:9px;font-size:22px;font-weight:800;font-stretch:125%}${H} .brand:hover{text-decoration:none}${H} .brand img{display:block;width:34px;height:34px;mix-blend-mode:multiply}`
  + `${H} nav,${H} .site-tools{display:flex;gap:26px}${H} .site-tools{margin-left:auto}`
  + `${F}{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:36px 28px;background:#000;color:#fff;padding:clamp(48px,7vw,104px) clamp(18px,3.4vw,52px) 28px;font:400 15px/1.5 ${T}}`
  + `${F} .site-line{margin:0;font-size:clamp(30px,3.6vw,54px);line-height:1;font-weight:800;font-stretch:125%;letter-spacing:-.03em;max-width:7em}`
  + `${F} nav{display:flex;flex-direction:column;align-items:flex-start;gap:9px}${F} h2{margin:0 0 5px;font:500 15px/1.5 ${T};color:#a3a3a0}${F} .footer-note{grid-column:1/-1;margin:24px 0 0;font-size:13px;color:#a3a3a0}`
  + `body .six-sr{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`
  + `body a:focus-visible,body button:focus-visible,body input:focus-visible,body select:focus-visible,body [tabindex]:focus-visible{outline:3px solid #b8895a;outline-offset:3px}`
  + `@media(max-width:760px){${H}{flex-wrap:wrap;gap:12px 16px;padding-block:12px}${H} nav{order:3;width:100%;justify-content:space-between;gap:12px}${H} .site-tools{gap:16px}${F}{grid-template-columns:1fr 1fr}${F} .site-line{grid-column:1/-1}}`;
// Older sheets set fonts with id selectors, so the theme has to insist.
const THEME = `body{margin:0!important;background:#f7f7f5!important;color:#000}body,body :is(p,li,a,button,input,select,label,legend,span,strong,small,dt,dd,figcaption,summary){font-family:${T}!important}`
  + `main :is(h1,h2,h3),.or-root :is(h1,h2,h3){font-family:${T}!important;font-style:normal!important;text-transform:none!important}`
  + `main h1,.or-root h1{font-weight:800!important;font-stretch:125%;font-size:clamp(36px,6vw,88px)!important;line-height:1!important;letter-spacing:-.035em!important;overflow-wrap:break-word}main h1 *{font-style:normal!important;color:inherit!important}`
  + `main h2,.or-root h2{font-weight:750!important;font-stretch:115%;letter-spacing:-.025em!important}main h3,.or-root h3{font-weight:650!important;letter-spacing:-.01em!important}`
  + `main article h1{font-size:clamp(34px,3.6vw,54px)!important}main :is(a,button,dt,strong,span,small){text-transform:none!important;letter-spacing:0!important}main :is(h1,h2) *{letter-spacing:inherit!important}main .notice,main .release{background:#ebebe8!important;border:0!important}body.or-site,.or-root{--or-paper:#f7f7f5;background:#f7f7f5}`
  + `body :is(.eyebrow,.kicker,.or-kicker,.ex-kicker){font-size:14px!important;font-weight:500!important;letter-spacing:0!important;color:#6a6a67}`;
export const SITE_STYLE = FONT + PARTS + THEME;

