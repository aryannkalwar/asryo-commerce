import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {saveListing} from '../commerce.mjs';
import {runCustomerFlow} from './customer-flow-scenario.mjs';

// Every email and business fact in this test is synthetic and confined to an isolated database.
const temporary=await mkdtemp(join(tmpdir(),'asryo-customer-flow-'));
const capture=join(temporary,'mail.json'),preload=join(temporary,'mail-fixture.mjs');
await writeFile(preload,`import {writeFile} from 'node:fs/promises';
const network=globalThis.fetch;
globalThis.fetch=async(url,options)=>{
 if(String(url)==='https://api.resend.com/emails'){
  await writeFile(process.env.TEST_MAIL_CAPTURE,options.body,{mode:0o600});
  return Response.json({id:'synthetic-delivery'});
 }
 return network(url,options);
};`);
const probe=createServer();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
const base=`http://127.0.0.1:${port}`;
const child=spawn(process.execPath,['--import',preload,'server.mjs'],{cwd:new URL('..',import.meta.url),env:{...process.env,NODE_ENV:'test',PORT:String(port),DATA_DIR:temporary,APP_ORIGIN:base,TEST_MAIL_CAPTURE:capture,STORE_READY:'true',HIDE_PUBLIC_PRODUCTS:'false',PUBLIC_BUSINESS_NAME:'Synthetic QA',PUBLIC_SUPPORT_EMAIL:'support@example.test',PUBLIC_SUPPORT_PHONE:'+919876543210',PUBLIC_RETURN_ADDRESS:'Synthetic address',FULFILMENT_APPROVED:'true',POLICIES_APPROVED:'true',NOTIFICATIONS_APPROVED:'true',RESEND_API_KEY:'synthetic-not-real',MAIL_FROM:'synthetic@example.test',COD_APPROVED:'true',COD_PINCODES:'302001',SHIPPING_FEE_PAISE:'0',SHIPPING_GST_BPS:'0',PAYMENTS_MODE:'disabled',ADMIN_EMAIL:'admin@example.test',ADMIN_PASSWORD:'synthetic-qa-password-more-than-24-characters'},stdio:['ignore','pipe','pipe']});
let logs='';child.stdout.on('data',x=>logs+=x);child.stderr.on('data',x=>logs+=x);
const request=async(path,body,cookie,extra={})=>fetch(base+path,{method:body?'POST':'GET',headers:{Origin:base,...(body?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{}),...extra},...(body?{body:JSON.stringify(body)}:{})});
let db;
try{
 for(let i=0;i<80;i++){
  if(child.exitCode!==null)throw Error('Test server exited: '+logs);
  try{if((await fetch(base+'/healthz')).ok)break;}catch{}
  if(i===79)throw Error('Test server failed to start.');
  await new Promise(resolve=>setTimeout(resolve,50));
 }
 db=new DatabaseSync(join(temporary,'asryo.sqlite'));
 await runCustomerFlow({base,
  sql:{get:async(query,...params)=>db.prepare(query).get(...params),run:async(query,...params)=>db.prepare(query).run(...params)},
  saveListing:async(id,profile)=>saveListing(db,id,profile),
  readMail:()=>readFile(capture,'utf8')});
 // Optional: keep a consistent copy of the synthetic database (used by the migration test).
 if(process.env.KEEP_DB_COPY)db.exec(`VACUUM INTO '${process.env.KEEP_DB_COPY.replace(/'/g,"''")}'`);
 console.log('Customer flow verified: mocked verification email → account activation → login → idempotent order → account-scoped history → cancellation → admin access. No real mail or payment was sent.');
}finally{
 db?.close();child.kill('SIGTERM');if(child.exitCode===null)await new Promise(resolve=>child.once('exit',resolve));await rm(temporary,{recursive:true,force:true});
}
