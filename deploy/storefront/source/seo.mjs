// SEO-only layer for the pre-launch storefront. All public product facts remain provisional.
import { LOOKS } from './looks.mjs';

const ORIGIN = 'https://asryo.com';
const image = file => ORIGIN + '/assets/' + file.split('?')[0];
const org = { '@id': ORIGIN + '/#organization' };
const website = { '@id': ORIGIN + '/#website' };
const person = {
  '@type': 'Person', '@id': ORIGIN + '/founder#person', name: 'Aryan Jaiswal',
  url: ORIGIN + '/founder', jobTitle: 'Founder of ASRYO', worksFor: org,
  image: image('aryan-jaiswal-founder-v1.jpg'),
  description: 'Aryan Jaiswal is the founder of ASRYO, an independent Indian streetwear brand based in Lucknow, Uttar Pradesh, India.',
  sameAs: ['https://www.linkedin.com/in/aryan-jaiswal-b5255b202/']
};
const designPath = d => '/' + d.id + '.html';

const pages = new Map([
  ['/', { title: 'ASRYO | Indian Streetwear & Oversized T-Shirt Designs', description: 'Explore ASRYO, an independent Indian streetwear label, and the six original oversized T-shirt concepts in Drop 001. Register for early access.', image: image(LOOKS[0].back), type: 'WebPage' }],
  ['/shop', { title: 'Drop 001 | Oversized Graphic T-Shirt Designs | ASRYO', description: 'Explore the six oversized graphic T-shirt concepts in ASRYO Drop 001. Our first collection is in development; orders are not open yet.', image: image(LOOKS[0].back), type: 'CollectionPage' }],
  ['/experience', { title: 'Drop 001 Streetwear Lookbook | ASRYO', description: 'Explore front and back artwork for six original oversized T-shirt concepts in the ASRYO Drop 001 lookbook.', image: image(LOOKS[1].back), type: 'CollectionPage' }],
  ['/about.html', { title: 'About ASRYO | Independent Indian Streetwear Brand', description: 'Discover ASRYO’s design-first approach to Indian streetwear, oversized silhouettes and the sample development behind Drop 001.', image: image(LOOKS[2].back), type: 'AboutPage' }],
  ['/design-archive.html', { title: 'ASRYO Design Archive | Streetwear Concepts', description: 'Explore ASRYO’s design archive of oversized T-shirt artwork and future apparel concepts. These are design studies, not items available to order.', image: image(LOOKS[0].back), type: 'CollectionPage' }],
  ['/founder', { title: 'Aryan Jaiswal | Founder of ASRYO', description: 'Meet Aryan Jaiswal, founder of ASRYO, an Indian streetwear brand based in Lucknow. Explore his work in brand direction, apparel sourcing and product development.', image: image('aryan-jaiswal-founder-v1.jpg'), type: 'ProfilePage' }],
  ['/contact', { title:'Contact ASRYO | Collection and Business Enquiries', description:'Contact ASRYO for Drop 001 design, fit, launch and business enquiries. Learn how to reach support and register for optional early access.', image:image('asryo-black-monogram.webp'), type:'ContactPage' }],
  ['/vote', { title:'Vote for Your Favourite Streetwear Design | ASRYO', description:'Compare ASRYO graphic T-shirt design concepts and share your preference before Drop 001 is released. Voting is not a purchase or reservation.', image:image(LOOKS[3].back), type:'WebPage' }],
  ['/journal', { title:'ASRYO Journal | Streetwear Fit and Styling Guides', description:'Explore practical ASRYO guides to oversized T-shirt measurements, graphic streetwear styling, colours and balanced silhouettes.', image:image(LOOKS[0].back), type:'CollectionPage' }],
  ['/journal/oversized-t-shirt-fit', { title:'How to Choose an Oversized T-Shirt Fit | ASRYO', description:'Learn to measure a favourite T-shirt, understand dropped shoulders and choose a balanced oversized fit before buying streetwear.', image:image(LOOKS[2].back), type:'Article' }],
  ['/journal/style-graphic-t-shirts', { title:'How to Style Graphic T-Shirts | ASRYO Journal', description:'Build balanced streetwear outfits using graphic T-shirts, simple colour palettes, proportions and intentional layers.', image:image(LOOKS[4].back), type:'Article' }],
  ...LOOKS.map(d => [designPath(d), { title: d.name + ' Oversized Graphic T-Shirt Concept | ASRYO', description: d.id === 'horizon-edition' ? 'Explore Horizon Edition, a white oversized T-shirt concept with blue and yellow mountain artwork across the sleeves. Preview only; not yet for sale.' : d.line + ' Explore the ' + d.colour.toLowerCase() + ' oversized T-shirt design by ASRYO. Concept preview; not yet for sale.', image: image(d.back), type: 'WebPage', design: d }])
]);

