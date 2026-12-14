import {setTimeout as wait} from 'node:timers/promises';
import {fromUrl} from 'geotiff';
import {createHash} from 'node:crypto';
import {validateArea,areaKm2,aggregateVegetation} from '../out/global-area.js';
import {parseVegetation} from '../out/global-data.js';

const R=6371007.181,deg=Math.PI/180,S=1111950.5196666666/4800,X=-20015109.354,Y=10007554.677;
const bands=['NDVI','EVI','VI_Quality','pixel_reliability'];
const catalog='https://cmr.earthdata.nasa.gov/search/granules.json';
const cache=new Map();
const pad=n=>String(n).padStart(2,'0');
const sha=x=>createHash('sha256').update(x).digest('hex');
export function windowFor(area,lat,lon){
  if(area)validateArea(area);
  if(area&&(areaKm2(area)>5000||area.east>180||area.west< -180||Math.max(Math.abs(area.north),Math.abs(area.south))>80))
    throw Error('El rectángulo MODIS excede los límites geográficos.');
  const lats=area?[area.south,area.north,...(area.south<0&&area.north>0?[0]:[])]:[lat];
  const xs=lats.flatMap(t=>(area?[area.west,area.east]:[lon]).map(l=>R*deg*l*Math.cos(t*deg)));
  const grid=(n,max)=>Math.min(max-1,Math.max(0,Math.floor(n)));
  const left=grid((Math.min(...xs)-X)/S,36*4800),top=grid((Y-R*deg*Math.max(...lats))/S,18*4800);
  const right=grid((Math.max(...xs)-X)/S,36*4800)+1,bottom=grid((Y-R*deg*Math.min(...lats))/S,18*4800)+1;
  const nrows=bottom-top,ncols=right-left,parts=[];
  if(nrows*ncols>220000||Math.max(nrows,ncols)>1500)throw Error('Recorte demasiado extenso para un solo bloque.');
  for(let h=Math.floor(left/4800);h*4800<right;h++)for(let v=Math.floor(top/4800);v*4800<bottom;v++){
    const win=[Math.max(0,left-h*4800),Math.max(0,top-v*4800),Math.min(4800,right-h*4800),Math.min(4800,bottom-v*4800)];
    parts.push({tile:'h'+pad(h)+'v'+pad(v),h,v,win,x:h*4800+win[0]-left,y:v*4800+win[1]-top});
  }
  return {grid:{xllcorner:X+left*S,yllcorner:Y-bottom*S,cellsize:S,nrows,ncols},parts};
}
export function granuleMap(entries,tile){
  const map=new Map();
  for(const {producer_granule_id:id} of entries){
    if(!/^MOD13Q1\.A20\d{5}\.h\d{2}v\d{2}\.061\.\d{13}$/.test(id)||id.split('.')[2]!==tile)continue;
    const date=id.split('.')[1];
    if(!map.has(date)||id>map.get(date))map.set(date,id);
  }
  return map;
}
async function lookup(tile){
  const p=new URLSearchParams({short_name:'MOD13Q1',version:'061',producer_granule_id:'MOD13Q1.A*.'+tile+'.061.*','options[producer_granule_id][pattern]':'true',temporal:'2015-01-01T00:00:00Z,2025-12-31T23:59:59Z',page_size:'500'});
  const r=await fetch(catalog+'?'+p,{signal:AbortSignal.timeout(14000)});
  if(!r.ok)throw Error('Catálogo NASA CMR no disponible.');
  return granuleMap((await r.json()).feed.entry,tile);
}
async function identify(tile,date){
  const saved=cache.get(tile);
  if(!saved||Date.now()-saved.at>86400000){
    if(cache.size>=16)cache.delete(cache.keys().next().value);
    cache.set(tile,{at:Date.now(),promise:lookup(tile).catch(e=>{cache.delete(tile);throw e;})});
  }
  const id=(await cache.get(tile).promise).get(date);
  if(!id)throw Object.assign(Error('Sin gránulo MOD13Q1 en NASA CMR para esta fecha y tesela.'),{missing:true});
  return id;
}
async function source(id,band,provider,signal){
  const [,date,tile]=id.split('.'),h=tile.slice(1,3),v=tile.slice(4,6);
  if(provider==='INPE'){
    const url='https://data.inpe.br/bdc/data/mod13q1/v6.1/h'+h+'/v'+v+'/'+date.slice(1,5)+'/'+id+'/'+id+'_'+band+'.tif';
    return {url,access:url};
  }
  const url='https://modiseuwest.blob.core.windows.net/modis-061-cogs/MOD13Q1/'+h+'/'+v+'/'+date.slice(1)+'/'+id+'_250m_16_days_'+band+'.tif';
  const response=await fetch('https://planetarycomputer.microsoft.com/api/sas/v1/sign?href='+encodeURIComponent(url),{signal});
  if(!response.ok)throw Error('Acceso temporal al archivo no disponible.');
  const {href}=await response.json();
  if(href?.split('?')[0]!==url)throw Error('Ruta de archivo inesperada.');
  return {url,access:href};
}
async function readBand(part,id,band,provider,signal){
  const {url,access}=await source(id,band,provider,signal);
  const tif=await fromUrl(access,{blockSize:8192},signal);
  const image=await tif.getImage();
  const [x,y]=image.getOrigin(),[dx,dy]=image.getResolution();
  if(![x,y,dx,dy].every(Number.isFinite)||image.getWidth()!==4800||image.getHeight()!==4800||image.getSamplesPerPixel()!==1||
    Math.abs(x-X-part.h*4800*S)>.01||Math.abs(y-Y+part.v*4800*S)>.01||
    Math.abs(dx-S)>1e-6||Math.abs(dy+S)>1e-6)throw Error('Grilla COG incompatible.');
  const [pixels]=await image.readRasters({window:part.win,signal});
  const {win:[x0,y0,x1,y1]}=part;
  if(pixels.length!==(x1-x0)*(y1-y0))throw Error('Faltan píxeles.');
  return {url,pixels};
}
export function earlierRevision(item,current){
  if(item.id!==current)return null;
  const ids=bands.map(b=>{
    const url=item.assets?.['250m_16_days_'+b]?.href;
    if(!url?.startsWith('https://modiseuwest.blob.core.windows.net/modis-061-cogs/MOD13Q1/'))return null;
    const file=url.split('/').at(-1),suffix='_250m_16_days_'+b+'.tif';
    return file.endsWith(suffix)?file.slice(0,-suffix.length):null;
  });
  const id=ids[0];
  return id&&ids.every(x=>x===id)&&id<current&&id.slice(0,-13)===current.slice(0,-13)&&/^\d{13}$/.test(id.slice(-13))?id:null;
}
async function readWithRetry(part,id,b,provider,signal){
  try{return await readBand(part,id,b,provider,signal);}
  catch(error){
    if(signal.aborted||provider!=='MPC')throw error;
    await wait(650,null,{signal});
    return readBand(part,id,b,provider,signal);
  }
}
// Previously verified four-band redirects. Only used after the current revision fails.
// The matching STAC item and both identifiers travel with each receipt.
const knownRevisions={
  "MOD13Q1.A2021225.h12v11.061.2026110160251": "MOD13Q1.A2021225.h12v11.061.2021243170323",
  "MOD13Q1.A2021225.h13v10.061.2026110160307": "MOD13Q1.A2021225.h13v10.061.2021243170345"
};
export function archivedRevision(current){
  return Object.hasOwn(knownRevisions,current)?knownRevisions[current]:null;
}
async function attempt(part,id,provider,signal){
  const controller=new AbortController();
  const limit=AbortSignal.any([signal,controller.signal,AbortSignal.timeout(15500)]);
  try{
    const all=await Promise.all(bands.map(b=>readWithRetry(part,id,b,provider,limit)));
    return {id,provider,all};
  }catch(error){
    controller.abort();
    console.warn('MOD13Q1 unavailable',provider,id,error.name);
    return null;
  }
}
async function readPart(part,date,signal){
  const id=await identify(part.tile,date);
  const brazil=part.h>=10&&part.h<=14&&part.v>=7&&part.v<=12;
  const mirrors=brazil?['INPE','MPC']:['MPC'];
  const metadata='https://planetarycomputer.microsoft.com/api/stac/v1/collections/modis-13Q1-061/items/'+id;
  let previous=archivedRevision(id);
  for(const provider of mirrors){
    const current=await attempt(part,id,provider,signal);
    if(current)return current;
    if(signal.aborted)throw Error('Tiempo agotado.');
  }
  if(!previous){
    const check=await fetch(metadata,{signal});
    if(check.ok)previous=earlierRevision(await check.json(),id);
  }
  if(previous){
    for(const provider of mirrors){
      const fallback=await attempt(part,previous,provider,signal);
      if(fallback)return {...fallback,revision:{current:id,metadata}};
      if(signal.aborted)break;
    }
  }
  throw Error('No se pudieron leer las cuatro bandas de '+id+'.');
}
export async function readCog({area,window,date}){
  const {lat,lon}=window,{grid,parts}=windowFor(area,lat,lon);
  const signal=AbortSignal.timeout(44000);
  const subset=bands.map(b=>({band:'250m_16_days_'+b,modis_date:date,data:Array(grid.nrows*grid.ncols)}));
  const granules=[];
  for(const part of parts){
    const {id,provider,all,revision}=await readPart(part,date,signal);
    const width=part.win[2]-part.win[0];
    all.forEach(({pixels},b)=>{
      for(let i=0;i<pixels.length;i++)subset[b].data[(part.y+Math.floor(i/width))*grid.ncols+part.x+i%width]=pixels[i];
    });
    granules.push({id,provider,revision,window:part.win,urls:all.map(a=>a.url)});
  }
  const payload={latitude:lat,longitude:lon,...grid,subset};
  const [row]=area?aggregateVegetation(payload,area,{lat,lon}):parseVegetation(payload,{lat,lon});
  const url=granules[0].revision?.metadata||catalog+'?producer_granule_id='+granules[0].id;
  const raw=JSON.stringify(payload);
  const receipt={kind:'vegetation',product:'MOD13Q1.061',url,granules,grid,area,
    retrievedAt:new Date().toISOString(),sha256:sha(raw),sourceBytes:Buffer.byteLength(raw),
    storage:'SHA-256 sobre JSON del recorte de cuatro bandas sin escalar. Las URL de los archivos se guardan sin firmas temporales.'};
  return {payload,result:{schema:'modis-zonal-v5',row,receipt}};
}
