import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {refresh} from '../lib/price-feed.js';
const dir=process.argv[2];
const rows=await refresh([],dir?async url=>new Response(readFileSync(join(dir,'ad'+url.split('/').pop()+'.html'))):fetch);
console.log(rows.map(r=>[r.id,r.status,r.usd]));
if(!rows.some(r=>r.status==='listed'))throw new Error('No hay avisos verificados');
writeFileSync('out/market.json',JSON.stringify(rows,null,2));
