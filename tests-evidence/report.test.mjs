import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pilotReport,auditCSV} from '../out/evidence-report.js';
import {requestPlan} from '../out/request-plan.js';
import {archiveFor} from '../out/modis-snapshot.js';
import {tasksFor} from '../out/modis-jobs.js';
import {senSlope} from '../out/evidence-science.js';
const read=name=>readFile(new URL('../out/'+name,import.meta.url),'utf8');
const json=async name=>JSON.parse(await read(name));
const [pilot,rain]=await Promise.all(['data/pilot.json','data/precipitation.json'].map(json));
test('Pilot figures shown at entry match the raw counts and the strict filter',async()=>{
  const r=pilotReport(pilot,rain);
  const h=await read('index.html');
  for(const [actual,expected,label] of [[r.rain.quality.dailyValid,4018,'4.018'],[r.modis.quality.present,253,'253'],[r.modis.quality.accepted,238,'238 aptos'],[r.excluded.length,15,'15 excluidos']]){
    assert.equal(actual,expected);assert.ok(h.includes(label));
  }
  assert.equal(r.years.length,11);
  assert.equal(r.years.reduce((n,y)=>n+y.rain.representedDays,0),4018);
  assert.equal(r.years.reduce((n,y)=>n+y.vegetation.representedDays,0),3781);
  assert.equal(r.rain.quality.dailyMissing,0);
  assert.equal(r.modis.quality.missing,0);
});
test('Sensitivity recalculates the exclusions and does not change precipitation',()=>{
  const strict=pilotReport(pilot,rain),relaxed=pilotReport(pilot,rain,'relaxed');
  assert.equal(relaxed.modis.quality.accepted,244);
  assert.equal(relaxed.excluded.length,9);
  assert.deepEqual(strict.rain,relaxed.rain);
  assert.ok(strict.excluded.every(row=>row.reasons.length));
  const rows=auditCSV(strict).split('\n');
  assert.equal(rows.length,254);
  assert.equal(rows.filter(r=>r.includes(',false,0,')).length,15);
});
test('Identical date support for Sen estimates under fixed and variable footprints',async()=>{
  const [chaco,brasilia]=await json('footprints.json');
  assert.equal(chaco.paired.length,4);
  assert.equal(brasilia.paired.length,0);
  assert.equal(brasilia.fixedSlope,null);
  for(const a of [chaco,brasilia]){
    assert.equal(archiveFor(a.area).id,a.id);
    assert.equal(a.mask.length,a.grid.nrows*a.grid.ncols);
    assert.equal(a.mask.split('1').length-1,a.fixedCells);
    assert.equal(a.allArea,0);
    assert.ok(a.fixedArea>0&&a.fixedArea<a.total);
    for(const key of ['variable','fixed']){
      const slope=senSlope(a.paired.map(r=>({year:r.year,value:r[key]})));
      assert.equal(a[key+'Slope'],slope);
    }
    assert.equal(a.pValue,null);
  }
});
test('Work estimate agrees with scheduler, including archive bypass and invalid extents',()=>{
  const site={lat:-25,lon:-63,area:null};
  assert.equal(requestPlan(site,'temp').requests,1);
  assert.equal(requestPlan(site,'ndvi').requests,253);
  site.area={south:-25.15,north:-24.85,west:-63.15,east:-62.85};
  assert.equal(requestPlan(site,'evi').requests,0);
  site.area.east=-62.84;
  assert.equal(requestPlan(site,'evi').requests,tasksFor(site,'cog').tasks.length);
  site.area.north=-20;
  assert.throws(()=>requestPlan(site,'ndvi'),/5.000/);
});

