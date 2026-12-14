import {modisDates} from './modis-jobs.js';

const bounds={south:-25.05,north:-24.95,west:-63.05,east:-62.95};
export function matchesChaco(area){
  return Object.entries(bounds).every(([k,n])=>Number.isFinite(area?.[k])&&Math.abs(area[k]-n)<1e-10);
}

export function validateSnapshot(data,area){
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
