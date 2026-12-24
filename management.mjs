// Central administration: business overview, customers, enquiries, catalogue and collections,
// activity history, exports, and the admin routes for shipping, payments and automation.
import {randomUUID} from 'node:crypto';
import {managementReport,recordAudit,reportCSV} from './operations.mjs';
import {runTransaction} from './db-transaction.mjs';
import {paymentReport,syncSettlements} from './payments.mjs';
import {listShipments,createShipment,cancelShipment,resolveUncertain,billShipment,receiveReturn,serviceability,syncShipments,logisticsReadiness} from './logistics.mjs';
import {automationOverview,runJob,reviewAlert,JOBS} from './automation.mjs';
import {orderDetail} from './commerce.mjs';

const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const at=()=>new Date().toISOString();
const text=(v,max=250)=>String(v??'').trim().slice(0,max);
const emailOK=v=>/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v);

export function initManagement(db){
 db.exec(`CREATE TABLE IF NOT EXISTS customer_enquiries (
  id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL,message TEXT NOT NULL,order_reference TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'new',note TEXT NOT NULL DEFAULT '',handled_by TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL
 );
 CREATE TABLE IF NOT EXISTS catalogue_archive (product_id TEXT PRIMARY KEY REFERENCES products(id),actor TEXT NOT NULL,archived_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS catalogue_collections (
  slug TEXT PRIMARY KEY,name TEXT NOT NULL,description TEXT NOT NULL,state TEXT NOT NULL,launch_at TEXT,
  product_ids_json TEXT NOT NULL,revision INTEGER NOT NULL,updated_at TEXT NOT NULL
 );`);
}

export function businessOverview(db,from='0000-01-01',to='9999-12-31'){
 const report=managementReport(db,from,to),payments=paymentReport(db,from,to);
 const inRange="date(created_at,'+5 hours','+30 minutes')>=? AND date(created_at,'+5 hours','+30 minutes')<=? AND status<>'legacy_preview'";
 const byStatus=Object.fromEntries(db.prepare(`SELECT status,COUNT(*) n FROM orders WHERE ${inRange} GROUP BY status`).all(from,to).map(r=>[r.status,r.n]));
 const orders=db.prepare(`SELECT COUNT(*) n,COALESCE(SUM(CASE WHEN status NOT IN ('cancelled','pending_payment') THEN total_paise ELSE 0 END),0) booked FROM orders WHERE ${inRange}`).get(from,to);
 const now=sql=>db.prepare(sql).get();
 const due=now("SELECT COUNT(*) n,COALESCE(SUM(total_paise),0) v FROM orders WHERE payment_status='due_on_delivery' AND status NOT IN ('cancelled','returned')");
 const online=now("SELECT COUNT(*) n,COALESCE(SUM(total_paise),0) v FROM orders WHERE status='pending_payment'");
 const refundsDue=now("SELECT COUNT(*) n,COALESCE(SUM(total_paise),0) v FROM orders WHERE payment_status IN ('refund_required','refund_pending')");
 const refunded=db.prepare("SELECT COUNT(*) n,COALESCE(SUM(amount_paise),0) v FROM commerce_refunds WHERE state='processed' AND date(updated_at,'+5 hours','+30 minutes')>=? AND date(updated_at,'+5 hours','+30 minutes')<=?").get(from,to);
 const stock=db.prepare('SELECT p.stock,c.unit_cost_paise cost FROM products p LEFT JOIN ops_unit_costs c ON c.product_id=p.id WHERE p.stock>0').all();
 const gross=report.unknownCostOrders?null:report.recognizedSalesPaise-report.knownCogsPaise;
 return {from,to,timeZone:'Asia/Kolkata',
  orders:{count:orders.n,bookedPaise:orders.booked,byStatus},
  revenuePaise:report.recognizedSalesPaise,includedGstPaise:report.includedOutputGstPaise,costOfGoodsPaise:report.knownCogsPaise,unknownCostOrders:report.unknownCostOrders,
  expensesPaise:report.operatingExpensesPaise,inventoryPurchasesPaise:report.inventoryPurchasesPaise,gatewayFeesPaise:payments.feesPaise,
  grossProfitPaise:gross,netProfitPaise:gross===null?null:gross-report.operatingExpensesPaise-payments.feesPaise,
  pendingPayments:{online:{count:online.n,paise:online.v},cashOnDelivery:{count:due.n,paise:due.v}},
  refunds:{due:{count:refundsDue.n,paise:refundsDue.v},processed:{count:refunded.n,paise:refunded.v}},
  returns:(byStatus.return_requested||0)+(byStatus.returned||0),
  inventory:{pieces:stock.reduce((n,x)=>n+x.stock,0),valuePaise:stock.reduce((n,x)=>n+(x.cost===null?0:x.stock*x.cost),0),piecesWithoutCost:stock.filter(x=>x.cost===null).reduce((n,x)=>n+x.stock,0)},
  openAlerts:now("SELECT COUNT(*) n FROM admin_alerts WHERE state='open'").n,
  notes:['Revenue counts delivered and paid orders only, without GST.','Profit stays blank until every delivered order has a confirmed garment cost.','Do not also enter Razorpay fees as expenses: they are taken from settlement reports.']};
}

