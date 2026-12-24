// DatabaseSync-compatible facade over Cloudflare Durable Object SQLite (ctx.storage.sql).
// Lets the existing commerce modules (written for node:sqlite) run unchanged inside a Durable Object.
//
//   prepare(sql).get(...params) -> first row or undefined
//   prepare(sql).all(...params) -> array of rows
//   prepare(sql).run(...params) -> { changes }
//   exec(sql)                   -> runs one or more statements without parameters
//   transactionSync(fn)         -> used by runTransaction() in ../db-transaction.mjs
//
// Durable Objects refuse BEGIN/COMMIT/ROLLBACK/SAVEPOINT statements; every transaction must go
// through transactionSync. Journal-mode PRAGMAs are managed by the platform and are skipped.
const FORBIDDEN = /^\s*(BEGIN|COMMIT|ROLLBACK|END|SAVEPOINT|RELEASE)\b/i;
const SKIPPED_PRAGMA = /^\s*PRAGMA\s+(journal_mode|synchronous|busy_timeout|wal_autocheckpoint)\b/i;

function bind(params) {
  return params.map(value => {
    if (value === undefined) throw new TypeError('SQLite parameters cannot be undefined.');
    if (typeof value === 'boolean') throw new TypeError('SQLite parameters cannot be booleans; use 0 or 1.');
    if (typeof value === 'bigint') {
      if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) throw new RangeError('Integer out of range.');
      return Number(value);
    }
    return value;
  });
}

// Splits on semicolons that end statements, ignoring those inside quotes and comments.
export function splitStatements(text) {
  const out = []; let current = ''; let quote = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i], next = text[i + 1];
    if (quote) {
      current += c;
      if (c === quote) { if (next === quote) { current += next; i++; } else quote = null; }
      continue;
    }
    if (c === '-' && next === '-') { const end = text.indexOf('\n', i); i = end < 0 ? text.length : end; current += '\n'; continue; }
    if (c === '/' && next === '*') { const end = text.indexOf('*/', i + 2); i = end < 0 ? text.length : end + 1; continue; }
    if (c === "'" || c === '"' || c === '`') { quote = c; current += c; continue; }
    if (c === ';') { if (current.trim()) out.push(current.trim()); current = ''; continue; }
    current += c;
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

export class DoSqliteDatabase {
  constructor(storage) {
    if (!storage?.sql || typeof storage.transactionSync !== 'function') throw new TypeError('A Durable Object storage with SQLite is required.');
    this.storage = storage;
    this.sql = storage.sql;
  }
  exec(text) {
    for (const statement of splitStatements(text)) {
      if (FORBIDDEN.test(statement)) throw new Error('Use runTransaction() instead of explicit transaction statements.');
      if (SKIPPED_PRAGMA.test(statement)) continue;
      this.sql.exec(statement).toArray();
    }
  }
  prepare(text) {
    if (FORBIDDEN.test(text)) throw new Error('Use runTransaction() instead of explicit transaction statements.');
    const sql = this.sql;
    return {
      get: (...params) => { const rows = sql.exec(text, ...bind(params)).toArray(); return rows.length ? { ...rows[0] } : undefined; },
      all: (...params) => sql.exec(text, ...bind(params)).toArray().map(row => ({ ...row })),
      run: (...params) => { sql.exec(text, ...bind(params)).toArray(); return { changes: sql.exec('SELECT changes() AS n').one().n }; /* rowsWritten also counts index rows */ },
    };
  }
  transactionSync(fn) { return this.storage.transactionSync(fn); }
  close() {}
}
