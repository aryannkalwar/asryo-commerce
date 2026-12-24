// Shipping, returns, payment reconciliation, scheduled jobs, management and password recovery.
// Synthetic data only. Real Shiprocket/Razorpay replies are imitated by local functions.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID,createHmac} from 'node:crypto';
import {initInventory,createSku,adjustStock} from '../inventory.mjs';
import {initCommerce,saveListing,createCheckout,updateOrder} from '../commerce.mjs';
import {initOperations,staffCan,costSave,expenseCreate} from '../operations.mjs';
import {initLogistics,logisticsReadiness,serviceability,createShipment,cancelShipment,resolveUncertain,applyTracking,syncShipments,trackingWebhook,billShipment,receiveReturn,mapStatus,simulator} from '../logistics.mjs';
import {initPayments,sweepPendingPayments,syncSettlements,paymentReport} from '../payments.mjs';
import {initAutomation,runDueJobs,jobsHealth,runJob,JOBS,raiseAlert,reviewAlert,automationOverview,wakeOrders,nextRun} from '../automation.mjs';
import {initManagement,businessOverview,customerList,createEnquiry,createProduct,archiveProduct,saveCollection,publicCollections,exportCSV,activity} from '../management.mjs';

const owner={role:'owner',email:'owner@example.test'},manager={role:'manager',email:'m@example.test'};
const base={NODE_ENV:'test',STORE_READY:'true',HIDE_PUBLIC_PRODUCTS:'false',PUBLIC_BUSINESS_NAME:'Synthetic',PUBLIC_SUPPORT_EMAIL:'s@example.test',PUBLIC_SUPPORT_PHONE:'9876543210',PUBLIC_RETURN_ADDRESS:'1 Synthetic Road',FULFILMENT_APPROVED:'true',POLICIES_APPROVED:'true',NOTIFICATIONS_APPROVED:'true',RESEND_API_KEY:'x',MAIL_FROM:'x@example.test',APP_ORIGIN:'https://preview.example.test',COD_APPROVED:'true',COD_PINCODES:'302001',SERVICEABLE_PINCODES:'302001',SHIPPING_FEE_PAISE:'5000',SHIPPING_GST_BPS:'0',PAYMENTS_MODE:'test',RAZORPAY_KEY_ID:'rzp_test_abc123',RAZORPAY_KEY_SECRET:'secret',RAZORPAY_WEBHOOK_SECRET:'hook'};
const sim={...base,SHIPROCKET_MODE:'simulated',PICKUP_PINCODE:'302001'};
const live={...sim,SHIPROCKET_MODE:'live',SHIPROCKET_EMAIL:'api@example.test',SHIPROCKET_PASSWORD:'p',LIVE_SHIPPING_APPROVED:'true',PICKUP_LOCATION:'Jaipur'};
const parcel={weightGrams:450,lengthCm:30,breadthCm:25,heightCm:4};
const input={email:'one@example.test',phone:'+919876543210',address:{name:'Synthetic Customer',line1:'1 Synthetic Road',city:'Jaipur',region:'Rajasthan',postalCode:'302001',country:'India'},items:[{id:'shirt',quantity:2}],paymentMethod:'cash_on_delivery',termsAccepted:true};
function fixture(){const db=new DatabaseSync(':memory:');db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE products(id TEXT PRIMARY KEY,name TEXT,category TEXT,type TEXT,image TEXT,description TEXT,price_paise INTEGER,stock INTEGER,active INTEGER,options_json TEXT,updated_at TEXT);
 CREATE TABLE customers(id TEXT PRIMARY KEY,email TEXT UNIQUE,password_hash TEXT,verified_at TEXT,created_at TEXT);
 CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,customer_id TEXT,expires_at INTEGER,created_at TEXT);
 CREATE TABLE password_resets(token_hash TEXT PRIMARY KEY,customer_id TEXT,expires_at INTEGER,created_at TEXT);
 CREATE TABLE admin_sessions(token_hash TEXT PRIMARY KEY,expires_at INTEGER,created_at TEXT);
 CREATE TABLE early_access(email TEXT PRIMARY KEY,consent_at TEXT,verified_at TEXT,unsubscribed_at TEXT,design_preference TEXT,size_preference TEXT);
 CREATE TABLE orders(id TEXT PRIMARY KEY,customer_id TEXT,public_token_hash TEXT,status TEXT,payment_status TEXT,payment_method TEXT,total_paise INTEGER,shipping_paise INTEGER,currency TEXT,shipping_json TEXT,created_at TEXT,updated_at TEXT);
 CREATE TABLE order_items(order_id TEXT NOT NULL REFERENCES orders(id),product_id TEXT,product_name TEXT,quantity INTEGER,unit_price_paise INTEGER,PRIMARY KEY(order_id,product_id));
 INSERT INTO products VALUES('shirt','Synthetic shirt','clothing','T-Shirt','test.webp','Synthetic only',105000,6,1,'[]','2026-01-01');`);
 for(const init of [initInventory,initCommerce,initOperations,initLogistics,initPayments,initAutomation,initManagement])init(db);
 saveListing(db,'shirt',{mode:'ready_stock',approved:true,specificationsVerified:true,imagesVerified:true,stockVerified:true,taxConfirmed:true,fabric:'x',gsm:240,fit:'x',sizeGuide:'x',images:['/assets/a.webp','/assets/b.webp'],gstBps:500,deliveryMinDays:3,deliveryMaxDays:7,cancellationTerms:'x',refundTerms:'x',approvalReference:'SYNTHETIC',expectedRevision:0});return db;}
const order=async(db,extra={},env=base,f)=>(await createCheckout(db,{...input,...extra},randomUUID(),null,env,f)).orderId;
const status=(db,id)=>db.prepare('SELECT status,payment_status FROM orders WHERE id=?').get(id);
const stock=db=>db.prepare("SELECT stock FROM products WHERE id='shirt'").get().stock;
const track=(db,s,raw,t)=>applyTracking(db,s.id,raw,t);

test('shipping modes fail closed: off by default, simulator never in production, live needs approval',async()=>{
 assert.equal(logisticsReadiness({}).enabled,false);
 assert.equal(logisticsReadiness({...sim,NODE_ENV:'production'}).enabled,false);
 assert.equal(logisticsReadiness({...sim,NODE_ENV:'preview'}).enabled,false,'an open store cannot use the simulator');
 assert.equal(logisticsReadiness({...sim,NODE_ENV:'preview',STORE_READY:'false'}).enabled,true);
 assert.equal(logisticsReadiness({...live,LIVE_SHIPPING_APPROVED:''}).canCreate,false);
 const ro=logisticsReadiness({...live,SHIPROCKET_MODE:'readonly'});assert.equal(ro.enabled,true);assert.equal(ro.canCreate,false);
 const db=fixture(),id=await order(db);await assert.rejects(createShipment(db,id,parcel,owner,{...live,SHIPROCKET_MODE:'readonly'},()=>{throw Error('must not call');}),e=>e.status===503);
});
test('PIN code checks list couriers cheapest first and separate cash on delivery',async()=>{
 const db=fixture(),ok=await serviceability(db,{pincode:'302001',weightGrams:600},sim);assert.equal(ok.serviceable,true);assert(ok.couriers[0].ratePaise<ok.couriers[1].ratePaise);assert.equal(ok.couriers[0].ratePaise,9000);
 assert.equal((await serviceability(db,{pincode:'799001'},sim)).serviceable,false);assert.equal((await serviceability(db,{pincode:'798001',cod:true},sim)).serviceable,false);assert.equal((await serviceability(db,{pincode:'798001'},sim)).serviceable,true);
 await assert.rejects(serviceability(db,{pincode:'012345'},sim),e=>e.status===400);
});
test('a shipment gets tracking number, label and pickup once; repeating the request changes nothing',async()=>{
 const db=fixture(),id=await order(db),s=await createShipment(db,id,parcel,owner,sim);
 assert.equal(s.state,'pickup_scheduled');assert.match(s.awb,/^SIM/);assert(s.label_url&&s.pickup_at);assert.equal(s.mode,'simulated');
 assert.equal((await createShipment(db,id,parcel,owner,sim)).replayed,true);assert.equal(db.prepare('SELECT COUNT(*) n FROM logistics_shipments').get().n,1);
 assert.equal(status(db,id).status,'confirmed','booking alone does not mark an order shipped');
 const unpaid=fixture(),u=await order(unpaid,{paymentMethod:'razorpay'},base,async()=>Response.json({id:'order_A1',amount:215000,currency:'INR'}));await assert.rejects(createShipment(unpaid,u,parcel,owner,sim),e=>e.status===409);
});
test('courier updates move the order through its normal steps, ignore repeats and never go backwards',async()=>{
 const db=fixture(),id=await order(db),s=await createShipment(db,id,parcel,owner,sim);
 assert.equal(track(db,s,'Picked Up','2026-12-01 10:00').applied,true);assert.equal(status(db,id).status,'shipped');
 assert.equal(track(db,s,'Picked Up','2026-12-01 10:00').applied,false);
 track(db,s,'Delivered','2026-12-03 10:00');assert.deepEqual({...status(db,id)},{status:'delivered',payment_status:'collected'});
 assert.equal(track(db,s,'In Transit','2026-12-02 10:00').applied,false);assert.equal(status(db,id).status,'delivered');
 assert.equal(db.prepare('SELECT tracking_number n FROM commerce_shipments').get().n,s.awb);
});
test('courier wording is mapped carefully',()=>{
 for(const [raw,want] of [['Out For Pickup',null],['Pickup Scheduled',null],['UNDELIVERED','delivery_failed'],['Out For Delivery','out_for_delivery'],['RTO Initiated','rto_in_transit'],['RTO Delivered','rto_delivered'],['Delivered','delivered'],['In Transit-At Hub','in_transit'],['Lost','exception'],['',null]])assert.equal(mapStatus(raw),want,raw);
});
test('failed delivery, retry and return to origin; paid orders then need a refund decision',async()=>{
 const db=fixture(),id=await order(db),s=await createShipment(db,id,parcel,owner,sim);db.prepare("UPDATE orders SET payment_method='razorpay',payment_status='paid'").run();
 track(db,s,'In Transit','1');track(db,s,'Undelivered','2');assert.equal(status(db,id).status,'delivery_failed');track(db,s,'Out for Delivery','3');assert.equal(status(db,id).status,'out_for_delivery');
 track(db,s,'Undelivered','4');track(db,s,'RTO Initiated','5');assert.equal(status(db,id).status,'delivery_failed');track(db,s,'RTO Delivered','6');assert.deepEqual({...status(db,id)},{status:'returned',payment_status:'refund_required'});assert.equal(stock(db),4,'stock waits for inspection');
});
test('an unclear reply while creating is never retried automatically; staff attach or clear it',async()=>{
 const db=fixture(),id=await order(db);let creates=0;
 const f=async(url)=>{if(url.endsWith('/auth/login'))return Response.json({token:'t'});if(url.endsWith('/create/adhoc')){creates++;throw Error('timeout');}return Response.json({awb_assign_status:1,response:{data:{awb_code:'AWB1',courier_company_id:1,courier_name:'C',freight_charges:50}},label_url:'https://x.test/l.pdf'});};
 await assert.rejects(createShipment(db,id,parcel,owner,live,f),e=>e.uncertain===true);await assert.rejects(createShipment(db,id,parcel,owner,live,f),e=>e.status===409);assert.equal(creates,1);
 const row=db.prepare('SELECT id FROM logistics_shipments').get();assert.throws(()=>resolveUncertain(db,row.id,{action:'clear'},owner),e=>e.status===400);
 resolveUncertain(db,row.id,{action:'attach',providerOrderId:'11',providerShipmentId:'22'},owner);const s=await createShipment(db,id,parcel,owner,live,f);assert.equal(s.awb,'AWB1');assert.equal(creates,1,'attached, not booked again');
});
test('real API requests: signs in once, renews an expired token, sends correct order details',async()=>{
 const db=fixture(),id=await order(db);let logins=0,first=true,sent;const env={...live,SHIPROCKET_PASSWORD:'other'};
 const f=async(url,o)=>{if(url.endsWith('/auth/login')){logins++;return Response.json({token:'t'+logins});}assert.match(o.headers.Authorization,/^Bearer t\d$/);if(first){first=false;return Response.json({message:'expired'},{status:401});}
  if(url.endsWith('/create/adhoc')){sent=JSON.parse(o.body);return Response.json({order_id:5,shipment_id:6});}if(url.endsWith('/assign/awb'))return Response.json({response:{data:{awb_code:'A9',courier_name:'C',freight_charges:61.5}}});if(url.endsWith('/label'))return Response.json({label_url:'https://x.test/l.pdf'});return Response.json({response:{pickup_scheduled_date:'2026-12-26'}});};
 const s=await createShipment(db,id,parcel,owner,env,f);assert.equal(logins,2);assert.equal(s.quoted_paise,6150);
 assert.equal(sent.payment_method,'COD');assert.equal(sent.billing_phone,'9876543210');assert.equal(sent.sub_total,2100);assert.equal(sent.shipping_charges,50);assert.equal(sent.weight,0.45);assert.equal(sent.order_items[0].units,2);
 assert(!JSON.stringify(db.prepare('SELECT * FROM logistics_shipments').all()).includes('t2'),'token is never stored');
});
test('courier webhook needs the secret token and matches only known parcels',async()=>{
 const db=fixture(),id=await order(db),s=await createShipment(db,id,parcel,owner,sim),env={...sim,SHIPROCKET_WEBHOOK_TOKEN:'synthetic-webhook-token-123456'};
 assert.throws(()=>trackingWebhook(db,{},'x',sim),e=>e.status===503);assert.throws(()=>trackingWebhook(db,{awb:s.awb,current_status:'Delivered'},'wrong',env),e=>e.status===401);assert.equal(status(db,id).status,'confirmed');
 assert.equal(trackingWebhook(db,{awb:'nope',current_status:'Delivered'},env.SHIPROCKET_WEBHOOK_TOKEN,env).matched,false);
 trackingWebhook(db,{awb:s.awb,current_status:'In Transit',current_timestamp:'1'},env.SHIPROCKET_WEBHOOK_TOKEN,env);assert.equal(status(db,id).status,'shipped');
});
test('tracking sync, cancellation and courier charges',async()=>{
 const db=fixture(),id=await order(db),s=await createShipment(db,id,parcel,owner,sim);simulator.statuses.set(s.awb,'Out For Delivery');
 assert.deepEqual(await syncShipments(db,sim),{checked:1,changed:1,failed:0});assert.equal(status(db,id).status,'out_for_delivery');await assert.rejects(cancelShipment(db,s.id,owner,sim),e=>e.status===409);
 assert.throws(()=>billShipment(db,s.id,{},owner),/simulated/);db.prepare("UPDATE logistics_shipments SET mode='live'").run();
 const bill={date:'2026-12-20',billedPaise:5200,includedGstPaise:793,reference:'SR-INV-1',confirmActual:true};assert.equal(billShipment(db,s.id,bill,owner).differencePaise,700);assert.equal(billShipment(db,s.id,bill,owner).replayed,true);assert.throws(()=>billShipment(db,s.id,{...bill,billedPaise:1},owner),e=>e.status===409);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM ops_expenses').get().n,1);
 const other=fixture(),o=await order(other),c=await createShipment(other,o,parcel,owner,sim);assert.equal((await cancelShipment(other,c.id,owner,sim)).state,'cancelled');
});
test('returned goods are restocked only after inspection, only the sellable pieces, only once',async()=>{
 const db=fixture(),id=await order(db),s=await createShipment(db,id,parcel,owner,sim);track(db,s,'Delivered','1');updateOrder(db,id,{status:'return_requested'},'customer');
 const back=await createShipment(db,id,{...parcel,direction:'return'},owner,sim);assert.equal(back.direction,'return');assert(!back.label_url);track(db,back,'Delivered','2');assert.equal(status(db,id).status,'return_requested','arrival is not acceptance');
 const check={requestId:randomUUID(),note:'One stained',items:[{productId:'shirt',sellable:1,damaged:1}]};assert.throws(()=>receiveReturn(db,id,{...check,items:[{productId:'shirt',sellable:3,damaged:0}]},owner),e=>e.status===400);
 assert.equal(stock(db),4);receiveReturn(db,id,check,owner);assert.equal(stock(db),5);assert.equal(status(db,id).status,'returned');assert.equal(receiveReturn(db,id,check,owner).replayed,true);assert.throws(()=>receiveReturn(db,id,{...check,requestId:randomUUID()},owner),e=>e.status===409);assert.equal(stock(db),5);
});

const gateway=(paid)=>async(url,o)=>{if(o?.method==='POST'&&url.endsWith('/orders')){const b=JSON.parse(o.body);gateway.last={id:'order_A1',amount:b.amount,currency:'INR',receipt:b.receipt};return Response.json(gateway.last);}
 if(url.endsWith('/payments'))return Response.json({items:paid?[{id:'pay_A1',order_id:'order_A1',status:'captured',amount:gateway.last.amount,currency:'INR'}]:[]});if(url.includes('/orders/'))return Response.json(gateway.last);return Response.json({items:[]});};
const age=(db,min)=>db.prepare('UPDATE commerce_checkouts SET created_at=?').run(new Date(Date.now()-min*60000).toISOString());
test('a payment whose webhook was lost is found before the reservation expires',async()=>{
 const db=fixture(),id=await order(db,{paymentMethod:'razorpay'},base,gateway(true));age(db,31);
 const r=await runJob(db,'orders',{env:base,fetcher:gateway(true)});assert.equal(r.status,'ok');assert.equal(r.detail.recovered,1);assert.equal(r.detail.expired,0);assert.deepEqual({...status(db,id)},{status:'confirmed',payment_status:'paid'});
});
test('unpaid orders release stock after 30 minutes, but not while Razorpay is unreachable',async()=>{
 const db=fixture(),id=await order(db,{paymentMethod:'razorpay'},base,gateway(false));assert.equal(stock(db),4);age(db,31);
 const down=await runJob(db,'orders',{env:base,fetcher:async()=>{throw Error('down');}});assert.equal(down.status,'failed');assert.equal(status(db,id).status,'pending_payment');assert.equal(stock(db),4);
 const up=await runJob(db,'orders',{env:base,fetcher:gateway(false)});assert.equal(up.detail.expired,1);assert.equal(status(db,id).status,'cancelled');assert.equal(stock(db),6);
});
test('settlement reports are stored once and differences are reported',async()=>{
 const db=fixture(),id=await order(db,{paymentMethod:'razorpay'},base,gateway(true));db.prepare("UPDATE orders SET status='confirmed',payment_status='paid'").run();db.prepare("UPDATE commerce_checkouts SET gateway_payment_id='pay_A1'").run();
 const items=[{entity_id:'pay_A1',type:'payment',order_id:'order_A1',amount:215000,credit:209926,debit:0,fee:5074,tax:774,settlement_id:'setl_1',settled:true},{entity_id:'pay_ZZ',type:'payment',order_id:'order_ZZ',amount:100,credit:98,debit:0,fee:2,tax:0,settled:true}];
 const f=async url=>{assert.match(url,/recon\/combined\?year=2026&month=12&day=20/);return Response.json({items});};
 await syncSettlements(db,'2026-12-20',base,f);await syncSettlements(db,'2026-12-20',base,f);const r=paymentReport(db);
 assert.equal(r.entries,2);assert.equal(r.feesPaise,5076);assert.equal(r.collectedPaise,215100);assert.deepEqual(r.issues.map(i=>i.kind),['unknown_payment']);
 db.prepare("UPDATE orders SET payment_status='pending'").run();assert(paymentReport(db).issues.some(i=>i.kind==='paid_not_recorded'&&i.orderId===id));
 assert.equal((await syncSettlements(db,'2026-12-20',{...base,PAYMENTS_MODE:'disabled'})).skipped!==undefined,true);
});

test('low stock alerts open once, update, and close themselves',async()=>{
 const db=fixture();adjust(db,3);await runJob(db,'stock');await runJob(db,'stock');let a=automationOverview(db).alerts;assert.equal(a.length,1);assert.equal(a[0].occurrences,2);assert.match(a[0].title,/Low stock/);
 adjust(db,40);await runJob(db,'stock');assert.equal(automationOverview(db).alerts[0].state,'resolved');adjust(db,0);await runJob(db,'stock');a=automationOverview(db).alerts[0];assert.equal(a.state,'open');assert.equal(a.severity,'high');
 reviewAlert(db,a.key,'acknowledged',owner);await runJob(db,'stock');assert.equal(automationOverview(db).alerts[0].state,'acknowledged','acknowledged alerts stay quiet');
 function adjust(d,n){d.prepare("UPDATE products SET stock=? WHERE id='shirt'").run(n);}
});
test('failing jobs back off, raise one alert, and recover',async()=>{
 const db=fixture(),id=await order(db,{paymentMethod:'razorpay'},base,gateway(false));age(db,31);const bad=async()=>{throw Error('down');};let now=Date.now(),gaps=[];automationOverview(db);
 for(let i=0;i<3;i++){const r=await runJob(db,'orders',{env:base,fetcher:bad,now});gaps.push(Math.round((r.nextRunAt-now)/60000));now=r.nextRunAt;}
 assert(automationOverview(db).alerts.some(a=>a.key==='job:orders'&&a.state==='open'));assert(gaps.every(g=>g>=1&&g<=15));
 await runJob(db,'orders',{env:base,fetcher:gateway(false)});assert.equal(automationOverview(db).alerts.find(a=>a.key==='job:orders').state,'resolved');assert.equal(status(db,id).status,'cancelled');
});
test('due jobs run together, a second call does nothing, idle stores wait 15 minutes, new work wakes them',async()=>{
 // Fixed clock at 12:00 in India: near 08:00 the daily report is due sooner than the 15-minute idle wait.
 const db=fixture(),now=Date.parse(new Date().toISOString().slice(0,10)+'T06:30:00Z')+864e5,off={NODE_ENV:'test'},r=await runDueJobs(db,{env:off,fetcher:()=>{throw Error('no network expected');},now});
 assert(r.ran.length>=6);assert(r.ran.every(x=>x.status==='ok'),JSON.stringify(r.ran));assert.equal((await runDueJobs(db,{env:off,now})).ran.length,0);assert.equal(r.nextRunAt,now+15*60000);
 await order(db);assert.equal(wakeOrders(db),true);assert(nextRun(db)<=Date.now()+60000);assert.equal((await runDueJobs(db,{env:{...off,AUTOMATION_ENABLED:'false'},now:now+1e9})).ran.length,0);
});
test('health answer says whether the scheduler is alive, and nothing else',async()=>{
 const db=fixture(),now=Date.parse('2026-12-24T06:30:00Z'),off={NODE_ENV:'test'},h=(o={})=>jobsHealth(db,{env:off,now,...o});assert.deepEqual(h(),{state:'waiting',lastRunAt:null});
 await runDueJobs(db,{env:off,now});assert.equal(h().state,'ok');assert.deepEqual(Object.keys(h()),['state','lastRunAt']);assert.equal(h({now:now+2*36e5}).state,'late');
 db.prepare("UPDATE automation_jobs SET failures=3 WHERE name='orders'").run();assert.equal(h().state,'failing');assert.equal(h({env:{AUTOMATION_ENABLED:'false'}}).state,'off');
});
test('store page head: product details are escaped, offers need a purchasable product, private pages stay out of search',async()=>{
 const {renderStorePage}=await import('../store-page.mjs'),t='<head><title>ASRYO | The collection</title><meta name="description" content="x"><link rel="canonical" href="https://asryo.com/shop"></head>';
 const p={id:'a b',name:'Tee "<x>" $&',description:'</script><b>',pricePaise:149900,purchasable:false,profile:{mode:'ready',images:['/assets/a.webp']}};
 const closed=renderStorePage(t,'/product',p);assert.match(closed,/<title>ASRYO \| Tee &quot;&lt;x&gt;&quot; \$&amp;<\/title>/);assert.match(closed,/canonical" href="https:\/\/asryo\.com\/product\?id=a%20b"/);assert.match(closed,/og:image" content="https:\/\/asryo\.com\/assets\/a\.webp"/);assert.ok(!closed.includes('"offers"'));assert.equal(closed.split('</script>').length,2,'the description cannot close the script');
 assert.match(renderStorePage(t,'/product',{...p,purchasable:true}),/"price":"1499\.00"/);for(const path of ['/cart','/checkout','/account','/product'])assert.match(renderStorePage(t,path),/noindex,nofollow/);assert.ok(!renderStorePage(t,'/shop').includes('noindex'));
});
test('reports are scheduled in India time and describe the previous day',async()=>{
 const t=Date.parse('2026-12-24T02:00:00Z');assert.equal(new Date(JOBS.daily_report.every(t)).toISOString(),'2026-12-25T01:30:00.000Z');assert.equal(new Date(JOBS.weekly_report.every(t)).toISOString(),'2026-12-28T01:30:00.000Z');
 const db=fixture();assert.equal((await runJob(db,'daily_report',{now:t})).detail.period,'2026-12-23');assert.equal((await runJob(db,'weekly_report',{now:t})).detail.period,'2026-12-17');assert.equal(automationOverview(db).reports.length,2);
});
test('integrity check finds stock that disagrees with its history',async()=>{
 const db=fixture();db.exec("INSERT INTO products VALUES('parent','P','clothing','T-Shirt','t.webp','',NULL,NULL,0,'[]','x')");const {productId}=createSku(db,{parentProductId:'parent',sku:'TST-M',size:'M',colour:'BLACK'});adjustStock(db,{productId,expectedStock:null,delta:5,reason:'receipt',requestId:randomUUID(),note:'count'});
 assert.equal((await runJob(db,'integrity')).detail.problems,0);db.prepare('UPDATE products SET stock=9 WHERE id=?').run(productId);await runJob(db,'integrity');assert.match(automationOverview(db).alerts[0].detail,/TST-M: 9 on file, 5 in history/);
});

test('overview: profit includes costs, expenses and gateway fees, and stays blank when a cost is missing',async()=>{
 const db=fixture();costSave(db,{productId:'shirt',unitCostPaise:40000,reference:'INV-1',confirmActual:true,expectedRevision:0},owner);const id=await order(db),s=await createShipment(db,id,parcel,owner,sim);track(db,s,'Delivered','1');
 const day=new Date(Date.now()+330*60000).toISOString().slice(0,10);expenseCreate(db,{date:day,category:'marketing',amountPaise:10000,includedGstPaise:0,description:'Synthetic ad',reference:'AD-1',confirmActual:true},owner);
 const o=businessOverview(db);assert.equal(o.revenuePaise,205000);assert.equal(o.costOfGoodsPaise,80000);assert.equal(o.grossProfitPaise,125000);assert.equal(o.netProfitPaise,115000);assert.equal(o.inventory.valuePaise,160000);assert.equal(o.orders.count,1);
 const blank=fixture(),b=await order(blank);track(blank,await createShipment(blank,b,parcel,owner,sim),'Delivered','1');assert.equal(businessOverview(blank).netProfitPaise,null);assert.equal(businessOverview(blank).inventory.piecesWithoutCost,4);
});
test('products can be created, archived with their sizes, and restored unpublished; collections follow launch time',()=>{
 const db=fixture(),{id}=createProduct(db,{name:'Horizon Tee!',type:'T-Shirt',image:'horizon.webp'},manager);assert.match(id,/^horizon-tee-[a-f0-9]{6}$/);assert.throws(()=>createProduct(db,{name:'X',type:'T',image:'../x'},manager));
 archiveProduct(db,'shirt',true,owner);assert.equal(db.prepare("SELECT active FROM products WHERE id='shirt'").get().active,0);const c={name:'Drop',state:'published',productIds:['shirt'],expectedRevision:0};
 assert.throws(()=>saveCollection(db,'drop',c,owner),/archived/);archiveProduct(db,'shirt',false,owner);assert.equal(db.prepare("SELECT active FROM products WHERE id='shirt'").get().active,0);
 assert.throws(()=>saveCollection(db,'drop',c,manager),e=>e.status===403);saveCollection(db,'drop',{...c,launchAt:'2099-01-01'},owner);assert.equal(publicCollections(db,[{id:'shirt'}]).length,0);saveCollection(db,'drop',{...c,launchAt:'',expectedRevision:1},owner);assert.deepEqual(publicCollections(db,[{id:'shirt'}])[0].productIds,['shirt']);
 assert(activity(db).some(a=>a.action==='archived'));
});
test('enquiries are closed until enabled, validated, and drop obvious bots; exports neutralise formulas',()=>{
 const db=fixture(),env={ENQUIRIES_ENABLED:'true'},ok={name:'A B',email:'a@example.test',message:'Where is my order?'};assert.throws(()=>createEnquiry(db,ok,{}),e=>e.status===503);createEnquiry(db,ok,env);createEnquiry(db,{...ok,website:'http://spam'},env);assert.equal(db.prepare('SELECT COUNT(*) n FROM customer_enquiries').get().n,1);
 db.prepare("INSERT INTO customers VALUES('c1','=cmd@example.test','x','2026','2026')").run();assert.match(exportCSV(db,'customers'),/"'=cmd@/);assert.equal(customerList(db,'%').length,0,'wildcards are literal');
});
test('staff permissions for the new areas',()=>{
 const can=(r,m,p)=>staffCan(r,m,'/api/admin/'+p);
 for(const r of ['operator','designer','viewer']){assert.equal(can(r,'GET','dashboard'),false,r);assert.equal(can(r,'GET','customers'),false,r);assert.equal(can(r,'GET','payments'),false,r);}
 for(const r of ['manager','operator','designer','viewer','finance'])assert.equal(can(r,'GET','export/customers.csv'),false,r);
 assert.equal(can('operator','POST','logistics/shipments'),true);assert.equal(can('operator','POST','logistics/shipments/x/bill'),false);assert.equal(can('finance','POST','logistics/shipments/x/bill'),true);assert.equal(can('finance','POST','logistics/shipments'),false);assert.equal(can('viewer','POST','logistics/shipments'),false);assert.equal(can('finance','GET','dashboard'),true);assert.equal(can('manager','POST','automation/jobs/stock/run'),true);assert.equal(can('finance','POST','automation/jobs/stock/run'),false);
});
