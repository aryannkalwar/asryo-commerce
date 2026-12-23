// Store pages (shop, product, cart, checkout, account, orders, saved) in the homepage's
// premium frame. The store application itself (store.js, its markup inside <main>, and the
// API calls it makes) is unchanged; only the frame around it is replaced:
//   - old topline + "ASRYO®" text header → homepage header with the ASRYO monogram
//   - old dark footer → homepage footer
//   - store.css → the same rules minus the old frame (store-frame-css.mjs), after the
//     flagship stylesheet, so page typography and colour match the homepage.
// Element ids store.js depends on are kept: bagCount, toast, year. Fails open: if the page
// markup no longer matches, it is served unchanged.
import { STORE_CSS } from './store-frame-css.mjs';
import { FOOT } from './policy-pages.mjs';

export const STORE_PATHS = new Set(['/shop', '/oversized-t-shirts', '/hoodies', '/tracksuits', '/new-arrivals', '/collections',
  '/product', '/size-guide', '/cart', '/checkout', '/account', '/my-orders', '/wishlist']);

const BRAND = '<a class="brand" href="/" aria-label="ASRYO home"><img src="/assets/asryo-black-monogram.webp" width="38" height="38" alt="">ASRYO<span>.</span></a>';
const STORE_NAV = '<a href="/shop">Shop</a><a href="/oversized-t-shirts">T-shirts</a><a href="/hoodies">Hoodies</a><a href="/tracksuits">Tracksuits</a><a href="/#story">Our story</a>';
const HEADER = `<header class="nav shell store-nav">${BRAND}<nav aria-label="Store navigation">${STORE_NAV}</nav>`
  + '<div class="store-tools"><a href="/wishlist">Saved</a><a href="/account">Account</a><a href="/cart">Bag <span id="bagCount">0</span><span class="six-sr"> items</span></a></div></header>';
const FOOTER = `<footer class="shell footer">${'<div>' + BRAND.replace(' aria-label="ASRYO home"', '') + '<p>BEYOND ORDINARY.</p></div>'}`
  + `<nav aria-label="Footer navigation">${FOOT}</nav><p class="footer-note">© <span id="year"></span> ASRYO / India · Design preview · Purchases are not available.</p></footer>`;

const FRAME_STYLE = '.store-nav{gap:24px}'
  + '.store-tools{display:flex;gap:18px;align-items:center;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}'
  + '.store-tools a{text-decoration:none}.store-tools a:hover,.store-tools a:focus-visible{text-decoration:underline;text-underline-offset:4px}'
  + '.store-tools #bagCount{display:inline-block;min-width:20px;border:1px solid currentColor;padding:1px 5px;margin-left:4px;text-align:center}'
  + '#main h1{font-size:clamp(44px,7vw,88px);line-height:.95;letter-spacing:-.06em;text-transform:none}'
  + '#main{min-height:60vh}'
  + '#main p a,#main .notice a,#main .small a,#main .message a{text-decoration:underline;text-underline-offset:4px}'
  + '.six-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}'
  + '@media(max-width:1000px){.store-nav{flex-wrap:wrap;padding-block:12px}.store-nav nav{display:flex;position:static;box-shadow:none;background:none;padding:6px 0 2px;flex-direction:row;flex-wrap:wrap;gap:10px 18px;width:100%;order:3}}';

export function frameStoreHtml(html) {
  const header = html.match(/<header>[\s\S]*?<\/header>/);
  const footer = html.match(/<footer>[\s\S]*?<\/footer>/);
  const link = '<link rel="stylesheet" href="/store.css">';
  if (!header || !footer || !html.includes(link) || !html.includes('id="main"') || html.includes('id="asryo-store-frame"')) return html;
  return html
    .replace(link, `<link rel="stylesheet" href="/asryo-flagship.css"><style id="asryo-store-frame">${STORE_CSS}${FRAME_STYLE}</style>`)
    .replace(/<div class="topline">[\s\S]*?<\/div>/, '')
    .replace(header[0], HEADER)
    .replace(footer[0], FOOTER);
}
