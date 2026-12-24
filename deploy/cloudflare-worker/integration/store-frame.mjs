// Puts the shared header, footer and homepage typography around two kinds of existing page.
// Page content, scripts and API calls are unchanged. Fails open: markup that no longer
// matches is served as it is.
//   store application (store.html + store.js): /shop, categories, /product, /size-guide …
//   preview pages with the dark "pdp" header: bag, checkout, account, saved, tracking, concepts
import { STORE_CSS } from './store-frame-css.mjs';
import { siteHeader, SITE_FOOTER, SITE_STYLE } from './site-frame.mjs';

export const FRAMED_PATHS = new Set(['/shop', '/oversized-t-shirts', '/hoodies', '/tracksuits', '/new-arrivals', '/collections',
  '/product', '/size-guide', '/cart', '/checkout', '/account', '/my-orders', '/wishlist', '/track', '/track.html',
  '/speed-division.html', '/dream-future.html', '/shadowbound.html']);

const FLAGSHIP = '<link rel="stylesheet" href="/asryo-flagship.css">';
const NOTICE = '<div class="announcement" role="status">Drop 001 · Collection preview — online orders and accounts are not open yet</div>';
const YELLOW = /<div role="status" style="background:#f5dfae[^"]*">[\s\S]*?<\/div>/;

const STORE_STYLE = ':root{--paper:#f7f6f3;--ink:#101011;--muted:#5d5d5b;--line:#d9d6d0;--accent:#a99579}#main{padding-inline:clamp(20px,5vw,84px)}#main .notice{background:#efede8}#main .eyebrow{color:#735f41}#main h1{font-size:clamp(44px,7vw,88px);line-height:.95;letter-spacing:-.06em;text-transform:none}#main{min-height:60vh}'
  + '#main .account-box{max-width:none;display:flex;flex-wrap:wrap;gap:10px 16px;align-items:end}#main .account-box:not([method]){display:block;max-width:560px}'
  + '#main form.account-box label{flex-basis:auto;margin:0;align-self:center}#main form.account-box input,#main form.account-box select{flex:1 1 220px;width:auto}#main .grid{margin-top:16px}#main .account-box+.eyebrow{margin-top:34px}@media(max-width:640px){#main form.account-box label,#main form.account-box input,#main form.account-box select,#main form.account-box button{flex:1 0 100%}}'
  + '#main p a,#main .notice a,#main .small a,#main .message a{text-decoration:underline;text-underline-offset:4px}';

// The preview pages set headings in Georgia on a cream ground; the homepage uses heavy sans on paper.
const PREVIEW_STYLE = ':root{--paper:#f7f6f3;--ink:#101011;--muted:#5d5d5b;--line:#d9d6d0}body{background:#f7f6f3;color:#101011;font-family:Arial,Helvetica,sans-serif}'
  + '#main h1,#main h2,#main h3,#main .related-name{font-family:Arial,Helvetica,sans-serif;font-weight:800}'
  + '#main h1{font-size:clamp(44px,7vw,88px);line-height:.95;letter-spacing:-.06em}#main h2{letter-spacing:-.045em}#main .related-name{letter-spacing:-.02em;font-size:20px}'
  + '#main .eyebrow,#main .shopping-status{color:#735f41}#main .shopping-summary{background:#efede8;border-color:#d9d6d0}#main .shop-symbol{background:#e9e6df}'
  + '#main .summary-line{border-color:#d9d6d0}#main .shopping-panel .eyebrow{font-size:11px;margin:0 0 14px}#main #savedTitle{font-size:clamp(24px,2.6vw,34px);margin:0 0 12px}.site-footer{background:none;color:inherit}';

export function frameHtml(html, path = '') {
  if (html.includes('id="asryo-site-frame"')) return html;
  if (html.includes('<header class="pdp-top">')) return framePreview(html, path);
  return frameStore(html, path);
}

function swap(html, header, footer, headerHtml, style) {
  // Function replacements: the inserted text must not be read for $-patterns.
  return html.replace(YELLOW, () => NOTICE).replace(header, () => headerHtml).replace(footer, () => SITE_FOOTER)
    .replace('</head>', () => `<style id="asryo-site-frame">${style}${SITE_STYLE}</style></head>`);
}

function frameStore(html, path) {
  const link = '<link rel="stylesheet" href="/store.css">';
  const header = /<header>[\s\S]*?<\/header>/, footer = /<footer>[\s\S]*?<\/footer>/;
  if (!header.test(html) || !footer.test(html) || !html.includes(link) || !html.includes('id="main"')) return html;
  const out = html.replace(link, () => FLAGSHIP).replace(/<div class="topline">[\s\S]*?<\/div>/, '');
  return swap(out, header, footer, siteHeader(path, { bagCount: true }), STORE_CSS + STORE_STYLE);
}

function framePreview(html, path) {
  const header = /<header class="pdp-top">[\s\S]*?<\/header>/, footer = /<footer class="pdp-footer">[\s\S]*?<\/footer>/;
  const firstStyle = html.search(/<style\b/);
  if (!header.test(html) || !footer.test(html) || firstStyle < 0 || !html.includes('</head>')) return html;
  // Flagship first, so the page's own layout rules still win where they overlap.
  const out = html.slice(0, firstStyle) + FLAGSHIP + html.slice(firstStyle);
  return swap(out, header, footer, siteHeader(path), PREVIEW_STYLE);
}
