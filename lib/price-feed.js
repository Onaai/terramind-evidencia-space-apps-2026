import fs from 'node:fs';
import path from 'node:path';
export const sources=JSON.parse(fs.readFileSync(path.join(process.cwd(),'lib','feeds.json')));
const names={'06':'BUENOS AIRES','14':'CORDOBA','30':'ENTRE RIOS','82':'SANTA FE'};
const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
export function parseOffer(html,ref,now=new Date()){
 const title=clean(html.match(/<title>([^<]*)<\/title>/i)?.[1]||'');
 const ha=Number(title.match(/(\d+(?:[.,]\d+)?)\s*(?:HECTARE|HAS\b)/)?.[1]?.replace(',','.'));
 const lot=Number(clean(html).match(/AREA TERRENO:\s*<\/STRONG>\s*([\d.]+)\s*HECTAREA/)?.[1]);
 const amount=s=>Number(s?.replaceAll(',',''));
 const price=amount(title.match(/US\$([\d,]+)\s*USD/)?.[1]);
 const stated=amount(html.match(/<p class="pr1">\s*US\$([\d,]+)\s*<\/p>/)?.[1]);
 const mismatch=!title.includes(names[ref.province])||!title.includes(clean(ref.city))||!html.includes('/'+ref.id)||!title.includes('CAMPO')||!/Precio de venta/i.test(html)||/\b(vendid[oa]|reservad[oa]|retirad[oa]|no disponible|por hect[aá]rea|por ha\b)/i.test(title)||/\b(?:reservad[oa]|vendid[oa]|retirad[oa])\b/i.test(html);
 if(mismatch||!(ha>0)||lot!==ha||!Number.isSafeInteger(price)||price<=0||price!==stated)return null;
 return {...ref,ha,usd:price,checked:now.toISOString()};
}
export async function refresh(previous,read=fetch,now=new Date()){
 const rows=[];
 const work=[...sources];
 async function worker(){
  while(work.length){
   const item=work.shift(),old=previous.find(r=>r.id===item.id);
   let status='unavailable';
   try{
    const res=await read(item.url,{redirect:'error',signal:AbortSignal.timeout(5200),headers:{'User-Agent':'TerraMind/8.0 (+https://terramind-global.vercel.app/invertir)'}});
    if(res.ok){
     const data=parseOffer(await res.text(),item,now);
     if(data){
      const was=old?.usd||old?.lastPrice;
      const change=was&&was!==data.usd?{was,changed:now.toISOString()}:old?.change;
      rows.push({...data,change,status:'listed'});continue;
     }
     status='review';
    }else if(res.status===404||res.status===410)status='removed';
   }catch{}
   rows.push({...item,status,attempt:now.toISOString(),lastCheck:old?.checked||old?.lastCheck,lastPrice:old?.usd||old?.lastPrice,change:old?.change});
  }
 }
 await Promise.all([worker(),worker()]);
 return rows.sort((a,b)=>a.id.localeCompare(b.id));
}
