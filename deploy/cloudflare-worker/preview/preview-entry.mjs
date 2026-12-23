// PREVIEW ONLY. Never deploy this module to asryo-public-storefront.
// Runs the release candidate on a workers.dev address:
//  - presents each request to the release chain as https://asryo.com/... (every v53 layer
//    only acts when the hostname is asryo.com);
//  - FEEDBACK is bound to a separate preview D1 database by the upload metadata, so votes
//    never reach production data;
//  - static files that live in the production assets binding (not copied to the preview)
//    are fetched read-only from https://asryo.com when the code answers 404;
//  - every response is marked noindex and carries the build id;
//  - /__qa/check serves the browser QA page, /__qa/links a server-side link crawl.
import release, { RELEASE_ID } from './release-entry.mjs';
import { QA_PAGE } from './qa-page.mjs';

const LIVE = 'https://asryo.com';

async function inner(req, env, ctx) {
  const u = new URL(req.url);
  const target = new URL(u.pathname + u.search, LIVE);
  // The vote form only accepts same-origin posts. Present the preview's own origin as
  // asryo.com so the write path runs end to end; it can only reach the preview D1 binding.
  const headers = new Headers(req.headers);
  if (headers.get('origin') === u.origin) headers.set('origin', LIVE);
  const ref = headers.get('referer');
  if (ref && ref.startsWith(u.origin + '/')) headers.set('referer', LIVE + ref.slice(u.origin.length));
  const init = { method: req.method, headers, redirect: 'manual' };
  if (!['GET', 'HEAD'].includes(req.method)) init.body = await req.arrayBuffer();
  // The preview has no copy of the production assets binding; stand in with read-only
  // fetches of the same static files from asryo.com, so asset-backed pages behave as live.
  const assets = { fetch: r => fetch(new URL(new URL(r.url).pathname + new URL(r.url).search, LIVE), { method: 'GET', redirect: 'follow' }) };
  const res = await release.fetch(new Request(target, init), { ...env, ASRYO_HD_ASSETS: env?.ASRYO_HD_ASSETS ?? assets }, ctx);
  if (res.status === 404 && ['GET', 'HEAD'].includes(req.method)) {
    const live = await fetch(target, { method: req.method, redirect: 'manual' });
    if (live.ok) {
      const h = new Headers(live.headers);
      h.set('X-Preview-Source', 'live-static');
      return new Response(live.body, { status: live.status, headers: h });
    }
  }
  return res;
}

function mark(res, host) {
  const h = new Headers(res.headers);
  const loc = h.get('location');
  if (loc) h.set('location', loc.replace(/^https:\/\/(www\.)?asryo\.com/, 'https://' + host));
  const cookies = res.headers.getSetCookie?.() ?? [];
  if (cookies.length) {
    h.delete('set-cookie');
    for (const c of cookies) h.append('set-cookie', c.replace(/;\s*domain=[^;]*/i, ''));
  }
  h.set('X-Robots-Tag', 'noindex, nofollow');
  h.set('X-ASRYO-Preview', RELEASE_ID);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

async function crawl(req, env, ctx) {
  const u = new URL(req.url);
  const seeds = ['/', '/contact', '/shipping-policy', '/returns', '/vote', '/wishlist', '/experience', '/about.html', '/policies.html', '/design-archive.html'];
  const seen = new Map();
  const queue = seeds.map(p => [p, 'seed']);
  while (queue.length && seen.size < 160) {
    const [path, from] = queue.shift();
    if (seen.has(path)) continue;
    let status, type = '';
    try {
      const r = await inner(new Request(new URL(path, u.origin), { method: 'GET' }), env, ctx);
      status = r.status; type = r.headers.get('content-type') || '';
      if (type.includes('text/html') && seeds.includes(path)) {
        const html = await r.text();
        for (const m of html.matchAll(/href="(\/[^"#?]*)/g)) if (!seen.has(m[1])) queue.push([m[1], path]);
      } else await r.body?.cancel();
    } catch (e) { status = 'ERR ' + e.message; }
    seen.set(path, { status, type: type.split(';')[0], from });
  }
  const rows = [...seen].map(([path, v]) => ({ path, ...v }));
  return Response.json({ release: RELEASE_ID, checked: rows.length, broken: rows.filter(r => r.status !== 200), rows });
}

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (u.pathname === '/__qa/check') return new Response(QA_PAGE, { headers: { 'content-type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex', 'cache-control': 'no-store' } });
    if (u.pathname === '/__qa/links') return mark(await crawl(req, env, ctx), u.hostname);
    if (u.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain' } });
    return mark(await inner(req, env, ctx), u.hostname);
  },
};
