// ASRYO release layer for the live Cloudflare Worker (asryo-public-storefront).
// It wraps the v53 entry chain (signature-gallery-entry.mjs) without changing any of its modules.
// Homepage (GET / on asryo.com, HTML):
//   1. Section labels (.eyebrow) on the light sections reach 4.5:1 contrast.
//   2. The six "View full image" links get distinct accessible names.
//   3. The "Find your expression" grid (#collection), which repeats the six campaign designs
//      already in the hero selector, is removed; links to #collection go to the Signature Six.
// Customer-information pages (/contact, /shipping-policy, /returns, /privacy, /terms):
//   served in the homepage style with the approved wording unchanged (policy-pages.mjs).
// Store pages (/shop, /product, /cart, /checkout, /account, …): homepage header, footer and
//   typography around the unchanged store application (store-frame.mjs).
// Everything else passes through untouched, and any homepage whose markup no longer matches a
// step is served without that step (fail open).
import base from './signature-gallery-entry.mjs';
import { renderPolicy } from './policy-pages.mjs';
import { STORE_PATHS, frameStoreHtml } from './store-frame.mjs';

export const RELEASE_ID = 'cf-integration-20261224d';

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
  out = removeRepeatedGrid(out);
  return out;
}

// Removes <section ... id="collection" ...>…</section> only when it contains no nested section.
export function removeRepeatedGrid(html) {
  const start = html.search(/<section\b[^>]*\bid="collection"[^>]*>/);
  if (start < 0) return html;
  const end = html.indexOf('</section>', start);
  if (end < 0 || html.slice(start + 8, end).includes('<section')) return html;
  if (!html.includes('id="edits"')) return html;
  return (html.slice(0, start) + html.slice(end + 10)).replace(/href="#collection"/g, 'href="#edits"');
}

export function makeHandler(inner) {
  return {
    async fetch(req, env, ctx) {
      const u = new URL(req.url);
      if (u.hostname === 'asryo.com' && ['GET', 'HEAD'].includes(req.method)) {
        const page = renderPolicy(u.pathname.replace(/\/$/, '') || '/');
        if (page) return new Response(req.method === 'HEAD' ? null : page, { headers: {
          'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache, must-revalidate',
          'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'SAMEORIGIN' } });
      }
      const path = u.pathname.replace(/\/$/, '') || '/';
      // Store pages are static files in the assets binding. Production serves them directly
      // unless the release lists them in assets.run_worker_first (see docs/cloudflare-release.md);
      // when the Worker does run for them, fetch the file from the binding and frame it.
      if (u.hostname === 'asryo.com' && req.method === 'GET' && STORE_PATHS.has(path) && env?.ASRYO_HD_ASSETS) {
        const asset = await env.ASRYO_HD_ASSETS.fetch(req);
        if (asset.ok && asset.headers.get('content-type')?.includes('text/html')) {
          const headers = new Headers(asset.headers);
          for (const k of ['content-length', 'content-encoding', 'etag', 'last-modified']) headers.delete(k);
          return new Response(frameStoreHtml(await asset.text()), { status: asset.status, statusText: asset.statusText, headers });
        }
      }
      const res = await inner.fetch(req, env, ctx);
      const transform = path === '/' ? transformHome : STORE_PATHS.has(path) ? frameStoreHtml : null;
      if (u.hostname !== 'asryo.com' || !transform || req.method !== 'GET' || !res.ok
        || !res.headers.get('content-type')?.includes('text/html')) return res;
      const text = await res.text();
      const headers = new Headers(res.headers);
      for (const k of ['content-length', 'content-encoding', 'etag', 'last-modified']) headers.delete(k);
      return new Response(transform(text), { status: res.status, statusText: res.statusText, headers });
    },
  };
}

export default makeHandler(base);
