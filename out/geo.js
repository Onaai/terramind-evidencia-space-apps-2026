const rad=Math.PI/180;
export const bbox=multi=>multi.flat(2).reduce(([w,s,e,n],[x,y])=>[Math.min(w,x),Math.min(s,y),Math.max(e,x),Math.max(n,y)],[Infinity,Infinity,-Infinity,-Infinity]);
export const box=([w,s,e,n])=>[[[[w,s],[e,s],[e,n],[w,n],[w,s]]]];
export const overlaps=([w,s,e,n],[a,b,c,d])=>w<c&&e>a&&n>b&&s<d;
export function validBounds(b){
 if(b.length!==4||!b.every(Number.isFinite))return false;
 const [w,s,e,n]=b;
 return w>=-66.79&&e<=-61.61&&s>=-35.19&&n<=-29.41&&w<e&&s<n&&e-w<=.13&&n-s<=.13;
}
function ringArea(r){
 let a=0;
 for(let i=1;i<r.length;i++){
  const [x,y]=r[i-1],[z,t]=r[i];
  a+=(z-x)*rad*(Math.sin(y*rad)+Math.sin(t*rad));
 }
 return Math.abs(a)*6371008.8**2/20000;
}
export const area=multi=>multi.reduce((a,[r,...holes])=>a+ringArea(r)-holes.reduce((s,h)=>s+ringArea(h),0),0);
export const asMulti=g=>g?.type==='MultiPolygon'?g.coordinates:g?.type==='Polygon'?[g.coordinates]:[];
export function simpleRing(points){
 if(!Array.isArray(points)||points.length<3||points.length>501||points.some(p=>!Array.isArray(p)||p.length<2||!p.slice(0,2).every(Number.isFinite)))throw Error('Usá de 3 a 500 vértices en coordenadas geográficas.');
 const r=points.map(([x,y])=>[x,y]);
 if(String(r[0])!==String(r.at(-1)))r.push(r[0]);
 if(new Set(r.slice(1).map(String)).size!==r.length-1||r.length>501)throw Error('Revisá los vértices repetidos o el límite de 500.');
 const orient=([x,y],[a,b],[c,d])=>(a-x)*(d-y)-(b-y)*(c-x);
 for(let i=1;i<r.length;i++)for(let j=i+2;j<r.length;j++){
  if(i===1&&j===r.length-1)continue;
  const a=r[i-1],b=r[i],c=r[j-1],d=r[j];
  if([0,1].some(k=>Math.max(a[k],b[k])<Math.min(c[k],d[k])||Math.min(a[k],b[k])>Math.max(c[k],d[k])))continue;
  if(orient(a,b,c)*orient(a,b,d)<=0&&orient(c,d,a)*orient(c,d,b)<=0)throw Error('Hay lados que se cruzan. Corregí el dibujo.');
 }
 const shape=[[r]];
 if(!validBounds(bbox(shape))||area(shape)<.01)throw Error('Usá un lote en la región de Córdoba, de al menos 100 m² y hasta 0,13° por lado.');
 return shape;
}
export function analyze(shape,data,clip){
 const ha=area(shape),soil=[],flood=[0,0,0,0];
 const covered=g=>area(clip.intersection(shape,g));
 for(const s of data.soils||[]){
  const size=covered(s.g);
  if(size>1e-6)soil.push({...s,ha:size});
 }
 for(const [code,...b] of data.cells)flood[code-1]+=covered(box(b));
 const total=soil.reduce((s,f)=>s+f.ha,0),ratio=total/ha;
 const ip=ratio>=.95&&ratio<=1.001&&soil.every(s=>Number.isFinite(s.ip)&&s.ip>0&&s.ip<=100)?soil.reduce((a,s)=>a+s.ha*s.ip,0)/total:null;
 return {ha,soil:soil.sort((a,b)=>b.ha-a.ha),ratio,ip,flood,wet:flood.reduce((s,h)=>s+h,0)};
}
export function peers(item,all){
 const comparable=all.filter(d=>item.key&&d.id!==item.id&&d.key===item.key&&d.use===item.use&&d.date.slice(0,4)===item.date.slice(0,4)&&d.ha>=item.ha/2&&d.ha<=item.ha*2);
 const a=comparable.map(x=>x.usd/x.ha).sort((a,b)=>a-b),n=a.length;
 return {n,median:n>=5?(a[Math.floor(n/2)]+a[Math.floor((n-1)/2)])/2:null};
}
