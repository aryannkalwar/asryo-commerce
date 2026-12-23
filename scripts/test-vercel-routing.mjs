// Routing guard for the storefront deployment config. Previews must not reach Railway production through /api.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';

const root=resolve(new URL('..',import.meta.url).pathname);
const configPath=join(root,'deploy/vercel-storefront/vercel.json');
const railway='https://asryo-web-production.up.railway.app';
const productionHosts=['asryo.com','www.asryo.com','asryo-vercel-storefront.vercel.app'];

const config=JSON.parse(await readFile(configPath,'utf8'));
const apiRewrites=config.rewrites.filter(r=>r.source==='/api/:path*');

test('the /api rewrite to Railway is limited to production hosts', ()=>{
  assert.equal(apiRewrites.length,productionHosts.length);
  for(const rule of apiRewrites){
    assert.equal(rule.destination,`${railway}/api/:path*`);
    assert.equal(rule.has?.length,1);
    assert.equal(rule.has[0].type,'host');
  }
  assert.deepEqual(apiRewrites.map(r=>r.has[0].value).sort(),[...productionHosts].sort());
});

test('no unscoped rewrite sends /api to Railway', ()=>{
  const unscoped=config.rewrites.filter(r=>r.destination.startsWith(`${railway}/api`)&&!r.has);
  assert.deepEqual(unscoped,[]);
});

test('contact, shipping and returns resolve to static pages that exist', async()=>{
  for(const [source,dest] of [['/contact','/contact.html'],['/shipping-policy','/shipping-policy.html'],['/returns','/returns.html']]){
    const rule=config.rewrites.find(r=>r.source===source);
    assert.equal(rule?.destination,dest,`${source} rewrite`);
    const html=await readFile(join(root,'public',dest.slice(1)),'utf8');
    assert.match(html,/Ordering is not open\./,`${dest} is labelled provisional`);
    assert.doesNotMatch(html,/₹|\bINR\b|\d+\s*days?\b/i,`${dest} states no price or return window`);
  }
});

test('workspace, admin, assets and cron entries are unchanged', ()=>{
  const sources=config.rewrites.map(r=>r.source);
  for(const s of ['/workspace','/fashion-os','/dashboard','/studio','/operations','/manufacturing','/admin','/assets/:path*'])
    assert.ok(sources.includes(s),`missing ${s}`);
  assert.deepEqual(config.crons,[{path:'/api/daily',schedule:'30 2 * * *'}]);
});

test('the release payload carries the scoped config', async()=>{
  const dir=await mkdtemp(join(tmpdir(),'asryo-routing-'));
  try{
    const out=join(dir,'payload.json');
    await promisify(execFile)(process.execPath,[join(root,'scripts/prepare-vercel-release.mjs'),out]);
    const payload=JSON.parse(await readFile(out,'utf8'));
    const entry=payload.files.find(f=>f.file==='vercel.json');
    assert.ok(entry?.data,'vercel.json must carry its data');
    assert.deepEqual(JSON.parse(entry.data),config);
    assert.equal(payload.target,'staging');
    assert.equal(payload.files.find(f=>f.file.startsWith('src/')),undefined,'no src/ prefix: Vercel adds it in listings only');
  }finally{
    await rm(dir,{recursive:true,force:true});
  }
});

test('the release payload keeps the production layout and adds no repo-only pages', async()=>{
  const tree=JSON.parse(await readFile(join(root,'deploy/snapshots/vercel-storefront-production-tree.json'),'utf8'));
  const release=JSON.parse(await readFile(join(root,'deploy/vercel-storefront/release-files.json'),'utf8'));
  const dir=await mkdtemp(join(tmpdir(),'asryo-layout-'));
  try{
    const out=join(dir,'payload.json');
    await promisify(execFile)(process.execPath,[join(root,'scripts/prepare-vercel-release.mjs'),out]);
    const payload=JSON.parse(await readFile(out,'utf8'));
    const names=payload.files.map(f=>f.file);
    assert.ok(names.every(n=>!n.startsWith('src/')),'upload paths carry no src/ prefix');
    assert.deepEqual([...names].sort(),[...tree.files.map(f=>f.file),...(release.add??[])].sort(),'production file set plus the listed additions');
    const inlined=payload.files.filter(f=>'data' in f).map(f=>f.file).sort();
    assert.deepEqual(inlined,[...release.files,...(release.add??[]),'vercel.json'].sort(),'only listed files change or are added');
    for(const f of payload.files.filter(f=>'data' in f)){
      const bytes=Buffer.from(f.data,f.encoding==='base64'?'base64':'utf8');
      assert.deepEqual(bytes,await readFile(f.file==='vercel.json'?configPath:join(root,'public',f.file)),`${f.file} payload matches the file byte for byte`);
    }
    for(const page of ['store.html','commerce-admin.html','operations-admin.html','preorders.html','sample-planner.html','inventory.js'])
      assert.ok(!names.includes(page),`${page} must not ship`);
  }finally{
    await rm(dir,{recursive:true,force:true});
  }
});
