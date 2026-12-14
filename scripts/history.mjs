import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {readCog} from '../lib/modis-cog.js';
import {modisDates,runTasks} from '../out/modis-jobs.js';
import {areaKm2,areaVegetationAnalysis} from '../out/global-area.js';

const cases={
  grande:{lat:-25,lon:-63,area:{south:-25.15,north:-24.85,west:-63.15,east:-62.85}},
  brasilia:{lat:-15.65,lon:-48,area:{south:-15.7,north:-15.6,west:-48.05,east:-47.95}},
  control:{lat:-25,lon:-63,area:{south:-25.05,north:-24.95,west:-63.05,east:-62.95}}
};
const name=process.argv[2]||'grande',site=cases[name];
if(!Object.hasOwn(cases,name))throw Error('Caso desconocido');
const dir=resolve(process.argv[3]||'.validation',name);
await mkdir(dir,{recursive:true});
const dates=name==='control'?['A2025001','A2025209','A2022337']:modisDates();
const file=k=>resolve(dir,k+'.json.gz');
const started=Date.now();
const log=message=>console.log(Math.round((Date.now()-started)/1000)+'s',JSON.stringify(message));
const tasks=dates.map(date=>({date,key:date,tile:{id:0}}));
const {results,failed,reused}=await runTasks(tasks,{
  concurrency:2,stopAfterFailures:5,
  read:async k=>{try{
    const {result,payload}=JSON.parse(gunzipSync(await readFile(file(k))));
    if(result.receipt.sha256===createHash('sha256').update(JSON.stringify(payload)).digest('hex')&&
       JSON.stringify(result.receipt.area)===JSON.stringify(site.area)&&payload.subset[0].modis_date===k)return {result};
  }catch{}return null;},
  write:async(k,data)=>{
    const f=file(k);await writeFile(f+'.tmp',gzipSync(JSON.stringify(data)));await rename(f+'.tmp',f);
    delete data.payload;
  },
  fetchTask:async({date})=>readCog({date,area:site.area,window:site}),
  onProgress:p=>{if(p.retrying||p.done%20===0||p.done===dates.length)log(p);}
});
if(failed.length){log(failed.slice(0,6));process.exitCode=1;}
else{
 const rows=results.map(r=>r.result.row),receipts=results.map(r=>r.result.receipt);
 const report={site,verifiedAt:new Date().toISOString(),rows,receipts};
 await writeFile(resolve(dir,'snapshot.json'),JSON.stringify(report));
 const quality=Object.fromEntries(['ndvi','evi'].map(v=>[v,areaVegetationAnalysis(rows,v,2015,2025,'strict').quality.accepted]));
 log({area:areaKm2(site.area),reused,received:rows.length,quality});
}
