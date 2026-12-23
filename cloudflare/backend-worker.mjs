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
import { Writable } from 'node:stream';
import { Buffer } from 'node:buffer';
import { DoSqliteDatabase } from './do-sqlite.mjs';
import { configure, handle } from '../server.mjs';

export const STORE_OBJECT_NAME = 'asryo-store';
const API = /^\/(api\/|healthz$)/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!API.test(url.pathname)) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow' } });
    const stub = env.STORE.get(env.STORE.idFromName(STORE_OBJECT_NAME));
    return stub.fetch(request);
  },
};

export class AsryoStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.db = new DoSqliteDatabase(ctx.storage);
    // Schema creation and additive migrations run before any request is admitted.
    ctx.blockConcurrencyWhile(async () => { configure({ db: this.db }); });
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
    return res.toResponse(request.method);
  }
}

export function toNodeRequest(request) {
  const url = new URL(request.url);
  const headers = {};
  for (const [name, value] of request.headers) headers[name.toLowerCase()] = value;
  // The Node server derives its own origin from these when APP_ORIGIN is unset.
  headers['x-forwarded-proto'] ??= url.protocol.replace(':', '');
  headers['x-forwarded-host'] ??= url.host;
  const body = request.body;
  return {
    method: request.method,
    url: url.pathname + url.search,
    headers,
    socket: { remoteAddress: request.headers.get('cf-connecting-ip') || 'unknown' },
    async *[Symbol.asyncIterator]() {
      if (!body) return;
      for await (const chunk of body) yield Buffer.from(chunk);
    },
  };
}

export class NodeResponse extends Writable {
  constructor() {
    super();
    this.statusCode = 200;
    this.headersSent = false;
    this.headerMap = new Map();
    this.chunks = [];
    this.done = new Promise(resolve => { this.once('finish', resolve); this.once('close', resolve); });
  }
  setHeader(name, value) { this.headerMap.set(String(name).toLowerCase(), value); return this; }
  getHeader(name) { return this.headerMap.get(String(name).toLowerCase()); }
  hasHeader(name) { return this.headerMap.has(String(name).toLowerCase()); }
  removeHeader(name) { this.headerMap.delete(String(name).toLowerCase()); }
  writeHead(status, headers) {
    this.statusCode = status;
    if (headers) for (const [name, value] of Object.entries(headers)) this.setHeader(name, value);
    return this;
  }
  _write(chunk, encoding, callback) {
    this.headersSent = true;
    this.chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
    callback();
  }
  end(chunk, encoding, callback) {
    this.headersSent = true;
    return super.end(chunk, encoding, callback);
  }
  toResponse(method) {
    const headers = new Headers();
    for (const [name, value] of this.headerMap) {
      for (const item of Array.isArray(value) ? value : [value]) headers.append(name, String(item));
    }
    const status = this.statusCode;
    const empty = method === 'HEAD' || status === 204 || status === 304;
    return new Response(empty ? null : Buffer.concat(this.chunks), { status, headers });
  }
}