// ---- Customers ------------------------------------------------------------------------------
export function customerList(db,q=''){
 const like='%'+text(q,100).toLowerCase().replace(/[%_\\]/g,'\\$&')+'%';
 return db.prepare(`SELECT c.id,c.email,c.verified_at AS verifiedAt,c.created_at AS createdAt,COUNT(o.id) AS orders,
  COALESCE(SUM(CASE WHEN o.status='delivered' AND o.payment_status IN ('paid','collected') THEN o.total_paise ELSE 0 END),0) AS spentPaise,MAX(o.created_at) AS lastOrderAt
  FROM customers c LEFT JOIN orders o ON o.customer_id=c.id WHERE lower(c.email) LIKE ? ESCAPE '\\' GROUP BY c.id ORDER BY c.created_at DESC LIMIT 200`).all(like);
}
export function customerProfile(db,id){
 const c=db.prepare('SELECT id,email,verified_at AS verifiedAt,created_at AS createdAt FROM customers WHERE id=?').get(String(id));if(!c)fail(404,'Customer not found.');
 const consent=db.prepare('SELECT consent_at AS consentAt,verified_at AS verifiedAt,unsubscribed_at AS unsubscribedAt,design_preference AS design,size_preference AS size FROM early_access WHERE email=?').get(c.email)||null;
 return {...c,consent,orders:db.prepare('SELECT * FROM orders WHERE customer_id=? ORDER BY created_at DESC LIMIT 100').all(c.id).map(o=>orderDetail(db,o)),
  enquiries:db.prepare('SELECT id,message,order_reference AS orderReference,state,created_at AS createdAt FROM customer_enquiries WHERE email=? ORDER BY created_at DESC LIMIT 50').all(c.email)};
}
export function createEnquiry(db,input,env=process.env){
 if(String(env.ENQUIRIES_ENABLED).toLowerCase()!=='true')fail(503,'The contact form is not open yet.');
 const name=text(input.name,100),email=text(input.email,254).toLowerCase(),message=text(input.message,3000);
 if(text(input.website))return {received:true}; // Hidden field: only bots fill it in.
 if(name.length<2||!emailOK(email)||message.length<10)fail(400,'Enter your name, a valid email and a message of at least 10 characters.');
 db.prepare('INSERT INTO customer_enquiries(id,name,email,message,order_reference,created_at,updated_at) VALUES(?,?,?,?,?,?,?)').run(randomUUID(),name,email,message,text(input.orderReference,60),at(),at());
 return {received:true};
}

