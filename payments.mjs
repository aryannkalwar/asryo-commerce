// Payment reconciliation on top of commerce.mjs: missed-webhook recovery, settlement ledger
// and a discrepancy report. It reads from Razorpay; it never captures, refunds or moves money.
import {gatewayRequest,gatewayReadiness,reconcilePayment} from './commerce.mjs';
import {runTransaction} from './db-transaction.mjs';

const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const at=()=>new Date().toISOString();
const paise=v=>Number.isSafeInteger(v)?v:0;

export function initPayments(db){
 db.exec(`CREATE TABLE IF NOT EXISTS payment_ledger (
  entity_id TEXT PRIMARY KEY,type TEXT NOT NULL,payment_id TEXT,gateway_order_id TEXT,order_id TEXT,
  amount_paise INTEGER NOT NULL,credit_paise INTEGER NOT NULL,debit_paise INTEGER NOT NULL,
  fee_paise INTEGER NOT NULL,fee_tax_paise INTEGER NOT NULL,settlement_id TEXT,settled INTEGER NOT NULL,
  business_day TEXT NOT NULL,updated_at TEXT NOT NULL
 );
 CREATE TABLE IF NOT EXISTS payment_syncs (day TEXT PRIMARY KEY,entries INTEGER NOT NULL,synced_at TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS payment_ledger_order ON payment_ledger(order_id);`);
}

// A webhook can be lost. Ask the provider about unpaid orders before their reservation expires.
export async function sweepPendingPayments(db,env=process.env,fetcher=fetch,now=new Date()){
 if(!gatewayReadiness(env).enabled)return {skipped:'Online payments are switched off.'};
 const ago=m=>new Date(now.getTime()-m*60000).toISOString();
 const rows=db.prepare(`SELECT c.order_id,c.gateway_order_id FROM commerce_checkouts c JOIN orders o ON o.id=c.order_id
  WHERE o.status='pending_payment' AND c.gateway_state='ready' AND c.released=0 AND c.created_at<?
  AND NOT EXISTS(SELECT 1 FROM commerce_events e WHERE e.order_id=c.order_id AND e.kind='provider_reconciled' AND e.created_at>?) ORDER BY c.created_at LIMIT 20`).all(ago(10),ago(10));
 let recovered=0;const unreachable=[];
 for(const row of rows)try{await reconcilePayment(db,row.order_id,row.gateway_order_id,env,fetcher);
  if(db.prepare('SELECT payment_status FROM orders WHERE id=?').get(row.order_id).payment_status==='paid')recovered++;}
  catch(error){unreachable.push({orderId:row.order_id,error:error.message});}
 return {checked:rows.length,recovered,unreachable};
}

export async function syncSettlements(db,day,env=process.env,fetcher=fetch){
 if(!gatewayReadiness(env).enabled)return {skipped:'Online payments are switched off.'};
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day||''))fail(400,'Choose a valid settlement date.');
 const [year,month,date]=day.split('-'),items=[];
 for(let skip=0;skip<10000;skip+=1000){
  const page=await gatewayRequest(env,`/settlements/recon/combined?year=${year}&month=${month}&day=${date}&count=1000&skip=${skip}`,{},fetcher);
  if(!Array.isArray(page.items))fail(502,'The settlement report could not be read.');
  items.push(...page.items);if(page.items.length<1000)break;
 }
 return runTransaction(db,()=>{
  const find=db.prepare('SELECT order_id FROM commerce_checkouts WHERE gateway_payment_id=? OR gateway_order_id=?');
  const save=db.prepare(`INSERT INTO payment_ledger VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(entity_id) DO UPDATE SET
   order_id=excluded.order_id,amount_paise=excluded.amount_paise,credit_paise=excluded.credit_paise,debit_paise=excluded.debit_paise,fee_paise=excluded.fee_paise,
   fee_tax_paise=excluded.fee_tax_paise,settlement_id=excluded.settlement_id,settled=excluded.settled,updated_at=excluded.updated_at`);
  for(const x of items){
   if(!x?.entity_id)continue;
   const payment=x.type==='payment'?x.entity_id:x.payment_id||null,match=find.get(payment||'',x.order_id||'');
   save.run(String(x.entity_id),String(x.type||'other'),payment,x.order_id||null,match?.order_id||null,paise(x.amount),paise(x.credit),paise(x.debit),paise(x.fee),paise(x.tax),x.settlement_id||null,x.settled?1:0,day,at());
  }
  db.prepare('INSERT INTO payment_syncs VALUES(?,?,?) ON CONFLICT(day) DO UPDATE SET entries=excluded.entries,synced_at=excluded.synced_at').run(day,items.length,at());
  return {day,entries:items.length};
 });
}

