// Launch-interest registration, cancellation and confirmation pages in the shared frame.
// Served only when the COMMERCE backend is connected (commerce-gate.mjs): the forms need its API.
// Registering interest is never an order, a reservation or a verified subscription.
import { pageShell } from './policy-pages.mjs';

const FORM_STYLE = '<style>'
  + '.policy form{display:grid;gap:20px;max-width:560px;margin:28px 0 0}.policy form[hidden]{display:none}'
  + '.policy label{display:grid;gap:7px;font-size:13px;font-weight:700}.policy .pair{display:grid;grid-template-columns:1fr 1fr;gap:16px}'
  + '.policy input[type=email],.policy select{font:inherit;font-weight:400;font-size:16px;width:100%;min-height:48px;padding:10px 12px;border:1px solid #8b8881;border-radius:0;background:#fff;color:#101011}'
  + '.policy .agree{display:flex;gap:12px;align-items:flex-start;font-weight:400;font-size:14px;line-height:1.5}.policy .agree input{width:20px;height:20px;flex:none;margin:1px 0 0}'
  + '.policy button{min-height:52px;border:0;background:#101011;color:#fff;font:inherit;font-size:13px;font-weight:700;letter-spacing:.06em;cursor:pointer}.policy button:disabled{opacity:.55;cursor:default}'
  + '.policy :is(input,select,button,a):focus-visible{outline:3px solid #735f41;outline-offset:2px}'
  + '.policy [role=status]{margin:20px 0 0;overflow-wrap:anywhere}.policy .trap{position:absolute;left:-9999px}@media(max-width:480px){.policy .pair{grid-template-columns:1fr}}'
  + '</style>';

const POST = "const post=async(url,body)=>{const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Something went wrong. Please try again later.');return d;};";

const option = ([value, label]) => `<option value="${value}">${label}</option>`;
const DESIGNS = [['not-sure', 'Not sure yet'], ['speed-division', 'Speed Division'], ['dream-future', 'Dream Future'], ['shadowbound', 'Shadowbound'], ['raven', 'Raven'], ['other', 'Another design']];
const SIZES = [['not-sure', 'Not sure yet'], ...['S', 'M', 'L', 'XL', 'XXL'].map(s => [s, s])];

export const EARLY_PAGES = {
  '/preorders.html': {
    title: 'Early access', eyebrow: 'ASRYO / Drop 001', h1: 'Early access.',
    description: 'Tell ASRYO which Drop 001 design and size you prefer. No payment, order or reservation.',
    body: '<p>Tell us which design and size you prefer. This is non-binding interest, not a pre-order: nothing is charged and no product is reserved.</p>'
      + '<form id="interest"><label>Email<input type="email" name="email" autocomplete="email" maxlength="254" required></label>'
      + `<div class="pair"><label>Design<select name="design">${DESIGNS.map(option).join('')}</select></label><label>Size<select name="size">${SIZES.map(option).join('')}</select></label></div>`
      + '<label class="trap" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>'
      + '<label class="agree"><input type="checkbox" name="consent" required><span>I agree to provide my email for ASRYO launch interest. I understand this is not a purchase or confirmed subscription.</span></label>'
      + '<button type="submit">Register interest</button></form><p id="result" role="status"></p>'
      + '<h2>Before pre-orders open</h2><p>Each eligible product must show its final price, available sizes, quantity limit, estimated dispatch date, delivery window, shipping cost and cancellation and refund terms before an order is accepted. If a dispatch estimate cannot be met, ASRYO will tell you and offer a cancellation and refund route.</p>'
      + '<p>Read how we handle your details in the <a href="/privacy">privacy information</a>.</p>',
    script: POST + "const f=document.getElementById('interest'),m=document.getElementById('result');f.addEventListener('submit',async e=>{e.preventDefault();const b=f.querySelector('button'),d=new FormData(f);b.disabled=true;m.textContent='Saving…';try{const r=await post('/api/early-access',{email:d.get('email'),design:d.get('design'),size:d.get('size'),website:d.get('website'),consent:d.get('consent')==='on'});m.textContent=r.message||'Your interest is saved.';if(/^\\/unsubscribe\\.html\\?token=[a-f0-9]{64}$/.test(r.cancelUrl||'')){const a=document.createElement('a');a.href=r.cancelUrl;a.textContent='Your private cancellation link';m.append(document.createElement('br'),a);}f.reset();}catch(x){m.textContent=x.message;}finally{b.disabled=false;}});",
  },
  '/unsubscribe.html': {
    title: 'Leave the list', eyebrow: 'ASRYO / Email preferences', h1: 'Leave the list.',
    description: 'Withdraw your ASRYO launch interest.',
    body: '<p>Withdraw your launch interest and stop any ASRYO Drop 001 updates. This does not affect a customer account or an order.</p>'
      + '<form id="leave" hidden><button type="submit">Confirm and leave</button></form><p id="result" role="status"></p><noscript><p>This page needs JavaScript to withdraw your interest.</p></noscript>',
    script: POST + "const f=document.getElementById('leave'),m=document.getElementById('result'),token=new URLSearchParams(location.search).get('token')||'';if(/^[a-f0-9]{64}$/.test(token))f.hidden=false;else m.textContent='This cancellation link is incomplete. Open the full link from your registration.';f.addEventListener('submit',async e=>{e.preventDefault();const b=f.querySelector('button');b.disabled=true;try{m.textContent=(await post('/api/early-access/unsubscribe',{token})).message;f.hidden=true;}catch(x){m.textContent=x.message;b.disabled=false;}});",
  },
  '/early-access-confirmed.html': {
    title: 'Email confirmed', eyebrow: 'ASRYO / Drop 001', h1: 'You’re on the list.',
    description: 'Your email is confirmed for ASRYO Drop 001 launch updates.',
    body: '<p>Your email is confirmed for ASRYO Drop 001 launch updates. You can leave at any time using the link in your confirmation email.</p><p><a href="/shop">Explore the collection</a></p>',
  },
};

export function renderEarly(path) {
  const page = Object.hasOwn(EARLY_PAGES, path) ? EARLY_PAGES[path] : null;
  if (!page) return null;
  return pageShell(path, { ...page, head: FORM_STYLE + (path === '/preorders.html' ? '' : '<meta name="robots" content="noindex,nofollow">') },
    page.body + (page.script ? `<script>(()=>{${page.script}})()</script>` : ''));
}
