// Shipping: Shiprocket integration with a built-in simulator.
//
// SHIPROCKET_MODE
//   disabled  (default) nothing is contacted.
//   simulated no network at all; deterministic answers for tests and demos. Refused in production
//             or when the store accepts real orders, so a simulated AWB can never reach a customer.
//   readonly  real credentials, but only pincode checks and tracking. Never creates or books anything.
//   live      creates real, chargeable shipments. Also needs LIVE_SHIPPING_APPROVED=true.
//
// Each provider step is saved before the next one starts, so a retry resumes where it stopped.
// An unclear reply while CREATING a shipment is never retried automatically: that could book twice.
import {createHash,randomUUID,timingSafeEqual} from 'node:crypto';
import {runTransaction} from './db-transaction.mjs';
import {updateOrder} from './commerce.mjs';
import {expenseCreate,recordAudit} from './operations.mjs';
import {recordStockMovement,skuMetadata} from './inventory.mjs';

const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const at=()=>new Date().toISOString();
const text=(v,max=250)=>String(v??'').trim().slice(0,max);
const flag=v=>String(v).toLowerCase()==='true';
const pin=v=>/^[1-9]\d{5}$/.test(String(v??''));
const BASE='https://apiv2.shiprocket.in/v1/external';

export function initLogistics(db){
 db.exec(`CREATE TABLE IF NOT EXISTS logistics_shipments (
  id TEXT PRIMARY KEY,order_id TEXT NOT NULL REFERENCES orders(id),direction TEXT NOT NULL,mode TEXT NOT NULL,
  state TEXT NOT NULL,provider_order_id TEXT,provider_shipment_id TEXT UNIQUE,courier_id TEXT,courier_name TEXT,
  awb TEXT UNIQUE,label_url TEXT,pickup_at TEXT,weight_grams INTEGER NOT NULL,quoted_paise INTEGER,
  billed_paise INTEGER,billed_reference TEXT,expense_id TEXT,last_status TEXT,last_synced_at TEXT,last_error TEXT,
  created_at TEXT NOT NULL,updated_at TEXT NOT NULL,UNIQUE(order_id,direction)
 );
 CREATE TABLE IF NOT EXISTS logistics_events (
  id TEXT PRIMARY KEY,shipment_id TEXT NOT NULL REFERENCES logistics_shipments(id),status TEXT NOT NULL,
  detail TEXT NOT NULL,occurred_at TEXT NOT NULL,created_at TEXT NOT NULL
 );
 CREATE TABLE IF NOT EXISTS logistics_return_checks (
  order_id TEXT PRIMARY KEY REFERENCES orders(id),request_id TEXT NOT NULL UNIQUE,items_json TEXT NOT NULL,
  note TEXT NOT NULL,actor TEXT NOT NULL,created_at TEXT NOT NULL
 );
 CREATE INDEX IF NOT EXISTS logistics_events_shipment ON logistics_events(shipment_id,occurred_at);`);
}

export function logisticsReadiness(env=process.env){
 const mode=env.SHIPROCKET_MODE||'disabled',blockers=[];
 const production=env.NODE_ENV==='production'||flag(env.STORE_READY)&&env.NODE_ENV!=='test';
 if(mode==='disabled')blockers.push('Shipping integration is switched off.');
 else if(!['simulated','readonly','live'].includes(mode))blockers.push('Unknown SHIPROCKET_MODE.');
 else{
  if(mode==='simulated'&&production)blockers.push('Simulated shipping is not allowed on a production or open store.');
  if(mode!=='simulated'&&(!env.SHIPROCKET_EMAIL||!env.SHIPROCKET_PASSWORD))blockers.push('Shiprocket API user credentials are not configured.');
  if(!pin(env.PICKUP_PINCODE))blockers.push('Pickup PIN code is not configured.');
  if(mode==='live'&&!flag(env.LIVE_SHIPPING_APPROVED))blockers.push('Live shipments are not approved.');
  if(mode==='live'&&!text(env.PICKUP_LOCATION))blockers.push('The Shiprocket pickup location name is not configured.');
 }
 const enabled=!blockers.length;
 return {mode,enabled,canCreate:enabled&&['simulated','live'].includes(mode),blockers};
}

