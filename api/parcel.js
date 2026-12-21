import clip from 'polygon-clipping';
import {bbox,box,validBounds,overlaps,asMulti} from '../out/geo.js';
import {locate} from '../out/land-model.js';
import {hazard} from '../lib/flood.js';
const wfs='https://idecor-ws.mapascordoba.gob.ar/geoserver/idecor/wfs';
async function query(type,b,limit){
 const url=wfs+'?'+new URLSearchParams({service:'WFS',version:'1.0.0',request:'GetFeature',typeName:'idecor:'+type,srsName:'EPSG:4326',outputFormat:'application/json',maxFeatures:limit,bbox:b.join(',')+',EPSG:4326'});
 const r=await fetch(url,{signal:AbortSignal.timeout(20500)});
 if(!r.ok)throw Error('IDECOR');
 const data=await r.json();
 if(!Array.isArray(data.features)||data.features.length>=limit||data.numberMatched>data.features.length)throw Error('Recorte incompleto');
 return data.features;
}
export async function parcel(x,y){
 if(!validBounds([x-.0001,y-.0001,x+.0001,y+.0001]))throw Error('Fuera de la región de Córdoba.');
 const hits=(await query('parcelas',[x-.00001,y-.00001,x+.00001,y+.00001],60)).filter(f=>f.properties.Tipo_Parcela==='RURAL'&&locate({a:{polygons:asMulti(f.geometry)}},[x,y]));
 if(hits.length!==1)throw Error('No se encontró una única parcela rural en ese punto. Probá más adentro o dibujá tu lote.');
 const {properties:p,geometry}=hits[0],shape=asMulti(geometry);
 if(!validBounds(bbox(shape)))throw Error('Parcela muy extensa. Dibujá un sector de hasta 0,13° por lado.');
 return {shape,code:String(p.Nomenclatura),department:p.departamento};
}
export async function layers(b){
 if(!validBounds(b))throw Error('Extensión no admitida.');
 const r=box(b);
 let soils=null;
 try{
  const units=await query('cartas_suelo_unidas_2025_ip',b,120);
  soils=units.flatMap(f=>{
   const {ip,simbolo,cap,escala}=f.properties;
   const parts=asMulti(f.geometry).filter(p=>overlaps(bbox([p]),b));
   if(!parts.length)return [];
   const g=clip.intersection(r,parts);
   return g.length?[{g,ip,cap,simbolo,escala}]:[];
  });
 }catch{soils=null;}
 return {cells:hazard(b),soils,queried:new Date().toISOString().slice(0,10)};
}
export default async function handler(req,res){
 res.setHeader('Content-Type','application/json; charset=utf-8');
 if(req.method!=='GET'){res.statusCode=405;return res.end('{}');}
 try{
  const q=new URL(req.url,'http://localhost').searchParams;
  const values=(q.get('b')||'').split(',').map(Number);
  let data;
  if(values.length===2){
   const p=await parcel(...values);
   const [w,s,e,n]=bbox(p.shape);
   const outer=[w-.004,s-.004,e+.004,n+.004];
   data={...p,...await layers(validBounds(outer)?outer:bbox(p.shape))};
  }else data=await layers(values);
  res.setHeader('Cache-Control',data.soils?'public, s-maxage=86400, stale-while-revalidate=3600':'no-store');
  res.end(JSON.stringify(data));
 }catch(e){
  res.statusCode=422;
  res.end(JSON.stringify({error:/^(No se encontró|Fuera de|Parcela muy|Extensión)/.test(e.message)?e.message:'Catastro no respondió. Podés dibujar un lote o reintentar.'}));
 }
}
