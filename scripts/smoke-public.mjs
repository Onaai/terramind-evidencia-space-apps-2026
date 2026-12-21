import assert from 'node:assert/strict';
const base=new URL(process.argv[2]||'https://terramind-global.vercel.app/');
assert.ok(base.protocol==='https:'||base.hostname==='127.0.0.1');
for(const path of ['/','/proyecto','/ruta','/evidencia','/tierras','/campos','/global-methodology.html']){
 const response=await fetch(new URL(path,base),{signal:AbortSignal.timeout(12000)});
 assert.equal(response.status,200,path);assert.match(await response.text(),/TerraMind/);
}
for(const [query,expected] of [
 ['date=A2025001&south=-25.15&north=-24.85&west=-63.15&east=-62.85',.6484841809433254],
 ['date=A2015001&lat=40.42&lon=-3.7',.0823],
 ['date=A2025209&lat=-25&lon=-63',null],
 ['date=A2021225&lat=-25&lon=-63',null]
]){
 const r=await fetch(new URL('/api/modis?'+query,base),{signal:AbortSignal.timeout(57000)});
 const data=await r.text();
 if(!r.ok)throw Error('MODIS '+r.status+' '+data.slice(0,100));
 const {row,receipt,schema}=JSON.parse(data);
 assert.equal(schema,'modis-zonal-v5');assert.equal(receipt.product,'MOD13Q1.061');
 assert.ok(!data.includes('sig='));
 assert.ok(receipt.granules.every(g=>g.id.startsWith('MOD13Q1.'+query.slice(5,13)+'.')&&g.urls.length===4));
 if(query.includes('A2021225'))assert.ok(receipt.granules[0].revision||receipt.granules[0].id.endsWith('2026110160251'));
 const ndvi=row.aggregates?.['strict-ndvi']?.value??row.ndvi;
 if(expected!==null)assert.ok(Math.abs(ndvi-expected)<1e-6);
 console.log(row.date,receipt.granules[0].provider,ndvi,receipt.sha256.slice(0,10));
}
console.log('Sitio y MODIS verificados.');
