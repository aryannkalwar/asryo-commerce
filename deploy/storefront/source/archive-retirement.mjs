// Owner-requested removal of the public design archive. The six featured Drop 001
// designs use separate routes and assets and are deliberately outside these rules.
const PAGE = /^\/(?:design-archive(?:\.html)?|originals)(?:\/|$)|^\/(?:raven-collection|beyond-ordinary)\.html$/;
const ASSET = /^\/assets\/(?:design-hd\/|asryo-design-|asryo-(?:archive-|ten-|rail-|raven(?:-lace)?-hoodie-concept\.webp$|(?:essential|minimal|vision|ascend|midnight|rebel|static|eclipse|after-hours|origin-limited)-(?:front|back)\.webp$))/;
const BUNDLE = /^\/asryo-(?:origin|experience[^/]*)(?:\.js|\.css)$/;

export function retiredArchivePath(path) {
  try { path = decodeURIComponent(path); } catch { return false; }
  return PAGE.test(path) || ASSET.test(path) || BUNDLE.test(path);
}

// Run before the existing product email gate so removed routes cannot ask for
// verification or expose a stale archive after verification.
export function withArchiveRetirement(inner) {
  return { ...inner, async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (['asryo.com', 'www.asryo.com'].includes(u.hostname) && retiredArchivePath(u.pathname.replace(/\/+$/, ''))) return archiveGone(req);
    return inner.fetch(req, env, ctx);
  } };
}

export function removeArchiveLinks(html) {
  return html.replace(/<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>[\s\S]*?<\/a>/gi, (tag, href) => {
    try {
      const url = new URL(href, 'https://asryo.com');
      return url.hostname === 'asryo.com' && retiredArchivePath(url.pathname) ? '' : tag;
    } catch { return tag; }
  });
}

export function archiveGone(req) {
  const asset = new URL(req.url).pathname.startsWith('/assets/') || BUNDLE.test(new URL(req.url).pathname);
  const body = asset ? '' : '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>Design archive removed | ASRYO</title><style>body{margin:0;background:#f7f7f5;color:#111;font:17px/1.6 Arial,sans-serif}main{max-width:680px;margin:12vh auto;padding:24px}h1{font-size:clamp(32px,7vw,56px);line-height:1.1}a{color:inherit;display:inline-flex;align-items:center;min-height:48px}</style></head><body><main><a href="/">ASRYO</a><h1>The design archive has been removed.</h1><p><a href="/shop">Explore the current collection</a></p></main></body></html>';
  return new Response(req.method === 'HEAD' ? null : body, { status: 410, headers: {
    'content-type': asset ? 'text/plain; charset=utf-8' : 'text/html; charset=utf-8',
    'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow',
    'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN',
    'referrer-policy': 'strict-origin-when-cross-origin', 'x-asryo-release': 'archive-removed-20261231'
  } });
}
