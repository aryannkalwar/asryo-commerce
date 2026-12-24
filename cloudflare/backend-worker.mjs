// ASRYO commerce backend on Cloudflare.
//
// The ~70 existing routes in server.mjs run unchanged. This file only supplies:
//   1. a database: one SQLite-backed Durable Object holds the whole store, so every
//      order, stock change and refund is serialised through a single transactional
//      database, exactly as the single-process Node server did;
//   2. a thin adapter that presents each Cloudflare Request as the Node
//      IncomingMessage / ServerResponse pair that handle() already expects.
//
// Only /api/* and /healthz reach the Durable Object. The storefront pages are served
// by the storefront Worker, never from here.
import { DurableObject } from 'cloudflare:workers';
import { DoSqliteDatabase } from './do-sqlite.mjs';
import { configure, handle } from '../server.mjs';
import { runDueJobs, wakeOrders } from '../automation.mjs';
import { renderStorePage } from '../store-page.mjs';
import { PAGES } from './admin-assets.mjs';
import { STORE_OBJECT_NAME, toNodeRequest, NodeResponse } from './node-adapter.mjs';

const API = /^\/(api\/|healthz$)/;
const AUTOMATION = env => String(env.AUTOMATION_ENABLED ?? 'true').toLowerCase() !== 'false';
const NOINDEX = { 'X-Robots-Tag': 'noindex, nofollow, noarchive' };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8', ...NOINDEX } });
    if (url.pathname === '/store.html' && url.searchParams.has('path') && request.method === 'GET') return storePage(url, env);
    if (Object.hasOwn(PAGES, url.pathname) && ['GET', 'HEAD'].includes(request.method)) return staticPage(PAGES[url.pathname], request);
    if (!API.test(url.pathname)) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...NOINDEX } });
    const stub = env.STORE.get(env.STORE.idFromName(STORE_OBJECT_NAME));
    const response = await stub.fetch(request);
    // The backend is never meant to be indexed, in preview or production.
    const headers = new Headers(response.headers);
    headers.set('X-Robots-Tag', NOINDEX['X-Robots-Tag']);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
};

export class AsryoStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.db = new DoSqliteDatabase(ctx.storage);
    // Schema creation and additive migrations run before any request is admitted.
    ctx.blockConcurrencyWhile(async () => {
      configure({ db: this.db });
      // Scheduled jobs run from this object's alarm: there is no timer process on Cloudflare.
      if (AUTOMATION(env) && await ctx.storage.getAlarm() === null) await ctx.storage.setAlarm(Date.now() + 60_000);
    });
  }

  async alarm() {
    let next = null;
    try { next = (await runDueJobs(this.db)).nextRunAt; }
    catch (error) { console.error('scheduled_jobs_failed', { type: error?.name || 'Error' }); next = Date.now() + 15 * 60_000; }
    if (next && AUTOMATION(this.env)) await this.ctx.storage.setAlarm(Math.max(next, Date.now() + 30_000));
  }

  async fetch(request) {
    const req = toNodeRequest(request);
    const res = new NodeResponse();
    try {
      await handle(req, res);
      if (!res.writableEnded) await res.done;
    } catch (error) {
      if (!res.headersSent) {
        return Response.json({ error: 'Internal server error' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
      }
    }
    // A new unpaid order or unsent email brings the next job run forward.
    if (request.method !== 'GET' && AUTOMATION(this.env) && wakeOrders(this.db)) {
      const alarm = await this.ctx.storage.getAlarm(), soon = Date.now() + 60_000;
      if (alarm === null || alarm > soon) await this.ctx.storage.setAlarm(soon);
    }
    return res.toResponse(request.method);
  }
}

// The store page with the title, search and share details of the page the storefront is showing.
// Only product pages need the database.
async function storePage(url, env) {
  const path = url.searchParams.get('path'), [type, template] = PAGES['/store.html'];
  let product = null;
  if (path === '/product') {
    const stub = env.STORE.get(env.STORE.idFromName(STORE_OBJECT_NAME));
    const response = await stub.fetch(new Request(new URL('/api/products', url)));
    if (response.ok) product = (await response.json()).products.find(p => p.id === url.searchParams.get('id')) || null;
  }
  return staticPage([type, renderStorePage(template, path, product)], { method: 'GET' });
}

// Private pages and the store script, served from the same bundle as the API they call.
function staticPage([type, body], request) {
  return new Response(request.method === 'HEAD' ? null : body, { headers: {
    'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'", ...NOINDEX } });
}
