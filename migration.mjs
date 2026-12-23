// Railway (Node SQLite) → Cloudflare (Durable Object SQLite) data migration.
//
// Works on any database handle with prepare().get/all/run (node:sqlite DatabaseSync or
// cloudflare/do-sqlite.mjs). The source is only ever read. The import replaces the target's
// contents inside one transaction and verifies the result before committing; any mismatch
// rolls everything back, leaving the target exactly as it was.
import { createHash } from 'node:crypto';
import { runTransaction } from './db-transaction.mjs';

const SYSTEM = /^(sqlite_|_cf_)/;
const PACKAGE_FORMAT = 'asryo-migration/1';

const quote = name => `"${String(name).replace(/"/g, '""')}"`;

function bytesOf(value) {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  return null;
}
function encodeValue(value) {
  const bytes = bytesOf(value);
  if (bytes) return { $b64: Buffer.from(bytes).toString('base64') };
  if (typeof value === 'bigint') return { $int: value.toString() };
  return value;
}
function decodeValue(value) {
  if (value && typeof value === 'object') {
    if ('$b64' in value) return new Uint8Array(Buffer.from(value.$b64, 'base64'));
    if ('$int' in value) return BigInt(value.$int);
  }
  return value;
}

export function listTables(db) {
  const names = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(r => r.name).filter(n => !SYSTEM.test(n));
  const info = new Map();
  for (const name of names) {
    const columns = db.prepare(`PRAGMA table_info(${quote(name)})`).all();
    const parents = db.prepare(`PRAGMA foreign_key_list(${quote(name)})`).all().map(r => r.table).filter(t => t !== name);
    info.set(name, {
      name,
      columns: columns.map(c => c.name),
      types: Object.fromEntries(columns.map(c => [c.name, String(c.type || '').toUpperCase()])),
      key: columns.filter(c => c.pk > 0).sort((a, b) => a.pk - b.pk).map(c => c.name),
      parents: [...new Set(parents)],
    });
  }
  // Parents before children, so foreign keys hold at every insert.
  const ordered = [], seen = new Set(), visiting = new Set();
  const visit = name => {
    if (seen.has(name) || !info.has(name)) return;
    if (visiting.has(name)) throw Error(`Foreign-key cycle at ${name}`);
    visiting.add(name);
    for (const parent of info.get(name).parents) visit(parent);
    visiting.delete(name); seen.add(name); ordered.push(info.get(name));
  };
  for (const name of names) visit(name);
  return ordered;
}

function orderClause(table) {
  const cols = table.key.length ? table.key : table.columns;
  return ' ORDER BY ' + cols.map(quote).join(',');
}

// Row counts, a content hash and the sum of every numeric column per table. The sums cover
// money and stock (order totals, payments, refunds, expenses, quantities) so balances are
// reconciled as well as rows.
export function manifest(db, { tables } = {}) {
  const result = {};
  for (const table of listTables(db)) {
    if (tables && !tables.includes(table.name)) continue;
    const columns = [...table.columns].sort();
    const rows = db.prepare(`SELECT ${columns.map(quote).join(',')} FROM ${quote(table.name)}${orderClause(table)}`).all();
    const hash = createHash('sha256');
    const sums = {};
    for (const row of rows) {
      hash.update(JSON.stringify(columns.map(c => encodeValue(row[c]))) + '\n');
      for (const c of columns) {
        const v = row[c];
        if (typeof v === 'number' || typeof v === 'bigint') sums[c] = (sums[c] ?? 0n) + BigInt(Math.trunc(Number(v)));
      }
    }
    result[table.name] = { rows: rows.length, sha256: hash.digest('hex'), sums: Object.fromEntries(Object.entries(sums).map(([k, v]) => [k, v.toString()])) };
  }
  return result;
}

