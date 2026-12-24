import * as vault from '../lib/vault.js';
import {desk} from '../lib/desk.js';
import {runDaily} from './market.js';
const handle=desk({...vault,runDaily});
const attempts=new Map();
function limited(req,action){
 const id=(req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'unknown')+'-'+action;
 const now=Date.now(),key=attempts.get(id);
 if(attempts.size>3000)attempts.clear();
 if(!key||key.until<=now){attempts.set(id,{until:now+60000,n:1});return false;}
 return ++key.n>6;
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private,no-store');
 res.setHeader('Content-Type','application/json;charset=utf-8');
 const fail=(status,error)=>{res.statusCode=status;return res.end(JSON.stringify({error}));};
 if(req.method!=='POST')return fail(405,'method');
 try{
  const url=new URL(req.url,'https://localhost');
  const hook=url.searchParams.get('event')==='mp';
  if(!hook&&req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)return fail(403,'access');
  if(!/^application\/json\b/i.test(req.headers['content-type']||''))return fail(415,'type');
  let body=req.body;
  if(!body){body='';for await(const c of req){body+=c;if(body.length>4096)return fail(413,'size');}}
  if(typeof body==='string')body=JSON.parse(body);
  if(!body||typeof body.action!=='string'&&!hook||JSON.stringify(body).length>4096)return fail(400,'invalid');
  if(hook){
   body={action:'payment-event',id:url.searchParams.get('data.id'),headers:req.headers};
  }else{
   if(body.action==='payment-event')return fail(403,'access');
   if(['study','mail','test-mail','request','admin','verify'].includes(body.action)&&limited(req,body.action))return fail(429,'limit');
  }
  if(body.action!=='status'&&!process.env.BLOB_READ_WRITE_TOKEN)return fail(503,'storage');
  const data=await handle(body);
  res.end(JSON.stringify(data));
 }catch(e){const why=e.reason||'storage';return fail(({access:403,limit:429,storage:503,delivery:502,payment:502,duplicate:409})[why]||400,why);}
}
