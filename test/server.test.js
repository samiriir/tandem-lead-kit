import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp,validateLead,sendTelegram} from '../server.js';
const lead={name:'Demo Person',contact:'demo@example.test',message:'A fictional enquiry',consent:true,website:''};
async function withApp(opts,fn){
  const app=createApp(opts);await new Promise(r=>app.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+app.address().port;
  const post=(body=lead,headers={})=>fetch(base+'/api/lead',{method:'POST',headers:{origin:'http://localhost:3000','content-type':'application/json',...headers},body:typeof body==='string'?body:JSON.stringify(body)});
  try{await fn(base,post);}finally{await new Promise(r=>app.close(r));}
}
test('validation, consent, length, honeypot',()=>{assert.equal(validateLead(lead).name,lead.name);for(const d of [{...lead,consent:false},{...lead,name:'x'},{...lead,message:'a'.repeat(801)},{...lead,website:'spam'},[]])assert.throws(()=>validateLead(d));});
test('serves homepage, CSS, JS and demo status',()=>withApp({demo:true},async(base)=>{for(const path of ['/','/style.css','/app.js']){const r=await fetch(base+path);assert.equal(r.status,200);assert.ok(r.headers.get('content-security-policy'));}assert.deepEqual(await (await fetch(base+'/api/status')).json(),{demo:true});assert.equal((await fetch(base+'/.env')).status,404);}));
test('demo never calls delivery',()=>withApp({demo:true,deliver:()=>{throw Error('must not call')}},async(_,post)=>{const r=await post();assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true,demo:true});}));
test('production calls delivery once with bounded fields',()=>{let seen=[];return withApp({deliver:async l=>seen.push(l)},async(_,post)=>{assert.equal((await post()).status,200);assert.deepEqual(seen,[{name:lead.name,contact:lead.contact,message:lead.message}]);});});
test('origin, type, validation, size rejected',()=>withApp({demo:true,maxRequests:20},async(_,post)=>{assert.equal((await post(lead,{origin:'https://other.example'})).status,403);assert.equal((await post(lead,{'content-type':'text/plain'})).status,415);assert.equal((await post({...lead,consent:false})).status,400);assert.equal((await post('{')).status,400);assert.equal((await post('x'.repeat(9000))).status,413);}));
test('rate limit and reset',()=>{let time=0;return withApp({demo:true,maxRequests:1,intervalMs:100,now:()=>time},async(_,post)=>{assert.equal((await post()).status,200);assert.equal((await post()).status,429);time=101;assert.equal((await post()).status,200);});});
test('delivery failure returns 502 and never claims success',()=>withApp({deliver:async()=>{throw Error('failure')}},async(_,post)=>{const r=await post();assert.equal(r.status,502);assert.equal((await r.json()).ok,undefined);}));
test('Telegram payload uses plain text and no parse_mode',async()=>{let request;await sendTelegram(lead,{token:'123:fake_token',chatId:'-456',fetcher:async(url,init)=>{request={url,body:JSON.parse(init.body)};return {ok:true,json:async()=>({ok:true})}}});assert.equal(request.body.chat_id,'-456');assert.ok(request.body.text.includes(lead.contact));assert.equal(request.body.parse_mode,undefined);await assert.rejects(()=>sendTelegram(lead,{token:'invalid',chatId:'-456'}));});