// ---- Provider client -------------------------------------------------------------------------
let session={key:null,token:null,until:0};
async function call(env,method,path,body,fetcher,retried=false){
 if((env.SHIPROCKET_MODE||'')==='simulated')return simulate(method,path,body);
 const key=createHash('sha256').update(`${env.SHIPROCKET_EMAIL}\n${env.SHIPROCKET_PASSWORD}`).digest('hex');
 if(session.key!==key||session.until<Date.now()){
  const login=await fetcher(BASE+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:env.SHIPROCKET_EMAIL,password:env.SHIPROCKET_PASSWORD}),signal:AbortSignal.timeout(15000)}).catch(()=>null);
  const value=await login?.json().catch(()=>null);
  if(!login?.ok||!value?.token)throw Object.assign(new Error('Shiprocket sign-in failed.'),{status:502,definite:true});
  // Published token lifetimes differ (24 hours to 10 days): renew well inside the shorter one. Memory only, never stored.
  session={key,token:value.token,until:Date.now()+12*3600*1000};
 }
 let response;
 try{response=await fetcher(BASE+path,{method,headers:{Authorization:`Bearer ${session.token}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)});}
 catch{throw Object.assign(new Error('Shiprocket did not answer.'),{status:503,uncertain:true});}
 if(response.status===401&&!retried){session={key:null,token:null,until:0};return call(env,method,path,body,fetcher,true);}
 const value=await response.json().catch(()=>null);
 if(response.status>=500||!value)throw Object.assign(new Error('Shiprocket returned an unclear reply.'),{status:502,uncertain:true});
 if(!response.ok)throw Object.assign(new Error('Shiprocket refused the request: '+text(value.message||response.status,160)),{status:502,definite:true});
 return value;
}

// Deterministic stand-in. PIN codes starting 799 are unserviceable; 798 has no cash on delivery.
export const simulator={statuses:new Map()};
function simulate(method,path,body){
 const id=s=>parseInt(createHash('sha256').update(String(s)).digest('hex').slice(0,8),16);
 if(path.startsWith('/courier/serviceability/')){
  const q=new URL(path,BASE).searchParams,to=q.get('delivery_postcode');
  if(to.startsWith('799')||(to.startsWith('798')&&q.get('cod')==='1'))return {status:404,message:'No courier available'};
  const kg=Math.max(1,Math.ceil(Number(q.get('weight'))/0.5));
  return {status:200,data:{available_courier_companies:[
   {courier_company_id:9001,courier_name:'SIMULATED Surface',rate:45*kg+Number(q.get('cod'))*30,etd_days:'5',cod:1},
   {courier_company_id:9002,courier_name:'SIMULATED Air',rate:80*kg+Number(q.get('cod'))*30,etd_days:'2',cod:1}]}};
 }
 if(path==='/orders/create/adhoc'||path==='/orders/create/return'){const n=id(path+body.order_id);return {order_id:'SIM-O'+n,shipment_id:'SIM-S'+n,status:'NEW'};}
 if(path==='/courier/assign/awb')return {awb_assign_status:1,response:{data:{awb_code:'SIM'+id(body.shipment_id),courier_company_id:body.courier_id||9001,courier_name:'SIMULATED Surface',freight_charges:45}}};
 if(path==='/courier/generate/label')return {label_created:1,label_url:'https://example.invalid/simulated-label.pdf'};
 if(path==='/courier/generate/pickup')return {pickup_status:1,response:{pickup_scheduled_date:new Date(Date.now()+86400000).toISOString()}};
 if(path==='/orders/cancel')return {message:'cancelled'};
 if(path.startsWith('/courier/track/awb/')){const awb=path.split('/').pop();return {tracking_data:{shipment_track:[{current_status:simulator.statuses.get(awb)||'AWB Assigned',updated_time_stamp:at()}]}};}
 throw Object.assign(new Error('Simulator does not support '+method+' '+path),{status:500,definite:true});
}

// ---- Serviceability and rates ------------------------------------------------------------------
export async function serviceability(db,{pincode,weightGrams=500,cod=false,from=null},env=process.env,fetcher=fetch){
 const ready=logisticsReadiness(env);if(!ready.enabled)fail(503,ready.blockers[0]);
 if(!pin(pincode))fail(400,'Enter a six-digit PIN code.');
 if(!Number.isSafeInteger(weightGrams)||weightGrams<50||weightGrams>30000)fail(400,'Parcel weight must be 50 g to 30 kg.');
 const q=new URLSearchParams({pickup_postcode:from||env.PICKUP_PINCODE,delivery_postcode:String(pincode),weight:String(weightGrams/1000),cod:cod?'1':'0'});
 const value=await call(env,'GET','/courier/serviceability/?'+q,null,fetcher);
 const couriers=(value.data?.available_courier_companies||[]).map(c=>({id:String(c.courier_company_id),name:text(c.courier_name,100),ratePaise:Math.round(Number(c.rate)*100),days:Number.parseInt(c.etd_days??c.estimated_delivery_days,10)||null}))
  .filter(c=>c.id&&Number.isSafeInteger(c.ratePaise)&&c.ratePaise>=0).sort((a,b)=>a.ratePaise-b.ratePaise);
 return {pincode:String(pincode),serviceable:couriers.length>0,cod,couriers,mode:ready.mode};
}

// ---- Shipments ---------------------------------------------------------------------------------
const view=(db,s)=>({...s,events:db.prepare('SELECT status,detail,occurred_at AS occurredAt FROM logistics_events WHERE shipment_id=? ORDER BY occurred_at,rowid').all(s.id)});
const get=(db,id)=>db.prepare('SELECT * FROM logistics_shipments WHERE id=?').get(String(id));
function patch(db,id,fields){const keys=Object.keys(fields);db.prepare(`UPDATE logistics_shipments SET ${keys.map(k=>k+'=?').join(',')},updated_at=? WHERE id=?`).run(...keys.map(k=>fields[k]),at(),id);}
function event(db,id,status,detail='',occurred=at()){
 const key=createHash('sha256').update([id,status,occurred].join('|')).digest('hex');
 return db.prepare('INSERT OR IGNORE INTO logistics_events VALUES(?,?,?,?,?,?)').run(key,id,text(status,80),text(detail),occurred,at()).changes>0;
}

export async function createShipment(db,orderId,input,actor,env=process.env,fetcher=fetch){
 const ready=logisticsReadiness(env);
 if(!ready.canCreate)fail(503,ready.blockers[0]||'This shipping mode only checks PIN codes and tracking.');
 const direction=input.direction==='return'?'return':'forward';
 const order=db.prepare('SELECT * FROM orders WHERE id=?').get(String(orderId));if(!order)fail(404,'Order not found.');
 const checkout=db.prepare('SELECT snapshot_json FROM commerce_checkouts WHERE order_id=?').get(order.id);if(!checkout)fail(409,'Historical orders cannot be shipped here.');
 if(direction==='forward'&&(!['confirmed','processing','packed'].includes(order.status)||!['paid','due_on_delivery'].includes(order.payment_status)))fail(409,'Only a confirmed order with verified payment, or cash on delivery, can be shipped.');
 if(direction==='return'&&order.status!=='return_requested')fail(409,'A return shipment needs a customer return request.');
 const weight=input.weightGrams;if(!Number.isSafeInteger(weight)||weight<50||weight>30000)fail(400,'Enter the packed weight in grams (50 to 30000).');
 const size=['lengthCm','breadthCm','heightCm'].map(k=>input[k]);if(size.some(n=>!Number.isFinite(n)||n<1||n>150))fail(400,'Enter the parcel length, breadth and height in centimetres.');
 const snap=JSON.parse(checkout.snapshot_json);

 let s=db.prepare('SELECT * FROM logistics_shipments WHERE order_id=? AND direction=?').get(order.id,direction);
 if(s?.state==='create_uncertain')fail(409,'The last attempt had an unclear reply. Check the Shiprocket dashboard, then attach the shipment or clear the attempt.');
 if(s?.state==='creating')fail(409,'This shipment is already being created.');
 if(s&&s.state!=='create_failed'&&s.awb&&s.label_url&&s.pickup_at)return {...view(db,s),replayed:true};
 if(!s){const id=randomUUID();
  db.prepare(`INSERT INTO logistics_shipments(id,order_id,direction,mode,state,weight_grams,created_at,updated_at) VALUES(?,?,?,?,'creating',?,?,?)`).run(id,order.id,direction,ready.mode,weight,at(),at());s=get(db,id);
  recordAudit(db,actor,'created','shipment',id,{orderId:order.id,direction,mode:ready.mode});
 }else if(s.state==='create_failed')patch(db,s.id,{state:'creating',weight_grams:weight,last_error:null});
 s=get(db,s.id);

 if(!s.provider_shipment_id){
  const a=snap.address,[first,...rest]=a.name.split(/\s+/),cod=direction==='forward'&&order.payment_method==='cash_on_delivery';
  const person=p=>({[p+'customer_name']:first,[p+'last_name']:rest.join(' '),[p+'address']:a.line1,[p+'address_2']:a.line2||'',[p+'city']:a.city,[p+'state']:a.region,[p+'country']:'India',[p+'pincode']:a.postalCode,[p+'email']:a.email,[p+'phone']:a.phone.replace(/^\+?91(?=\d{10}$)/,'')});
  const payload={order_id:order.id+(direction==='return'?'-R':''),order_date:order.created_at.slice(0,16).replace('T',' '),
   order_items:snap.items.map(x=>({name:x.name,sku:x.variant?.sku||x.id,units:x.quantity,selling_price:x.unitPricePaise/100})),
   payment_method:cod?'COD':'Prepaid',sub_total:(snap.subtotalPaise-(snap.discountPaise||0))/100,shipping_charges:cod?snap.shippingPaise/100:0,
   length:size[0],breadth:size[1],height:size[2],weight:weight/1000,
   ...(direction==='forward'?{pickup_location:env.PICKUP_LOCATION||'Primary',...person('billing_'),shipping_is_billing:true}
    :{...person('pickup_'),shipping_customer_name:text(env.PUBLIC_BUSINESS_NAME)||'ASRYO',shipping_address:text(env.PUBLIC_RETURN_ADDRESS),shipping_city:text(env.PICKUP_CITY),shipping_state:text(env.PICKUP_STATE),shipping_country:'India',shipping_pincode:env.PICKUP_PINCODE,shipping_phone:text(env.PUBLIC_SUPPORT_PHONE)})};
  let created;
  try{created=await call(env,'POST',direction==='return'?'/orders/create/return':'/orders/create/adhoc',payload,fetcher);
   if(!created.shipment_id||!created.order_id)throw Object.assign(new Error('Shiprocket did not return a shipment number.'),{status:502,uncertain:true});}
  catch(error){patch(db,s.id,{state:error.uncertain?'create_uncertain':'create_failed',last_error:text(error.message)});throw error;}
  patch(db,s.id,{state:'created',provider_order_id:String(created.order_id),provider_shipment_id:String(created.shipment_id)});event(db,s.id,'created');
 }
 return finishBooking(db,s.id,input.courierId,env,fetcher);
}

// AWB, label and pickup act on an existing shipment number, so repeating them cannot create a second parcel.
async function finishBooking(db,id,courierId,env,fetcher){
 let s=get(db,id);
 try{
  if(!s.awb){const r=await call(env,'POST','/courier/assign/awb',{shipment_id:s.provider_shipment_id,...(courierId?{courier_id:text(courierId,20)}:{})},fetcher),d=r.response?.data;
   if(!d?.awb_code)throw Object.assign(new Error('No tracking number was assigned: '+text(r.message||'try another courier',120)),{status:502});
   const charge=Number(d.freight_charges);
   patch(db,id,{state:'awb_assigned',awb:String(d.awb_code),courier_id:String(d.courier_company_id||''),courier_name:text(d.courier_name,100)||'Courier',quoted_paise:Number.isFinite(charge)?Math.round(charge*100):null});event(db,id,'awb_assigned',String(d.awb_code));}
  s=get(db,id);
  if(!s.label_url&&s.direction==='forward'){const r=await call(env,'POST','/courier/generate/label',{shipment_id:[s.provider_shipment_id]},fetcher);
   if(!/^https:\/\//.test(r.label_url||''))throw Object.assign(new Error('The shipping label is not ready yet.'),{status:502});patch(db,id,{label_url:r.label_url});event(db,id,'label_ready');}
  if(!s.pickup_at){const r=await call(env,'POST','/courier/generate/pickup',{shipment_id:[s.provider_shipment_id]},fetcher);
   patch(db,id,{pickup_at:text(r.response?.pickup_scheduled_date,40)||at(),state:'pickup_scheduled',last_error:null});event(db,id,'pickup_scheduled');}
 }catch(error){patch(db,id,{last_error:text(error.message)});throw error;}
 return {...view(db,get(db,id)),replayed:false};
}

export function resolveUncertain(db,id,input,actor){
 const s=get(db,id);if(!s)fail(404,'Shipment not found.');if(!['create_uncertain','creating'].includes(s.state))fail(409,'This shipment does not need a manual check.');
 if(input.action==='attach'){const o=text(input.providerOrderId,40),n=text(input.providerShipmentId,40);if(!o||!n)fail(400,'Enter the order and shipment numbers shown in Shiprocket.');
  patch(db,id,{state:'created',provider_order_id:o,provider_shipment_id:n,last_error:null});}
 else if(input.action==='clear'&&input.confirmNotCreated===true)patch(db,id,{state:'create_failed',last_error:'Checked by staff: not created in Shiprocket.'});
 else fail(400,'Attach the existing shipment, or confirm that Shiprocket has none.');
 recordAudit(db,actor,'resolved','shipment',id,{action:input.action});return view(db,get(db,id));
}
export async function cancelShipment(db,id,actor,env=process.env,fetcher=fetch){
 const s=get(db,id);if(!s)fail(404,'Shipment not found.');
 if(!['created','awb_assigned','pickup_scheduled'].includes(s.state))fail(409,'Only a shipment that has not been picked up can be cancelled.');
 if(!logisticsReadiness(env).canCreate)fail(503,'Shipping changes are switched off.');
 await call(env,'POST','/orders/cancel',{ids:[s.provider_order_id]},fetcher);
 patch(db,id,{state:'cancelled'});event(db,id,'cancelled');recordAudit(db,actor,'cancelled','shipment',id);return view(db,get(db,id));
}

// ---- Tracking ----------------------------------------------------------------------------------
export function mapStatus(raw){
 const s=text(raw,80).toLowerCase().replace(/[^a-z ]+/g,' ').replace(/\s+/g,' ').trim();
 if(!s)return null;
 if(/rto/.test(s))return /delivered|acknowledged/.test(s)?'rto_delivered':'rto_in_transit';
 if(/undelivered|delivery failed|ndr/.test(s))return 'delivery_failed';
 if(/out for delivery/.test(s))return 'out_for_delivery';
 if(/^delivered|^return delivered/.test(s))return 'delivered';
 if(/lost|damaged|destroyed/.test(s))return 'exception';
 if(/cancel/.test(s))return 'cancelled';
 if(/picked up|shipped|in transit|reached|misrouted|dispatched/.test(s)&&!/out for pickup/.test(s))return 'in_transit';
 return null; // Earlier or unknown statuses are recorded, but change nothing.
}
const ROUTE=['confirmed','processing','packed','shipped','out_for_delivery','delivered'];
// Couriers skip steps. Walk the order through the normal status rules instead of jumping past them.
function advance(db,s,target){
 const actor='courier',step=(status,extra={})=>updateOrder(db,s.order_id,{status,...extra},actor);
 const now=()=>db.prepare('SELECT status FROM orders WHERE id=?').get(s.order_id).status;
 const ship={carrier:s.courier_name,trackingNumber:s.awb};
 if(s.direction==='return')return;
 if(now()==='delivery_failed'&&['shipped','out_for_delivery','delivered','delivery_failed'].includes(target)){if(target==='delivery_failed')return;step('shipped',ship);}
 const to=['delivery_failed','returned'].includes(target)?'shipped':target;
 while(ROUTE.indexOf(now())>=0&&ROUTE.indexOf(now())<ROUTE.indexOf(to)){const next=ROUTE[ROUTE.indexOf(now())+1];step(next,next==='shipped'?ship:{});}
 if(['delivery_failed','returned'].includes(target)&&['shipped','out_for_delivery'].includes(now()))step('delivery_failed');
 if(target==='returned'&&now()==='delivery_failed')step('returned');
}
export function applyTracking(db,shipmentId,rawStatus,occurred=at()){
 const s=get(db,shipmentId);if(!s)return {applied:false};
 const mapped=mapStatus(rawStatus);
 const fresh=event(db,s.id,mapped||text(rawStatus,80),text(rawStatus),occurred);
 patch(db,s.id,{last_status:text(rawStatus,80),last_synced_at:at()});
 if(!fresh||!mapped||['delivered','rto_delivered','cancelled'].includes(s.state)||s.state===mapped)return {applied:false,state:s.state};
 // Late or repeated messages must not move a parcel backwards.
 const rank={in_transit:1,delivery_failed:2,out_for_delivery:2,exception:3,rto_in_transit:4,delivered:5,rto_delivered:5,cancelled:5};
 if((rank[mapped]||0)<(rank[s.state]||0))return {applied:false,state:s.state};
 const target={in_transit:'shipped',out_for_delivery:'out_for_delivery',delivered:'delivered',delivery_failed:'delivery_failed',rto_delivered:'returned'}[mapped];
 if(target)advance(db,s,target);
 patch(db,s.id,{state:mapped});
 return {applied:true,state:mapped};
}
export async function syncShipments(db,env=process.env,fetcher=fetch,limit=25){
 const ready=logisticsReadiness(env);if(!ready.enabled)return {skipped:ready.blockers[0]};
 const rows=db.prepare("SELECT * FROM logistics_shipments WHERE awb IS NOT NULL AND mode=? AND state NOT IN ('delivered','rto_delivered','cancelled') ORDER BY COALESCE(last_synced_at,'') LIMIT ?").all(ready.mode==='readonly'?'live':ready.mode,limit);
 let changed=0;const errors=[];
 for(const s of rows)try{const r=await call(env,'GET','/courier/track/awb/'+encodeURIComponent(s.awb),null,fetcher),t=r.tracking_data?.shipment_track?.[0];
  if(t?.current_status&&applyTracking(db,s.id,t.current_status,text(t.updated_time_stamp,40)||s.last_synced_at||s.created_at).applied)changed++;else patch(db,s.id,{last_synced_at:at()});}
  catch(error){patch(db,s.id,{last_error:text(error.message),last_synced_at:at()});errors.push(s.awb);}
 if(errors.length&&errors.length===rows.length)throw new Error(`Tracking failed for all ${rows.length} shipments.`);
 return {checked:rows.length,changed,failed:errors.length};
}
// Shiprocket sends the token configured in its dashboard as x-api-key.
export function trackingWebhook(db,input,token,env=process.env){
 const expected=env.SHIPROCKET_WEBHOOK_TOKEN||'';
 if(expected.length<24)fail(503,'Courier updates are not configured.');
 const hash=v=>createHash('sha256').update(String(v||'')).digest();
 if(!timingSafeEqual(hash(token),hash(expected)))fail(401,'Invalid token.');
 const s=db.prepare('SELECT id FROM logistics_shipments WHERE awb=?').get(text(input.awb,60));
 if(!s)return {received:true,matched:false};
 return {received:true,matched:true,...applyTracking(db,s.id,input.current_status||input.shipment_status,text(input.current_timestamp,40)||at())};
}

// ---- Charges and returned goods ----------------------------------------------------------------
export function billShipment(db,id,input,actor){
 const s=get(db,id);if(!s)fail(404,'Shipment not found.');
 if(s.mode==='simulated')fail(409,'A simulated shipment has no real charge to record.');
 if(s.expense_id){if(s.billed_paise!==input.billedPaise||s.billed_reference!==text(input.reference))fail(409,'This shipment already has a recorded charge. Void its expense to correct it.');return {...view(db,s),replayed:true};}
 // The expense uses the shipment's own number, so a repeated request finds the same record.
 const expense=expenseCreate(db,{date:input.date,category:'shipping',amountPaise:input.billedPaise,includedGstPaise:input.includedGstPaise,reference:input.reference,description:`Courier charge, order ${s.order_id.slice(0,8)} (${s.direction})`,confirmActual:input.confirmActual,requestId:s.id},actor);
 patch(db,id,{billed_paise:input.billedPaise,billed_reference:text(input.reference),expense_id:expense.id});
 return {...view(db,get(db,id)),differencePaise:s.quoted_paise===null?null:input.billedPaise-s.quoted_paise};
}
// Physical check of returned goods. Only pieces counted as sellable go back into stock.
export function receiveReturn(db,orderId,input,actor){
 const order=db.prepare('SELECT * FROM orders WHERE id=?').get(String(orderId));if(!order)fail(404,'Order not found.');
 if(!/^[a-f0-9-]{36}$/.test(input.requestId||'')||text(input.note).length<3)fail(400,'Enter an inspection note.');
 const done=db.prepare('SELECT * FROM logistics_return_checks WHERE order_id=?').get(order.id);
 if(done){if(done.request_id===input.requestId)return {replayed:true};fail(409,'Returned goods for this order were already inspected.');}
 if(!['return_requested','returned'].includes(order.status))fail(409,'This order has no returned goods to inspect.');
 const lines=db.prepare('SELECT product_id,quantity FROM order_items WHERE order_id=?').all(order.id);
 const items=lines.map(l=>{const x=(input.items||[]).find(i=>i.productId===l.product_id);if(!x||![x.sellable,x.damaged].every(n=>Number.isSafeInteger(n)&&n>=0)||x.sellable+x.damaged>l.quantity)fail(400,'Count sellable and damaged pieces for every item, up to the quantity ordered.');return {productId:l.product_id,ordered:l.quantity,sellable:x.sellable,damaged:x.damaged};});
 if(!items.some(x=>x.sellable+x.damaged))fail(400,'Record at least one returned piece.');
 const snap=JSON.parse(db.prepare('SELECT snapshot_json FROM commerce_checkouts WHERE order_id=?').get(order.id)?.snapshot_json||'{"items":[]}');
 if(order.status==='return_requested')updateOrder(db,order.id,{status:'returned'},actor.email||'staff');
 return runTransaction(db,()=>{
  db.prepare('INSERT INTO logistics_return_checks VALUES(?,?,?,?,?,?)').run(order.id,input.requestId,JSON.stringify(items),text(input.note),actor.email||actor.role,at());
  for(const x of items){const ready=snap.items.find(i=>i.id===x.productId)?.mode==='ready_stock';
   if(x.sellable&&ready){db.prepare('UPDATE products SET stock=COALESCE(stock,0)+?,updated_at=? WHERE id=?').run(x.sellable,at(),x.productId);
    if(skuMetadata(db,x.productId))recordStockMovement(db,{id:`return:${order.id}:${x.productId}`,productId:x.productId,delta:x.sellable,reason:'return_restocked',reference:order.id});}
   if(x.damaged&&skuMetadata(db,x.productId))recordStockMovement(db,{id:`return-damaged:${order.id}:${x.productId}`,productId:x.productId,delta:0,reason:'return_damaged',reference:`${order.id} (${x.damaged})`});}
  recordAudit(db,actor,'inspected','return',order.id,{items});
  return {replayed:false,items};
 });
}
export function listShipments(db){return db.prepare('SELECT * FROM logistics_shipments ORDER BY created_at DESC LIMIT 200').all().map(s=>view(db,s));}
