import {randomBytes,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import * as blob from '@vercel/blob';
const known=new Set(JSON.parse(readFileSync(join(process.cwd(),'out','ofertas.json'))).map(o=>o.id));
const quotas=new Map();
function allow(req,create){
 const ip=String(req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'other').split(',')[0];
 const key=ip+':'+create,now=Date.now();
 if(quotas.size>5000)for(const [k,x] of quotas)if(x.until<now)quotas.delete(k);
 if(!quotas.has(key)&&quotas.size>=6000)return false;
 const q=quotas.get(key);
 if(!q||q.until<now){quotas.set(key,{count:1,until:now+600000});return true;}
 return ++q.count<=(create?6:60);
}
export function validate(data){
 if(!Array.isArray(data.ids)||data.ids.length>30||data.ids.some(id=>!known.has(id))||data.consent!==true)return null;
 if(!['Comprador','Inmobiliaria','Productor','Otro'].includes(data.role)||typeof data.contact!=='boolean')return null;
 const email=data.contact&&typeof data.email==='string'?data.email.trim():'';
 if(data.contact&&(email.length>160||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)))return null;
 return {role:data.role,ids:[...new Set(data.ids)],contact:data.contact,email,acceptedAt:new Date().toISOString(),policy:1};
}
export function makeHandler(store){
 return async (req,res)=>{
  const send=(status,data)=>{res.statusCode=status;res.end(JSON.stringify(data));};
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  if(req.method!=='POST')return send(405,{error:'Solo POST.'});
  if(req.headers['sec-fetch-site']==='cross-site'||!req.headers['content-type']?.startsWith('application/json'))return send(403,{error:'Usá la página de TerraMind.'});
  if(+req.headers['content-length']>4096)return send(413,{error:'Solicitud extensa.'});
  try{
   let body=req.body;
   if(body===undefined){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>4096)return send(413,{});}body=raw;}
   if(typeof body==='string')body=JSON.parse(body);
   const {action,token}=body||{};
   if(!['create','save','open','delete'].includes(action))return send(400,{error:'Acción inválida.'});
   const create=action==='create';
   if(!allow(req,create))return send(429,{error:'Demasiadas solicitudes. Reintentá en diez minutos.'});
   if(!create&&(typeof token!=='string'||!/^tm_[a-f0-9]{64}$/.test(token)))return send(400,{error:'Revisá la clave privada.'});
   const secret=create?'tm_'+randomBytes(32).toString('hex'):token;
   const path='carteras/'+createHash('sha256').update(secret).digest('hex')+'.json';
   let previous;
   if(!create){
    previous=await store.get(path,{access:'private',useCache:false});
    if(!previous||previous.statusCode!==200)return send(404,{error:'No encontramos esa cartera.'});
    const stored=await new Response(previous.stream).json();
    if(action==='open')return send(200,stored);
    if(action==='delete'){await store.del(path,{ifMatch:previous.blob.etag});return send(200,{deleted:true});}
   }
   const data=validate(body);
   if(!data)return send(400,{error:'Revisá el consentimiento, las ofertas y el correo.'});
   await store.put(path,JSON.stringify(data),{access:'private',addRandomSuffix:false,contentType:'application/json',...(previous?{ifMatch:previous.blob.etag}:{})});
   return send(200,{token:secret});
  }catch(e){return send(e instanceof SyntaxError?400:503,{error:'No se confirmó el cambio. Verificá tu cartera o reintentá en unos minutos.'});}
 };
}
export default makeHandler(blob);
