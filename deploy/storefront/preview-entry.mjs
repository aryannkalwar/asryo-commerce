// Visual review only. No production bindings, database writes, accounts or payment access.
import {makeHandler} from './site-handler.mjs';
const legacy={async fetch(req){
  const u=new URL(req.url);
  if(!['GET','HEAD'].includes(req.method)||u.pathname.startsWith('/api/')||/admin|account|checkout|my-orders|track/.test(u.pathname))return new Response('Unavailable in review preview',{status:503});
  return fetch('https://asryo.com'+u.pathname+u.search,{method:req.method,redirect:'follow'});
}};
const handler=makeHandler(legacy);
export default {async fetch(req,env,ctx){
  const url=new URL(req.url);
  if(url.pathname.startsWith('/assets/')&&!url.pathname.endsWith('.woff2'))return Response.redirect('https://asryo.com'+url.pathname+url.search,302);
  if(url.pathname==='/__review/mobile')return new Response('<!doctype html><html><head><title>ASRYO mobile review</title></head><body style="margin:0;background:#ddd;display:flex;justify-content:center"><iframe title="ASRYO at 390 pixels" src="/" style="width:390px;height:844px;border:0;background:white"></iframe></body></html>',{headers:{'Content-Type':'text/html','X-Robots-Tag':'noindex, nofollow'}});
  if(!['GET','HEAD'].includes(req.method))return Response.json({error:'Review preview only. Nothing was saved.'},{status:503,headers:{'Cache-Control':'no-store'}});
  const response=await handler.fetch(new Request('https://asryo.com'+url.pathname+url.search,{method:req.method}),{},ctx);
  const headers=new Headers(response.headers);headers.set('X-Robots-Tag','noindex, nofollow');headers.set('Cache-Control','no-store');headers.delete('Set-Cookie');headers.delete('Content-Length');
  if(!headers.get('Content-Type')?.includes('text/html')||req.method==='HEAD')return new Response(response.body,{status:response.status,headers});
  let body=await response.text();
  body=body.replace('<body>','<body><div style="padding:8px 18px;background:#fff4d4;color:#000;text-align:center;font:14px Arial">Review preview · Email submissions are disabled here.</div>')
    .replace('<button type="submit">Register my interest</button>','<button type="submit" disabled>Preview — signup disabled</button>')
    .replace('name="email" autocomplete="email"','name="email" disabled autocomplete="off"');
  return new Response(body,{status:response.status,headers});
}};
