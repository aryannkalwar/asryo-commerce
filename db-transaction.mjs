// One transaction helper for every storage backend.
// Node (node:sqlite DatabaseSync): BEGIN IMMEDIATE / COMMIT / ROLLBACK, exactly as before.
// Cloudflare Durable Object SQLite (see cloudflare/do-sqlite.mjs): the adapter exposes
// transactionSync(), because BEGIN/COMMIT statements are not allowed there.
// fn must be synchronous; every call site keeps network requests outside the transaction.
export function runTransaction(db, fn) {
  if (typeof db.transactionSync === 'function') return db.transactionSync(fn);
  db.exec('BEGIN IMMEDIATE');
  try { const value = fn(); db.exec('COMMIT'); return value; }
  catch (error) { db.exec('ROLLBACK'); throw error; }
}
