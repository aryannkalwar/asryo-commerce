// One header and footer for every customer page outside the homepage: store pages, bag,
// checkout, account, saved designs, tracking, design concepts and information pages.
export const BRAND = '<a class="brand" href="/" aria-label="ASRYO home"><img src="/assets/asryo-black-monogram.webp" width="38" height="38" alt="">ASRYO<span>.</span></a>';
const NAV = '<a href="/shop">Shop</a><a href="/experience">Experiences</a><a href="/#story">Our story</a><a href="/#fit">Size guide</a><a href="/vote">Vote</a>';
const FOOT = '<a href="/shop">Shop</a><a href="/experience#lookbooks">Lookbooks</a><a href="/#fit">Size guide</a><a href="/about.html">About</a><a href="/design-archive.html">Design archive</a><a href="/wishlist">Saved designs</a><a href="/contact">Contact</a><a href="/policies.html">Policies</a><a href="/shipping-policy">Shipping</a><a href="/returns">Returns</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/track.html">Order tracking</a>';

// The bag count is filled by store.js where it runs; other pages show the plain link.
export function siteHeader(path, { bagCount = false } = {}) {
  const mark = html => html.replace(`href="${path}"`, `href="${path}" aria-current="page"`);
  return `<header class="nav shell site-nav">${BRAND}<nav aria-label="Main navigation">${mark(NAV)}</nav>`
    + `<div class="site-tools">${mark('<a href="/wishlist">Saved</a><a href="/account">Account</a><a href="/cart">Bag')}`
    + `${bagCount ? ' <span id="bagCount">0</span><span class="six-sr"> items</span>' : ''}</a></div></header>`;
}
export const SITE_FOOTER = `<footer class="shell footer site-footer"><div>${BRAND.replace(' aria-label="ASRYO home"', '')}<p>BEYOND ORDINARY.</p></div>`
  + `<nav aria-label="Footer navigation">${FOOT}</nav><p class="footer-note">© <span id="year">2026</span> ASRYO / India · Design preview · Purchases are not available.</p></footer>`;

export const SITE_STYLE = '.site-nav{gap:24px}'
  + '.site-tools{display:flex;gap:18px;align-items:center;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}'
  + '.site-tools a{text-decoration:none}.site-tools a:hover,.site-tools a:focus-visible,.site-nav a[aria-current]{text-decoration:underline;text-underline-offset:5px}'
  + '.site-tools #bagCount{display:inline-block;min-width:20px;border:1px solid currentColor;padding:1px 5px;margin-left:4px;text-align:center}'
  + '.six-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}'
  + '@media(max-width:1000px){.site-nav{flex-wrap:wrap;padding-block:12px}.site-nav nav{display:flex;position:static;box-shadow:none;background:none;padding:6px 0 2px;flex-direction:row;flex-wrap:wrap;gap:10px 18px;width:100%;order:3}}'
  + '@media(max-width:560px){.site-nav{gap:4px 12px}.site-nav .brand{font-size:21px}.site-nav .brand img{width:30px;height:30px}.site-tools{gap:12px;font-size:11px;letter-spacing:.04em}.site-nav nav{gap:6px 15px;font-size:12.5px}}';
