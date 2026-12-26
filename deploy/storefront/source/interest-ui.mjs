// Email interest only. Saving does not promise email delivery or place an order.
export const INTEREST_STYLE = `
.interest{display:grid;grid-template-columns:1fr 1fr;gap:32px 8vw;padding:clamp(48px,7vw,100px) var(--x,24px);background:#ebebe8;color:#000}
.interest p{max-width:36em}.interest form{display:grid;gap:16px;min-width:0}.interest label{font-size:15px}.interest input[type=email]{display:block;box-sizing:border-box;width:100%;margin-top:8px;min-height:52px;padding:12px;border:1px solid #777;background:#fff;color:#000;font:inherit;font-size:16px;border-radius:0}
.interest .agree{display:flex;align-items:flex-start;gap:12px;line-height:1.5}.interest input[type=checkbox]{width:22px;height:22px;flex:none;margin:2px 0 0;accent-color:#000}.interest a{color:inherit;overflow-wrap:anywhere;text-underline-offset:4px}
.interest button{min-height:52px;padding:14px 22px;border:1px solid #000;background:#000;color:#fff;font:600 16px Archivo,Arial,sans-serif;cursor:pointer}.interest button:hover{background:#fff;color:#000}.interest button:disabled{opacity:.6;cursor:wait}
.interest [role=status]{font-size:15px;overflow-wrap:anywhere}.interest .trap{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.interest .small{font-size:14px;color:#444;margin-top:14px}
@media(max-width:760px){.interest{grid-template-columns:1fr}}
`;

export const INTEREST_FORM = `<section class="interest" id="early-access" aria-labelledby="interest-title"><div><h2 id="interest-title">Get early access</h2><p>Leave your email to register interest in Drop 001.</p><p class="small">Nothing is charged or reserved. Launch emails will only start after you verify your address.</p></div>
<form id="launch-interest" method="post" action="/api/early-access"><label for="launch-email">Email address<input id="launch-email" type="email" name="email" autocomplete="email" maxlength="254" required></label>
<label class="trap" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
<label class="agree"><input type="checkbox" name="consent" required><span>I agree that ASRYO may store my email to record launch interest and request verification. <a href="/privacy#launch-interest">Privacy and withdrawal</a>.</span></label>
<button type="submit">Register my interest</button><p role="status" aria-live="polite" id="interest-result"></p><noscript><p>Enable JavaScript to save your interest, or email <a href="mailto:support@asryo.com">support@asryo.com</a>.</p></noscript></form></section>`;

export const INTEREST_SCRIPT = `(()=>{
const form=document.getElementById('launch-interest');if(!form)return;const result=document.getElementById('interest-result'),button=form.querySelector('button');let busy=false;
form.addEventListener('submit',async event=>{event.preventDefault();if(busy)return;busy=true;button.disabled=true;result.textContent='Saving your interest…';const data=new FormData(form);
try{const response=await fetch('/api/early-access',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:data.get('email'),website:data.get('website'),consent:data.get('consent')==='on'})});const body=await response.json();
if(!response.ok||body.saved!==true||!/^\\/unsubscribe\\.html\\?token=[a-f0-9]{64}$/.test(body.cancelUrl||''))throw Error(body.error||'We could not confirm your entry was saved. Please try again.');
result.textContent='Your interest is saved. Keep your private withdrawal link below. We will request verification before sending launch emails.';const link=document.createElement('a');link.href=body.cancelUrl;link.textContent='Withdraw my interest';result.append(document.createElement('br'),link);form.reset();
}catch(error){result.textContent=error.message||'We could not save your interest. Please try again.';}finally{busy=false;button.disabled=false;}});
})()`;

export function withdrawalPage(pageShell) {
  return pageShell('/unsubscribe.html', {title:'Withdraw launch interest',h1:'Your email, your choice.',description:'Withdraw your ASRYO launch interest.',head:'<meta name="robots" content="noindex,nofollow">'},
    '<p>Use the private link saved when you registered. Confirm below to remove your email from the launch-interest registry.</p><form id="withdraw" hidden><button type="submit">Confirm withdrawal</button></form><p id="withdraw-result" role="status"></p><noscript><p>Enable JavaScript or contact support@asryo.com for help.</p></noscript>'
    + `<script>(()=>{const form=document.getElementById('withdraw'),result=document.getElementById('withdraw-result'),token=new URLSearchParams(location.search).get('token')||'';if(/^[a-f0-9]{64}$/.test(token))form.hidden=false;else result.textContent='This link is incomplete. Use the full link saved when you registered.';form.onsubmit=async event=>{event.preventDefault();const button=form.querySelector('button');button.disabled=true;try{const response=await fetch('/api/early-access/unsubscribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})});const body=await response.json();if(!response.ok)throw Error(body.error||'Please try again.');result.textContent='Your launch interest has been withdrawn.';form.hidden=true;}catch(error){result.textContent=error.message;button.disabled=false;}};})()</script>`);
}
