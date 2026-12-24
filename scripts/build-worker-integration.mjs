// Builds the files added on top of Worker v53 for the preview and for the release candidate.
// Output: deploy/cloudflare-worker/build/{preview,release}.json with {mainModule, modules:{name:source}, sha256}.
// The v53 modules themselves are not in this repository; the upload step takes them from
// Cloudflare (content/v2 of version 003f4ac9) and verifies them against
// deploy/feedback/live-worker-v53.manifest.json before adding these files.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const sha=t=>createHash('sha256').update(t,'utf8').digest('hex');
const release=await readFile('deploy/cloudflare-worker/integration/release-entry.mjs','utf8');
const policy=await readFile('deploy/cloudflare-worker/integration/policy-pages.mjs','utf8');
const storeFrame=await readFile('deploy/cloudflare-worker/integration/store-frame.mjs','utf8');
const gate=await readFile('deploy/cloudflare-worker/integration/commerce-gate.mjs','utf8');
const early=await readFile('deploy/cloudflare-worker/integration/early-access.mjs','utf8');
const siteFrame=await readFile('deploy/cloudflare-worker/integration/site-frame.mjs','utf8');
const storeCss=await readFile('deploy/cloudflare-worker/integration/store-frame-css.mjs','utf8');
const previewEntry=await readFile('deploy/cloudflare-worker/preview/preview-entry.mjs','utf8');
const qaHtml=await readFile('scripts/qa/worker-check.html','utf8');
const qaPage=`export const QA_PAGE=${JSON.stringify(qaHtml)};\n`;

const out={
  release:{mainModule:'release-entry.mjs',modules:{'release-entry.mjs':release,'policy-pages.mjs':policy,'store-frame.mjs':storeFrame,'store-frame-css.mjs':storeCss,'site-frame.mjs':siteFrame,'commerce-gate.mjs':gate,'early-access.mjs':early}},
  preview:{mainModule:'preview-entry.mjs',modules:{'release-entry.mjs':release,'policy-pages.mjs':policy,'store-frame.mjs':storeFrame,'store-frame-css.mjs':storeCss,'site-frame.mjs':siteFrame,'commerce-gate.mjs':gate,'early-access.mjs':early,'preview-entry.mjs':previewEntry,'qa-page.mjs':qaPage}},
};
await mkdir('deploy/cloudflare-worker/build',{recursive:true});
for(const [k,v] of Object.entries(out)){
  v.sha256=Object.fromEntries(Object.entries(v.modules).map(([n,s])=>[n,sha(s)]));
  await writeFile(`deploy/cloudflare-worker/build/${k}.json`,JSON.stringify(v));
  console.log(k,v.mainModule,v.sha256);
}
