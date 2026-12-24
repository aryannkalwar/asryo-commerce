// Title, search and share details for the store application page (public/store.html).
// Used by the Node server and by the Cloudflare backend, so both serve the same head.
const SITE = 'https://asryo.com';
const SHARE_IMAGE = '/assets/signature-gallery-v1/core-logo.webp';
const TITLES = { '/shop': 'The collection', '/oversized-t-shirts': 'Oversized T-shirts', '/hoodies': 'Hoodies', '/tracksuits': 'Tracksuits', '/new-arrivals': 'New arrivals', '/collections': 'Collections', '/size-guide': 'Size guide', '/cart': 'Shopping bag', '/checkout': 'Checkout', '/account': 'Your account', '/my-orders': 'Order history', '/wishlist': 'Wishlist', '/contact': 'Contact ASRYO', '/shipping-policy': 'Shipping & delivery', '/returns': 'Returns & refunds', '/privacy': 'Privacy', '/terms': 'Terms & conditions' };
const PRIVATE = new Set(['/cart', '/checkout', '/account', '/my-orders', '/wishlist']);
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const absolute = image => new URL(image, SITE).href;

// product: the public catalogue entry for /product, or null when there is none to show.
export function renderStorePage(template, path, product = null) {
  const title = 'ASRYO | ' + (product?.name || TITLES[path] || 'Product unavailable');
  const canonical = SITE + path + (product ? '?id=' + encodeURIComponent(product.id) : '');
  const hidden = PRIVATE.has(path) || (path === '/product' && !product);
  const image = absolute(product?.profile.images?.[0] || SHARE_IMAGE);
  let html = template.replace('<title>ASRYO | The collection</title>', () => `<title>${escape(title)}</title>`).replace(`href="${SITE}/shop"`, () => `href="${escape(canonical)}"`);
  if (product?.description) html = html.replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${escape(product.description.slice(0, 300))}">`);
  let head = `<meta property="og:title" content="${escape(title)}"><meta property="og:url" content="${escape(canonical)}"><meta property="og:type" content="${product ? 'product' : 'website'}">`
    + `<meta property="og:image" content="${escape(image)}"><meta name="twitter:card" content="summary_large_image">`;
  if (hidden) head += '<meta name="robots" content="noindex,nofollow">';
  if (product) {
    const schema = { '@context': 'https://schema.org', '@type': 'Product', name: product.name, description: product.description, image: product.profile.images.map(absolute), brand: { '@type': 'Brand', name: 'ASRYO' }, sku: product.variant?.sku || product.id };
    // An offer appears only when the product can really be bought.
    if (product.purchasable) schema.offers = { '@type': 'Offer', priceCurrency: 'INR', price: (product.pricePaise / 100).toFixed(2), url: canonical, availability: product.profile.mode === 'preorder' ? 'https://schema.org/PreOrder' : 'https://schema.org/InStock' };
    head += '<script type="application/ld+json">' + JSON.stringify(schema).replaceAll('<', '\\u003c') + '</script>';
  }
  return html.replace('</head>', () => head + '</head>');
}
