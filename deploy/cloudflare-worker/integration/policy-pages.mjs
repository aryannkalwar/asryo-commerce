// Customer-information pages in the homepage's premium style. The wording is the approved
// pre-launch text served by the live storefront (storefront-original.mjs) on 24 Dec 2026, unchanged.
// Only the page frame changes: homepage header, footer and stylesheet instead of the old shop header
// (Shop all / T-shirts / Hoodies / Tracksuits / Bag), which pointed at a store that is not open.

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Each block: ['p', text] | ['h2', text] | ['p-html', trusted html built here]
export const PAGES = {
  '/contact': {
    title: 'Contact ASRYO', h1: 'Contact ASRYO.',
    description: 'How to reach ASRYO while the first collection is in preview.',
    blocks: [
      ['p', 'Customer support details are being confirmed and will be published before orders open.'],
      ['p-html', 'For an existing order, keep your order reference and use <a href="/account">your account</a> or your private tracking link. Never send card numbers, passwords or OTPs.'],
    ],
  },
  '/shipping-policy': {
    title: 'Shipping & delivery', h1: 'Shipping & delivery.',
    description: 'ASRYO shipping and delivery information for the first release.',
    blocks: [
      ['p', 'The first ASRYO release is in development. Final serviceable PIN codes, delivery costs and fulfilment arrangements are being confirmed. Ordering remains closed until they are approved.'],
      ['h2', 'Ready stock'],
      ['p', 'Only verified physical inventory can be released as ready stock. Each approved product shows its supported delivery estimate.'],
      ['h2', 'Pre-orders'],
      ['p', 'Unmanufactured products are labelled PRE-ORDER. The product and checkout show the expected dispatch date, delivery window, payment timing and cancellation conditions. Without approved manufacturing capacity and dates, only a non-binding interest request is available.'],
      ['h2', 'Shipping and tracking'],
      ['p', 'Exact shipping charges appear in the server-calculated order review before purchase. Actual courier tracking details appear after shipment. We do not fabricate dispatch or delivery updates.'],
    ],
  },
  '/returns': {
    title: 'Returns & refunds', h1: 'Returns & refunds.',
    description: 'ASRYO cancellation, return and refund information.',
    blocks: [
      ['p', 'The sales return window, reverse-shipping costs and operational refund terms are being confirmed before ordering opens. This page does not offer products for sale.'],
      ['h2', 'Cancellations'],
      ['p', 'Customers can submit a cancellation before shipment through the private order page. A paid cancellation is marked as requiring a refund until the payment provider verifies refund processing. A shipped order requires support review.'],
      ['h2', 'Returns'],
      ['p', 'Delivered orders can submit a return request for ASRYO review. A request is not an automatic refund approval. Returned clothing is inspected before any stock is made available again.'],
      ['h2', 'Pre-orders and delays'],
      ['p', "The approved product's dispatch, payment, cancellation and refund disclosures are saved with the order. If fulfilment cannot meet the stated estimate, contact support to obtain an updated date or cancellation/refund route. Statutory consumer rights apply."],
      ['p', 'Customer support details are being confirmed and will be published before orders open.'],
    ],
  },
  '/privacy': {
    title: 'Your privacy', h1: 'Your privacy.',
    description: 'How ASRYO handles the details you provide.',
    blocks: [
      ['p', 'ASRYO uses the details you provide to record consented launch interest, verify accounts, process authorized orders and provide support. We do not sell your details.'],
      ['h2', 'Data and security'],
      ['p', 'Passwords are hashed. Private account and order APIs require authorization. ASRYO does not store raw card numbers or card security codes; approved online payments are handled by Razorpay.'],
      ['h2', 'Launch interest'],
      ['p-html', 'Interest is non-binding and creates no order or stock reservation. Email marketing requires confirmed opt-in. Keep the cancellation link issued with your request. <a href="/policies.html#early-access">Launch interest details</a>.'],
      ['h2', 'Browser storage'],
      ['p', 'The shopping bag and saved edit use local browser storage. Session cookies support sign-in and staff access. Checkout uses temporary browser storage to prevent duplicate submissions. No analytics or advertising tracking is added here.'],
      ['h2', 'Your requests'],
      ['p', 'Use the published support contact for access, correction or deletion requests. Records needed for orders, accounts or legal obligations require appropriate retention review.'],
    ],
  },
  '/terms': {
    title: 'Terms & conditions', h1: 'Terms & conditions.',
    description: 'ASRYO terms for the design preview.',
    blocks: [
      ['p', 'ASRYO designs shown as concepts are previews, not offers of ready stock. A non-binding launch-interest request is not an order, paid reservation or guarantee of availability.'],
      ['h2', 'Product and price information'],
      ['p', 'Only approved products with verified specifications, variants, stock or manufacturing capacity may enter checkout. INR prices include applicable GST. The final shipping amount and total appear before purchase.'],
      ['h2', 'Payments and confirmation'],
      ['p', 'Payment methods depend on approved merchant configuration and delivery eligibility. An online order is confirmed only after server-verified payment capture. COD is offered only for approved serviceable PIN codes. Never share passwords or payment OTPs with ASRYO.'],
      ['h2', 'Pre-orders'],
      ['p', 'A pre-order requires affirmative acceptance of the published dispatch, delivery, payment and cancellation/refund disclosures. If these are missing, paid checkout is unavailable.'],
      ['h2', 'Support and policies'],
      ['p-html', 'Read the <a href="/shipping-policy">shipping policy</a> and <a href="/returns">return conditions</a>. Final business and operational terms must be approved before sales open. Statutory consumer rights apply.'],
      ['p', 'Customer support details are being confirmed and will be published before orders open.'],
    ],
  },
};

