import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rental,compare,locate} from '../out/land-model.js';
const {audit,districts}=JSON.parse(readFileSync(new URL('../out/tierras.json',import.meta.url)));
const sample={ha:100,usable:90,price:5000,rent:300,cost:3500,closing:5,target:4,shock:20};
test('Soja MAGyP · conciliación de las diez campañas y del cruce por código',()=>{
  const zones=Object.values(districts);
  assert.equal(zones.length,296);
  assert.equal(new Set(zones.map(d=>d.province)).size,15);
  assert.equal(zones.filter(d=>d.records.every(r=>r?.[3]!=null)).length,247);
  const rows=zones.flatMap(d=>d.records).filter(Boolean);
  assert.equal(rows.length+audit.unmatched,2746);
  assert.equal(rows.filter(r=>r[3]===null).length,7);
  assert.equal(rows.filter(r=>Number.isFinite(r[3])).length,2721);
  for(const r of rows)assert.ok(r[0]>=r[1] && (r[1]>0)===(r[3]!=null));
});
test('Comparación de Pergamino y Río Cuarto según el rinde publicado',()=>{
  const pair=['06623','14098'].map(k=>districts[k]);
  for(const z of pair)assert.equal(districts[locate(districts,z.center)],z);
  assert.equal(locate(districts,[0,0]),undefined);
  const {common,stats}=compare(...pair.map(d=>d.records));
  assert.equal(common.length,10);
  assert.deepEqual(stats.map(s=>[s.median,s.low,s.year]),[[3597,1857,2022],[2569,1181,2022]]);
});
test('Sin cruce suficiente no hay mediana. Una fecha sin cosecha no es cero',()=>{
  const arr=[1,2,3,4,5,6].map(n=>[1,1,1,n]);
  const b=[null,[1,0,0,null],...arr.slice(2)];
  assert.deepEqual(compare(arr,b).stats,[null,null]);
  b[0]=arr[0];assert.equal(compare(arr,b).stats[0].median,4);
});
test('Flujo anual, sensibilidad y umbrales de precio y renta',()=>{
  const r=rental(sample);
  assert.equal(r.capital,525000);assert.equal(r.net,23500);assert.equal(r.gap,2500);
  assert.equal(r.stressed,18100);
  assert.ok(Math.abs(rental({...sample,rent:r.needed}).rate-4)<1e-10);
  assert.ok(Math.abs(rental({...sample,price:r.threshold}).rate-4)<1e-10);
  assert.equal(rental({...sample,shock:100}).stressed,-sample.cost);
  assert.equal(rental({...sample,rent:0}).threshold,null);
});
test('No se generan conclusiones financieras con campos vacíos o incoherentes',()=>{
  for(const change of [{ha:0},{usable:101},{price:NaN},{closing:-1},{rent:Infinity},{cost:-1},{target:0},{shock:101}]){
    assert.equal(rental({...sample,...change}),null);
  }
});