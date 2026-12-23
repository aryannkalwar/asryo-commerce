// Prepare a reviewable deployment payload. No network, credentials or deployment side effects.
// The payload is the current production source tree (by SHA), with only the files named in
// deploy/vercel-storefront/release-files.json replaced, plus the storefront vercel.json.
// Paths are upload paths (Vercel's file listing shows them under src/). Repo-only pages are never added.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
const root=resolve(new URL('..',import.meta.url).pathname);
const PREFIX='';
const tree=JSON.parse(await readFile(join(root,'deploy/snapshots/vercel-storefront-production-tree.json'),'utf8'));
const release=JSON.parse(await readFile(join(root,'deploy/vercel-storefront/release-files.json'),'utf8'));
const files=new Map(tree.files.map(f=>[f.file,{file:f.file,sha:f.sha}]));
const additions=new Set(release.add??[]);
const inline=async(name,path,{adding=false}={})=>{
  const key=PREFIX+name;
  if(adding&&files.has(key))throw new Error(`${key} already exists in the production tree; list it under files, not add`);
  if(!adding&&!files.has(key))throw new Error(`${key} is not in the production tree; list new files under add`);
  const bytes=await readFile(path);
  const text=/\.(html|css|js|mjs|json|txt|xml|svg|webmanifest)$/i.test(name);
  files.set(key,{file:key,data:text?bytes.toString('utf8'):bytes.toString('base64'),encoding:text?'utf-8':'base64'});
  return {file:key,sha:createHash('sha1').update(bytes).digest('hex'),size:bytes.length};
};
const changed=[];
for(const name of release.files){
  if(name==='vercel.json'||name.includes('..')||name.startsWith('/'))throw new Error(`Refusing release entry ${name}`);
  changed.push(await inline(name,join(root,'public',name)));
}
for(const name of additions){
  if(name==='vercel.json'||name.includes('..')||name.startsWith('/')||(name.includes('/')&&!/^assets\/[\w.-]+$/.test(name)))throw new Error(`Refusing release addition ${name}`);
  changed.push({...await inline(name,join(root,'public',name),{adding:true}),added:true});
}
// vercel.json is the storefront routing config. It comes from deploy/vercel-storefront, so the payload carries the host-scoped /api rewrite.
changed.push(await inline('vercel.json',join(root,'deploy/vercel-storefront/vercel.json')));
const output=process.argv[2];
if(!output)throw new Error('Provide a scratch output JSON filename, outside public/.');
const target=resolve(output);
if(target.startsWith(join(root,'public')+'/'))throw new Error('Deployment payload must not be publicly served');
await writeFile(target,JSON.stringify({name:'asryo-vercel-storefront',project:tree.projectId,target:'staging',files:[...files.values()],projectSettings:{framework:null}},null,2),{flag:'wx',mode:0o600});
console.log(`Prepared ${files.size} files from production ${tree.deploymentId}; replaced or added ${changed.length}:`);
for(const c of changed)console.log(`  ${c.added?'added':'replaced'} ${c.file} ${c.size}B sha1 ${c.sha}`);
console.log('Staging only; production promotion is separate.');
