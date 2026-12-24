// Scheduled work: one list of jobs, run by a timer on Node and by a Durable Object alarm on
// Cloudflare. Jobs are safe to repeat, retry with growing delays, stop after five failures in a
// row until the next normal slot, and raise one alert per problem. No job spends money, changes
// prices, orders supplies, issues refunds or messages marketing contacts.
import {createHash,randomUUID} from 'node:crypto';
import {expirePendingOrders,deliverNotifications} from './commerce.mjs';
import {evaluateCofounderAutomations} from './cofounder-automation.mjs';
import {sweepPendingPayments,syncSettlements,paymentReport} from './payments.mjs';
import {syncShipments,logisticsReadiness} from './logistics.mjs';
import {businessOverview} from './management.mjs';

const at=()=>new Date().toISOString();
const DAY=86400000,MIN=60000,IST=330*MIN;
const flag=v=>String(v).toLowerCase()==='true';
const indiaDay=(t=Date.now())=>new Date(t+IST).toISOString().slice(0,10);
// Next time the clock in India shows hour:00, optionally on one weekday (0 = Sunday).
function nextIndia(now,hour,weekday=null){let t=Math.floor((now+IST)/DAY)*DAY+hour*60*MIN-IST;while(t<=now||weekday!==null&&new Date(t+IST).getUTCDay()!==weekday)t+=DAY;return t;}

export function initAutomation(db){
 db.exec(`CREATE TABLE IF NOT EXISTS automation_jobs (
  name TEXT PRIMARY KEY,enabled INTEGER NOT NULL DEFAULT 1,next_run_at INTEGER NOT NULL,last_run_at TEXT,
  last_status TEXT,last_detail TEXT,failures INTEGER NOT NULL DEFAULT 0
 );
 CREATE TABLE IF NOT EXISTS automation_runs (
  id TEXT PRIMARY KEY,name TEXT NOT NULL,trigger TEXT NOT NULL,status TEXT NOT NULL,detail TEXT NOT NULL,started_at TEXT NOT NULL,ms INTEGER NOT NULL
 );
 CREATE TABLE IF NOT EXISTS admin_alerts (
  key TEXT PRIMARY KEY,severity TEXT NOT NULL,title TEXT NOT NULL,detail TEXT NOT NULL,state TEXT NOT NULL,
  occurrences INTEGER NOT NULL DEFAULT 1,first_at TEXT NOT NULL,last_at TEXT NOT NULL,emailed_at TEXT,handled_by TEXT
 );
 CREATE TABLE IF NOT EXISTS business_reports (
  kind TEXT NOT NULL,period TEXT NOT NULL,data_json TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(kind,period)
 );
 CREATE INDEX IF NOT EXISTS automation_runs_recent ON automation_runs(started_at);`);
}

export function raiseAlert(db,key,severity,title,detail){
 db.prepare(`INSERT INTO admin_alerts(key,severity,title,detail,state,first_at,last_at) VALUES(?,?,?,?,'open',?,?) ON CONFLICT(key) DO UPDATE SET
  severity=excluded.severity,title=excluded.title,detail=excluded.detail,last_at=excluded.last_at,occurrences=occurrences+1,
  emailed_at=CASE WHEN state='resolved' THEN NULL ELSE emailed_at END,state=CASE WHEN state='resolved' THEN 'open' ELSE state END`).run(key,severity,title,String(detail).slice(0,1000),at(),at());
}
export function clearAlert(db,key){db.prepare("UPDATE admin_alerts SET state='resolved',handled_by='system',last_at=? WHERE key=? AND state<>'resolved'").run(at(),key);}
// Alerts of one family that are no longer true close themselves.
function syncAlerts(db,prefix,found){
 for(const a of found)raiseAlert(db,prefix+a.key,a.severity,a.title,a.detail);
 const keep=new Set(found.map(a=>prefix+a.key));
 for(const row of db.prepare("SELECT key FROM admin_alerts WHERE state<>'resolved'").all())if(row.key.startsWith(prefix)&&!keep.has(row.key))clearAlert(db,row.key);
}
export function reviewAlert(db,key,state,actor){
 if(!['acknowledged','resolved'].includes(state))throw Object.assign(new Error('Choose acknowledged or resolved.'),{status:400});
 if(!db.prepare('SELECT 1 FROM admin_alerts WHERE key=?').get(key))throw Object.assign(new Error('Alert not found.'),{status:404});
 db.prepare('UPDATE admin_alerts SET state=?,handled_by=? WHERE key=?').run(state,actor.email||actor.role,key);return {ok:true};
}