export function exportPackage(db, { source = 'railway' } = {}) {
  const tables = listTables(db).map(table => ({
    name: table.name,
    columns: table.columns,
    rows: db.prepare(`SELECT ${table.columns.map(quote).join(',')} FROM ${quote(table.name)}${orderClause(table)}`).all()
      .map(row => table.columns.map(c => encodeValue(row[c]))),
  }));
  return { format: PACKAGE_FORMAT, source, exportedAt: new Date().toISOString(), tables, manifest: manifest(db) };
}

export function compareManifests(expected, actual, tableNames = Object.keys(expected)) {
  const problems = [];
  for (const name of tableNames) {
    const a = expected[name], b = actual[name];
    if (!b) { problems.push(`${name}: missing in target`); continue; }
    if (a.rows !== b.rows) problems.push(`${name}: ${a.rows} rows expected, ${b.rows} found`);
    if (a.sha256 !== b.sha256) problems.push(`${name}: content differs`);
    for (const [col, sum] of Object.entries(a.sums)) if (b.sums[col] !== sum) problems.push(`${name}.${col}: sum ${sum} expected, ${b.sums[col]} found`);
  }
  return problems;
}

const BUSINESS_TABLES = ['customers', 'orders', 'order_items', 'early_access'];

// Replaces the target's data with the package. The target schema must already exist
// (configure() creates it). Refuses a target that already holds business records unless
// `replaceExisting` is set, and refuses source columns the target cannot store.
export function importPackage(db, pkg, { replaceExisting = false } = {}) {
  if (pkg?.format !== PACKAGE_FORMAT) throw Error('Unsupported migration package format');
  const target = new Map(listTables(db).map(t => [t.name, t]));
  const missingTables = pkg.tables.filter(t => !target.has(t.name)).map(t => t.name);
  const missingColumns = pkg.tables.filter(t => target.has(t.name)).flatMap(t => t.columns.filter(c => !target.get(t.name).columns.includes(c)).map(c => `${t.name}.${c}`));
  if (missingTables.length || missingColumns.length) {
    throw Object.assign(Error('Target schema cannot hold all source data'), { missingTables, missingColumns });
  }
  if (!replaceExisting) {
    const occupied = BUSINESS_TABLES.filter(n => target.has(n) && db.prepare(`SELECT COUNT(*) n FROM ${quote(n)}`).get().n > 0);
    if (occupied.length) throw Object.assign(Error('Target already holds business records'), { occupied });
  }
  const packageTables = new Set(pkg.tables.map(t => t.name));
  const targetOrder = [...target.values()];
  return runTransaction(db, () => {
    // Clear children before parents; tables absent from the source are cleared too, so the
    // target becomes an exact copy (start-up seed rows such as the catalogue are replaced).
    for (const table of [...targetOrder].reverse()) db.prepare(`DELETE FROM ${quote(table.name)}`).run();
    let inserted = 0;
    const byName = new Map(pkg.tables.map(t => [t.name, t]));
    for (const table of targetOrder) {
      const data = byName.get(table.name);
      if (!data || !data.rows.length) continue;
      const statement = db.prepare(`INSERT INTO ${quote(table.name)} (${data.columns.map(quote).join(',')}) VALUES (${data.columns.map(() => '?').join(',')})`);
      for (const row of data.rows) { statement.run(...row.map(decodeValue)); inserted++; }
    }
    const fk = db.prepare('PRAGMA foreign_key_check').all();
    if (fk.length) throw Object.assign(Error('Foreign-key violations after import'), { violations: fk.slice(0, 20) });
    const problems = compareManifests(pkg.manifest, manifest(db, { tables: [...packageTables] }), [...packageTables]);
    if (problems.length) throw Object.assign(Error('Imported data does not match the source'), { problems });
    const unexpected = targetOrder.filter(t => !packageTables.has(t.name) && db.prepare(`SELECT COUNT(*) n FROM ${quote(t.name)}`).get().n > 0).map(t => t.name);
    if (unexpected.length) throw Object.assign(Error('Rows appeared in tables the source did not have'), { unexpected });
    return { inserted, tables: packageTables.size, emptyTargetOnlyTables: targetOrder.filter(t => !packageTables.has(t.name)).map(t => t.name) };
  });
}
