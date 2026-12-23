// Generates the three Cloudflare API steps for releasing the integration layer to the live Worker.
// Nothing here runs against Cloudflare. Each output file is the body of one call to the Cloudflare
// connector's execute tool (or can be adapted to curl). Run only after written owner approval.
//
//   1-upload-version.js   Upload release-entry.mjs on top of the 32 verified v53 modules as a NEW
//                         VERSION of asryo-public-storefront. Not deployed: live traffic is unchanged.
//   2-deploy.js           Send 100% of traffic to that version (needs the id printed by step 1).
//   3-rollback.js         Send 100% of traffic back to v53 (003f4ac9-…). Instant; no data change.
//
// The pattern (code-only version, bindings inherited, keep_assets) was rehearsed on the throwaway
// Worker asryo-release-drill on 23 Dec 2026: deploy and roll back both worked and the static asset
// stayed available. Without keep_assets the API refuses the upload ("Cannot use an assets binding
// without assets"), so a missing flag fails safe.
import {readFile,writeFile,mkdir} from 'node:fs/promises';

const manifest=JSON.parse(await readFile('deploy/feedback/live-worker-v53.manifest.json','utf8'));
const release=JSON.parse(await readFile('deploy/cloudflare-worker/build/release.json','utf8'));
const EXPECT=Object.fromEntries(manifest.modules.map(m=>[m.name,m.sha256]));
const SCRIPT='asryo-public-storefront', V53='003f4ac9-53bc-4018-92e7-ca8e27af9999';
const PROD_D1='5fe1026f-50a5-456d-9e3f-3d4ea83dd188';

const upload=`async () => {
  // Step 1 of 3. Uploads a version; does NOT deploy it.
  const EXPECT=${JSON.stringify(EXPECT)};
  const ADD=${JSON.stringify(release)};
  const enc=new TextEncoder();
  const hex=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(t)))].map(b=>b.toString(16).padStart(2,'0')).join('');
  const dep=(await cloudflare.request({method:'GET',path:\`/accounts/\${accountId}/workers/scripts/${SCRIPT}/deployments\`})).result.deployments[0];
  if(dep.versions.length!==1||dep.versions[0].version_id!=='${V53}'||dep.versions[0].percentage!==100)throw new Error('Live deployment is no longer v53 at 100%; stop and re-plan');
  const text=await cloudflare.request({method:'GET',path:\`/accounts/\${accountId}/workers/scripts/${SCRIPT}/content/v2\`,query:{version:'${V53}'}});
  const s=typeof text==='string'?text:new TextDecoder().decode(text);
  const b=s.slice(2,s.indexOf('\\r\\n'));
  const parts=s.split('--'+b).slice(1,-1).map(p=>{const i=p.indexOf('\\r\\n\\r\\n');return {name:(p.slice(0,i).match(/name="([^"]+)"/)||[])[1],content:p.slice(i+4).replace(/\\r\\n$/,'')};});
  const bad=[];for(const p of parts)if(EXPECT[p.name]!==await hex(p.content))bad.push(p.name);
  if(parts.length!==32||bad.length)throw new Error('v53 verification failed: '+bad.join(','));
  for(const [n,src] of Object.entries(ADD.modules)){if(EXPECT[n])throw new Error('name clash '+n);if(ADD.sha256[n]!==await hex(src))throw new Error('release module hash '+n);}
  const meta={main_module:ADD.mainModule,compatibility_date:'2025-01-01',compatibility_flags:[],
    bindings:[{type:'inherit',name:'ASRYO_HD_ASSETS'},{type:'inherit',name:'FEEDBACK'}],keep_assets:true,
    annotations:{'workers/message':'Accessibility release layer over v53 (release-entry.mjs ${release.sha256['release-entry.mjs'].slice(0,12)}). Rollback: deploy ${V53}.','workers/tag':'cf-integration-20261224'}};
  const form=new FormData();
  form.append('metadata',new Blob([JSON.stringify(meta)],{type:'application/json'}));
  for(const p of parts)form.append(p.name,new Blob([p.content],{type:'application/javascript+module'}),p.name);
  for(const [n,src] of Object.entries(ADD.modules))form.append(n,new Blob([src],{type:'application/javascript+module'}),n);
  const v=(await cloudflare.request({method:'POST',path:\`/accounts/\${accountId}/workers/scripts/${SCRIPT}/versions\`,body:form})).result;
  const d=(await cloudflare.request({method:'GET',path:\`/accounts/\${accountId}/workers/scripts/${SCRIPT}/versions/\${v.id}\`})).result.resources;
  const db=d.bindings.find(x=>x.type==='d1');
  if(!d.bindings.some(x=>x.type==='assets'&&x.name==='ASRYO_HD_ASSETS')||!db||db.id!=='${PROD_D1}')throw new Error('bindings not inherited as expected; do not deploy '+v.id);
  return {newVersion:v.id, bindings:d.bindings, assets:d.script_runtime?.assets, stillLive:'${V53}'};
}
`;
const deploy=`async () => {
  // Step 2 of 3. Replace NEW_VERSION_ID with the id from step 1.
  const NEW='NEW_VERSION_ID';
  if(!/^[0-9a-f-]{36}$/.test(NEW))throw new Error('set NEW');
  const d=(await cloudflare.request({method:'POST',path:\`/accounts/\${accountId}/workers/scripts/${SCRIPT}/deployments\`,body:{strategy:'percentage',versions:[{version_id:NEW,percentage:100}],annotations:{'workers/message':'Release cf-integration-20261224 (owner approved)'}}})).result;
  return {deployment:d.id, versions:d.versions, rollbackTo:'${V53}'};
}
`;
const rollback=`async () => {
  // Step 3 (only if needed). Instant return to v53.
  const d=(await cloudflare.request({method:'POST',path:\`/accounts/\${accountId}/workers/scripts/${SCRIPT}/deployments\`,body:{strategy:'percentage',versions:[{version_id:'${V53}',percentage:100}],annotations:{'workers/message':'Rollback to v53'}}})).result;
  return {deployment:d.id, versions:d.versions};
}
`;
await mkdir('deploy/cloudflare-worker/build/release-steps',{recursive:true});
await writeFile('deploy/cloudflare-worker/build/release-steps/1-upload-version.js',upload);
await writeFile('deploy/cloudflare-worker/build/release-steps/2-deploy.js',deploy);
await writeFile('deploy/cloudflare-worker/build/release-steps/3-rollback.js',rollback);
console.log('release steps written; upload step',upload.length,'chars');
