import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {initInventory} from '../inventory.mjs';
import {initCommerce,saveListing,quote,createCheckout,updateOrder,orderDetail,expirePendingOrders} from '../commerce.mjs';
import {buildAdhocOrder} from '../shiprocket.mjs';
import {resolveReturn,returnBalances} from '../inventory.mjs';

// Synthetic configuration for cash on delivery on staging. No real merchant, pincode or fee is confirmed.
const env={NODE_ENV:'test',STORE_READY:'true',HIDE_PUBLIC_PRODUCTS:'false',PUBLIC_BUSINESS_NAME:'Synthetic test store',PUBLIC_SUPPORT_EMAIL:'support@example.test',PUBLIC_SUPPORT_PHONE:'+919876543210',PUBLIC_RETURN_ADDRESS:'Synthetic test address',FULFILMENT_APPROVED:'true',POLICIES_APPROVED:'true',NOTIFICATIONS_APPROVED:'true',RESEND_API_KEY:'synthetic-not-a-key',MAIL_FROM:'test@example.test',APP_ORIGIN:'https://example.test',COD_APPROVED:'true',COD_PINCODES:'302001',SHIPPING_FEE_PAISE:'4900',SHIPPING_GST_BPS:'1800'};
const profile={mode:'ready_stock',cancellationTerms:'Synthetic cancellation terms',refundTerms:'Synthetic refund terms',approved:true,specificationsVerified:true,imagesVerified:true,stockVerified:true,manufacturingConfirmed:false,taxConfirmed:true,fabric:'Synthetic fixture only',gsm:240,fit:'Synthetic test fit',sizeGuide:'Synthetic test measurements',images:['/assets/test-front.webp','/assets/test-back.webp'],gstBps:500,deliveryMinDays:3,deliveryMaxDays:7,approvalReference:'SYNTHETIC TEST'};
const address={name:'Test customer',line1:'1 Synthetic Road',city:'Jaipur',region:'Rajasthan',postalCode:'302001',country:'India'};
const customerInput=(qty=1,extra={})=>({email:'customer@example.test',phone:'+919876543210',address,items:[{id:'shirt-m',quantity:qty}],paymentMethod:'cash_on_delivery',termsAccepted:true,...extra});
const staff={};
const cust={id:'synthetic-customer'};

function fixture(){
  const db=new DatabaseSync(':memory:');db.exec(`PRAGMA foreign_keys=ON;
  CREATE TABLE products(id TEXT PRIMARY KEY,name TEXT NOT NULL,category TEXT NOT NULL,type TEXT NOT NULL,image TEXT NOT NULL,description TEXT NOT NULL,price_paise INTEGER,stock INTEGER,active INTEGER NOT NULL,options_json TEXT NOT NULL,updated_at TEXT NOT NULL);
  CREATE TABLE customers(id TEXT PRIMARY KEY,email TEXT,verified_at TEXT,created_at TEXT);
  CREATE TABLE orders(id TEXT PRIMARY KEY,customer_id TEXT,public_token_hash TEXT NOT NULL,status TEXT NOT NULL,payment_status TEXT NOT NULL,payment_method TEXT NOT NULL,total_paise INTEGER NOT NULL,shipping_paise INTEGER NOT NULL,currency TEXT NOT NULL,shipping_json TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
  CREATE TABLE order_items(order_id TEXT NOT NULL REFERENCES orders(id),product_id TEXT NOT NULL,product_name TEXT NOT NULL,quantity INTEGER NOT NULL,unit_price_paise INTEGER NOT NULL,PRIMARY KEY(order_id,product_id));
  INSERT INTO products VALUES('design','Synthetic design','clothing','T-Shirt','test.webp','Test only',NULL,NULL,0,'[]','2026-01-01');
  INSERT INTO products VALUES('shirt-m','Synthetic shirt M','clothing','T-Shirt','test.webp','Test only',105000,2,1,'[]','2026-01-01');`);
  initInventory(db);initCommerce(db);
  db.prepare('INSERT INTO inventory_skus VALUES(?,?,?,?,?,?,?)').run('shirt-m','design','TEST-M','M','BLACK',1,'2026-01-01');
  saveListing(db,'design',{...profile,expectedRevision:0});return db;
}
const stock=db=>db.prepare("SELECT stock FROM products WHERE id='shirt-m'").get().stock;
const order=(db,id)=>db.prepare('SELECT * FROM orders WHERE id=?').get(id);
async function place(db,qty=1,extra){return createCheckout(db,customerInput(qty,extra),randomUUID(),cust,env,async()=>{throw new Error('no network for COD')});}
const shipped={status:'shipped',carrier:'Synthetic Courier',trackingNumber:'SYNTRACK123',trackingUrl:'https://example.test/track/SYNTRACK123'};

