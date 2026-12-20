import {pilotReport,auditCSV} from './evidence-report.js';
const $=id=>document.getElementById(id);
const fmt=(n,d=0)=>Number.isFinite(n)?n.toFixed(d).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,(m,i,s)=>s.indexOf(',')>=0&&i>s.indexOf(',')?'':'.'):'—';
const percent=n=>fmt(n*100,1)+' %';
const fetchJSON=async path=>{const r=await fetch(path);if(!r.ok)throw Error(path);return r.json();};
let modis,rain,areas,report,year=2015;
function selectYear(y){
  year=y;
  for(const b of $('years').children)b.setAttribute('aria-pressed',String(+b.dataset.year===year));
  const {rain:r,vegetation:v,observations}=report.years.find(row=>row.year===y);
  const excluded=observations.filter(d=>!d.accepted);
  $('year-detail').textContent=year+' · '+r.representedDays+' de '+r.totalDays+' días de lluvia con datos. NDVI cubre '+v.representedDays+' de '+v.totalDays+' días nominales ('+percent(v.coverage)+'). '+(excluded.length?'Intervalos excluidos desde '+excluded.map(d=>d.date.slice(5).split('-').reverse().join('/')).join(', ')+'.':'Todos los intervalos pasaron el filtro.');
}
const translations={'Pixel reliability no aceptado':'Fiabilidad del píxel fuera del criterio','MODLAND QA no aceptado':'Calidad general insuficiente','VI usefulness no aceptado':'Utilidad del índice fuera del criterio'};
function render(quality){
  report=pilotReport(modis,rain,quality);
  const q=report.modis.quality,d=report.rain.quality;
  for(const b of document.querySelectorAll('[data-quality]'))b.setAttribute('aria-pressed',String(b.dataset.quality===quality));
  $('numbers').replaceChildren();
  for(const [value,label] of [[fmt(d.dailyValid),'días con lluvia estimada'],[q.present,'intervalos MODIS'],[q.accepted,'aptos para NDVI'],[percent(q.coverage),'cobertura temporal NDVI']]){
    const item=document.createElement('div'),number=document.createElement('b');number.textContent=value;
    item.append(number,label);$('numbers').append(item);
  }
  const max=Math.max(...report.years.map(y=>y.rain.value||0),1);
  $('years').replaceChildren();
  for(const row of report.years){
    const b=document.createElement('button');b.type='button';b.dataset.year=row.year;
    const value=fmt(row.rain.value,1);
    b.setAttribute('aria-label',row.year+' · '+value+' mm · '+row.vegetation.validComposites+' de 23 intervalos aptos');
    b.innerHTML='<b>'+row.year+'</b><span class="rain-bar"><i style="width:'+100*row.rain.value/max+'%"></i><b>'+value+'</b></span><span class="intervals" aria-hidden="true"></span><b>'+row.vegetation.validComposites+'/23</b>';
    for(const slot of row.observations){
      const dot=document.createElement('i');
      dot.title=slot.date+' · '+(slot.accepted?'Apto':slot.reasons.join(', '));
      if(!slot.accepted){dot.className='drop';dot.textContent='×';}
      b.querySelector('.intervals').append(dot);
    }
    b.onclick=()=>selectYear(row.year);$('years').append(b);
  }
  selectYear(year);
  $('excluded-title').textContent=report.excluded.length+' intervalos excluidos';
  $('explain').textContent='De '+fmt(d.dailyExpected)+' días UTC, '+fmt(d.dailyValid)+' tienen una estimación de IMERG válida, incluidos los días con cero lluvia. MODIS representa '+fmt(q.representedDays)+' días nominales después del filtro.';
  $('policy').textContent=(quality==='strict'?'El filtro estricto exige buena fiabilidad del píxel y del índice.':'El filtro ampliado admite calidad marginal para explorar la sensibilidad del resultado.')+' El piloto analiza un píxel de 250 m nominales. Para el rectángulo de 112,06 km², el análisis estricto requiere al menos 95 % de superficie válida y acepta 210 de 253 intervalos.';
  $('reasons').replaceChildren();
  for(const row of report.excluded){
    const tr=document.createElement('tr');
    for(const text of [row.date,row.reasons.map(s=>translations[s]||s).join(' · ')]){
      const td=document.createElement('td');td.textContent=text;tr.append(td);
    }
    $('reasons').append(tr);
  }
  $('loading').hidden=true;$('audit').hidden=false;$('exclusions').hidden=false;
}
function footprint(id){
  const a=areas.find(r=>r.id===id);
  document.querySelectorAll('[data-area]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.area===id)));
  const canvas=$('mask'),ctx=canvas.getContext('2d');
  canvas.width=a.grid.ncols;canvas.height=a.grid.nrows;
  for(let i=0;i<a.mask.length;i++){
    if(a.mask[i]==='.')continue;
    ctx.fillStyle=a.mask[i]==='1'?'#a8e9b9':'#b27c48';ctx.fillRect(i%canvas.width,Math.floor(i/canvas.width),1,1);
  }
  const label=(id==='grande'?'Chaco amplio':'Brasilia')+' · '+fmt(a.accepted)+' fechas aptas';
  $('map-label').textContent=label;
  $('extent').textContent=fmt(a.fixedCells)+' de '+fmt(a.cells)+' píxeles conservados · '+fmt(a.fixedArea,2)+' km² de '+fmt(a.total,2)+' km².';
  canvas.setAttribute('aria-label',label+'. '+$('extent').textContent);
  const slope=a.paired.length?'En los '+a.paired.length+' años comparables ('+a.paired.map(r=>r.year).join(', ')+'), la pendiente de Sen pasa de '+fmt(a.variableSlope,5)+' a '+fmt(a.fixedSlope,5)+' de NDVI por año al fijar los píxeles.':'Ningún año alcanzó los criterios temporales. La pendiente no se puede estimar.';
  $('fixed-result').textContent='Al exigir las 253 fechas, no queda ningún píxel común. Con las '+a.accepted+' fechas aptas, se pierde '+percent(1-a.fixedArea/a.total)+' de la superficie. '+slope+' La evidencia es insuficiente para una prueba de significación.';
}
$('download').onclick=()=>{
  const url=URL.createObjectURL(new Blob([auditCSV(report)],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='TerraMind-NDVI-'+report.quality+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
};
Promise.all([fetchJSON('/data/pilot.json'),fetchJSON('/data/precipitation.json')]).then(values=>{
  [modis,rain]=values;render('strict');
  for(const b of document.querySelectorAll('[data-quality]'))b.onclick=()=>render(b.dataset.quality);
}).catch(()=>{$('loading').textContent='No pudimos recalcular el piloto. Recargá para volver a intentar.';});
fetchJSON('/footprints.json').then(data=>{
  areas=data;footprint('grande');
  for(const b of document.querySelectorAll('[data-area]'))b.onclick=()=>footprint(b.dataset.area);
}).catch(()=>{$('espacio').textContent='No se pudo abrir la comparación espacial.';});
