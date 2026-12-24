// Runs the existing commerce, inventory and operations test files inside Cloudflare's runtime
// (workerd, via Miniflare), with Durable Object SQLite instead of node:sqlite.
//
//   npm i --no-save miniflare@4      (or set MINIFLARE_DIR to a folder that has it installed)
//   node cloudflare/test/run-workerd-tests.mjs
//
// How: each test file is copied with two import lines swapped (node:test -> a collector shim,
// node:sqlite -> a shim returning DoSqliteDatabase over the current Durable Object's storage).
// Every test runs in its own brand-new Durable Object, so each gets an empty database.
import {mkdtemp,mkdir,readFile,writeFile,cp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const root=join(dirname(fileURLToPath(import.meta.url)),'..','..');
const require=createRequire(process.env.MINIFLARE_DIR?join(process.env.MINIFLARE_DIR,'x.js'):import.meta.url);
const {Miniflare}=require('miniflare');
const FILES=(process.argv[2]||'test-commerce,test-inventory,test-operations,test-business,test-cofounder,test-fashion-studio').split(',');

const build=await mkdtemp(join(tmpdir(),'asryo-workerd-'));
await mkdir(join(build,'scripts'));
for(const m of ['commerce.mjs','inventory.mjs','operations.mjs','db-transaction.mjs','logistics.mjs','payments.mjs','automation.mjs','store-page.mjs','management.mjs','migration.mjs','cofounder.mjs','cofounder-automation.mjs','fashion-studio.mjs'])await cp(join(root,m),join(build,m));
await mkdir(join(build,'public'));await cp(join(root,'public','studio-render.js'),join(build,'public','studio-render.js'));
await cp(join(root,'cloudflare','do-sqlite.mjs'),join(build,'do-sqlite.mjs'));
await writeFile(join(build,'scripts','shim-test.mjs'),`export const tests=[];export default function test(name,a,b){tests.push({name,fn:typeof a==='function'?a:b});}export {test};`);
await writeFile(join(build,'scripts','shim-sqlite.mjs'),`import {DoSqliteDatabase} from '../do-sqlite.mjs';
import {listTables} from '../migration.mjs';
// A test that opens a second database is finished with the first, so the object is emptied and reused.
export class DatabaseSync{constructor(){const db=new DoSqliteDatabase(globalThis.__asryoStorage);
 if(globalThis.__asryoUsed)for(const t of listTables(db).reverse())db.prepare('DROP TABLE "'+t.name+'"').run();globalThis.__asryoUsed=true;return db;}}`);

let imports='',registry='';
for(const f of FILES){
  let src=await readFile(join(root,'scripts',f+'.mjs'),'utf8');
  const before=src;
  src=src.replace(/^import (\{\s*test\s*\}|test) from 'node:test';$/m,`import test from './shim-test.mjs';`)
         .replace(/^import \{ ?DatabaseSync ?\} from 'node:sqlite';$/m,`import {DatabaseSync} from './shim-sqlite.mjs';`);
  if(src===before||src.includes("'node:sqlite'")||src.includes("'node:test'"))throw new Error('Could not swap imports in '+f);
  await writeFile(join(build,'scripts',f+'.mjs'),src);
  imports+=`import './scripts/${f}.mjs';\n`;
}
await writeFile(join(build,'worker.mjs'),`import {tests} from './scripts/shim-test.mjs';
${imports}
export class TestDB{constructor(ctx){this.ctx=ctx;}
 async fetch(req){const i=Number(new URL(req.url).searchParams.get('i'));const t=tests[i];
  globalThis.__asryoStorage=this.ctx.storage;globalThis.__asryoUsed=false;
  try{await t.fn();return Response.json({name:t.name,ok:true});}
  catch(e){return Response.json({name:t.name,ok:false,error:String(e&&e.stack||e).slice(0,800)});}}}
export default{async fetch(req,env){const u=new URL(req.url);
 if(u.pathname==='/count')return Response.json({count:tests.length});
 const i=u.searchParams.get('i');return env.DB.get(env.DB.idFromName('test-'+i+'-'+crypto.randomUUID())).fetch('http://do/?i='+i);}};
`);

const mf=new Miniflare({modules:true,modulesRoot:build,scriptPath:join(build,'worker.mjs'),modulesRules:[{type:'ESModule',include:['**/*.mjs','**/*.js']}],
  compatibilityDate:'2025-01-01',compatibilityFlags:['nodejs_compat'],durableObjects:{DB:{className:'TestDB',useSQLite:true}}});
const {count}=await (await mf.dispatchFetch('http://t/count')).json();
let pass=0,fail=0;
for(let i=0;i<count;i++){
  const r=await (await mf.dispatchFetch('http://t/run?i='+i)).json();
  if(r.ok){pass++;console.log('ok',i+1,'-',r.name);}else{fail++;console.log('not ok',i+1,'-',r.name,'\n  ',r.error);}
}
await mf.dispose();await rm(build,{recursive:true,force:true});
console.log(`# workerd + Durable Object SQLite: ${pass} pass, ${fail} fail (${FILES.join(', ')})`);
process.exitCode=fail?1:0;
