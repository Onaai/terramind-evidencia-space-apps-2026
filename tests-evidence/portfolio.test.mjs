import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {study,cellColor,moveCell} from '../out/case-study.js';
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const archive=JSON.parse(await read('out/chaco-modis-v4.json'));
test('NDVI case uses strict QA and only comparable anomalies',()=>{
  const s=study(archive,'ndvi');
  assert.equal(s.series.length,253);
  assert.equal(s.quality.accepted,210);
  assert.equal(s.comparable,205);
  assert.equal(s.min.date,'2022-12-03');
  assert.equal(s.min.anomaly.toFixed(3),'-0.206');
  assert.equal(s.trend.pValue,null);
});
test('EVI uses its own reference and preserves exclusions',()=>{
  const s=study(archive,'evi');
  assert.equal(s.min.anomaly.toFixed(3),'-0.142');
  assert.equal(s.series.filter(r=>cellColor(r.anomaly)===null).length,48);
  assert.notEqual(cellColor(-0.15),cellColor(0.15));
  assert.ok(cellColor(0));
  assert.throws(()=>study(archive,'temp'));
});
test('Calendar keyboard navigation preserves period across years',()=>{
  assert.equal(moveCell(0,'ArrowUp',253),0);
  assert.equal(moveCell(252,'ArrowRight',253),252);
  assert.equal(moveCell(22,'ArrowDown',253),45);
  assert.equal(moveCell(45,'ArrowUp',253),22);
});
test('Roadmap includes stable unique keys and Markdown acceptance criteria',async()=>{
  const items=JSON.parse(await read('out/roadmap.json')).flatMap(s=>s.items);
  const md=await read('ROADMAP.md');
  assert.equal(new Set(items.map(i=>i.id)).size,items.length);
  for(const item of items){
    assert.ok(md.includes(item.accept));
    assert.ok(md.includes('['+(item.done?'x':' ')+'] **'+item.title+'**'));
  }
});
test('Clean routes agree with deployed pages',async()=>{
  const {rewrites}=JSON.parse(await read('vercel.json'));
  for(const name of ['proyecto','ruta']){
    assert.ok(rewrites.some(r=>r.source==='/'+name&&r.destination==='/'+name+'.html'));
    assert.match(await read('out/'+name+'.html'),new RegExp(name+'\\.js'));
  }
});
