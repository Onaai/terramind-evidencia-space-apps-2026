import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import clip from 'polygon-clipping';
import {analyze,area,bbox,box,peers,simpleRing,validBounds} from '../out/geo.js';
import {hazard} from '../lib/flood.js';
import {makeHandler,validate} from '../api/portfolio.js';
const json=name=>JSON.parse(readFileSync('out/'+name+'.json'));
const rows=json('ofertas');
test('OMI · 1015 avisos históricos únicos por identificador, seis usos y filtros para comparar',()=>{
 assert.equal(rows.length,1015);
 assert.equal(new Set(rows.map(o=>o.id)).size,rows.length);
 assert.ok(rows.every(o=>o.ha>0&&o.usd>0&&/^202[2-5]-/.test(o.date)));
 const a=rows.find(o=>o.id===148222);
 assert.equal(a.usd/a.ha,7500);
 assert.equal(peers(a,rows).median,null);
 const samples=Array.from({length:5},(_,i)=>({...a,id:i,usd:(i+1)*100000}));
 assert.equal(peers(a,[a,...samples,{...a,id:7,use:'Otro'}]).median,3000);
});
for(const [id,size,ip,wet] of [[148222,99.93,29.87,43.18],[148016,160.17,65.72,0],[147921,47.39,37.87,47.39],[148226,207.53,44.81,136.31]]){
 test('Geometría, superficie por clase y cobertura de carta OMI '+id,()=>{
  const data=json('omi-'+id);
  const r=analyze(data.shape,data,clip);
  assert.ok(Math.abs(r.ip-ip)<.01&&Math.abs(r.ha-size)<.01&&Math.abs(r.wet-wet)<.01);
  const [a,b,c,d]=bbox(data.shape);
  assert.deepEqual(data.cells,hazard([a-.004,b-.004,c+.004,d+.004]));
  assert.ok(r.wet<=r.ha+.001);
 });
}
test('No usa el centro del lote ni imputa el IP cuando la cobertura es parcial',()=>{
 const shape=box([-64,-32,-63.99,-31.99]);
 const partial=analyze(shape,{cells:[[2,-64,-32,-63.997,-31.99]],soils:[{ip:90,g:box([-64,-32,-63.992,-31.99])}]},clip);
 assert.equal(partial.ip,null);
 assert.ok(Math.abs(partial.wet/area(shape)-.3)<.00001);
 assert.equal(analyze(shape,{cells:[],soils:null},clip).ip,null);
 assert.throws(()=>simpleRing([[-64,-32],[-63.99,-31.99],[-64,-31.99],[-63.99,-32]]));
 assert.equal(validBounds([-68,-45,-65,-41]),false);
 assert.equal(simpleRing(shape[0][0])[0][0].length,5);
});
test('Cartera privada · no guarda correo sin permiso y limita tamaño, acciones y acceso',async()=>{
 const data={ids:[148016],role:'Productor',contact:false,consent:true,email:'test@example.invalid'};
 assert.equal(validate(data).email,'');
 for(const change of [{ids:[123]},{consent:false},{ids:Array(31).fill(148016)},{contact:true,email:'mal'}])assert.equal(validate({...data,...change}),null);
 const db=new Map(),app=makeHandler({
  async put(k,v,opts){assert.equal(opts.access,'private');db.set(k,v);},
  async get(k){return db.has(k)?{statusCode:200,stream:db.get(k),blob:{etag:'v'}}:null;},
  async del(k){db.delete(k);}
 });
 async function call(action,token,opts={}){
  let out;
  await app({method:'POST',headers:{'content-type':'application/json'},body:{...data,action,token,...opts}},{setHeader(){},end(s){out=[this.statusCode,JSON.parse(s)];}});
  return out;
 }
 const [status,{token}]=await call('create');
 assert.equal(status,200);assert.ok(![...db.keys()][0].includes(token));
 assert.equal((await call('open','tm_'+'0'.repeat(64)))[0],404);
 assert.equal((await call('save',token,{ids:[148222]}))[0],200);
 assert.deepEqual((await call('open',token))[1].ids,[148222]);
 assert.equal((await call('delete',token))[0],200);
 assert.equal((await call('open',token))[0],404);
});