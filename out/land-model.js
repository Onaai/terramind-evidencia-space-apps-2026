// Las series agrícolas nunca son entradas del modelo de alquiler.
export function rental({ha,usable,price,closing,rent,cost,target,shock}) {
  if (![ha,usable,price,closing,rent,cost,target,shock].every(Number.isFinite) ||
      ha<=0 || usable<=0 || usable>ha || price<=0 || closing<0 || closing>100 ||
      rent<0 || cost<0 || target<=0 || target>100 || shock<0 || shock>100) return null;
  const capital=ha*price*(1+closing/100), gross=usable*rent, net=gross-cost;
  const stressed=gross*(1-shock/100)-cost;
  return {capital,gross,net,rate:100*net/capital,stressed,stressRate:100*stressed/capital,
    needed:(target*capital/100+cost)/usable, gap:net-target*capital/100,
    threshold:net>0 ? net/(target/100)/(ha*(1+closing/100)) : null};
}

export function compare(a,b) {
  const common=a.map((r,i)=>[r?.[3],b[i]?.[3],2015+i]).filter(p=>p.slice(0,2).every(Number.isFinite));
  const stats=[0,1].map(i=>{
    if(common.length<5)return null;
    const sorted=[...common].sort((l,r)=>l[i]-r[i]);
    const n=sorted.length;
    return {median:(sorted[Math.floor((n-1)/2)][i]+sorted[Math.floor(n/2)][i])/2,
      low:sorted[0][i],year:sorted[0][2], high:sorted[n-1][i]};
  });
  return {common,stats};
}

function inside([x,y],ring) {
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [xi,yi]=ring[i], [xj,yj]=ring[j];
    if((yi>y)!==(yj>y) && x<(xj-xi)*(y-yi)/(yj-yi)+xi)hit=!hit;
  }
  return hit;
}
export function locate(districts,point) {
  return Object.keys(districts).find(k=>districts[k].polygons.some(([outer,...holes])=>
    inside(point,outer)&&!holes.some(r=>inside(point,r))));
}
