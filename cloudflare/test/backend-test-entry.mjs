// TEST-ONLY entry, bundled only by `build-backend-worker.mjs --test` for local Miniflare runs.
// It adds /__test/* hooks so the shared scenario can seed fixtures and inspect rows, as the
// Node test does with a direct SQLite handle. It is never uploaded to Cloudflare.
import worker, { AsryoStore } from '../backend-worker.mjs';
import { STORE_OBJECT_NAME } from '../node-adapter.mjs';
import { saveListing } from '../../commerce.mjs';
import { importPackage, manifest } from '../../migration.mjs';

export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname.startsWith('/__test/')) return env.STORE.get(env.STORE.idFromName(STORE_OBJECT_NAME)).fetch(request);
    return worker.fetch(request, env, ctx);
  },
};

export class TestAsryoStore extends AsryoStore {
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === '/__test/sql') {
      const { query, params = [], mode } = await request.json();
      const statement = this.db.prepare(query);
      const value = mode === 'run' ? statement.run(...params) : mode === 'all' ? statement.all(...params) : statement.get(...params);
      return Response.json({ value: value ?? null });
    }
    if (pathname === '/__test/listing') {
      const { id, profile } = await request.json();
      return Response.json({ value: saveListing(this.db, id, profile) ?? null });
    }
    if (pathname === '/__test/alarm') { const before = await this.ctx.storage.getAlarm(); await this.alarm(); return Response.json({ value: { before, after: await this.ctx.storage.getAlarm() } }); }
    if (pathname === '/__test/manifest') return Response.json({ value: manifest(this.db) });
    if (pathname === '/__test/import') {
      const { pkg, options } = await request.json();
      try { return Response.json({ value: importPackage(this.db, pkg, options) }); }
      catch (error) { return Response.json({ error: error.message, details: { ...error } }, { status: 409 }); }
    }
    return super.fetch(request);
  }
}