function lowStock(db){
 const rows=db.prepare(`SELECT p.id,p.name,p.stock,s.sku,s.reorder_point FROM products p LEFT JOIN inventory_skus s ON s.product_id=p.id
  WHERE p.stock IS NOT NULL AND ((s.reorder_point IS NOT NULL AND p.stock<=s.reorder_point) OR (s.reorder_point IS NULL AND p.active=1 AND p.stock<=5))`).all();
 const since=new Date(Date.now()-30*DAY).toISOString();
 const sold=db.prepare("SELECT COALESCE(SUM(i.quantity),0) n FROM order_items i JOIN orders o ON o.id=i.order_id WHERE i.product_id=? AND o.created_at>=? AND o.status NOT IN ('cancelled','pending_payment','returned')");
 syncAlerts(db,'low_stock:',rows.map(p=>{const n=sold.get(p.id,since).n;return {key:p.id,severity:p.stock===0?'high':'medium',title:`${p.stock===0?'Out of stock':'Low stock'}: ${p.sku||p.name}`,
  detail:`${p.stock} left. Sold in the last 30 days: ${n}.`+(n?` At that rate, stock for the next 30 days needs about ${Math.max(0,n-p.stock)} more (an estimate from past sales, not a forecast).`:' No recent sales to estimate a refill from.')};}));
 return {low:rows.length};
}
function integrity(db){
 const found=[];const add=(key,severity,title,detail)=>found.push({key,severity,title,detail});
 const fk=db.prepare('PRAGMA foreign_key_check').all();if(fk.length)add('foreign_keys','high','Database records are missing their parent',`${fk.length} rows, first in ${fk[0].table}.`);
 const negative=db.prepare('SELECT COUNT(*) n FROM products WHERE stock<0').get().n;if(negative)add('negative_stock','high','Negative stock',`${negative} products show less than zero pieces.`);
 const drift=db.prepare(`SELECT s.sku,p.stock,(SELECT stock_after FROM inventory_movements m WHERE m.product_id=p.id ORDER BY m.rowid DESC LIMIT 1) AS logged FROM inventory_skus s JOIN products p ON p.id=s.product_id`).all().filter(r=>r.logged!==null&&r.logged!==r.stock);
 if(drift.length)add('stock_drift','high','Stock does not match its movement history',drift.slice(0,10).map(r=>`${r.sku}: ${r.stock} on file, ${r.logged} in history`).join('; '));
 const notes=db.prepare("SELECT COUNT(*) n FROM commerce_notifications WHERE state='pending' AND attempts>=8").get().n;if(notes)add('notifications','high','Order emails could not be sent',`${notes} emails stopped after eight attempts.`);
 const old=db.prepare("SELECT COUNT(*) n FROM orders WHERE status IN ('confirmed','processing') AND created_at<?").get(new Date(Date.now()-2*DAY).toISOString()).n;if(old)add('orders_waiting','medium','Orders waiting more than 48 hours',`${old} confirmed orders are not packed yet.`);
 const refunds=db.prepare("SELECT COUNT(*) n FROM orders WHERE payment_status='refund_required'").get().n;if(refunds)add('refunds_due','high','Refunds waiting for approval',`${refunds} cancelled or returned paid orders need a refund decision.`);
 const cod=db.prepare("SELECT COUNT(*) n FROM orders WHERE status='returned' AND payment_status='collected'").get().n;if(cod)add('cod_returns','medium','Returned cash orders',`${cod} returned cash-on-delivery orders need a refund arranged outside Razorpay.`);
 const booking=db.prepare("SELECT COUNT(*) n FROM logistics_shipments WHERE state='create_uncertain' OR (state='creating' AND created_at<?)").get(new Date(Date.now()-10*MIN).toISOString()).n;if(booking)add('shipments_uncertain','high','Shipments need a manual check',`${booking} booking attempts had an unclear reply from the courier service.`);
 syncAlerts(db,'integrity:',found);return {problems:found.length};
}
function paymentAlerts(db){const r=paymentReport(db);syncAlerts(db,'payment:',r.issues.map(i=>({key:i.kind+':'+(i.orderId||i.reference),severity:'high',title:'Payment check: '+i.kind.replaceAll('_',' '),detail:`${i.orderId?'Order '+i.orderId+'. ':''}${i.detail}`})));return r.issues.length;}
export function saveReport(db,kind,period,from,to){
 const data=businessOverview(db,from,to);
 db.prepare('INSERT INTO business_reports VALUES(?,?,?,?) ON CONFLICT(kind,period) DO UPDATE SET data_json=excluded.data_json,created_at=excluded.created_at').run(kind,period,JSON.stringify(data),at());
 return {period};
}

