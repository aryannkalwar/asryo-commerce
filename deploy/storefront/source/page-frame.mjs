// Puts the shared header, footer and theme on the pages that had their own, and turns the dark ones
// light. Also hides the interest form where there is no backend to receive it.
// Content and scripts are unchanged. Fails open: markup that no longer matches is served as it is.
import { siteHeader, SITE_FOOTER, SITE_STYLE, NOTICE } from './site-frame.mjs';

const PATHS = new Set(['/experience', '/about.html', '/vote', '/design-archive.html', '/raven-collection.html', '/beyond-ordinary.html',
  '/preorders.html', '/policies.html', '/signature-six', '/originals', '/design-archive', '/cosmic-edition.html', '/horizon-edition.html', '/summit-edition.html']);
export const isPage = path => PATHS.has(path) || /^\/(design-archive|originals)\/[a-z0-9-]+$/.test(path);

const YELLOW = /<div role="status" style="background:#f5dfae[^"]*">[\s\S]*?<\/div>/;
const OLD_TOP = /<div class="(?:topline|ex-notice|announcement)">[\s\S]*?<\/div>/;
const L = 'body.asryo-page';
const LIGHT = `${L}{background:#f7f7f5;color:#000}${L} main :is(p,span,small,strong,legend,li,figcaption){color:inherit}${L} main p,${L} .design-card-info p:not(.eyebrow){color:#3d3d3b!important}${L} .prose-page{max-width:860px;margin:auto;padding-inline:18px}${L} .product h2{font-size:clamp(26px,2.8vw,40px)}${L} .product>*{min-width:0}`
  + `${L} main{padding-top:clamp(36px,5vw,72px)}${L} .intro{padding-top:0}${L} :is(.hero,.sections article,.archive-section,.product,.privacy,section){border-color:#d4d4cf}`
  + `${L} :is(.disclosure,.notice,.warning,.status,.endnote){background:#ebebe8;border:0;color:#000}`
  + `${L} main :is(.button,.cta,button,.endnote a){background:#000;color:#fff;border:1px solid #000;border-radius:0;letter-spacing:0;text-transform:none;font-size:15px;font-weight:600}${L} main .secondary{background:none;color:#000}`
  + `${L} .card{background:#fff;border-color:#d4d4cf;border-radius:0}${L} .card:has(input:checked){background:#fff;border-color:#000}${L} .card input{accent-color:#000}${L} .card img{background:#ebebe8}`
  + `${L} .design-card{background:none;border:0;border-radius:0}${L} .design-card:hover{transform:none}${L} :is(.design-image,.two-shots,.two-shots img,.product img){background:#ebebe8}${L} .design-card-info{padding:14px 0 20px}`
  + `${L} :is(.zoom-label,.two-shots span){background:#fff;color:#000;letter-spacing:0}${L} .jumpnav a,${L} .count-badge,${L} .tags span{border-color:#b9b9b4;border-radius:0;color:#000;letter-spacing:0;text-transform:none;font-size:14px}`
  + `${L} main :is(input,select):not([type=radio],[type=checkbox]){background:#fff;border:1px solid #8b8b87;border-radius:0}`;
const SECTIONS = 'body .page-sections{display:flex;flex-wrap:wrap;gap:8px 26px;max-width:none;margin:0;padding:12px clamp(18px,3.4vw,52px);background:#ebebe8;color:#000;font:500 14px/1.4 Archivo,Arial,sans-serif}body .page-sections a{color:inherit;text-decoration:none}body .page-sections a:hover{text-decoration:underline;text-underline-offset:5px}';

export function framePage(html, path) {
  if (html.includes('id="asryo-site-frame"') || !html.includes('</head>') || !html.includes('</body>') || !/<body[^>]*>/.test(html)) return html;
  const header = /<header\b[^>]*>[\s\S]*?<\/header>|<nav class="or-nav"[^>]*>[\s\S]*?<\/nav>/, footer = /<footer\b[^>]*>[\s\S]*?<\/footer>/;
  // Links to parts of the lookbook move to a row under the header.
  const own = path === '/experience' ? html.match(header)?.[0] ?? '' : '';
  const parts = [...own.matchAll(/<a href="#[^"]*">[^<]*<\/a>/g)].map(m => m[0]).join('');
  const top = NOTICE + siteHeader(path) + (parts ? `<nav class="page-sections" aria-label="On this page">${parts}</nav>` : '');
  let out = html.replace(YELLOW, '').replace(OLD_TOP, '');
  out = header.test(out) ? out.replace(header, () => top) : out.replace(/<body[^>]*>/, m => m + top);
  out = footer.test(out) ? out.replace(footer, () => SITE_FOOTER) : out.replace(/<\/body>(?![\s\S]*<\/body>)/, () => SITE_FOOTER + '</body>');
  const light = /<body>/.test(out);
  out = out.replace('<body>', '<body class="asryo-page">')
    .replace('</head>', () => `<style id="asryo-site-frame">${SITE_STYLE}${SECTIONS}${light ? LIGHT : ''}</style></head>`);
  // The notice and the paragraph at the top already say these are concepts.
  if (path === '/design-archive.html') out = out.replaceAll('<span class="badge">CONCEPT ONLY</span>', '').replaceAll('FEATURED / DESIGN CONCEPT', 'Featured');
  return out;
}

// Without the backend, /api/early-access refuses every entry, so do not ask for an email address.
const INTEREST = /<section><h2>Register non-binding interest<\/h2>(?:(?!<\/section>)[\s\S])*<\/section>/;
export function hideInterestForm(text, path) {
  if (path === '/store.js') return text.replace(/ <a href="\/preorders\.html">Register non-binding interest →<\/a>/, '');
  if (path !== '/preorders.html' || !INTEREST.test(text)) return text;
  return text.replace(INTEREST, '').replace('<script src="/preorders.js" defer></script>', '')
    .replace(' Submitting interest does not reserve a product or create an order.', '');
}
