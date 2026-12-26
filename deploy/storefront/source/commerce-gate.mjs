// Sends commerce requests to the backend Worker through a private service binding (COMMERCE).
// Without that binding this does nothing, so the storefront keeps its closed-store behaviour:
// production stays exactly as it is until the binding is added in an approved release.
import { frameHtml } from './store-frame.mjs';
import { renderEarly } from './early-access.mjs';

const STORE_PAGES = new Set(['/shop', '/oversized-t-shirts', '/hoodies', '/tracksuits', '/new-arrivals', '/collections', '/product',
  '/size-guide', '/cart', '/checkout', '/account', '/my-orders', '/wishlist', '/contact']);
const FILES = new Set(['/store.js', '/admin-dashboard', '/admin-dashboard.js', '/operations-admin', '/operations-admin.js',
  '/commerce-admin', '/commerce-admin.js', '/store.css']);

export async function commerce(req, env) {
  if (!env?.COMMERCE) return null;
  const u = new URL(req.url), path = u.pathname.replace(/\/$/, '') || '/';
  // Design votes stay with the storefront's own feedback database.
  if ((path.startsWith('/api/') && path !== '/api/design-vote') || FILES.has(path)) return env.COMMERCE.fetch(req);
  const early = ['GET', 'HEAD'].includes(req.method) ? renderEarly(path) : null;
  if (early) return page(early, req);
  if (!STORE_PAGES.has(path) || !['GET', 'HEAD'].includes(req.method)) return null;
  const source = new URL('/store.html', u.origin);
  source.searchParams.set('path', path);
  if (path === '/product') source.searchParams.set('id', u.searchParams.get('id') || '');
  const store = await env.COMMERCE.fetch(new Request(source));
  if (!store.ok) return null; // Backend trouble: fall back to the page that says the store is closed.
  let html = frameHtml(await store.text(), path);
  if (String(env.STORE_OPEN).toLowerCase() === 'true') html = html.replace(/<div class="announcement"[\s\S]*?<\/div>/, '').replace(' · Design preview · Purchases are not available.', '');
  return page(html, req);
}

function page(html, req) {
  return new Response(req.method === 'HEAD' ? null : html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
    'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'SAMEORIGIN' } });
}
