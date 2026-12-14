import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateSnapshot,matchesChaco} from '../out/modis-snapshot.js';
import {runTasks,combineTiles} from '../out/modis-jobs.js';
import {areaVegetationAnalysis} from '../out/global-area.js';
const data=JSON.parse(await readFile(new URL('../out/chaco-modis-v4.json',import.meta.url)));
test('Chaco archive reproduces the full series and strict QA',()=>{
  const area=data.site.area;
  const rows=validateSnapshot(data,area).rows.map(r=>combineTiles([r],area));
  assert.equal(rows.length,253);
  assert.equal(areaVegetationAnalysis(rows,'ndvi',2015,2025,'strict').quality.accepted,210);
  assert.equal(rows[0].date,'2015-01-01');
  assert.ok(rows.at(-1).date.startsWith('2025-12'));
});
test('Other rectangles, points, missing dates and swapped dates cannot use the archive',()=>{
  const area=data.site.area;
  assert.equal(matchesChaco(null),false);
  assert.throws(()=>validateSnapshot(data,{...area,north:area.north+0.001}));
  assert.throws(()=>validateSnapshot({...data,rows:data.rows.slice(1)},area));
  assert.throws(()=>validateSnapshot({...data,receipts:data.receipts.toReversed()},area));
});
test('Outages stop requests while preserving cached blocks and pending dates',async()=>{
  let calls=0;
  const tasks=Array.from({length:40},(_,i)=>({key:i,date:i,tile:{id:0}}));
  const result=await runTasks(tasks,{stopAfterFailures:2,concurrency:1,delay:async()=>{},read:async key=>key===20?{saved:true}:null,fetchTask:async()=>{calls++;throw new Error('offline');}});
  assert.equal(calls,6);
  assert.equal(result.failed.length,39);
  assert.equal(result.results[20].saved,true);
});
