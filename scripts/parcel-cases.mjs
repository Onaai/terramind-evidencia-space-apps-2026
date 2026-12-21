import handler from '../api/parcel.js';
import fs from 'node:fs';
import {analyze} from '../out/geo.js';
import clip from 'polygon-clipping';
const listings=JSON.parse(fs.readFileSync('out/ofertas.json'));
for(const id of process.argv.slice(2).map(Number)){
 const o=listings.find(o=>o.id===id);
 await handler({method:'GET',url:'/api/parcel?b='+o.x+','+o.y},{setHeader(){},end(payload){
  const data=JSON.parse(payload);
  if(!data.shape||!data.soils){console.log(id,data.error||'Sin carta');return;}
  const {ip,ha,ratio,wet}=analyze(data.shape,data,clip);
  console.log({id,code:data.code,ip,ha,ratio,wet,bytes:payload.length});
  fs.writeFileSync('out/omi-'+id+'.json',payload);
 }});
}