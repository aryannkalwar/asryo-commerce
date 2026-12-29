// Shared collection tools. Saved designs stay on this device; no order or reservation is created.
export const SHOPPING_STYLE = `
.shop-tools{padding:0 var(--x,24px) 28px;display:flex;flex-wrap:wrap;align-items:end;gap:16px}.shop-tools label{display:grid;gap:7px;font-size:15px}.shop-tools input,.shop-tools select{min-height:48px;border:1px solid #999;background:#fff;color:#111;padding:10px 12px;font:inherit;max-width:100%}.shop-tools input{width:min(320px,75vw)}.shop-tools button,.shop-save,.shop-actions button,.gallery-tools button{min-height:44px;border:1px solid #111;background:transparent;color:#111;padding:10px 16px;font:inherit;cursor:pointer}.shop-save{margin-top:12px;width:100%;font-size:15px}.shop-save[aria-pressed=true]{background:#111;color:#fff}.shop-result{padding:0 var(--x,24px) 20px;font-size:15px}.shop-empty{padding:12px var(--x,24px) 64px}.shop-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}.shop-actions button{font-size:15px}.shop-message{font-size:15px;min-height:1.5em}.shop-disclosures{margin-top:24px;border-top:1px solid #bbb}.shop-disclosures details{border-bottom:1px solid #bbb;padding:16px 0}.shop-disclosures summary{cursor:pointer;min-height:28px;font-weight:600}.shop-disclosures p{font-size:15px!important;padding-top:12px}.gallery-tools{display:flex;flex-wrap:wrap;gap:10px;padding:18px var(--x,24px)}.gallery-tools button[aria-pressed=true]{background:#111;color:#fff}.shopping-gallery a{display:block;min-width:0}.shopping-gallery a[hidden],.wall li[hidden],[data-shopping][hidden],[data-shopping] [hidden]{display:none!important}.shopping-gallery[data-view]:not([data-view=both]){grid-template-columns:1fr;max-width:850px;margin:auto}.shopping-gallery a img{width:100%;height:auto;aspect-ratio:4/5;object-fit:cover}.shop-sticky{display:none}.shop-dialog{width:min(96vw,1000px);max-height:94dvh;padding:12px;border:1px solid #777;background:#f7f7f5;color:#111}.shop-dialog::backdrop{background:#000c}.shop-dialog .dialog-tools{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding:4px 0 12px}.shop-dialog button{min-height:44px;padding:8px 16px;background:#111;color:#fff;border:1px solid #111;font:inherit;cursor:pointer}.shop-dialog .dialog-image{overflow:auto;max-height:70dvh}.shop-dialog img{display:block;width:100%;height:auto}.shop-dialog.is-zoomed img{width:200%;max-width:none}.shop-dialog p{margin:8px 0;font-size:14px}body:has(.shop-dialog[open]){overflow:hidden}.shop-nojs{padding:0 var(--x,24px) 20px;font-size:15px}
.tell .shop-disclosures{display:block;margin-top:24px}
@media(max-width:760px){.shop-tools{gap:12px}.shop-tools label:first-child{width:100%}.shop-tools input{width:100%}.shop-tools label{flex:1}.shop-sticky{position:fixed;bottom:0;left:0;right:0;z-index:20;display:flex;align-items:center;justify-content:space-between;gap:16px;background:#f7f7f5;border-top:1px solid #aaa;padding:12px 18px calc(12px + env(safe-area-inset-bottom))}.shop-sticky a{background:#111;color:#fff;text-decoration:none;padding:12px 18px;font-size:15px}.shop-sticky span{font-size:14px}body:has(.shop-sticky){padding-bottom:100px}.shop-tools button{flex:1}.shop-dialog{padding:10px}.shop-dialog .dialog-image{max-height:64dvh}}
`;

export const collectionTools = saved => `<section class="shop-tools" data-shopping hidden aria-label="Filter designs"><label>Search designs<input type="search" id="design-search" placeholder="Name, colour or artwork" autocomplete="off" aria-controls="design-grid"></label><label>Colour<select id="design-colour" aria-controls="design-grid"><option value="">All colours</option><option>Black</option><option>White</option><option>Off-white</option><option>Red</option></select></label><label>Sort<select id="design-sort" aria-controls="design-grid"><option value="featured">Featured</option><option value="name">Name: A to Z</option><option value="name-desc">Name: Z to A</option></select></label><button type="button" id="design-reset">Reset</button></section><p class="shop-result" id="design-result" role="status" aria-live="polite">${saved ? 'Enable JavaScript to view designs saved on this device.' : 'Six designs · all planned at ₹799 · orders are not open.'}</p><p class="shop-empty" id="design-empty" hidden>${saved ? 'No saved designs match. Save a design from the collection to see it here.' : 'No matching designs. Try another name or colour, or reset the filters.'} <a href="/shop">Explore the collection</a></p><noscript><p class="shop-nojs">${saved ? 'Saved designs use your browser’s local storage and need JavaScript.' : 'All six designs are listed below. Search, filters and saving need JavaScript.'}</p></noscript>`;

