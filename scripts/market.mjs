import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fromFile} from 'geotiff';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {locate} from '../out/land-model.js';
const folder=process.argv[2]||'.validation';
const sources={};
async function download(file,url){
 const path=folder+'/'+file;
 if(!existsSync(path)){
  const r=await fetch(url);
  if(!r.ok)throw Error(String(r.status));
  writeFileSync(path,new Uint8Array(await r.arrayBuffer()));
 }
 sources[file]={url,sha256:createHash('sha256').update(readFileSync(path)).digest('hex')};
 return path;
}
const {districts}=JSON.parse(readFileSync('out/tierras.json'));
const cordoba=Object.fromEntries(Object.entries(districts).filter(([k])=>k.startsWith('14')));
const archive=JSON.parse(readFileSync(await download('omi.geojson','https://idecor-ws.mapascordoba.gob.ar/geoserver/idecor/wfs?service=WFS&version=1.0.0&request=GetFeature&typeName=idecor:omi_rural&srsName=EPSG:4326&outputFormat=application/json&maxFeatures=9000')));
if(archive.features.length!==archive.totalFeatures)throw Error('Revisar paginación');
const listings=[];
for(const {geometry,properties:p} of archive.features){
 const [mm,yyyy]=p.fecha_valor.split('/');
 if(+yyyy<2022||+yyyy>2025||p.moneda!=='Dólar (USD)'||p.tipo_valor!=='Oferta Publicada'||!['Agrícola','Ganadero','Mixto','Lechería','Frutihortícola','Forestal'].includes(p.uso_rural))continue;
 if(!(p.superficie>0&&p.valor>0&&geometry?.type==='Point'))continue;
 const [x,y]=geometry.coordinates,key=locate(cordoba,[x,y]);
 listings.push({id:p.id_omi,date:yyyy+'-'+mm,use:p.uso_rural,ha:p.superficie,usd:p.valor,x,y,key:key||null,zone:key?districts[key].name:'Sin asignar'});
}
listings.sort((a,b)=>b.date.localeCompare(a.date)||a.id-b.id);
console.log(listings.length,listings.filter(x=>x.key).length,listings[0]);
writeFileSync('out/ofertas.json',JSON.stringify(listings));
const manifest=[];
for (const [i,top] of [[74,20],[75,30]]){
 const path=await download('rp'+i+'.tif','https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/CEMS-GLOFAS/flood_hazard/RP100/ID'+i+'_S'+top+'_W70_RP100_depth_reclass.tif');
 const file=await fromFile(path),im=await file.getImage(),[dx,dy]=im.getResolution(),[ox,oy]=im.getOrigin();
 const x0=Math.floor((-66.8-ox)/dx),x1=Math.ceil((-61.6-ox)/dx);
 const y0=i===75?0:Math.floor((-29.4-oy)/dy),y1=i===74?im.getHeight():Math.ceil((-35.2-oy)/dy);
 const n=x1-x0,rows=y1-y0,source=(await im.readRasters({window:[x0,y0,x1,y1]}))[0];
 const strips=[];
 for(let y=0;y<rows;y+=1200){
  const data=gzipSync(source.subarray(n*y,n*Math.min(rows,y+1200)),{level:9});
  const name='rp'+i+'-'+y+'.gz';
  writeFileSync('lib/'+name,data);strips.push({y,name});console.log(name,data.length);
 }
 manifest.push({ox:ox+x0*dx,oy:oy+y0*dy,dx,dy,n,rows,strips});await file.close();
}
writeFileSync('lib/hazard.json',JSON.stringify({sources,manifest},null,2)+'\n');
