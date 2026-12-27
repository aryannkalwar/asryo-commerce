// Customer-information pages in the homepage's premium style. The wording is the approved
// pre-launch text served by the live storefront (storefront-original.mjs) on 24 Dec 2026, except Privacy.
// Only the page frame changes: homepage header, footer and stylesheet instead of the old shop header
// (Shop all / T-shirts / Hoodies / Tracksuits / Bag), which pointed at a store that is not open.

import { siteHeader, SITE_FOOTER, SITE_STYLE, NOTICE } from './site-frame.mjs';

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Each block: ['p', text] | ['h2', text] | ['p-html', trusted html built here]
export const PAGES = {
  '/contact': {
    title: 'Contact ASRYO', h1: 'Contact ASRYO.',
    description: 'How to reach ASRYO while the first collection is in preview.',
    blocks: [
      ['p-html', 'Questions about ASRYO or Drop 001? Email <a href="mailto:support@asryo.com">support@asryo.com</a>.'],
      ['p', 'For help, include the design name or page link. Please never email card details, passwords or OTPs.'],
    ],
  },
  '/shipping-policy': {
    title: 'Shipping & delivery', h1: 'Shipping & delivery.',
    description: 'ASRYO shipping and delivery information for the first release.',
    blocks: [
      ['p', 'We are preparing Drop 001. Delivery regions, charges and timings will be published before orders open.'],
      ['h2', 'Ready stock'],
      ['p', 'When ready stock is available, each product will show its estimated delivery time.'],
      ['h2', 'Pre-orders'],
      ['p', 'If we offer pre-orders, the product page will explain when we expect to dispatch, when payment is due and how cancellations work. Registering launch interest does not place an order.'],
      ['h2', 'Shipping and tracking'],
      ['p', 'You will see the delivery charge and final total before placing an order. We will share tracking details after dispatch.'],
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
      ['p-html', 'Questions about ASRYO or Drop 001? Email <a href="mailto:support@asryo.com">support@asryo.com</a>.'],
    ],
  },
  // Describes the site while the store, accounts and email sign-up are closed. Rewrite before any of them opens.
  '/privacy': {
    title: 'Your privacy', h1: 'Your privacy.',
    description: 'What asryo.com saves when you visit, vote or save a design, and how to remove it.',
    blocks: [
      ['p', 'We keep very little, and you can browse without giving us your name, email or phone number. We do not sell your details.'],
      ['h2', 'When you vote'],
      ['p', 'We save four things: the design you chose, a random number that stands for your browser, the time, and whether you came from a place like Instagram, LinkedIn or WhatsApp. We do not ask who you are.'],
      ['p-html', 'A cookie keeps that random number in your browser for 90 days, so you can change your vote. To delete your vote and the cookie, press Withdraw my choice on the <a href="/vote">vote page</a>. Votes older than 90 days are no longer used, and are deleted when the next vote comes in.'],
      ['h2', 'What stays on your device'],
      ['p', 'Your saved designs, T-shirt measurements and anything in your bag are kept in your own browser. We cannot see them. Clearing your browser data removes them.'],
      ['h2', 'Launch interest'],
      ['p-html', '<span id="launch-interest"></span>The optional early-access form saves your email address, consent date and a private withdrawal token. Your email stays pending until you confirm it. When email verification is available, Resend processes your address to send the requested confirmation link. The link expires after 24 hours and only verifies your email when you press Confirm. This is not an order or paid reservation. Launch emails will only begin after confirmation.'],
      ['p', 'Interest entries and confirmation records expire after 90 days and are removed when the next registration is processed. To remove your email sooner, use the private withdrawal link shown after registering, or email support@asryo.com. Registering again gives you another withdrawal link. Confirmation requests are limited to one per address every five minutes, with an additional daily limit using a rotating hash of the connection address.'],
      ['p', 'To limit abuse, we keep a daily-changing hash of your connection address with an attempt count for up to 48 hours. We do not store your raw address in the interest registry.'],
      ['h2', 'What we do not do'],
      ['p', 'We have not added analytics or advertising trackers. Orders, payments and customer accounts remain closed. Please do not send us card numbers, passwords or OTPs.'],
      ['h2', 'Who runs the website'],
      ['p', 'The site runs on Cloudflare. Like any hosting company, it handles technical details such as your IP address to deliver pages and keep the site safe. It also keeps technical logs of page requests for a short time, which we can use to find and fix faults.'],
      ['h2', 'Questions and changes'],
      ['p', 'For privacy questions or to request removal of your details, email support@asryo.com. We will update this page before opening accounts, orders or payments.'],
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
      ['p-html', 'Questions about ASRYO or Drop 001? Email <a href="mailto:support@asryo.com">support@asryo.com</a>.'],
    ],
  },
};


const STYLE = '<style>'
  + '.skip{position:absolute;left:-999px}.skip:focus{left:12px;top:12px;background:#fff;padding:8px;z-index:20}'
  + '.policy{max-width:760px;padding-block:clamp(48px,8vw,104px) clamp(56px,8vw,112px)}'
  + '.policy .eyebrow{color:#735f41;font-size:11px;font-weight:800;letter-spacing:.17em;text-transform:uppercase;margin:0 0 18px}'
  + '.policy h1{font-size:clamp(44px,7vw,88px);line-height:.95;letter-spacing:-.06em;margin:0 0 28px}'
  + '.policy h2{font-size:clamp(24px,2.6vw,32px);letter-spacing:-.035em;margin:44px 0 10px}'
  + '.policy p{font-size:17px;line-height:1.65;color:#2b2b2a;margin:0 0 16px;max-width:66ch}'
  + '.policy a{text-decoration:underline;text-underline-offset:4px}'
  + '.policy .provisional{margin-top:40px;padding-top:18px;border-top:1px solid var(--line);font-size:13px;color:#555}'
  + SITE_STYLE
  + '</style>';

export function renderPolicy(path) {
  const page = PAGES[path];
  if (!page) return null;
  const body = page.blocks.map(([kind, text]) =>
    kind === 'h2' ? `<h2>${esc(text)}</h2>` : kind === 'p-html' ? `<p>${text}</p>` : `<p>${esc(text)}</p>`).join('');
  return pageShell(path, page, body);
}

// Shared page around trusted body HTML; also used by early-access.mjs.
export function pageShell(path, { title, h1, description, eyebrow = 'ASRYO / The details', head = '' }, body) {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
    + `<title>${esc(title)} | ASRYO</title><meta name="description" content="${esc(description)}">`
    + `<link rel="canonical" href="https://asryo.com${path}"><link rel="icon" href="/assets/asryo-black-favicon.png">`
    + '<link rel="stylesheet" href="/asryo-flagship.css">' + STYLE + head + '</head><body>'
    + '<a class="skip" href="#main">Skip to content</a>'
    + NOTICE
    + siteHeader(path)
    + `<main id="main" class="shell policy"><p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(h1)}</h1>${body}`
    + '<p class="provisional">Provisional pre-launch information. Ordering is not open.</p></main>'
    + SITE_FOOTER
    + '</body></html>';
}
