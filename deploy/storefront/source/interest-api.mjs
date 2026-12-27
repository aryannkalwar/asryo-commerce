// Launch interest only. Confirmation does not create an account, order or payment.
import {verificationAvailable,sendVerification} from './interest-mail.mjs';
const headers = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'};
const json = (body, status=200, extra={}) => Response.json(body,{status,headers:{...headers,...extra}});
const hash = async value => [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))].map(x=>x.toString(16).padStart(2,'0')).join('');
const token = () => [...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,'0')).join('');
const RETENTION = 90*24*3600;

async function input(req) {
  const reader=req.body?.getReader();if(!reader)throw Error('Empty request');let length=0;const chunks=[];
  while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>2048){await reader.cancel();throw Error('Request too large');}chunks.push(value);}
  const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  const value=JSON.parse(new TextDecoder().decode(bytes));if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid request');return value;
}

export async function interestAPI(req,env) {
  const url=new URL(req.url),path=url.pathname.replace(/\/$/,'');
  if(!['/api/early-access','/api/early-access/status','/api/early-access/unsubscribe','/api/early-access/verify'].includes(path))return null;
  if(!env?.FEEDBACK)return json({error:'Launch interest is temporarily unavailable.'},503);
  if(path.endsWith('/status')){
    if(!['GET','HEAD'].includes(req.method))return json({error:'Method not allowed'},405,{Allow:'GET, HEAD'});
    try{await env.FEEDBACK.prepare('SELECT 1 FROM storefront_launch_interest LIMIT 1').first();return req.method==='HEAD'?new Response(null,{headers}):json({enabled:true,acceptingInterest:true,emailVerificationAvailable:verificationAvailable(env),doubleOptIn:true});}
    catch{return json({error:'Launch interest is temporarily unavailable.'},503);}
  }
  if(req.method!=='POST')return json({error:'Method not allowed'},405,{Allow:'POST'});
  if(req.headers.get('Origin')!==url.origin)return json({error:'Please submit this form from the ASRYO website.'},403);
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')||''))return json({error:'Use JSON'},415);
  let body;try{body=await input(req);}catch{return json({error:'Please check your entry and try again.'},400);}
  const db=env.FEEDBACK,now=Math.floor(Date.now()/1000);
  try{
    if(path.endsWith('/unsubscribe')){
      if(typeof body.token!=='string'||!/^[a-f0-9]{64}$/.test(body.token))return json({error:'This withdrawal link is incomplete.'},400);
      const tokenHash=await hash(body.token);
      await db.batch([
        db.prepare('DELETE FROM storefront_launch_interest WHERE email = (SELECT email FROM storefront_interest_tokens WHERE token_hash = ?)').bind(tokenHash),
        db.prepare('DELETE FROM storefront_interest_tokens WHERE token_hash = ?').bind(tokenHash),
      ]);
      return json({ok:true}); // Idempotent; does not disclose whether an address exists.
    }
    if(path.endsWith('/verify')){
      if(typeof body.token!=='string'||!/^[a-f0-9]{64}$/.test(body.token))return json({error:'This confirmation link is invalid or expired.'},400);
      const tokenHash=await hash(body.token);
      // D1 batch is transactional. A concurrent second confirmation cannot reuse the token.
      const result=await db.batch([
        db.prepare('INSERT INTO storefront_verified_interest(email,verified_at) SELECT v.email,? FROM storefront_interest_verifications v JOIN storefront_launch_interest i ON i.email=v.email WHERE v.token_hash=? AND v.used_at IS NULL AND v.expires_at>=? AND i.expires_at>=? ON CONFLICT(email) DO UPDATE SET verified_at=excluded.verified_at').bind(now,tokenHash,now,now),
        db.prepare('UPDATE storefront_interest_verifications SET used_at=? WHERE token_hash=? AND used_at IS NULL AND expires_at>=?').bind(now,tokenHash,now),
      ]);
      return result[0].meta?.changes?json({verified:true}):json({error:'This confirmation link is invalid, expired or already used. Register again for a fresh link.'},400);
    }
    const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
    if(body.consent!==true||body.website||email.length>254||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))return json({error:'Enter a valid email address and tick the consent box.'},400);
    // Daily-rotating hash; never store raw IP addresses. Count all valid attempts atomically.
    const rateKey=await hash(`${Math.floor(now/86400)}:${req.headers.get('CF-Connecting-IP')||'unknown'}`);
    const rate=await db.prepare('INSERT INTO storefront_interest_rate (key,attempts,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET attempts = attempts + 1 RETURNING attempts').bind(rateKey,now+86400).first();
    if(rate.attempts>10)return json({error:'Too many attempts. Please try again tomorrow.'},429,{'Retry-After':'86400'});
    const privateToken=token(),tokenHash=await hash(privateToken);
    const result=await db.batch([
      db.prepare('DELETE FROM storefront_launch_interest WHERE expires_at < ?').bind(now),
      db.prepare('DELETE FROM storefront_interest_rate WHERE expires_at < ?').bind(now),
      db.prepare("INSERT INTO storefront_launch_interest (email,token_hash,consent_version,consent_at,expires_at) SELECT ?,?,'2026-12-27',?,? WHERE (SELECT COUNT(*) FROM storefront_launch_interest) < 10000 OR EXISTS (SELECT 1 FROM storefront_launch_interest WHERE email = ?) ON CONFLICT(email) DO UPDATE SET token_hash=excluded.token_hash, consent_version=excluded.consent_version, consent_at=excluded.consent_at, expires_at=excluded.expires_at").bind(email,tokenHash,now,now+RETENTION,email),
      db.prepare('INSERT INTO storefront_interest_tokens (token_hash,email,expires_at) SELECT ?,email,? FROM storefront_launch_interest WHERE email = ?').bind(tokenHash,now+RETENTION,email),
    ]);
    if(!result[2].success||!result[2].meta?.changes)return json({error:'The interest list is full. Please try again later.'},503);
    let emailSent=false,emailStatus='unavailable';
    if(verificationAvailable(env)){
      try{
        const cooldown=await db.prepare('INSERT INTO storefront_email_cooldowns(email,next_send_at) VALUES (?,?) ON CONFLICT(email) DO UPDATE SET next_send_at=excluded.next_send_at WHERE next_send_at<=? RETURNING email').bind(email,now+300,now).first();
        if(cooldown){
          const verifyToken=token(),verifyHash=await hash(verifyToken);
          await db.batch([
            db.prepare('DELETE FROM storefront_interest_verifications WHERE expires_at < ?').bind(now),
            db.prepare('INSERT INTO storefront_interest_verifications(token_hash,email,expires_at) VALUES (?,?,?)').bind(verifyHash,email,now+86400),
          ]);
          try{emailSent=await sendVerification(env,email,verifyToken,privateToken);emailStatus='accepted';}
          catch{await db.prepare('DELETE FROM storefront_interest_verifications WHERE token_hash=?').bind(verifyHash).run();emailStatus='failed';}
        }else emailStatus='cooldown';
      }catch{emailStatus='failed';}
    }
    return json({saved:true,status:'pending_verification',emailSent,emailStatus,cancelUrl:`/unsubscribe.html?token=${privateToken}`},201);
  }catch{return json({error:'We could not save your request. Please try again later or email support@asryo.com.'},503);}
}