test('COD placement: totals include shipping, status is confirmed, payment is due on delivery', async()=>{
  const db=fixture();
  const placed=await place(db,1);
  const o=order(db,placed.orderId);
  assert.equal(o.status,'confirmed');
  assert.equal(o.payment_status,'due_on_delivery');
  assert.equal(o.payment_method,'cash_on_delivery');
  assert.equal(o.shipping_paise,4900);
  assert.equal(o.total_paise,105000+4900);
  assert.equal(stock(db),1,'one unit reserved and deducted at placement');
  assert.equal(placed.paymentMethod,'cash_on_delivery');
  assert.equal(placed.pendingReconciliation,undefined,'COD never waits on a gateway');
});

test('COD quote: shipping GST is included in the total and tax is shown, not added on top', ()=>{
  const db=fixture();
  const q=quote(db,customerInput(2),env);
  assert.equal(q.subtotalPaise,210000);
  assert.equal(q.shippingPaise,4900);
  assert.equal(q.totalPaise,214900);
  assert.equal(q.taxInclusive,true);
  assert.ok(q.taxPaise>0 && q.taxPaise<q.totalPaise);
});

test('COD is refused outside approved pincodes and when COD is not approved', ()=>{
  const db=fixture();
  assert.throws(()=>quote(db,customerInput(1,{address:{...address,postalCode:'110001'}}),env),e=>e.status===400);
  assert.throws(()=>quote(db,customerInput(1),{...env,COD_APPROVED:'false'}),e=>e.status===400||e.status===503);
});

test('sold-out and over-quantity orders are refused and do not change stock', async()=>{
  const db=fixture();
  await assert.rejects(place(db,3),e=>e.status===400);
  assert.equal(stock(db),2);
  await place(db,2);
  assert.equal(stock(db),0);
  await assert.rejects(place(db,1),e=>e.status===400);
  assert.equal(stock(db),0,'no oversell');
});

test('the same checkout key replays the same order and does not deduct stock twice', async()=>{
  const db=fixture();const key=randomUUID();
  const a=await createCheckout(db,customerInput(1),key,cust,env,async()=>{throw new Error('no network')});
  const b=await createCheckout(db,customerInput(1),key,cust,env,async()=>{throw new Error('no network')});
  assert.equal(a.orderId,b.orderId);assert.equal(b.replayed,true);
  assert.equal(stock(db),1);
});

test('cancelling before dispatch restores stock and marks COD payment cancelled', async()=>{
  const db=fixture();const p=await place(db,1);
  updateOrder(db,p.orderId,{status:'cancelled'},'customer');
  const o=order(db,p.orderId);
  assert.equal(o.status,'cancelled');
  assert.equal(o.payment_status,'cancelled');
  assert.equal(stock(db),2,'stock restored once');
});

test('customers cannot advance fulfilment; staff can', async()=>{
  const db=fixture();const p=await place(db,1);
  assert.throws(()=>updateOrder(db,p.orderId,{status:'processing'},'customer'),e=>e.status===403);
  updateOrder(db,p.orderId,{status:'processing'},'admin');
  assert.equal(order(db,p.orderId).status,'processing');
});