const pendingWork=db=>db.prepare("SELECT 1 FROM orders WHERE status='pending_payment' LIMIT 1").get()||db.prepare("SELECT 1 FROM commerce_notifications WHERE state='pending' AND attempts<8 LIMIT 1").get();
// every: when to run next. Order jobs run each minute only while something is waiting, so an idle store costs almost nothing.
export const JOBS={
 orders:{title:'Release unpaid orders and send order emails',every:(now,db)=>now+(pendingWork(db)?MIN:15*MIN),async run({db,env,fetcher}){
  const sweep=await sweepPendingPayments(db,env,fetcher);
  // If Razorpay cannot be reached, keep the reservation: the customer may already have paid.
  if(sweep.unreachable?.length)throw new Error(`Could not check ${sweep.unreachable.length} unpaid orders with Razorpay; their stock stays reserved.`);
  const expired=expirePendingOrders(db).expired,mail=await deliverNotifications(db,env,fetcher);return {recovered:sweep.recovered||0,expired,emails:mail.sent};}},
 shipments:{title:'Update courier tracking',every:now=>now+30*MIN,run:({db,env,fetcher})=>logisticsReadiness(env).enabled?syncShipments(db,env,fetcher):{skipped:'Shipping is switched off.'}},
 stock:{title:'Check low stock',every:now=>now+60*MIN,run:({db})=>lowStock(db)},
 settlements:{title:'Download and check payment settlements',every:now=>nextIndia(now,11),async run({db,env,fetcher,now}){const r=await syncSettlements(db,indiaDay(now-DAY),env,fetcher);return {...r,issues:paymentAlerts(db)};}},
 integrity:{title:'Check data for inconsistencies',every:now=>now+6*60*MIN,run:({db})=>integrity(db)},
 advice:{title:'Prepare suggestions for review',every:now=>nextIndia(now,8),run:({db,now})=>({added:evaluateCofounderAutomations(db,new Date(now)).newRecommendations})},
 daily_report:{title:'Daily business report',every:now=>nextIndia(now,7),run:({db,now})=>{const d=indiaDay(now-DAY);return saveReport(db,'daily',d,d,d);}},
 weekly_report:{title:'Weekly management report',every:now=>nextIndia(now,7,1),run:({db,now})=>{const to=indiaDay(now-DAY),from=indiaDay(now-7*DAY);return saveReport(db,'weekly',from,from,to);}},
 cleanup:{title:'Remove expired sign-ins and old job logs',every:now=>nextIndia(now,4),run:({db})=>{const t=Date.now();let n=0;
  for(const table of ['sessions','admin_sessions','ops_staff_sessions','password_resets'])n+=db.prepare(`DELETE FROM ${table} WHERE expires_at<?`).run(t).changes;
  db.prepare('DELETE FROM automation_runs WHERE started_at<?').run(new Date(t-30*DAY).toISOString());return {removed:n};}},
};