export function paymentReport(db,from='0000-01-01',to='9999-12-31',now=new Date()){
 const rows=db.prepare('SELECT * FROM payment_ledger WHERE business_day>=? AND business_day<=? ORDER BY business_day').all(from,to);
 const sum=(type,key)=>rows.filter(r=>r.type===type).reduce((n,r)=>n+r[key],0);
 const issues=[];
 for(const r of db.prepare("SELECT l.*,o.total_paise,o.payment_status FROM payment_ledger l LEFT JOIN orders o ON o.id=l.order_id WHERE l.type IN ('payment','refund')").all()){
  if(!r.order_id){issues.push({kind:'unknown_'+r.type,reference:r.entity_id,amountPaise:r.amount_paise,detail:'Razorpay lists this, but no ASRYO order matches.'});continue;}
  if(r.type==='payment'&&r.amount_paise!==r.total_paise)issues.push({kind:'amount_mismatch',orderId:r.order_id,reference:r.entity_id,amountPaise:r.amount_paise,detail:'The paid amount differs from the order total.'});
  if(r.type==='payment'&&!['paid','refund_required','refund_pending','refunded'].includes(r.payment_status))issues.push({kind:'paid_not_recorded',orderId:r.order_id,reference:r.entity_id,amountPaise:r.amount_paise,detail:'Razorpay settled this payment but the order is not marked paid.'});
  if(r.type==='refund'&&!['refund_pending','refunded'].includes(r.payment_status))issues.push({kind:'refund_not_recorded',orderId:r.order_id,reference:r.entity_id,amountPaise:r.amount_paise,detail:'Razorpay shows a refund that the order does not.'});
 }
 // Only judge payments as unsettled when a later settlement day has actually been downloaded.
 const latest=db.prepare('SELECT MAX(day) d FROM payment_syncs').get().d,cutoff=new Date(now.getTime()-5*86400000).toISOString();
 if(latest&&latest>=cutoff.slice(0,10))for(const o of db.prepare(`SELECT o.id,o.total_paise,c.gateway_payment_id FROM orders o JOIN commerce_checkouts c ON c.order_id=o.id
  WHERE o.payment_method='razorpay' AND o.payment_status IN ('paid','refund_required','refund_pending','refunded') AND o.created_at<? AND o.created_at>=(SELECT MIN(day) FROM payment_syncs)
  AND NOT EXISTS(SELECT 1 FROM payment_ledger l WHERE l.payment_id=c.gateway_payment_id AND l.type='payment')`).all(cutoff))issues.push({kind:'not_settled',orderId:o.id,reference:o.gateway_payment_id,amountPaise:o.total_paise,detail:'Paid more than five days ago and still not in a settlement report.'});
 const stuck=db.prepare("SELECT order_id FROM commerce_checkouts WHERE gateway_state='uncertain' AND released=0").all();
 for(const s of stuck)issues.push({kind:'setup_uncertain',orderId:s.order_id,detail:'Payment setup had an unclear reply. Reconcile with the Razorpay order number; stock stays reserved until then.'});
 return {from,to,lastSyncedDay:latest||null,entries:rows.length,collectedPaise:sum('payment','amount_paise'),refundedPaise:sum('refund','amount_paise'),
  feesPaise:rows.reduce((n,r)=>n+r.fee_paise,0),feeTaxPaise:rows.reduce((n,r)=>n+r.fee_tax_paise,0),
  settledPaise:rows.filter(r=>r.settled).reduce((n,r)=>n+r.credit_paise-r.debit_paise,0),issues};
}