test('shipping requires the real courier and tracking number', async()=>{
  const db=fixture();const p=await place(db,1);
  updateOrder(db,p.orderId,{status:'processing'},'admin');
  updateOrder(db,p.orderId,{status:'packed'},'admin');
  assert.throws(()=>updateOrder(db,p.orderId,{status:'shipped'},'admin'),e=>e.status===400);
  assert.throws(()=>updateOrder(db,p.orderId,{status:'shipped',carrier:'Synthetic',trackingNumber:'X',trackingUrl:'http://insecure.example.test'},'admin'),e=>e.status===400);
  updateOrder(db,p.orderId,shipped,'admin');
  assert.equal(order(db,p.orderId).status,'shipped');
});

test('successful COD delivery marks cash collected and keeps the stock sold', async()=>{
  const db=fixture();const p=await place(db,1);
  for(const s of ['processing','packed']) updateOrder(db,p.orderId,{status:s},'admin');
  updateOrder(db,p.orderId,shipped,'admin');
  updateOrder(db,p.orderId,{status:'out_for_delivery'},'admin');
  updateOrder(db,p.orderId,{status:'delivered'},'admin');
  const o=order(db,p.orderId);
  assert.equal(o.status,'delivered');
  assert.equal(o.payment_status,'collected','reconciliation: cash recorded on delivery');
  assert.equal(stock(db),1,'delivered stock stays deducted');
});

test('return-to-origin: undelivered COD is not_collected, stock waits in pending QC', async()=>{
  const db=fixture();const p=await place(db,1);
  for(const s of ['processing','packed']) updateOrder(db,p.orderId,{status:s},'admin');
  updateOrder(db,p.orderId,shipped,'admin');
  updateOrder(db,p.orderId,{status:'out_for_delivery'},'admin');
  updateOrder(db,p.orderId,{status:'delivery_failed'},'admin');
  updateOrder(db,p.orderId,{status:'returned'},'admin');
  const o=order(db,p.orderId);
  assert.equal(o.status,'returned','fulfilment status stays separate');
  assert.equal(o.payment_status,'not_collected','nothing collected, so not revenue');
  assert.equal(stock(db),1,'returned stock is not restored automatically');
  assert.deepEqual(returnBalances(db,'shirt-m'),{pendingQc:1,damaged:0,restocked:0});
  assert.throws(()=>updateOrder(db,p.orderId,{status:'delivered'},'admin'),e=>e.status===400,'a returned order cannot be delivered');
});

test('pending-QC units are not sellable until QC restocks them', async()=>{
  const db=fixture();const p=await place(db,1);
  for(const s of ['processing','packed']) updateOrder(db,p.orderId,{status:s},'admin');
  updateOrder(db,p.orderId,shipped,'admin');
  updateOrder(db,p.orderId,{status:'out_for_delivery'},'admin');
  updateOrder(db,p.orderId,{status:'delivery_failed'},'admin');
  updateOrder(db,p.orderId,{status:'returned'},'admin');
  await assert.rejects(place(db,2),e=>e.status===400,'two units cannot be sold while one is in QC');
  assert.equal(stock(db),1);
});

test('QC restock makes the returned unit sellable once, and the movement is recorded', async()=>{
  const db=fixture();const p=await place(db,1);
  for(const s of ['processing','packed']) updateOrder(db,p.orderId,{status:s},'admin');
  updateOrder(db,p.orderId,shipped,'admin');
  updateOrder(db,p.orderId,{status:'out_for_delivery'},'admin');
  updateOrder(db,p.orderId,{status:'delivery_failed'},'admin');
  updateOrder(db,p.orderId,{status:'returned'},'admin');
  const r=resolveReturn(db,{orderId:p.orderId,productId:'shirt-m',outcome:'restocked',note:'Synthetic QC passed'});
  assert.equal(r.state,'restocked');
  assert.equal(stock(db),2,'sellable stock restored after QC');
  assert.deepEqual(returnBalances(db,'shirt-m'),{pendingQc:0,damaged:0,restocked:1});
  assert.throws(()=>resolveReturn(db,{orderId:p.orderId,productId:'shirt-m',outcome:'restocked',note:'Synthetic second QC'}),e=>e.status===409,'no double restock');
  assert.equal(stock(db),2);
  const moves=db.prepare("SELECT reason,delta FROM inventory_movements WHERE product_id='shirt-m' ORDER BY rowid").all().map(m=>m.reason);
  assert.ok(moves.includes('return_received') && moves.includes('return_restocked'),'full movement history');
});

