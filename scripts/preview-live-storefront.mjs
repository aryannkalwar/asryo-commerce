// Isolated local preview. All writes go to temporary SQLite; legacy GETs read the live site.
import http from 'node:http';
import {makeHandler} from '../deploy/storefront/source/site-handler.mjs';
import {localD1} from './lib/storefront-d1-local.mjs';
const db=localD1();
const legacy={async fetch(req){
  if(!['GET','HEAD'].includes(req.method))return new Response('Disabled in isolated preview',{status:405});
  return fetch(req.url,{method:req.method});
}};
const handler=makeHandler(legacy),port=Number(process.env.STOREFRONT_PREVIEW_PORT||4173);
http.createServer(async(incoming,outgoing)=>{
  try{
    if(incoming.url==='/__preview/mobile'){
      outgoing.writeHead(200,{'content-type':'text/html'});outgoing.end('<!doctype html><html><head><title>ASRYO mobile review</title></head><body style="margin:0;background:#ddd;display:flex;justify-content:center"><iframe title="ASRYO at 390 pixels" src="/" style="width:390px;height:844px;border:0;background:white"></iframe></body></html>');return;
    }
    const chunks=[];for await(const chunk of incoming)chunks.push(chunk);
    const headers=new Headers();for(const [name,value]of Object.entries(incoming.headers))if(value)headers.set(name,Array.isArray(value)?value.join(','):value);
    const actualOrigin=`http://${incoming.headers.host}`;if(headers.get('origin')===actualOrigin)headers.set('origin','https://asryo.com');
    const req=new Request('https://asryo.com'+incoming.url,{method:incoming.method,headers,...(!['GET','HEAD'].includes(incoming.method)?{body:Buffer.concat(chunks)}:{})});
    const response=await handler.fetch(req,{FEEDBACK:db},{});
    outgoing.writeHead(response.status,Object.fromEntries(response.headers));outgoing.end(Buffer.from(await response.arrayBuffer()));
  }catch{outgoing.writeHead(503);outgoing.end('Preview temporarily unavailable');}
}).listen(port,'0.0.0.0',()=>console.log(`Isolated storefront preview: http://localhost:${port}`));
