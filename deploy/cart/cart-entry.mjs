import legacy from './signature-gallery-entry.mjs';
import {client} from './cart-ui.mjs';
export function makeHandler(base){return {async fetch(req,env,ctx){
 const u=new URL(req.url),p=u.pathname;
 if(u.hostname!=='asryo.com'||!['GET','HEAD'].includes(req.method))return base.fetch(req,env,ctx);
 const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 if(p==='/asryo-cart-v1.js')return new Response(req.method==='HEAD'?null:client,{headers:{...headers,'Content-Type':'application/javascript; charset=utf-8'}});
 if(p==='/cart'||p==='/cart/')return new Response(req.method==='HEAD'?null:'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Your Cart | ASRYO</title><script defer src="/asryo-cart-v1.js"></script></head><body><header><a href="/">ASRYO</a></header><main><h1>Your cart</h1><p>Enable JavaScript to view your selections. Checkout is not open.</p></main></body></html>',{headers});
 const r=await base.fetch(req,env,ctx);
 if(req.method==='HEAD'||!r.ok||!r.headers.get('content-type')?.includes('text/html'))return r;
 const text=await r.text();const h=new Headers(r.headers);
 for(const k of ['content-length','content-encoding','etag','last-modified'])h.delete(k);
 h.set('Cache-Control','no-store');
 return new Response(text.replace('</head>','<script defer src="/asryo-cart-v1.js"></script></head>'),{status:r.status,headers:h});
}}}
export default makeHandler(legacy);