// ---- Catalogue ------------------------------------------------------------------------------
export const isArchived=(db,id)=>Boolean(db.prepare('SELECT 1 FROM catalogue_archive WHERE product_id=?').get(id));
export function createProduct(db,input,actor){
 const name=text(input.name,120),type=text(input.type,60),image=text(input.image,150),description=text(input.description,2500);
 if(name.length<2||type.length<2)fail(400,'Enter a product name and type.');
 if(!/^[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(webp|png|jpe?g|avif)$/.test(image))fail(400,'Enter the file name of an image already in the ASRYO assets folder.');
 const id=(name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'design')+'-'+randomUUID().slice(0,6);
 return runTransaction(db,()=>{db.prepare("INSERT INTO products(id,name,category,type,image,description,price_paise,stock,active,options_json,updated_at) VALUES(?,?,'clothing',?,?,?,NULL,NULL,0,'[]',?)").run(id,name,type,image,description,at());recordAudit(db,actor,'created','product',id,{name});return {id};});
}
export function archiveProduct(db,id,archive,actor){
 if(!db.prepare('SELECT 1 FROM products WHERE id=?').get(id))fail(404,'Product not found.');
 return runTransaction(db,()=>{
  if(archive){db.prepare('INSERT OR IGNORE INTO catalogue_archive VALUES(?,?,?)').run(id,actor.email||actor.role,at());
   db.prepare('UPDATE products SET active=0,updated_at=? WHERE id=? OR id IN (SELECT product_id FROM inventory_skus WHERE parent_id=?)').run(at(),id,id);}
  else db.prepare('DELETE FROM catalogue_archive WHERE product_id=?').run(id); // Comes back unpublished; publishing is a separate decision.
  recordAudit(db,actor,archive?'archived':'restored','product',id);return {ok:true};});
}
export function saveCollection(db,slug,input,actor){
 if(!/^[a-z0-9][a-z0-9-]{1,59}$/.test(slug))fail(400,'Use a short web name: small letters, numbers and dashes.');
 const ids=[...new Set((Array.isArray(input.productIds)?input.productIds:[]).map(String))].slice(0,200),launch=text(input.launchAt,40);
 if(text(input.name,120).length<2||!['draft','published','archived'].includes(input.state)||(launch&&Number.isNaN(Date.parse(launch))))fail(400,'Enter a collection name, state and valid launch time.');
 if(ids.some(id=>!db.prepare('SELECT 1 FROM products WHERE id=?').get(id)||isArchived(db,id)))fail(400,'Choose existing products that are not archived.');
 if(input.state==='published'&&actor.role!=='owner')fail(403,'Only the ASRYO owner can publish a collection.');
 return runTransaction(db,()=>{const old=db.prepare('SELECT revision FROM catalogue_collections WHERE slug=?').get(slug);if((old?.revision||0)!==input.expectedRevision)fail(409,'This collection changed. Refresh before saving.');
  db.prepare(`INSERT INTO catalogue_collections VALUES(?,?,?,?,?,?,1,?) ON CONFLICT(slug) DO UPDATE SET name=excluded.name,description=excluded.description,state=excluded.state,launch_at=excluded.launch_at,product_ids_json=excluded.product_ids_json,revision=catalogue_collections.revision+1,updated_at=excluded.updated_at`)
   .run(slug,text(input.name,120),text(input.description,1000),input.state,launch?new Date(launch).toISOString():null,JSON.stringify(ids),at());
  recordAudit(db,actor,old?'updated':'created','collection',slug,{state:input.state});return {ok:true};});
}
const collections=db=>db.prepare('SELECT * FROM catalogue_collections ORDER BY name').all().map(({product_ids_json,...c})=>({...c,productIds:JSON.parse(product_ids_json)}));
export function publicCollections(db,catalogue){
 const visible=new Map(catalogue.flatMap(p=>[[p.id,p.id],...(p.variant?[[p.variant.parentProductId,p.id]]:[])]));
 return collections(db).filter(c=>c.state==='published'&&(!c.launch_at||c.launch_at<=at())).map(c=>({slug:c.slug,name:c.name,description:c.description,productIds:c.productIds.filter(id=>visible.has(id)).map(id=>visible.get(id))}));
}

// ---- History and exports ----------------------------------------------------------------------
export function activity(db,limit=200){
 return db.prepare(`SELECT created_at AS at,actor,action,entity_type AS type,entity_id AS id,detail_json AS detail FROM ops_audit
  UNION ALL SELECT created_at,COALESCE(json_extract(detail_json,'$.actor'),'system'),kind,'order',order_id,detail_json FROM commerce_events
  UNION ALL SELECT created_at,'stock',reason,'stock',product_id,json_object('change',delta,'reference',reference) FROM inventory_movements ORDER BY 1 DESC LIMIT ?`).all(limit).map(x=>({...x,detail:JSON.parse(x.detail||'{}')}));
}
const csv=rows=>rows.map(r=>r.map(v=>{let t=String(v??'');if(typeof v!=='number'&&/^[=+@\-\t\r]/.test(t))t="'"+t;return '"'+t.replaceAll('"','""')+'"';}).join(',')).join('\r\n')+'\r\n';
export function exportCSV(db,name){
 if(name==='orders')return csv([['order','created','status','payment','method','total_paise','shipping_paise','pincode'],...db.prepare("SELECT * FROM orders ORDER BY created_at").all().map(o=>[o.id,o.created_at,o.status,o.payment_status,o.payment_method,o.total_paise,o.shipping_paise,JSON.parse(o.shipping_json||'{}').postalCode])]);
 if(name==='customers')return csv([['email','verified','created','orders','delivered_spend_paise'],...customerList(db).map(c=>[c.email,c.verifiedAt,c.createdAt,c.orders,c.spentPaise])]);
 if(name==='inventory')return csv([['product','sku','size','colour','stock','price_paise','unit_cost_paise'],...db.prepare('SELECT p.name,s.sku,s.size,s.colour,p.stock,p.price_paise,c.unit_cost_paise FROM products p LEFT JOIN inventory_skus s ON s.product_id=p.id LEFT JOIN ops_unit_costs c ON c.product_id=p.id ORDER BY p.name').all().map(r=>Object.values(r))]);
 if(name==='finance')return reportCSV(managementReport(db));
 fail(404,'Export not found.');
}

// ---- Routes -----------------------------------------------------------------------------------
export async function handleManagement({db,req,res,path,url,actor,json,jsonBody}){
 const p=path.slice('/api/admin/'.length),m=req.method,q=k=>url.searchParams.get(k)||undefined,body=(max=16384)=>jsonBody(req,max);let x;
 const send=(value,status=200)=>{json(res,status,value);return true;};
 const range=()=>{const from=q('from')||'0000-01-01',to=q('to')||'9999-12-31';return [from,to];};
 if(m==='GET'){
  if(p==='dashboard')return send({actor,overview:businessOverview(db,...range()),recent:db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 8').all().map(o=>({id:o.id,status:o.status,paymentStatus:o.payment_status,totalPaise:o.total_paise,createdAt:o.created_at})),
   alerts:db.prepare("SELECT key,severity,title,detail FROM admin_alerts WHERE state='open' ORDER BY CASE severity WHEN 'high' THEN 0 ELSE 1 END,last_at DESC LIMIT 8").all()});
  if(p==='customers')return send({customers:customerList(db,q('q'))});
  if(x=p.match(/^customers\/([a-f0-9-]{36})$/))return send(customerProfile(db,x[1]));
  if(p==='enquiries')return send({enquiries:db.prepare('SELECT * FROM customer_enquiries ORDER BY created_at DESC LIMIT 200').all()});
  if(p==='audit')return send({activity:activity(db)});
  if(p==='automation')return send(automationOverview(db));
  if(x=p.match(/^automation\/reports\/(daily|weekly)\/(\d{4}-\d{2}-\d{2})$/)){const r=db.prepare('SELECT * FROM business_reports WHERE kind=? AND period=?').get(x[1],x[2]);if(!r)fail(404,'Report not found.');return send({kind:r.kind,period:r.period,createdAt:r.created_at,data:JSON.parse(r.data_json)});}
  if(p==='payments')return send(paymentReport(db,...range()));
  if(p==='logistics')return send({readiness:logisticsReadiness(),shipments:listShipments(db)});
  if(p==='catalogue')return send({collections:collections(db),archived:db.prepare('SELECT a.product_id AS id,p.name,a.archived_at AS archivedAt,a.actor FROM catalogue_archive a JOIN products p ON p.id=a.product_id ORDER BY a.archived_at DESC').all()});
  if(x=p.match(/^export\/(orders|customers|inventory|finance)\.csv$/)){const out=exportCSV(db,x[1]);recordAudit(db,actor,'exported','data',x[1]);res.statusCode=200;res.setHeader('Content-Type','text/csv; charset=utf-8');res.setHeader('Cache-Control','private, no-store');res.setHeader('Content-Disposition',`attachment; filename="asryo-${x[1]}.csv"`);res.end(out);return true;}
 }
 if(m==='PATCH'){
  if(x=p.match(/^enquiries\/([a-f0-9-]{36})$/)){const i=await body(8192);if(!['new','in_progress','closed'].includes(i.state))fail(400,'Choose a valid state.');if(!db.prepare('UPDATE customer_enquiries SET state=?,note=?,handled_by=?,updated_at=? WHERE id=?').run(i.state,text(i.note,2000),actor.email||actor.role,at(),x[1]).changes)fail(404,'Enquiry not found.');recordAudit(db,actor,'updated','enquiry',x[1],{state:i.state});return send({ok:true});}
  if(p==='automation/alerts'){const i=await body(2048);return send(reviewAlert(db,text(i.key,200),i.state,actor));}
  if(x=p.match(/^automation\/jobs\/([a-z_]+)$/)){const i=await body(1024);if(!JOBS[x[1]]||typeof i.enabled!=='boolean')fail(400,'Choose a job and whether it runs.');automationOverview(db);db.prepare('UPDATE automation_jobs SET enabled=? WHERE name=?').run(i.enabled?1:0,x[1]);recordAudit(db,actor,i.enabled?'enabled':'paused','job',x[1]);return send({ok:true});}
 }
 if(m==='PUT'&&(x=p.match(/^catalogue\/collections\/([a-z0-9-]{1,60})$/)))return send(saveCollection(db,x[1],await body(),actor));
 if(m==='POST'){
  if(x=p.match(/^automation\/jobs\/([a-z_]+)\/run$/)){automationOverview(db);recordAudit(db,actor,'started','job',x[1]);return send(await runJob(db,x[1],{trigger:'manual'}));}
  if(p==='payments/sync')return send(await syncSettlements(db,(await body(1024)).day));
  if(p==='logistics/quote')return send(await serviceability(db,await body(2048)));
  if(p==='logistics/sync')return send(await syncShipments(db));
  if(p==='logistics/shipments'){const i=await body(4096);return send(await createShipment(db,i.orderId,i,actor),201);}
  if(x=p.match(/^logistics\/shipments\/([a-f0-9-]{36})\/(cancel|resolve|bill)$/)){const i=await body(4096);return send(x[2]==='cancel'?await cancelShipment(db,x[1],actor):x[2]==='resolve'?resolveUncertain(db,x[1],i,actor):billShipment(db,x[1],i,actor));}
  if(x=p.match(/^logistics\/returns\/([a-f0-9-]{36})$/))return send(receiveReturn(db,x[1],await body(),actor));
  if(p==='catalogue/products')return send(createProduct(db,await body(),actor),201);
  if(x=p.match(/^catalogue\/products\/([a-zA-Z0-9-]{1,100})\/(archive|restore)$/))return send(archiveProduct(db,x[1],x[2]==='archive',actor));
 }
 return false;
}
