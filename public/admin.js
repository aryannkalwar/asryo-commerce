import {renderInventory} from './inventory.js';
const $=s=>document.querySelector(s);const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const money=p=>p==null?'Not set':new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:2,maximumFractionDigits:2}).format(p/100);const labels={clothing:'Clothing & Ethnic Wear',jewellery:'Jewellery',art:'Art & Paintings','home-lifestyle':'Home & Lifestyle'};
async function api(path,options={}){const r=await fetch(path,{...options,headers:{...(options.body?{'Content-Type':'application/json'}:{}),...(options.headers||{})},credentials:'same-origin',cache:'no-store'});const d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(d.error||'Request failed.'),{status:r.status});return d}
let staffRole=null,products=[],inventoryData=null,commerceData=null,refreshGeneration=0;
const roles={owner:{products:true,inventory:true,orders:true,early:true,commerce:true,operations:true,editProducts:true,editOrders:true},manager:{products:true,inventory:true,orders:true,early:true,commerce:true,operations:true,editProducts:true,editOrders:true},operator:{products:true,inventory:true,orders:true,editOrders:true},finance:{products:true,orders:true,commerce:true,operations:true},viewer:{products:true,inventory:true}};
const permissions=()=>roles[staffRole]||{};
const paymentLabel=o=>[o.paymentMethod,o.paymentStatus].filter(Boolean).map(v=>String(v).replaceAll('_',' ')).join(' · ')||'Payment details unavailable';
const metric=(label,value)=>'<article class="admin-metric"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></article>';
function clearDashboard(){
 staffRole=null;products=[];inventoryData=null;commerceData=null;
 $('#adminDashboard').hidden=true;$('#adminLogout').hidden=true;$('#adminLogin').hidden=false;
 for(const id of ['adminProducts','adminInventory','adminOrders','adminEarly','earlyCount','adminMetrics','adminInventorySummary','adminCommerceSummary','adminRole','adminStatus','storeReadiness'])$('#'+id).textContent='';
}
function selectTab(tab){
 if(tab!=='overview'&&!permissions()[tab])return false;
 for(const button of document.querySelectorAll('[data-tab]')){const selected=button.dataset.tab===tab;button.classList.toggle('active',selected);button.setAttribute('aria-pressed',String(selected));}
 for(const name of ['overview','products','orders','early','inventory'])$('#'+name+'Panel').hidden=name!==tab;
 return true;
}
function renderOverview(status){
 const metrics=[['Catalogue entries',products.length],['Confirmed prices',products.filter(p=>p.pricePaise!==null).length],['Awaiting stock count',products.filter(p=>!p.hasVariants&&p.stock===null).length],['Catalogue active',products.filter(p=>p.active).length]];
 $('#adminMetrics').innerHTML=metrics.map(([label,value])=>metric(label,value)).join('');
 $('#storeReadiness').textContent=status.storeReady===true?'Store readiness reported ready · '+status.availableProducts+' purchasable products':status.storeReady===false?'Ordering closed · release, stock and operational checks still apply':'Ordering readiness unavailable — do not assume checkout is ready.';
 const inv=$('#adminInventorySummary');inv.innerHTML='<h2 class="admin-section-title">Size inventory</h2>';
 if(!permissions().inventory){inv.innerHTML+='<p>Inventory is restricted for your staff role.</p>';}
 else if(!inventoryData){inv.innerHTML+='<p>Inventory counts unavailable. Refresh before making stock decisions.</p>';}
 else{const rows=inventoryData.skus;inv.innerHTML+='<div class="admin-metrics">'+metric('Size / colour SKUs',rows.length)+metric('Unconfirmed',rows.filter(p=>p.alert==='unconfirmed').length)+metric('Low or out of stock',rows.filter(p=>['low_stock','out_of_stock'].includes(p.alert)).length)+'</div><button type="button" class="button button-outline" data-go="inventory">Review inventory</button>';}
 const commerce=$('#adminCommerceSummary');commerce.innerHTML='<h2 class="admin-section-title">Sales & fulfilment</h2>';
 if(!permissions().commerce){commerce.innerHTML+='<p>Full sales and payment reports require an authorised role.</p>';}
 else if(!commerceData){commerce.innerHTML+='<p>Commerce metrics unavailable. No revenue or order count is assumed.</p>';}
 else{const m=commerceData.metrics;commerce.innerHTML+='<div class="admin-metrics">'+metric('Recorded orders',m.orders)+metric('Captured / collected',money(m.receivedPaise))+'</div><p>Captured or collected amounts are not net revenue or settlement totals.</p><ul class="admin-blockers">'+(commerceData.readiness.blockers||[]).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul><a href="/commerce-admin" class="button button-outline">Review releases, orders and payments</a>';}
}
async function showDashboard(){
 const generation=++refreshGeneration;
 clearDashboard();$('#adminLoginMessage').textContent='Checking staff access…';
 try{
  const actor=await api('/api/admin/me');
  if(generation!==refreshGeneration)return;
  staffRole=actor.role;
  if(!permissions().products)throw new Error('Your role does not permit this dashboard. Use the authorised workspace for your role.');
  const [data,status,inventory,commerce]=await Promise.all([api('/api/admin/products'),api('/api/status').catch(()=>({})),permissions().inventory?api('/api/admin/inventory').catch(()=>null):null,permissions().commerce?api('/api/admin/commerce').catch(()=>null):null]);
  if(generation!==refreshGeneration)return;
  products=data.products;inventoryData=inventory;commerceData=commerce;
  $('#adminRole').textContent='Signed in · '+staffRole;
  $('#adminLoginMessage').textContent='';
  for(const button of document.querySelectorAll('[data-tab]'))button.hidden=button.dataset.tab!=='overview'&&!permissions()[button.dataset.tab];
  for(const link of document.querySelectorAll('[data-admin-link]'))link.hidden=!permissions()[link.dataset.adminLink];
  $('#productSearch').value='';renderProducts(products);renderOverview(status);selectTab('overview');
  $('#adminLogin').hidden=true;$('#adminDashboard').hidden=false;$('#adminLogout').hidden=false;
 }catch(error){if(generation===refreshGeneration){clearDashboard();$('#adminLoginMessage').textContent=error.message;}}
}
function filterProducts(){
 const q=$('#productSearch').value.trim().toLowerCase();let count=0;
 for(const card of document.querySelectorAll('[data-product-card]')){card.hidden=!card.dataset.search.includes(q);if(!card.hidden)count++;}
 $('#productCount').textContent=count+' of '+products.length+' catalogue entries';
}
function renderProducts(products){
 const editable=permissions().editProducts;
 $('#adminProducts').innerHTML=products.map(p=>`<article class="admin-product" data-product-card data-search="${esc([p.name,p.type,p.variant?.sku,p.variant?.size,p.variant?.colour].filter(Boolean).join(' ').toLowerCase())}"><img src="${esc(p.image)}" alt="" loading="lazy"><div class="admin-product-content"><p class="admin-category">${esc(labels[p.category]||p.category)} · ${esc(p.type)} ${p.variant?' · '+esc(p.variant.sku):''}</p><h2>${esc(p.name)}</h2><p class="admin-product-state">${p.active?'Catalogue active':'Unpublished'} · ${p.stock===null?'Stock unconfirmed':p.stock+' units'}${p.hasVariants?' · Parent design (manage stock by SKU)':''}</p><form class="admin-product-form" data-product-form="${esc(p.id)}"><label>Price in INR<input name="price" type="number" min="0.01" step="0.01" value="${p.pricePaise==null?'':p.pricePaise/100}" placeholder="Not set"></label><label>Stock count<input name="stock" ${p.variant||p.hasVariants?'readonly':''} type="number" min="0" step="1" value="${p.stock==null?'':p.stock}" placeholder="Not set"></label><label class="admin-active"><input name="active" type="checkbox" ${p.active?'checked':''} ${p.hasVariants?'disabled':''}> Catalogue active</label><button class="button button-outline" type="submit">Save product</button><label class="admin-product-form-note">Customer description<textarea name="description" maxlength="2500">${esc(p.description)}</textarea></label><p class="form-message" aria-live="polite"></p></form></div></article>`).join('')||'<p>No catalogue entries.</p>';
 for(const form of document.querySelectorAll('[data-product-form]')){
  const p=products.find(p=>p.id===form.dataset.productForm);
  if(!editable){for(const field of form.elements)field.disabled=true;continue;}
  form.addEventListener('submit',async event=>{
   event.preventDefault();const f=new FormData(form),msg=form.querySelector('.form-message'),button=form.querySelector('button');
   if(button.disabled)return;
   button.disabled=true;
   try{
    const payload={pricePaise:f.get('price')===''?null:Math.round(Number(f.get('price'))*100),stock:f.get('stock')===''?null:Number(f.get('stock')),active:form.elements.active.checked,description:f.get('description'),expectedUpdatedAt:p.updatedAt,expectedStock:p.stock};
    const updated=await api('/api/admin/products/'+encodeURIComponent(p.id),{method:'PATCH',body:JSON.stringify(payload)});
    Object.assign(p,updated.product);
    form.closest('[data-product-card]').querySelector('.admin-product-state').textContent=(p.active?'Catalogue active':'Unpublished')+' · '+(p.stock===null?'Stock unconfirmed':p.stock+' units')+(p.hasVariants?' · Parent design (manage stock by SKU)':'');
    msg.textContent='Saved. Checkout remains subject to release and readiness checks.';
    $('#adminMetrics').textContent='Refresh the dashboard to update readiness totals.';
   }catch(error){msg.textContent=error.message;if(error.status===401||error.status===403)showDashboard();}finally{button.disabled=false;}
  });
 }
 filterProducts();
}
const managedTransitions={pending_payment:['cancelled'],confirmed:['processing','cancelled'],processing:['packed','cancelled'],packed:['shipped','cancelled'],shipped:['out_for_delivery','delivery_failed'],out_for_delivery:['delivered','delivery_failed'],delivery_failed:['shipped','returned'],delivered:['return_requested'],return_requested:['delivered','returned']};
const legacyTransitions={processing:['shipped','delivered','cancelled'],shipped:['delivered']};
function orderActions(order){
 if(!permissions().editOrders)return '<p>Read-only access.</p>';
 const choices=(order.managed?managedTransitions:legacyTransitions)[order.status]||[];
 if(!choices.length)return '<p>No next status available.</p>';
 return `<form class="admin-order-action stack-form" data-order-action="${esc(order.id)}"><label>Next order status<select name="status" required><option value="" selected disabled>Select next status</option>${choices.map(status=>'<option value="'+esc(status)+'">'+esc(status.replaceAll('_',' '))+'</option>').join('')}</select></label><fieldset class="admin-shipment" hidden><legend>Actual shipment details</legend><label>Courier<input name="carrier" maxlength="100"></label><label>Tracking number<input name="trackingNumber" maxlength="150"></label><label>Courier tracking link (optional HTTPS URL)<input name="trackingUrl" type="url" maxlength="500"></label></fieldset><button class="button button-outline">Update verified status</button><p role="status" class="form-message"></p></form>`;
}
async function renderOrders(){
 const generation=refreshGeneration;
 try{
  const {orders}=await api('/api/admin/orders');if(generation!==refreshGeneration)return;
  $('#adminOrders').innerHTML='<p class="admin-note">Latest 200 orders. Update only from confirmed operational evidence. A cancellation or return may require separate payment reconciliation or refund approval; never assume funds were returned.</p>'+(orders.length?orders.map(o=>`<article class="admin-order"><div class="admin-order-head"><div><p class="kicker">${esc(o.id.slice(0,8).toUpperCase())} · ${esc(new Date(o.createdAt).toLocaleString('en-IN'))}</p><h2>${esc(o.status.replaceAll('_',' '))}</h2><p>${esc(o.email)} · ${esc(o.phone)} · ${money(o.totalPaise)} · ${esc(paymentLabel(o))}</p><address>${esc(o.address?.name)}<br>${esc(o.address?.line1)}<br>${esc(o.address?.city)}, ${esc(o.address?.region)} ${esc(o.address?.postalCode)} · ${esc(o.address?.country)}</address><p>${o.items.map(x=>esc(x.name)+' × '+esc(x.quantity)+' — '+money(x.unitPricePaise)).join('<br>')}</p></div>${orderActions(o)}</div></article>`).join(''):'<div class="admin-empty">No orders yet.</div>');
  for(const form of $('#adminOrders').querySelectorAll('[data-order-action]')){
   const order=orders.find(o=>o.id===form.dataset.orderAction),shipment=form.querySelector('fieldset'),select=form.elements.status,msg=form.querySelector('[role=status]'),button=form.querySelector('button');
   select.addEventListener('change',()=>{const required=order.managed&&select.value==='shipped';shipment.hidden=!required;shipment.disabled=!required;form.elements.carrier.required=required;form.elements.trackingNumber.required=required;});shipment.disabled=true;
   form.addEventListener('submit',async event=>{
    event.preventDefault();if(button.disabled||!select.value)return;button.disabled=true;
    try{
     const payload=Object.fromEntries(new FormData(form));
     await api('/api/admin/orders/'+encodeURIComponent(order.id),{method:'PATCH',body:JSON.stringify(payload)});
     if(generation!==refreshGeneration)return;
     await renderOrders();$('#adminStatus').textContent='Order status updated. Payment and stock are reported by the server.';
    }catch(error){msg.textContent=error.message;if(error.status===401||error.status===403)showDashboard();}finally{button.disabled=false;}
   });
  }
 }catch(error){if(generation===refreshGeneration){$('#adminOrders').textContent=error.message;if(error.status===401||error.status===403)showDashboard();}}
}
$('#adminLoginForm').addEventListener('submit',async event=>{event.preventDefault();const f=new FormData(event.currentTarget);const msg=$('#adminLoginMessage');try{await api('/api/admin/login',{method:'POST',body:JSON.stringify({email:f.get('email'),password:f.get('password')})});event.currentTarget?.reset?.();$('#adminLoginForm').reset();await showDashboard()}catch(error){msg.textContent=error.message}});
$('#adminLogout').addEventListener('click',async()=>{++refreshGeneration;clearDashboard();try{await api('/api/admin/logout',{method:'POST',body:'{}'});location.reload();}catch{$('#adminLoginMessage').textContent='Sign-out could not be verified. Retry from your secure session.';}});
$('#refreshAdmin').addEventListener('click',showDashboard);
async function renderEarlyAccess(){
  const box=$('#adminEarly'),count=$('#earlyCount');box.textContent='Loading verified signups…';
  try{
    const generation=refreshGeneration;const data=await api('/api/admin/early-access');if(generation!==refreshGeneration)return;
    count.textContent=String(data.pending||0)+' genuine research requests pending verification · '+data.count+' email-verified subscribers';
    const summary=(title,rows,key)=>'<article class="admin-empty"><strong>'+title+'</strong><br>'+(rows?.length?rows.map(row=>'<span style="display:block;padding-top:7px">'+esc(String(row[key]||'not-sure').replaceAll('-',' '))+' · '+Number(row.count||0)+'</span>').join(''):'No preferences recorded yet.')+'</article>';
    const verified=data.subscribers.length?data.subscribers.map(x=>'<article class="admin-empty"><strong>'+esc(x.email)+'</strong><br>Confirmed '+esc(new Date(x.verifiedAt).toLocaleString('en-IN'))+'</article>').join(''):'<article class="admin-empty">No email-verified subscribers yet. Do not send marketing to pending interest requests.</article>';
    box.innerHTML=summary('Preferred designs (real visitor submissions)',data.preferences,'design')
      +summary('Preferred sizes (non-binding)',data.sizes,'size')
      +verified;
  }catch(error){count.textContent='';box.textContent=error.message}
}
async function openTab(tab){
 if(!selectTab(tab))return;
 if(tab==='inventory'){const generation=refreshGeneration;await renderInventory({canWrite:permissions().editProducts===true,isCurrent:()=>generation===refreshGeneration&&permissions().inventory===true});}
 if(tab==='orders')await renderOrders();
 if(tab==='early')await renderEarlyAccess();
}
document.querySelectorAll('[data-tab]').forEach(button=>button.addEventListener('click',()=>openTab(button.dataset.tab)));
$('#adminInventorySummary').addEventListener('click',event=>{if(event.target.closest('[data-go=inventory]'))openTab('inventory');});
$('#productSearch').addEventListener('input',filterProducts);
window.addEventListener('pageshow',event=>{if(event.persisted)showDashboard();});
showDashboard();
