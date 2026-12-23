#!/usr/bin/env node
// Recover the exact source of a deployed Cloudflare Worker version and verify it against a manifest.
// Read-only: it only calls GET endpoints. Nothing is deployed or changed.
//
// Usage (on a machine you trust, with a Cloudflare API token that has Workers Scripts:Read):
//   CLOUDFLARE_API_TOKEN=... node scripts/recover-worker-version.mjs \
//     deploy/feedback/live-worker-v53.manifest.json /path/outside/public/recovered-v53
//
// The output folder gets one file per module plus version.json (bindings and settings). Keep it in a
// private repository (for example asryo-private), never in public/ or this public repository: the
// modules contain unreleased artwork.
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join,basename} from 'node:path';

export function splitMultipart(text){
  const boundary=text.slice(2,text.indexOf('\r\n'));
  if(!boundary)throw new Error('Not a multipart body');
  return text.split('--'+boundary).slice(1,-1).map(part=>{
    const [head,...rest]=part.split('\r\n\r\n');
    const content=rest.join('\r\n\r\n').replace(/\r\n$/,'');
    const name=(head.match(/name="([^"]+)"/)||[])[1];
    return {name,content};
  });
}
export const sha256=text=>createHash('sha256').update(Buffer.from(text,'utf8')).digest('hex');

export function verify(modules,manifest){
  const expected=new Map(manifest.modules.map(m=>[m.name,m]));
  const problems=[];
  for(const m of modules){
    const e=expected.get(m.name);
    if(!e){problems.push(`unexpected module ${m.name}`);continue;}
    if(sha256(m.content)!==e.sha256)problems.push(`sha256 mismatch ${m.name}`);
    expected.delete(m.name);
  }
  for(const name of expected.keys())problems.push(`missing module ${name}`);
  return problems;
}

async function main(){
  const [manifestPath,outDir]=process.argv.slice(2);
  const token=process.env.CLOUDFLARE_API_TOKEN;
  if(!manifestPath||!outDir)throw new Error('Usage: recover-worker-version.mjs <manifest.json> <output folder>');
  if(!token)throw new Error('Set CLOUDFLARE_API_TOKEN (Workers Scripts:Read). It is never written to disk.');
  const target=resolve(outDir);
  if(target.includes('/public/')||target.endsWith('/public'))throw new Error('Refusing to write recovered source under public/');
  if(await stat(target).then(()=>true,()=>false))throw new Error(`${target} exists; choose a new folder`);
  const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
  const base=`https://api.cloudflare.com/client/v4/accounts/${manifest.account}/workers/scripts/${manifest.script}`;
  const headers={Authorization:`Bearer ${token}`};
  const res=await fetch(`${base}/content/v2?version=${manifest.version.id}`,{headers});
  if(!res.ok)throw new Error(`Content download failed: HTTP ${res.status}`);
  const modules=splitMultipart(await res.text());
  const problems=verify(modules,manifest);
  if(problems.length)throw new Error('Verification failed:\n'+problems.join('\n'));
  const meta=await fetch(`${base}/versions/${manifest.version.id}`,{headers}).then(r=>r.json());
  await mkdir(target,{recursive:true,mode:0o700});
  for(const m of modules)await writeFile(join(target,basename(m.name)),m.content,{flag:'wx'});
  await writeFile(join(target,'version.json'),JSON.stringify({version:manifest.version,resources:meta.result?.resources??null},null,2),{flag:'wx'});
  console.log(`Recovered ${modules.length} modules of ${manifest.script} v${manifest.version.number}; all sha256 values match the manifest.`);
}
if(import.meta.url===`file://${process.argv[1]}`)main().catch(e=>{console.error(e.message);process.exit(1);});
