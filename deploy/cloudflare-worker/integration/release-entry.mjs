// ASRYO release layer for the live Cloudflare Worker (asryo-public-storefront).
// It wraps the v53 entry chain (signature-gallery-entry.mjs) without changing any of its modules,
// and applies only the accessibility fixes verified on staging:
//   1. Section labels (.eyebrow) on the light homepage sections reach 4.5:1 contrast.
//   2. The six "View full image" links get distinct accessible names.
// Everything else passes through untouched: other paths, other methods, other hosts,
// non-HTML responses, and any homepage whose markup no longer matches (fail open).
import base from './signature-gallery-entry.mjs';

export const RELEASE_ID = 'cf-integration-20261224';

const NAMES = {
  'core-logo': 'Core Logo', motion: 'Motion', balance: 'Balance',
  bloom: 'Bloom', horizon: 'Horizon', shadows: 'Shadows',
};

// #735f41 on #f7f6f3 = 5.65:1 (was #8c7555, 4.06:1). Scoped to the sections Lighthouse flagged,
// so the dark hero and motion labels keep their own colours.
const STYLE = '<style id="asryo-release-a11y">'
  + '#collection .eyebrow,#journal .eyebrow,#story .eyebrow,#fit .eyebrow,#main>section.shell .eyebrow{color:#735f41}'
  + '.six-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}'
  + '</style>';

export function transformHome(html) {
  if (!html.includes('</head>') || html.includes('id="asryo-release-a11y"')) return html;
  let out = html.replace('</head>', STYLE + '</head>');
  out = out.replace(
    /(<a href="\/assets\/signature-gallery-v1\/([a-z-]+)\.webp">)View full image ↗(<\/a>)/g,
    (m, open, key, close) => Object.hasOwn(NAMES, key)
      ? `${open}View full image<span class="six-sr"> of ${NAMES[key]}</span> ↗${close}`
      : m,
  );
  return out;
}

export function makeHandler(inner) {
  return {
    async fetch(req, env, ctx) {
      const u = new URL(req.url);
      const res = await inner.fetch(req, env, ctx);
      if (u.hostname !== 'asryo.com' || u.pathname !== '/' || req.method !== 'GET' || !res.ok
        || !res.headers.get('content-type')?.includes('text/html')) return res;
      const text = await res.text();
      const headers = new Headers(res.headers);
      for (const k of ['content-length', 'content-encoding', 'etag', 'last-modified']) headers.delete(k);
      return new Response(transformHome(text), { status: res.status, statusText: res.statusText, headers });
    },
  };
}

export default makeHandler(base);
