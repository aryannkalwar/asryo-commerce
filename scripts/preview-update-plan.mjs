// Generates the Cloudflare-connector script that updates the PREVIEW Worker (asryo-cf-preview)
// with the current integration modules. Changed modules are sent as exact text edits against
// the committed version that is live in the preview; new modules are sent whole. Every final
// module's sha256 is checked server-side before the version is uploaded; any mismatch aborts.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const sha = s => createHash('sha256').update(s).digest('hex');
const base = process.argv[2] || 'HEAD';
const files = { 'release-entry.mjs': 'integration', 'policy-pages.mjs': 'integration', 'store-frame.mjs': 'integration', 'store-frame-css.mjs': 'integration',
  'site-frame.mjs': 'integration', 'commerce-gate.mjs': 'integration', 'early-access.mjs': 'integration', 'preview-entry.mjs': 'preview' };
const changed = {}, added = {}, expected = {};
for (const [name, folder] of Object.entries(files)) {
  const path = `deploy/cloudflare-worker/${folder}/${name}`;
  const after = readFileSync(path, 'utf8'); expected[name] = sha(after);
  let before = null;
  try { before = execFileSync('git', ['show', `${base}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { /* new file */ }
  if (before === after) continue;
  if (before === null) { added[name] = after; continue; }
  const a = before.split('\n'), b = after.split('\n'), edits = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    let found = null;
    for (let d = 1; d < 400 && !found; d++) for (let x = 0; x <= d; x++) { const y = d - x; if (a[i + x] !== undefined && a[i + x] === b[j + y] && a[i + x + 1] === b[j + y + 1]) { found = [x, y]; break; } }
    const [x, y] = found || [a.length - i, b.length - j];
    const pre = i ? [a[i - 1]] : [], post = i + x < a.length ? [a[i + x]] : [];
    edits.push([[...pre, ...a.slice(i, i + x), ...post].join('\n'), [...pre, ...b.slice(j, j + y), ...post].join('\n')]);
    i += x; j += y;
  }
  if (JSON.stringify(edits).length < after.length) changed[name] = { before: sha(before), edits }; else added[name] = after;
}

const code = `async () => {
const name='asryo-cf-preview';
const changed=${JSON.stringify(changed)};
const added=${JSON.stringify(added)};
const expected=${JSON.stringify(expected)};
const hex=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const raw=await cloudflare.request({method:'GET',path:\`/accounts/\${accountId}/workers/scripts/\${name}/content/v2\`});
const boundary=raw.slice(2,raw.indexOf('\\r\\n'));
const parts=raw.split('--'+boundary).slice(1,-1).map(p=>{const h=p.indexOf('\\r\\n\\r\\n');const head=p.slice(0,h);return{name:/name="([^"]+)"/.exec(head)[1],type:/Content-Type: ([^\\r\\n]+)/.exec(head)[1],body:p.slice(h+4,-2)};});
const mods=new Map(parts.map(p=>[p.name,p]));
for(const [n,c] of Object.entries(changed)){const m=mods.get(n);if(!m)throw Error('missing '+n);if(await hex(m.body)!==c.before)throw Error(n+' in preview is not the expected base');let t=m.body;for(const [o,nw] of c.edits){if(o===''){t+=nw;continue;}if(t.split(o).length!==2)throw Error('edit not unique in '+n);t=t.replace(o,()=>nw);}m.body=t;}
for(const [n,t] of Object.entries(added))mods.set(n,{name:n,type:'application/javascript+module',body:t});
for(const [n,h] of Object.entries(expected)){const got=await hex(mods.get(n).body);if(got!==h)throw Error(n+' hash '+got+' != '+h);}
const settings=(await cloudflare.request({method:'GET',path:\`/accounts/\${accountId}/workers/scripts/\${name}/settings\`})).result;
const meta={main_module:'preview-entry.mjs',compatibility_date:settings.compatibility_date,compatibility_flags:settings.compatibility_flags,bindings:settings.bindings.map(b=>({type:'inherit',name:b.name})),keep_assets:true};
const form=new FormData();form.append('metadata',new Blob([JSON.stringify(meta)],{type:'application/json'}));
for(const m of mods.values())form.append(m.name,new Blob([m.body],{type:m.type}),m.name);
const up=await cloudflare.request({method:'PUT',path:\`/accounts/\${accountId}/workers/scripts/\${name}\`,body:form});
const after=(await cloudflare.request({method:'GET',path:\`/accounts/\${accountId}/workers/scripts/\${name}/settings\`})).result.bindings.map(b=>b.type+':'+b.name+':'+(b.id||b.service||''));
return {ok:up.success,modules:mods.size,bindings:after,verified:Object.keys(expected)};
}`;
writeFileSync('deploy/cloudflare-worker/build/preview-update.js', code);
console.log(code.length, 'bytes', JSON.stringify(Object.fromEntries(Object.entries(changed).map(([k, v]) => [k, v.edits.length]))));