export const saveButton = d => `<button class="shop-save" type="button" data-shopping hidden data-design-save="${d.id}" aria-label="Save ${d.name}" aria-pressed="false">Save design</button>`;
export const designActions = d => `<div class="shop-actions">${saveButton(d)}<button type="button" data-shopping hidden data-design-share="${d.id}">Share design</button><a class="act quiet" href="/wishlist">View saved designs</a></div><p class="shop-message" id="shopping-message" role="status" aria-live="polite"></p><div class="shop-disclosures"><details><summary>Fit and size guide</summary><p>Planned fit: oversized with dropped shoulders. Final garment measurements and available sizes will be published after physical sample approval. Compare chest width, length, shoulder and sleeve measurements with a T-shirt you already own. <a href="/journal/oversized-t-shirt-fit">How to measure your T-shirt</a>.</p></details><details><summary>Delivery and returns</summary><p>Orders are not open. Shipping charges, serviceable PIN codes, delivery estimates and return/exchange terms will be published before checkout opens. <a href="/shipping-policy">Shipping details</a> · <a href="/returns">Returns</a>.</p></details><details><summary>Product and price status</summary><p>₹799 is the planned price, subject to sample approval and production costing. These images are digital concepts. Fabric, final sizes and stock are not yet confirmed. Early access creates no order or stock reservation.</p></details></div>`;

export const galleryTools = `<div class="gallery-tools" data-shopping hidden role="group" aria-label="Choose product image view"><button type="button" data-gallery-view="front" aria-pressed="false">Front</button><button type="button" data-gallery-view="back" aria-pressed="false">Back</button><button type="button" data-gallery-view="both" aria-pressed="true">Both views</button><span>Tap an image to enlarge</span></div>`;
export const stickyEarly = `<div class="shop-sticky"><span>Planned ₹799<br>Orders not open</span><a href="/#early-access">Get early access</a></div>`;

export function shoppingScript(catalog, {saved = false} = {}) {
  // JSON is embedded only from the fixed, trusted design catalog. Escape HTML delimiters defensively.
  const data = JSON.stringify(catalog.map(d => ({id:d.id,name:d.name,colour:d.colour,line:d.line}))).replaceAll('<','\\u003c');
  return `(${shoppingClient.toString()})(${data},${JSON.stringify(saved)});`;
}

