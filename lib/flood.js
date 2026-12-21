import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
const {manifest}=JSON.parse(readFileSync(join(process.cwd(),'lib','hazard.json')));
const cache=new Map();
// Clases 1..4. Se conserva por separado la ausencia de señal (0 o NoData 255).
export function hazard([w,s,e,n]){
 const cells=[];
 for(const tile of manifest){
  const {ox,oy,dx,dy,rows,n:width,strips}=tile;
  const start=Math.max(0,Math.floor((n-oy)/dy)),end=Math.min(rows,Math.ceil((s-oy)/dy));
  const left=Math.max(0,Math.floor((w-ox)/dx)),right=Math.min(width,Math.ceil((e-ox)/dx));
  for(let j=start;j<end;j++){
   const {y,name}=strips[Math.floor(j/1200)];
   if(!cache.has(name))cache.set(name,gunzipSync(readFileSync(join(process.cwd(),'lib',name))));
   const values=cache.get(name),offset=(j-y)*width;
   for(let i=left;i<right;){
    const level=values[offset+i],a=i++;
    while(i<right&&values[offset+i]===level)i++;
    if(level>=1&&level<=4)cells.push([level,ox+a*dx,oy+(j+1)*dy,ox+i*dx,oy+j*dy]);
   }
  }
 }
 return cells;
}
