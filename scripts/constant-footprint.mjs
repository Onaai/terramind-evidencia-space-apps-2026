import {readFile,writeFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {pixelWeights,areaVegetationAnalysis} from '../out/global-area.js';
import {qualityDecision,annualSummaries,senSlope} from '../out/evidence-science.js';
import {modisDates} from '../out/modis-jobs.js';
import {validateSnapshot} from '../out/modis-snapshot.js';

const dir=resolve(process.argv[2]||'.validation');
async function measure(id){
  const file=new URL('../out/'+id+'-modis-v5.json',import.meta.url);
  const snapshot=JSON.parse(await readFile(file,'utf8'));
  const {site,rows,receipts}=validateSnapshot(snapshot,snapshot.site.area);
  const analysis=areaVegetationAnalysis(rows,'ndvi',2015,2025,'strict');
  const grid=receipts[0].grid;
  const {weights,total,cells}=pixelWeights(grid,site.area);
  const validCount=new Uint16Array(weights.length),onAccepted=new Uint16Array(weights.length);
  const series=[];
  for(const [k,date] of modisDates().entries()){
    const raw=JSON.parse(gunzipSync(await readFile(resolve(dir,id,date+'.json.gz'))));
    const p=raw.payload;
    assert.equal(createHash('sha256').update(JSON.stringify(p)).digest('hex'),receipts[k].sha256);
    for(const field of Object.keys(grid))assert.equal(p[field],grid[field]);
    const bands=Object.fromEntries(p.subset.map(b=>[b.band.slice('250m_16_days_'.length),b.data]));
    const values=Int16Array.from(bands.NDVI);
    series.push(values);
    let area=0,sum=0;
    for(let i=0;i<weights.length;i++){
      if(weights[i]<=1e-12)continue;
      const rawNdvi=values[i];
      const ok=qualityDecision({availability:'returned',rawNdvi,ndvi:rawNdvi*.0001,reliability:bands.pixel_reliability[i],viQuality:bands.VI_Quality[i]},{variable:'ndvi',quality:'strict'}).accepted;
      if(!ok)continue;
      area+=weights[i];sum+=weights[i]*rawNdvi*.0001;
      validCount[i]++;
      if(analysis.series[k].accepted)onAccepted[i]++;
    }
    assert.equal(area/total>=.95,analysis.series[k].accepted);
    if(analysis.series[k].accepted)assert.ok(Math.abs(sum/area-analysis.series[k].value)<1e-10);
  }
  const common=weights.map((w,i)=>w>1e-12&&onAccepted[i]===analysis.quality.accepted?w:0);
  const fixedArea=common.reduce((sum,w)=>sum+w,0);
  const allArea=weights.reduce((s,w,i)=>s+(validCount[i]===rows.length?w:0),0);
  const fixed=analysis.series.map((row,k)=>{
    const accepted=row.accepted&&fixedArea>0;
    const value=accepted?common.reduce((sum,w,i)=>sum+w*series[k][i],0)*.0001/fixedArea:null;
    return {...row,accepted,value};
  });
  const annual=annualSummaries(fixed,2015,2025);
  const paired=annual.map((r,i)=>({year:r.year,fixed:r.accepted?r.value:null,variable:analysis.annual[i].accepted?analysis.annual[i].value:null})).filter(r=>r.fixed!==null&&r.variable!==null);
  const slope=key=>paired.length<2?null:senSlope(paired.map(r=>({year:r.year,value:r[key]})));
  return {id,grid,area:site.area,total,cells,dates:rows.length,accepted:analysis.quality.accepted,allArea,fixedArea,fixedCells:common.filter(x=>x>0).length,paired,variableSlope:slope('variable'),fixedSlope:slope('fixed'),pValue:null,
    mask:weights.map((w,i)=>w<=1e-12?'.':common[i]?'1':'0').join('')};
}
const result=[];
for(const id of ['grande','brasilia']){
  const data=await measure(id);result.push(data);
  const {mask,grid,area,paired,...report}=data;console.log({...report,paired:paired.length});
}
await writeFile(new URL('../out/footprints.json',import.meta.url),JSON.stringify(result));
