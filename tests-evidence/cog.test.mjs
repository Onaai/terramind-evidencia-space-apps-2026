import {test} from 'node:test';
import assert from 'node:assert/strict';
import {granuleMap,windowFor,earlierRevision} from '../lib/modis-cog.js';
import {tasksFor} from '../out/modis-jobs.js';
import {modisRequest} from '../api/modis.js';
const area={south:-25.15,north:-24.85,west:-63.15,east:-62.85};
const old='MOD13Q1.A2021225.h12v11.061.2021243170323',current='MOD13Q1.A2021225.h12v11.061.2026110160251';
test('Prefer current CMR Terra revision and reject Aqua, different tiles and collections',()=>{
  const choices=[current,old,current.replace('MOD','MYD'),current.replace('061.','060.'),current.replace('h12','h13')];
  const ids=granuleMap(choices.map(producer_granule_id=>({producer_granule_id})),'h12v11');
  assert.equal(ids.size,1);assert.equal(ids.get('A2021225'),current);
});
test('A previous processing time requires the same four signed-independent asset identities',()=>{
  const assets=Object.fromEntries(['NDVI','EVI','VI_Quality','pixel_reliability'].map(b=>['250m_16_days_'+b,{href:'https://modiseuwest.blob.core.windows.net/modis-061-cogs/MOD13Q1/12/11/2021225/'+old+'_250m_16_days_'+b+'.tif'}]));
  const item={id:current,assets};
  assert.equal(earlierRevision(item,current),old);
  assets['250m_16_days_EVI'].href=assets['250m_16_days_EVI'].href.replace(old,current);
  assert.equal(earlierRevision(item,current),null);
});
test('One large crop per date and no old cache keys',()=>{
  const {grid,parts}=windowFor(area);
  assert.deepEqual([grid.nrows,grid.ncols,parts[0].tile],[145,198,'h12v11']);
  const job=tasksFor({area,lat:-25,lon:-63},'cog');
  assert.equal(job.tasks.length,253);assert.ok(job.tasks[0].key.includes('v5'));
  assert.throws(()=>modisRequest({...area,date:'A2025001',south:-35,engine:'cog'}));
});
test('Native windows are contiguous across the equator and prime meridian',()=>{
  const {grid,parts}=windowFor({south:-.1,north:.1,west:-.1,east:.1});
  assert.equal(parts.length,4);
  assert.equal(parts.reduce((s,{win:w})=>s+(w[2]-w[0])*(w[3]-w[1]),0),grid.nrows*grid.ncols);
});
