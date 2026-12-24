// Bundles the Cloudflare commerce backend (cloudflare/backend-worker.mjs + server.mjs routes)
// into one ES module. Node-only start-up (listen, timers, file backups) is excluded: the
// backups module is replaced with an inert stub, and node:sqlite / node:http are only
// reachable from the `isMain` branch, which never runs inside a Worker.
//
// Usage: ESBUILD_DIR=/path/to/dir/with/esbuild node scripts/build-backend-worker.mjs [--test]
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, resolve, relative } from 'node:path'; // Relative names keep the bundle identical on every machine.

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const require = createRequire(join(process.env.ESBUILD_DIR || root, 'package.json'));
const esbuild = require('esbuild');
const test = process.argv.includes('--test');
const outDir = join(root, 'deploy/cloudflare-worker/build/backend');
await mkdir(outDir, { recursive: true });

const stubBackups = {
  name: 'stub-node-only',
  setup(build) {
    build.onResolve({ filter: /(^|\/)backups\.mjs$/ }, () => ({ path: 'backups-stub', namespace: 'stub' }));
    build.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
      contents: "export const backupState={configured:false,note:'Backups are managed by the hosting platform.'};export function startBackups(){}",
      loader: 'js',
    }));
  },
};

const rawFiles = {
  name: 'raw-files',
  setup(build) {
    build.onResolve({ filter: /^raw:/ }, args => ({ path: relative(root, join(args.resolveDir, args.path.slice(4))), namespace: 'raw' }));
    build.onLoad({ filter: /.*/, namespace: 'raw' }, async args => ({ contents: await readFile(join(root, args.path), 'utf8'), loader: 'text' }));
  },
};

const entry = test ? join(root, 'cloudflare/test/backend-test-entry.mjs') : join(root, 'cloudflare/backend-worker.mjs');
const outfile = join(outDir, test ? 'backend-test.mjs' : 'backend.mjs');
await esbuild.build({
  entryPoints: [entry],
  outfile,
  bundle: true,
  absWorkingDir: root,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  mainFields: ['module', 'main'],
  conditions: ['workerd', 'worker', 'import'],
  external: ['node:*', 'cloudflare:*'],
  loader: { '.json': 'json' },
  plugins: [stubBackups, rawFiles],
  legalComments: 'none',
  logLevel: 'warning',
});
const code = await readFile(outfile);
if (/from ['"]node:sqlite['"]/.test(code)) throw Error('node:sqlite is statically imported into the Worker bundle');
const sha256 = createHash('sha256').update(code).digest('hex');
await writeFile(outfile + '.json', JSON.stringify({ file: outfile.slice(root.length + 1), bytes: code.length, sha256 }, null, 2) + '\n');
console.log(JSON.stringify({ outfile: outfile.slice(root.length + 1), bytes: code.length, sha256 }));
