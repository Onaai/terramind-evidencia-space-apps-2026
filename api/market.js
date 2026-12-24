import {read,write} from '../lib/vault.js';
import {refresh} from '../lib/price-feed.js';
import fs from 'node:fs';
import path from 'node:path';
const key='precios/v1.json';
const fallback=JSON.parse(fs.readFileSync(path.join(process.cwd(),'out','market.json')));
export async function catalog(){
 try{return (await read(key))?.rows||fallback;}catch{return fallback;}
}
export default async function market(req,res){
 res.setHeader('Content-Type','application/json;charset=utf-8');
 if(req.method!=='GET'){res.statusCode=405;return res.end('{}');}
 if(new URL(req.url,'https://localhost').searchParams.has('daily')){
  res.setHeader('Cache-Control','no-store');
  if(!process.env.CRON_SECRET||req.headers.authorization!=='Bearer '+process.env.CRON_SECRET){res.statusCode=401;return res.end('{}');}
  const before=await read(key);
  const rows=await refresh(before?.rows||fallback);
  await write(key,{rows,updated:new Date().toISOString(),_etag:before?._etag});
  const checked=rows.filter(r=>r.status==='listed').length;
  if(!checked)res.statusCode=503;
  return res.end(JSON.stringify({checked,total:rows.length}));
 }
 res.setHeader('Cache-Control','public,s-maxage=600,stale-while-revalidate=60');
 res.end(JSON.stringify(await catalog()));
}