test('damaged returns are recorded as non-sellable and never added back to stock', async()=>{
  const db=fixture();const p=await place(db,1);
  for(const s of ['processing','packed']) updateOrder(db,p.orderId,{status:s},'admin');
  updateOrder(db,p.orderId,shipped,'admin');
  updateOrder(db,p.orderId,{status:'out_for_delivery'},'admin');
  updateOrder(db,p.orderId,{status:'delivery_failed'},'admin');
  updateOrder(db,p.orderId,{status:'returned'},'admin');
  resolveReturn(db,{orderId:p.orderId,productId:'shirt-m',outcome:'damaged',note:'Synthetic torn seam'});
  assert.equal(stock(db),1,'damaged units are not restored');
  assert.deepEqual(returnBalances(db,'shirt-m'),{pendingQc:0,damaged:1,restocked:0});
});

test('delivery failure can be redelivered: shipped again after delivery_failed', async()=>{
  const db=fixture();const p=await place(db,1);
  for(const s of ['processing','packed']) updateOrder(db,p.orderId,{status:s},'admin');
  updateOrder(db,p.orderId,shipped,'admin');
  updateOrder(db,p.orderId,{status:'out_for_delivery'},'admin');
  updateOrder(db,p.orderId,{status:'delivery_failed'},'admin');
  updateOrder(db,p.orderId,{status:'shipped',carrier:'Synthetic Courier',trackingNumber:'SYNTRACK124'},'admin');
  assert.equal(order(db,p.orderId).status,'shipped');
});

test('COD orders are never expired by the online-payment reservation timeout', async()=>{
  const db=fixture();const p=await place(db,1);
  const future=new Date(Date.now()+24*60*60*1000);
  expirePendingOrders(db,future);
  assert.equal(order(db,p.orderId).status,'confirmed');
  assert.equal(stock(db),1);
});

test('order detail shows the COD summary with no internal unit cost', async()=>{
  const db=fixture();const p=await place(db,1);
  const detail=orderDetail(db,order(db,p.orderId));
  assert.equal(detail.paymentMethod,'cash_on_delivery');
  assert.equal(detail.summary.items[0].unitCostPaise,undefined);
  assert.equal(detail.totalPaise,109900);
});

test('Shiprocket COD payload carries the amount due on delivery in rupees', async()=>{
  const db=fixture();const p=await place(db,1);
  const detail=orderDetail(db,order(db,p.orderId));
  const payload=buildAdhocOrder({orderId:p.orderId,orderDate:'2026-12-23',summary:detail.summary,pickupLocation:'Synthetic pickup',weightKg:0.5,dims:{length:30,breadth:25,height:3}});
  assert.equal(payload.payment_method,'COD');
  assert.equal(payload.cod_amount,1099);
  assert.equal(payload.sub_total,1099);
  assert.equal(payload.billing_pincode,'302001');
  assert.equal(payload.order_items[0].units,1);
});

test('prepaid payload carries no COD amount', ()=>{
  const payload=buildAdhocOrder({orderId:'SYN-P',orderDate:'2026-12-23',summary:{paymentMethod:'razorpay',address,email:'customer@example.test',phone:'+919876543210',totalPaise:109900,items:[{id:'shirt-m',name:'Synthetic shirt M',quantity:1,unitPricePaise:105000,discountPaise:0,variant:null}]},pickupLocation:'Synthetic pickup',weightKg:0.5,dims:{length:30,breadth:25,height:3}});
  assert.equal(payload.payment_method,'Prepaid');
  assert.equal(payload.cod_amount,undefined);
});
