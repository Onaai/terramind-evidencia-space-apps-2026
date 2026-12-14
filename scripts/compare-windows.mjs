import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {modisDates} from '../out/modis-jobs.js';
import {aggregateVegetation} from '../out/global-area.js';
const dir=resolve(process.argv[2]);
const boxes=[{south:-25.05,north:-24.95,west:-63.05,east:-62.95},{south:-25.081,north:-24.91,west:-63.104,east:-62.965}];
const output=[];
for(const date of modisDates()){
  const {payload,result}=JSON.parse(gunzipSync(await readFile(resolve(dir,date+'.json.gz'))));
  output.push([result.receipt.area,...boxes].map(area=>({area,row:aggregateVegetation(payload,area,{lat:payload.latitude,lon:payload.longitude})[0]})));
}
console.log(JSON.stringify(output));
