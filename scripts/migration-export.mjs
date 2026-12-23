// Reads a Railway database backup (read-only) and writes a migration package for the
// Cloudflare import, plus a reconciliation manifest. Prints counts and sums only, never
// customer data. Keep the output OUTSIDE this repository and outside public/.
// Usage: node scripts/migration-export.mjs /path/to/asryo.sqlite /secure/dir/asryo-migration.json
import { DatabaseSync } from 'node:sqlite';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportPackage } from '../migration.mjs';

const [input, output] = process.argv.slice(2);
if (!input || !output) { console.error('Usage: node scripts/migration-export.mjs <railway.sqlite> <package.json>'); process.exit(2); }
const repo = resolve(fileURLToPath(new URL('..', import.meta.url)));
if (resolve(output).startsWith(repo + '/')) { console.error('Refusing to write customer data inside the repository.'); process.exit(2); }
const db = new DatabaseSync(resolve(input), { readOnly: true });
const integrity = db.prepare('PRAGMA integrity_check').get();
const fk = db.prepare('PRAGMA foreign_key_check').all();
const pkg = exportPackage(db);
db.close();
await writeFile(output, JSON.stringify(pkg), { mode: 0o600 });
await writeFile(output.replace(/\.json$/, '') + '.manifest.json', JSON.stringify({ exportedAt: pkg.exportedAt, integrity, foreignKeyViolations: fk.length, manifest: pkg.manifest }, null, 1), { mode: 0o600 });
console.log(JSON.stringify({ integrity: Object.values(integrity)[0], foreignKeyViolations: fk.length,
  rows: Object.fromEntries(Object.entries(pkg.manifest).map(([t, m]) => [t, m.rows])) }, null, 1));
