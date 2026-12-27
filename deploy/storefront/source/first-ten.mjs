// Design archive: the first ten T-shirts, shown with their redrawn artwork (artwork/first-ten.mjs).
const card = /(<article class="design-card drop-card" id="drop-([a-z-]+)">)<div class="two-shots">.*?<\/a><\/div>/gs;
// Every studio design that is not on the homepage is still listed here.
const STUDIO = [['celestial-001', 'front'], ['shadows-002', 'front'], ['bloom-003', 'front'], ['vertex-004', 'front'], ['flux-005', 'front'], ['horizon-006', 'front'], ['chaos-007', 'front'], ['eclipse-008', 'front'], ['serene-009', 'front'], ['origins-010', 'front'], ['core-logo-additional-01', 'front'], ['origin-additional-02', 'back'], ['divine-additional-03', 'front'], ['perspective-additional-04', 'back'], ['motion-additional-05', 'front'], ['identity-additional-06', 'front'], ['fragile-additional-07', 'back'], ['balance-additional-08', 'front'], ['chaos-additional-09', 'front'], ['eclipse-additional-10', 'back']];
const title = slug => { const [, name, number] = slug.match(/^([a-z-]+?)(?:-additional)?-(\d+)$/); return name.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ') + ' ' + number; };
const studio = `<section class="archive-section" id="studio"><div class="section-top"><div><h2>Studio designs.</h2><p class="section-deck">Twenty ideas, each with a front and a back.</p></div></div><div class="studio-grid">${STUDIO.map(([slug, side]) => `<a href="/design-archive/${slug}"><img loading="lazy" decoding="async" width="1122" height="1402" src="/assets/design-hd/${slug}-${side}.webp" alt="${title(slug)} T-shirt concept, ${side}"><span>${title(slug)}</span></a>`).join('')}</div></section>`;
const STUDIO_STYLE = '<style>.studio-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:28px 14px}.studio-grid a{color:inherit;text-decoration:none;font-weight:600;font-size:15px}.studio-grid a:hover span{text-decoration:underline;text-underline-offset:5px}.studio-grid img{display:block;width:100%;height:auto;margin-bottom:9px}@media(max-width:760px){.studio-grid{grid-template-columns:1fr 1fr}}</style>';

export function redrawFirstTen(html) {
  if ((html.match(card) ?? []).length !== 10) return html;
  return html
    .replace(card, (_, open, id) => `${open}<a href="/assets/asryo-ten-${id}.webp" target="_blank" rel="noopener" aria-label="${id.replaceAll('-', ' ')}, large view"><img loading="lazy" decoding="async" width="1122" height="1402" style="display:block;width:100%;height:auto" src="/assets/asryo-ten-${id}.webp" alt="${id.replaceAll('-', ' ')} T-shirt concept"></a>`)
    .replace('Front and back views of the first ten ASRYO oversized T-shirt directions.', 'The first ten ASRYO ideas, redrawn with new artwork.')
    .replace('<span class="count-badge">10 FRONT &amp; BACK DESIGNS</span>', '')
    .replace(/DROP 001 \/ (\d\d) OF 10/g, (_, n) => `Early design ${+n} of 10`).replace('ORIGIN EDITION / DROP 001', 'Early designs')
    .replace('10-piece Drop 001', 'First ten').replace('<a href="#drop-001">', '<a href="#studio">Studio designs</a><a href="#drop-001">')
    .replace('<section class="archive-section" id="drop-001">', studio + '<section class="archive-section" id="drop-001">').replace('</head>', STUDIO_STYLE + '</head>');
}