export async function runJob(db,name,{env=process.env,fetcher=fetch,now=Date.now(),trigger='schedule'}={}){
 const job=JOBS[name];if(!job)throw Object.assign(new Error('Unknown job.'),{status:404});
 const state=db.prepare('SELECT * FROM automation_jobs WHERE name=?').get(name);
 // Move the slot first: if the process stops midway, the job comes round again instead of looping.
 const normal=job.every(now,db);db.prepare('UPDATE automation_jobs SET next_run_at=? WHERE name=?').run(normal,name);
 const started=Date.now();let status='ok',detail;
 try{detail=JSON.stringify(await job.run({db,env,fetcher,now})??{});}catch(error){status='failed';detail=String(error?.message||error);}
 const failures=status==='ok'?0:(state?.failures||0)+1;
 const retry=status==='failed'&&failures<5?Math.min(normal,now+MIN*2**failures):job.every(now,db);
 db.prepare('UPDATE automation_jobs SET next_run_at=?,last_run_at=?,last_status=?,last_detail=?,failures=? WHERE name=?').run(retry,at(),status,detail.slice(0,1000),failures,name);
 db.prepare('INSERT INTO automation_runs VALUES(?,?,?,?,?,?,?)').run(randomUUID(),name,trigger,status,detail.slice(0,1000),new Date(started).toISOString(),Date.now()-started);
 if(failures>=3)raiseAlert(db,'job:'+name,'high','Scheduled job keeps failing: '+job.title,detail);else if(status==='ok')clearAlert(db,'job:'+name);
 return {name,status,detail:status==='ok'?JSON.parse(detail):detail,failures,nextRunAt:retry};
}
function register(db,now){for(const name of Object.keys(JOBS))db.prepare('INSERT OR IGNORE INTO automation_jobs(name,next_run_at) VALUES(?,?)').run(name,name.endsWith('_report')||name==='settlements'?JOBS[name].every(now,db):now);}
export async function runDueJobs(db,{env=process.env,fetcher=fetch,now=Date.now()}={}){
 if(String(env.AUTOMATION_ENABLED??'true').toLowerCase()==='false')return {ran:[],nextRunAt:null};
 register(db,now);const ran=[];
 for(const row of db.prepare('SELECT name FROM automation_jobs WHERE enabled=1 AND next_run_at<=? ORDER BY next_run_at').all(now))if(JOBS[row.name])ran.push(await runJob(db,row.name,{env,fetcher,now}));
 await emailAlerts(db,env,fetcher).catch(()=>{});
 return {ran,nextRunAt:nextRun(db)};
}
export function nextRun(db){return db.prepare('SELECT MIN(next_run_at) t FROM automation_jobs WHERE enabled=1').get().t;}
// Public health answer: whether the scheduler is alive, without names, counts or details.
export function jobsHealth(db,{env=process.env,now=Date.now()}={}){
 if(String(env.AUTOMATION_ENABLED??'true').toLowerCase()==='false')return {state:'off',lastRunAt:null};
 const r=db.prepare('SELECT MIN(next_run_at) due,MAX(last_run_at) last,MAX(failures) failures FROM automation_jobs WHERE enabled=1').get();
 return {state:!r.last?'waiting':r.due<now-30*MIN?'late':r.failures>=3?'failing':'ok',lastRunAt:r.last||null};
}
// New work should not wait for the idle slot.
export function wakeOrders(db){if(!pendingWork(db))return false;const soon=Date.now()+MIN;return db.prepare("UPDATE automation_jobs SET next_run_at=? WHERE name='orders' AND next_run_at>?").run(soon,soon).changes>0;}

// Only to the owner's own configured address, only for serious alerts, once per alert.
async function emailAlerts(db,env,fetcher){
 if(!flag(env.ADMIN_ALERT_EMAILS)||!env.RESEND_API_KEY||!env.MAIL_FROM||!env.ADMIN_EMAIL)return;
 const rows=db.prepare("SELECT * FROM admin_alerts WHERE state='open' AND severity='high' AND emailed_at IS NULL ORDER BY first_at LIMIT 20").all();if(!rows.length)return;
 const id=createHash('sha256').update(rows.map(r=>r.key+r.first_at+r.occurrences).join()).digest('hex');
 const r=await fetcher('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':id},body:JSON.stringify({from:env.MAIL_FROM,to:[env.ADMIN_EMAIL],subject:`ASRYO: ${rows.length} item${rows.length>1?'s':''} need attention`,text:rows.map(a=>`${a.title}\n${a.detail}`).join('\n\n')+`\n\n${env.APP_ORIGIN||''}/admin-dashboard`}),signal:AbortSignal.timeout(15000)});
 if(r.ok)for(const a of rows)db.prepare('UPDATE admin_alerts SET emailed_at=? WHERE key=?').run(at(),a.key);
}
export function automationOverview(db){
 register(db,Date.now());
 return {jobs:db.prepare('SELECT * FROM automation_jobs').all().filter(j=>JOBS[j.name]).map(j=>({name:j.name,title:JOBS[j.name].title,enabled:Boolean(j.enabled),nextRunAt:new Date(j.next_run_at).toISOString(),lastRunAt:j.last_run_at,lastStatus:j.last_status,lastDetail:j.last_detail,failures:j.failures})),
  runs:db.prepare('SELECT name,trigger,status,detail,started_at AS startedAt,ms FROM automation_runs ORDER BY started_at DESC,rowid DESC LIMIT 50').all(),
  alerts:db.prepare("SELECT key,severity,title,detail,state,occurrences,first_at AS firstAt,last_at AS lastAt,handled_by AS handledBy FROM admin_alerts ORDER BY CASE state WHEN 'open' THEN 0 WHEN 'acknowledged' THEN 1 ELSE 2 END,CASE severity WHEN 'high' THEN 0 ELSE 1 END,last_at DESC LIMIT 100").all(),
  reports:db.prepare('SELECT kind,period,created_at AS createdAt FROM business_reports ORDER BY created_at DESC,period DESC LIMIT 60').all()};
}
