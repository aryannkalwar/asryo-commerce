// Offline tests for the Worker recovery script: multipart splitting and manifest verification.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {splitMultipart,sha256,verify} from './recover-worker-version.mjs';

const b='abc123';
const body=`--${b}\r\nContent-Disposition: form-data; name="a.mjs"; filename="a.mjs"\r\nContent-Type: application/javascript+module\r\n\r\nexport default 1;\r\n--${b}\r\nContent-Disposition: form-data; name="b.mjs"; filename="b.mjs"\r\n\r\nimport a from './a.mjs';\r\nexport default a;\r\n--${b}--\r\n`;

test('splits modules and keeps inner line breaks', ()=>{
  const m=splitMultipart(body);
  assert.deepEqual(m.map(x=>x.name),['a.mjs','b.mjs']);
  assert.equal(m[0].content,'export default 1;');
  assert.equal(m[1].content,"import a from './a.mjs';\r\nexport default a;");
});

test('verification reports mismatched, missing and unexpected modules', ()=>{
  const m=splitMultipart(body);
  const ok={modules:m.map(x=>({name:x.name,sha256:sha256(x.content)}))};
  assert.deepEqual(verify(m,ok),[]);
  const bad={modules:[{name:'a.mjs',sha256:'0'},{name:'c.mjs',sha256:'1'}]};
  assert.deepEqual(verify(m,bad).sort(),['missing module c.mjs','sha256 mismatch a.mjs','unexpected module b.mjs']);
});

test('the v53 manifest is complete and well formed', async()=>{
  const manifest=JSON.parse(await readFile(new URL('../deploy/feedback/live-worker-v53.manifest.json',import.meta.url),'utf8'));
  assert.equal(manifest.version.number,53);
  assert.equal(manifest.modules.length,32);
  assert.equal(new Set(manifest.modules.map(m=>m.name)).size,32);
  for(const m of manifest.modules)assert.match(m.sha256,/^[0-9a-f]{64}$/);
});