// These are canonical public destinations established by the current storefront.
export const sitemapPaths = Object.freeze([...pages.keys()]);
// Dates belong only to pages whose substantive content changed in this release.
const contentUpdated = { '/': '2026-12-31', '/founder': '2026-12-31' };
const sitemap = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + sitemapPaths.map(p => '<url><loc>' + ORIGIN + p + '</loc>' + (contentUpdated[p] ? '<lastmod>' + contentUpdated[p] + '</lastmod>' : '') + '</url>').join('') + '</urlset>';
export function sitemapResponse(req) {
  return new Response(req.method === 'HEAD' ? null : sitemap, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-content-type-options':'nosniff' } });
}
const escape = s => s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function meta(head, attribute, key, value) {
  const tag = '<meta ' + attribute + '="' + key + '" content="' + escape(value) + '">';
  const re = new RegExp('<meta\\b(?=[^>]*\\b' + attribute + '=["\\\']' + key + '["\\\'])[^>]*>', 'gi');
  let matched = false;
  const next = head.replace(re, () => { if (matched) return ''; matched = true; return tag; });
  return matched ? next : next + tag;
}
function schema(path, p) {
  const base = { '@type': p.type, '@id': ORIGIN + path + '#webpage', url: ORIGIN + path, name: p.title, description: p.description, isPartOf: website, publisher: org };
  if (p.design) base.mainEntity = { '@type': 'CreativeWork', name: p.design.name + ' T-shirt design concept', creator: org, description: p.design.story, image: [image(p.design.back), image(p.design.front)] };
  if (path === '/shop' || path === '/experience') base.mainEntity = { '@type': 'ItemList', itemListElement: LOOKS.map((d,i) => ({ '@type': 'ListItem', position: i+1, name: d.name, url: ORIGIN + designPath(d) })) };
  if (path === '/journal') base.mainEntity = { '@type':'ItemList', itemListElement:['/journal/oversized-t-shirt-fit','/journal/style-graphic-t-shirts'].map((url,i)=>({'@type':'ListItem',position:i+1,url:ORIGIN+url,name:pages.get(url).title})) };
  if (p.type === 'Article') Object.assign(base, {headline:p.title, author:org, mainEntityOfPage:ORIGIN+path, image:p.image});
  if (path === '/founder') {
    base.mainEntity = person;
    base.about = { '@id': person['@id'] };
    base.publisher = { '@type': 'Organization', ...org, name: 'ASRYO', url: ORIGIN + '/', founder: { '@id': person['@id'] } };
  }
  if (path === '/') return { '@context': 'https://schema.org', '@graph': [
    { '@type':'Organization', ...org, name:'ASRYO', url:ORIGIN+'/', logo:image('asryo-black-monogram.webp'), sameAs:['https://www.linkedin.com/company/asryo/'], founder:{'@id':ORIGIN+'/founder#person'} },
    { '@type':'WebSite', ...website, name:'ASRYO', url:ORIGIN+'/', publisher:org }, person, base ] };
  return { '@context': 'https://schema.org', ...base };
}
// Only transforms the head of known pages. Do not rewrite body, scripts, APIs or assets.
// No Offer/price, rating, availability or Merchant Center eligibility is asserted for previews.
export function optimiseHead(html, path) {
  const p = pages.get(path);
  if (!p) return html;
  return html.replace(/(<head(?:\s[^>]*)?>)([\s\S]*?)(<\/head>)/i, (_all, open, original, close) => {
    let head = original.replace(/<title>[\s\S]*?<\/title>/i, '<title>' + escape(p.title) + '</title>');
    for (const [attr,key,value] of [
      ['name','description',p.description], ['property','og:title',p.title], ['property','og:description',p.description], ['property','og:image',p.image], ['property','og:url',ORIGIN+path], ['property','og:type','website'], ['name','twitter:card','summary_large_image'], ['name','twitter:title',p.title], ['name','twitter:description',p.description], ['name','twitter:image',p.image]
    ]) head = meta(head,attr,key,value);
    if (!/<link\b[^>]*rel=["'](?:shortcut )?icon["']/i.test(head)) head += '<link rel="icon" href="/assets/asryo-black-monogram.webp">';
    if (path === '/design-archive.html') head = meta(head, 'name', 'robots', 'index, follow, max-image-preview:large');
    if (path === '/') head = head.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/gi,'');
    head += '<script type="application/ld+json">' + JSON.stringify(schema(path,p)).replace(/</g,'\\u003c') + '</script>';
    return open + head + close;
  });
}

