import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const files = new Map([['/', ['index.html','text/html; charset=utf-8']], ['/style.css',['style.css','text/css; charset=utf-8']], ['/app.js',['app.js','text/javascript; charset=utf-8']]]);
const limit = 8192;
export function validateLead(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid request');
  if(data.website) throw new Error('Invalid request');
  const bounded=(key,min,max)=>{
    if(typeof data[key] !== 'string') throw new Error('Required field');
    const value=data[key].trim();
    if(value.length<min||value.length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(value)) throw new Error('Invalid field');
    return value;
  };
  const name=bounded('name',2,80), contact=bounded('contact',4,120), message=bounded('message',5,800);
  if(data.consent!==true) throw new Error('Consent required');
  return { name,contact,message };
}
export async function sendTelegram(lead, {token,chatId,fetcher=fetch}) {
  if(!/^\d+:[\w-]+$/.test(token||'') || !/^-?\d+$/.test(chatId||'')) throw new Error('Telegram configuration unavailable');
  const response=await fetcher('https://api.telegram.org/bot'+token+'/sendMessage',{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({chat_id:chatId,text:'New website enquiry\nName: '+lead.name+'\nContact: '+lead.contact+'\nRequest: '+lead.message,link_preview_options:{is_disabled:true}}),
    signal:AbortSignal.timeout(8000)
  });
  const data=await response.json();
  if(!response.ok || data.ok!==true) throw new Error('Delivery failed');
}
const json=(res,status,data)=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(data));};
export function createApp({demo = false, origin = 'http://localhost:3000', deliver = lead=>sendTelegram(lead,{token:process.env.TELEGRAM_BOT_TOKEN,chatId:process.env.TELEGRAM_CHAT_ID}), maxRequests=5, intervalMs=60_000, now=Date.now}={}) {
  const rates=new Map();
  const app=createServer(async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    res.setHeader('X-Frame-Options','DENY');
    const path=new URL(req.url,'http://localhost').pathname;
    if(req.method==='GET'&&path==='/api/status') return json(res,200,{demo});
    if(req.method==='GET'&&files.has(path)){
      const [name,type]=files.get(path);
      try {const body=await readFile(new URL('./public/'+name,import.meta.url));res.writeHead(200,{'content-type':type});res.end(body);} catch {json(res,500,{error:'Unavailable'});}return;
    }
    if(path!=='/api/lead') return json(res,404,{error:'Not found'});
    if(req.method!=='POST') return json(res,405,{error:'Method not allowed'});
    if(req.headers.origin!==origin) return json(res,403,{error:'Invalid origin'});
    if((req.headers['content-type']||'').split(';')[0].trim()!=='application/json') return json(res,415,{error:'JSON required'});
    const time=now(), ip=req.socket.remoteAddress||'unknown';
    for(const [key,value] of rates) if(time-value.start>=intervalMs) rates.delete(key);
    if(!rates.has(ip)&&rates.size>=10000) return json(res,429,{error:'Too many requests'});
    const rate=rates.get(ip)||{start:time,count:0};
    rate.count++; rates.set(ip,rate);
    if(rate.count>maxRequests){res.setHeader('Retry-After',String(Math.ceil(intervalMs/1000)));return json(res,429,{error:'Please try again later'});}
    if(Number(req.headers['content-length'])>limit) {req.resume();return json(res,413,{error:'Request too large'});}
    let chunks=[], size=0;
    try {
      for await(const chunk of req){size+=chunk.length;if(size>limit){json(res,413,{error:'Request too large'});return;}chunks.push(chunk);}
      let lead;
      try { lead=validateLead(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { return json(res,400,{error:'Check all fields and consent'}); }
      if(!demo) {try {await deliver(lead);} catch {return json(res,502,{error:'Could not deliver; please try again'});}}
      return json(res,200,{ok:true,demo});
    } catch { if(!res.headersSent) json(res,400,{error:'Invalid request'}); }
  });
  app.requestTimeout=15000;
  app.headersTimeout=10000;
  return app;
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const port=Number(process.env.PORT||3000);
  const demo=process.env.DEMO_MODE!=='false';
  const origin=process.env.PUBLIC_ORIGIN||'http://localhost:'+port;
  if(!demo&&(!process.env.TELEGRAM_BOT_TOKEN||!process.env.TELEGRAM_CHAT_ID||!process.env.PUBLIC_ORIGIN)){console.error('Set Telegram credentials and PUBLIC_ORIGIN in production');process.exit(1);}
  createApp({demo,origin}).listen(port,()=>console.log('Tandem Lead Kit listening on port '+port+' · '+(demo?'DEMO':'LIVE')));
}
