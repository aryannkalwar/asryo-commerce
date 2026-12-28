// Customer-information pages in the homepage's premium style. The wording is the approved
// pre-launch text served by the live storefront (storefront-original.mjs) on 24 Dec 2026, except Privacy.
// Only the page frame changes: homepage header, footer and stylesheet instead of the old shop header
// (Shop all / T-shirts / Hoodies / Tracksuits / Bag), which pointed at a store that is not open.

import { siteHeader, SITE_FOOTER, SITE_STYLE, NOTICE } from './site-frame.mjs';

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Each block: ['p', text] | ['h2', text] | ['p-html', trusted html built here]
export const PAGES = {
  '/journal': {
    title: 'Streetwear Journal', h1: 'ASRYO Journal',
    description: 'Practical guides to oversized T-shirt fit, graphic styling and design development from ASRYO.',
    eyebrow: 'ASRYO / Journal',
    blocks: [
      ['p', 'Streetwear starts with the way a garment looks, feels and fits. Our journal shares practical ideas for choosing proportions, combining graphic pieces with everyday staples and understanding the work behind a collection.'],
      ['h2', 'Fit and proportions'],
      ['p-html', '<a href="/journal/oversized-t-shirt-fit">How to choose an oversized T-shirt fit</a> — measure a favourite shirt, understand dropped shoulders and find a silhouette that suits your style.'],
      ['h2', 'Styling and colour'],
      ['p-html', '<a href="/journal/style-graphic-t-shirts">How to style graphic T-shirts</a> — work with back prints, colour and layers without making an outfit feel crowded.'],
      ['h2', 'From design to garment'],
      ['p-html', 'Explore the <a href="/shop">Drop 001 concepts</a> alongside these guides. Our collection is still in development, and the guides are general advice rather than specifications for products not yet approved.'],
    ],
  },
  '/journal/oversized-t-shirt-fit': {
    title: 'How to Choose an Oversized T-Shirt Fit', h1: 'How to choose an oversized T-shirt fit',
    description: 'Learn to measure a favourite T-shirt, understand dropped shoulders and choose a balanced oversized fit before buying streetwear.',
    eyebrow: 'ASRYO / Fit guide',
    blocks: [
      ['p', 'An oversized T-shirt is designed with extra room, not simply chosen in a larger size. A good silhouette allows fabric to fall naturally around the shoulders and torso. The aim is a deliberate shape rather than a shirt that constantly needs adjusting.'],
      ['h2', 'Start with a shirt you already wear'],
      ['p', 'Lay a favourite T-shirt flat on a table without stretching it. Measure across the chest from one underarm to the other, then measure from the high point at the shoulder down to the bottom hem. Record the sleeve length from its shoulder seam to the end. Compare flat garment measurements with flat garment measurements; do not compare a half-chest width directly with a body circumference.'],
      ['h2', 'Understand the shoulder and sleeve'],
      ['p', 'A dropped shoulder seam sits farther down the upper arm than a conventional shoulder seam. This makes the sleeve look broader and changes the overall proportion. Check where the sleeve ends when your arm hangs naturally, and consider whether you prefer a generous sleeve or a cleaner, closer shape.'],
      ['h2', 'Balance the hem and trousers'],
      ['p', 'A longer shirt can work well with straight-leg trousers, while a shorter boxy silhouette may pair with wide-leg denim. Use the mirror from the front and side: a shirt that looks balanced from the front may feel noticeably longer at the back or bunch up around the waist. Try sitting and moving before deciding.'],
      ['h2', 'Consider fabric behaviour'],
      ['p', 'Fabric weight alone does not determine fit. Knit structure, finishing, drape and shrinkage also affect how a garment hangs. Check a brand’s published measurements and care guidance for the specific garment rather than relying on size labels alone.'],
      ['p-html', 'The <a href="/#fit">ASRYO fit guide</a> offers measurement instructions. Our <a href="/shop">Drop 001</a> designs are previews; we will publish final garment measurements after sample approval. Read next: <a href="/journal/style-graphic-t-shirts">How to style graphic T-shirts</a>.'],
    ],
  },
  '/journal/style-graphic-t-shirts': {
    title: 'How to Style Graphic T-Shirts', h1: 'How to style graphic T-shirts',
    description: 'Build balanced streetwear outfits using graphic T-shirts, simple colour palettes, proportions and intentional layers.',
    eyebrow: 'ASRYO / Styling guide',
    blocks: [
      ['p', 'A graphic T-shirt can be the main visual element of an outfit. Rather than matching every colour in the artwork, choose one or two simple elements around it and let the print have room to stand out.'],
      ['h2', 'Choose a visual focal point'],
      ['p', 'A large back graphic creates impact from behind, while a quiet front can work with an open jacket or overshirt. If a print is especially busy, use unprinted trousers and simple shoes. For a small chest emblem, textured denim or a layered outfit can provide contrast without competing for attention.'],
      ['h2', 'Work with a limited palette'],
      ['p', 'White and off-white shirts usually offer a neutral starting point. A red shirt can be balanced with black, charcoal or dark denim. When a graphic combines several colours, repeat at most one accent in a cap or accessory if you want the outfit to feel connected. The colours do not need to match exactly.'],
      ['h2', 'Pay attention to silhouette'],
      ['p', 'An oversized top adds volume through the upper body. Pairing it with straight or tapered trousers produces a different shape from a full wide-leg look. Neither is inherently better; decide whether you want the outfit to feel relaxed, compact or deliberately broad. Keep sleeve and hem lengths in mind when layering.'],
      ['h2', 'Leave room for the artwork'],
      ['p', 'When the artwork is placed across the back, a closed jacket will hide it. Choose a lightweight open layer if the front matters more, or wear the T-shirt on its own when you want the back print to be visible. Accessories can remain understated so the graphic remains the focus.'],
      ['p-html', 'Explore different visual directions in our <a href="/experience">lookbook</a>: the <a href="/cosmic-edition.html">Cosmic Edition</a> concept uses black and blue on white, while <a href="/shadowbound.html">Shadowbound</a> uses violet and blue on black. These are artwork concepts, not finished garments. Read our <a href="/journal/oversized-t-shirt-fit">oversized fit guide</a> for choosing proportions.'],
    ],
  },
  '/contact': {
    title: 'Contact ASRYO', h1: 'Contact ASRYO.',
    description: 'How to reach ASRYO while the first collection is in preview.',
    blocks: [
      ['p-html', 'Questions about ASRYO or Drop 001? Email <a href="mailto:support@asryo.com">support@asryo.com</a>.'],
      ['h2', 'Collection and sizing enquiries'],
      ['p-html', 'Drop 001 is currently a design preview. If you have a question about a particular concept, include its name and a link from the <a href="/shop">collection</a>. For fit questions, tell us what information you need; the <a href="/#fit">fit guide</a> explains how to measure a shirt while final sizes are being confirmed.'],
      ['h2', 'Business and design enquiries'],
      ['p', 'For sourcing, sampling, manufacturing or collaboration enquiries, include your business name, the service you offer and a brief summary of your proposal. This helps us understand your request without unnecessary personal information.'],
      ['h2', 'Launch updates and privacy'],
      ['p-html', 'Register for <a href="/#early-access">early access</a> if you want launch news. This is optional and is not an order or paid reservation. For a privacy or withdrawal question, see the <a href="/privacy">privacy information</a> or contact the same support address.'],
      ['p', 'For help, include the design name or page link. Please never email card details, passwords or OTPs. We have not announced a launch date or guaranteed delivery timeframe.'] ,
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