export const NAV = '<a href="/#edits">Collection</a><a href="/experience">Experiences</a><a href="/#story">Our story</a><a href="/#fit">Size guide</a><a href="/vote">Vote</a>';
export const FOOT = '<a href="/#edits">Collection</a><a href="/experience#lookbooks">Lookbooks</a><a href="/#fit">Size guide</a><a href="/about.html">About</a><a href="/design-archive.html">Design archive</a><a href="/wishlist">Saved designs</a><a href="/contact">Contact</a><a href="/policies.html">Policies</a><a href="/shipping-policy">Shipping</a><a href="/returns">Returns</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/track.html">Order tracking</a>';

const STYLE = '<style>'
  + '.notice{background:#101011;color:#f4f2ed;text-align:center;font:700 11px/1.4 Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;padding:10px 16px}'
  + '.skip{position:absolute;left:-999px}.skip:focus{left:12px;top:12px;background:#fff;padding:8px;z-index:20}'
  + '.policy{max-width:760px;padding-block:clamp(48px,8vw,104px) clamp(56px,8vw,112px)}'
  + '.policy .eyebrow{color:#735f41;font-size:11px;font-weight:800;letter-spacing:.17em;text-transform:uppercase;margin:0 0 18px}'
  + '.policy h1{font-size:clamp(44px,7vw,88px);line-height:.95;letter-spacing:-.06em;margin:0 0 28px}'
  + '.policy h2{font-size:clamp(24px,2.6vw,32px);letter-spacing:-.035em;margin:44px 0 10px}'
  + '.policy p{font-size:17px;line-height:1.65;color:#2b2b2a;margin:0 0 16px;max-width:66ch}'
  + '.policy a{text-decoration:underline;text-underline-offset:4px}'
  + '.policy .provisional{margin-top:40px;padding-top:18px;border-top:1px solid var(--line);font-size:13px;color:#555}'
  + '@media(max-width:1000px){.nav{flex-wrap:wrap;padding-block:12px}.nav nav{display:flex;position:static;box-shadow:none;background:none;padding:6px 0 2px;flex-direction:row;flex-wrap:wrap;gap:10px 18px;width:100%}}'
  + '</style>';

export function renderPolicy(path) {
  const page = PAGES[path];
  if (!page) return null;
  const body = page.blocks.map(([kind, text]) =>
    kind === 'h2' ? `<h2>${esc(text)}</h2>` : kind === 'p-html' ? `<p>${text}</p>` : `<p>${esc(text)}</p>`).join('');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
    + `<title>${esc(page.title)} | ASRYO</title><meta name="description" content="${esc(page.description)}">`
    + `<link rel="canonical" href="https://asryo.com${path}"><link rel="icon" href="/assets/asryo-black-favicon.png">`
    + '<link rel="stylesheet" href="/asryo-flagship.css">' + STYLE + '</head><body>'
    + '<a class="skip" href="#main">Skip to content</a>'
    + '<div class="notice" role="status">Drop 001 · Collection preview — online orders not open</div>'
    + '<header class="nav shell"><a class="brand" href="/" aria-label="ASRYO home"><img src="/assets/asryo-black-monogram.webp" width="38" height="38" alt="">ASRYO<span>.</span></a>'
    + `<nav aria-label="Main navigation">${NAV}</nav><a class="nav-action" href="/wishlist">Saved designs ↗</a></header>`
    + `<main id="main" class="shell policy"><p class="eyebrow">ASRYO / The details</p><h1>${esc(page.h1)}</h1>${body}`
    + '<p class="provisional">Provisional pre-launch information. Ordering is not open.</p></main>'
    + '<footer class="shell footer"><div><a class="brand" href="/"><img src="/assets/asryo-black-monogram.webp" width="38" height="38" alt="">ASRYO<span>.</span></a><p>BEYOND ORDINARY.</p></div>'
    + `<nav aria-label="Footer navigation">${FOOT}</nav><p class="footer-note">Design preview · Purchases are not available.</p></footer>`
    + '</body></html>';
}
