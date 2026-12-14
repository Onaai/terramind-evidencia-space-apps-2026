import {modisDates} from './modis-jobs.js';

const bounds={south:-25.05,north:-24.95,west:-63.05,east:-62.95};
export function matchesChaco(area){
  return Object.entries(bounds).every(([k,n])=>Number.isFinite(area?.[k])&&Math.abs(area[k]-n)<1e-10);
}

export const cases=[
 {id:'chaco',label:'Chaco · núcleo',file:'chaco-modis-v4.json',bounds},
 {id:'grande',label:'Chaco · zona amplia',file:'grande-modis-v5.json',bounds:{south:-25.15,north:-24.85,west:-63.15,east:-62.85}},
 {id:'brasilia',label:'Brasilia · Brasil',file:'brasilia-modis-v5.json',bounds:{south:-15.7,north:-15.6,west:-48.05,east:-47.95}}
];
export function archiveFor(area){
  return cases.find(c=>Object.entries(c.bounds).every(([k,n])=>Number.isFinite(area?.[k])&&Math.abs(area[k]-n)<1e-10));
}
export function validCog(receipt,date){
  if(receipt?.product!=='MOD13Q1.061'||!receipt.granules?.length||!/^[a-f0-9]{64}$/.test(receipt.sha256))return false;
  const g=receipt.granules[0];
  const expected=g.revision?'https://planetarycomputer.microsoft.com/api/stac/v1/collections/modis-13Q1-061/items/'+g.revision.current:'https://cmr.earthdata.nasa.gov/search/granules.json?producer_granule_id='+g.id;
  return receipt.url===expected&&receipt.granules.every(t=>
    /^MOD13Q1\.A20\d{5}\.h\d{2}v\d{2}\.061\.\d{13}$/.test(t.id)&&t.id.split('.')[1]===date&&
    (!t.revision||(t.revision.current.slice(0,-13)===t.id.slice(0,-13)&&t.revision.current>t.id))&&
    t.urls?.length===4&&['NDVI','EVI','VI_Quality','pixel_reliability'].every((band,i)=>{
      const u=new URL(t.urls[i]);
      return !u.search&&u.protocol==='https:'&&['data.inpe.br','modiseuwest.blob.core.windows.net'].includes(u.hostname)&&u.pathname.includes(t.id)&&u.pathname.endsWith('_'+band+'.tif');
    }));
}
export function validateSnapshot(data,area){
  const selected=archiveFor(area);
  if(selected&&selected.id!=='chaco'){
    if(archiveFor(data.site?.area)!==selected||data.rows?.length!==253||data.receipts?.length!==253||!Number.isFinite(Date.parse(data.verifiedAt)))throw Error('Archivo incompleto o de otra zona.');
    modisDates().forEach((date,i)=>{
      const day=new Date(Date.UTC(+date.slice(1,5),0,+date.slice(5))).toISOString().slice(0,10);
      if(data.rows[i].date!==day||archiveFor(data.receipts[i].area)!==selected||!validCog(data.receipts[i],date))throw Error('Fecha o comprobante de archivo inválido.');
    });
    return data;
  }
  const dates=modisDates();
  if(!matchesChaco(area)||!matchesChaco(data.site?.area)||data.rows?.length!==dates.length||
    data.receipts?.length!==dates.length||!Number.isFinite(Date.parse(data.verifiedAt)))
    throw new Error('El archivo no corresponde a esta zona y período.');
  dates.forEach((date,i)=>{
    const receipt=data.receipts[i],row=data.rows[i];
    const day=new Date(Date.UTC(+date.slice(1,5),0,+date.slice(5))).toISOString().slice(0,10);
    const source=new URL(receipt.url);
    if(!matchesChaco(receipt.area)||source.origin!=='https://modis.ornl.gov'||
      source.pathname!=='/rst/api/v1/MOD13Q1/subset'||source.searchParams.get('startDate')!==date||
      source.searchParams.get('endDate')!==date||row.date!==day||!/^[a-f0-9]{64}$/.test(receipt.sha256))
      throw new Error('La fecha o la procedencia del archivo no coinciden.');
  });
  return data;
}