function shoppingClient(catalog, savedPage) {
  const key = 'asryo_wishlist', known = new Set(catalog.map(d => d.id));
  const q = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
  const read = () => { try { const a = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(a) ? [...new Set(a.filter(x => typeof x === 'string'))] : []; } catch { return []; } };
  let saved = read();
  const message = text => { const out = q('#shopping-message') || q('#design-result'); if (out) out.textContent = text; };
  const grid = q('#design-grid'), cards = grid ? [...grid.children] : [];
  const search = q('#design-search'), colour = q('#design-colour'), sort = q('#design-sort');
  const filter = () => {
    const term = (search?.value || '').trim().toLocaleLowerCase(), value = colour?.value || '';
    let count = 0;
    for (const card of cards) {
      const d = catalog.find(x => x.id === card.dataset.design);
      const visible = !!d && (!savedPage || saved.includes(d.id)) && (!value || d.colour === value) && (!term || (d.name+' '+d.colour+' '+d.line).toLocaleLowerCase().includes(term));
      card.hidden = !visible; if (visible) count++;
    }
    const order = sort?.value || 'featured';
    const ordered = order === 'featured' ? cards : [...cards].sort((a,b) => {
      const left = catalog.find(d=>d.id===a.dataset.design)?.name || '', right = catalog.find(d=>d.id===b.dataset.design)?.name || '';
      return order === 'name-desc' ? right.localeCompare(left) : left.localeCompare(right);
    });
    for (const card of ordered) grid.append(card);
    const result = q('#design-result'); if (result) result.textContent = count + (count === 1 ? ' design' : ' designs') + (savedPage ? ' saved on this device.' : ' · planned ₹799 each · orders not open.');
    const empty = q('#design-empty'); if (empty) empty.hidden = count !== 0;
  };
  const paint = () => {
    all('[data-design-save]').forEach(button => {
      const id = button.dataset.designSave, on = saved.includes(id), name = catalog.find(d=>d.id===id)?.name || 'design';
      button.textContent = on ? 'Saved — remove' : 'Save design';
      button.setAttribute('aria-pressed', String(on)); button.setAttribute('aria-label', (on ? 'Remove ' : 'Save ') + name + (on ? ' from saved designs' : ''));
    });
    if (grid) filter();
  };
  all('[data-shopping]').forEach(el => { el.hidden = false; });
  for (const element of [search, colour, sort]) element?.addEventListener(element === search ? 'input' : 'change', filter);
  q('#design-reset')?.addEventListener('click', () => { search.value=''; colour.value=''; sort.value='featured'; filter(); search.focus(); });
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-design-save]');
    if (button) {
      const id = button.dataset.designSave; if (!known.has(id)) return;
      const current = read(), on = current.includes(id), next = on ? current.filter(x=>x!==id) : [...current,id];
      const focusCard = button.closest('[data-design]');
      try { localStorage.setItem(key, JSON.stringify(next)); saved = next; paint(); message(on ? 'Removed from saved designs.' : 'Saved on this device. No order or reservation was created.');
        if (savedPage && focusCard?.hidden) (q('#design-grid li:not([hidden]) button') || q('#design-search'))?.focus();
      } catch { message('Your browser is blocking storage. This change could not be saved.'); }
    }
    const share = event.target.closest('[data-design-share]');
    if (share) {
      const d = catalog.find(x=>x.id===share.dataset.designShare); if (!d) return;
      const url = 'https://asryo.com/' + d.id + '.html';
      try { if (navigator.share) await navigator.share({title:d.name+' | ASRYO',url}); else { await navigator.clipboard.writeText(url); message('Design link copied.'); } }
      catch(error) { if (error.name !== 'AbortError') { const output=q('#shopping-message'); if(output){output.replaceChildren(document.createTextNode('Share this link: '));const link=document.createElement('a');link.href=url;link.textContent=url;output.append(link);} } }
    }
  });
  window.addEventListener('storage', event => { if (event.key === key || event.key === null) { saved = read(); paint(); } });
  all('[data-gallery-view]').forEach(button => button.addEventListener('click', () => {
    const view = button.dataset.galleryView, gallery = q('.shopping-gallery'); if (!gallery) return;
    gallery.dataset.view = view;
    all('[data-image-side]').forEach(link => { link.hidden = view !== 'both' && link.dataset.imageSide !== view; });
    all('[data-gallery-view]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  }));
  let dialog, opener;
  all('[data-image-side]').forEach(link => link.addEventListener('click', event => {
    if (!window.HTMLDialogElement) return;
    event.preventDefault(); opener=link;
    if (!dialog) {
      dialog=document.createElement('dialog'); dialog.className='shop-dialog'; dialog.setAttribute('aria-label','Enlarged design image');
      dialog.innerHTML='<div class="dialog-tools"><button type="button" data-zoom-toggle aria-pressed="false">Zoom in</button><button type="button" data-close>Close image</button></div><div class="dialog-image"><img alt="Enlarged design concept"></div><p>Digital concept image. Physical garment details are pending sample approval.</p>';
      document.body.append(dialog);
      dialog.querySelector('[data-close]').onclick=()=>dialog.close();
      dialog.querySelector('[data-zoom-toggle]').onclick=()=>{const on=dialog.classList.toggle('is-zoomed'),b=dialog.querySelector('[data-zoom-toggle]');b.textContent=on?'Zoom out':'Zoom in';b.setAttribute('aria-pressed',String(on));};
      dialog.addEventListener('close',()=>{dialog.classList.remove('is-zoomed');opener?.focus();});
    }
    const image=dialog.querySelector('img'); image.src=link.href;image.alt=link.querySelector('img').alt;
    const toggle=dialog.querySelector('[data-zoom-toggle]');toggle.textContent='Zoom in';toggle.setAttribute('aria-pressed','false');
    dialog.showModal();dialog.querySelector('[data-close]').focus();
  }));
  paint();
}
