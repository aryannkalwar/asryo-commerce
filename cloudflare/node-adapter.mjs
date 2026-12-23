// Presents a Cloudflare Request as the Node IncomingMessage / ServerResponse pair that
// server.mjs's handle() expects. Kept apart from the Worker's main module, which may
// export only handlers.
import { Writable } from 'node:stream';
import { Buffer } from 'node:buffer';

export const STORE_OBJECT_NAME = 'asryo-store';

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
