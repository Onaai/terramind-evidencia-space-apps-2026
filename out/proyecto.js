import {cases,archiveFor} from './modis-snapshot.js';
import {areaKm2} from './global-area.js';
import {study,cellColor,moveCell} from './case-study.js';
const $=id=>document.getElementById(id);
const date=iso=>new Date(iso+'T00:00:00Z').toLocaleDateString('es-AR',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
const fmt=(n,d=3)=>Number.isFinite(n)?n.toFixed(d).replace('.',',').replace('-','−'):'—';
const delta=n=>Number.isFinite(n)?(n>0?'+':'')+fmt(n):'Sin comparación';
const launch=new URL($('open-case').href);
const params=new URLSearchParams(location.search);
const active=cases.find(c=>c.id===params.get('zona'))||cases[0];
$('region').textContent=active.label;
$('area').textContent=fmt(areaKm2(active.bounds),2)+' km²';
$('data-file').href='/'+active.file;
document.querySelectorAll('.cases a').forEach(a=>{
  if(new URL(a.href).searchParams.get('zona')===active.id)a.setAttribute('aria-current','page');
});
let snapshot,result,cells,selected;
function select(i,focus=false){
  if(!cells[i])return;
  if(cells[selected]){cells[selected].tabIndex=-1;cells[selected].setAttribute('aria-pressed','false');}
  selected=i;
  cells[i].tabIndex=0;cells[i].setAttribute('aria-pressed','true');
  if(focus)cells[i].focus();
  const r=result.series[i];
  const reason=!r.accepted?'Cobertura insuficiente':r.anomaly===null?'Falta referencia':r===result.min?'Mayor descenso estacional':'Diferencia estacional';
  $('detail').replaceChildren();
  for(const [tag,txt] of [['small',reason],['h3',date(r.date)],['strong',Number.isFinite(r.anomaly)?delta(r.anomaly):'—']]){
    const el=document.createElement(tag);el.textContent=txt;$('detail').append(el);
  }
  $('detail').className=r.anomaly<0?'negative':'';
  const list=document.createElement('dl');
  for(const [k,v] of [[result.variable.toUpperCase(),fmt(r.value)],['Media 2015–2020',fmt(r.referenceValue)],['Cobertura',fmt(100*r.coverage,1)+' %']]){
    const term=document.createElement('dt'),value=document.createElement('dd');
    term.textContent=k;value.textContent=v;list.append(term,value);
  }
  $('detail').append(list);
  $('prev').disabled=!i;$('next').disabled=i===cells.length-1;
  $('receipt').href=snapshot.receipts[i].url;
  launch.searchParams.set('indicador',result.variable);
  launch.searchParams.set('vista','anomaly');
  launch.searchParams.set('fecha',r.date);
  $('open-case').href=launch.href;
  history.replaceState(null,'','?zona='+active.id+'&indice='+result.variable+'&fecha='+r.date+location.hash);
}
function render(variable,chosen){
  result=study(snapshot,variable);
  document.querySelectorAll('[data-index]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.index===variable)));
  const grid=$('grid');grid.replaceChildren();cells=[];selected=undefined;
  result.series.forEach((r,i)=>{
    if(!r.slot){const y=document.createElement('span');y.textContent=r.year;grid.append(y);}
    const b=document.createElement('button');b.tabIndex=-1;
    b.setAttribute('aria-pressed','false');
    b.setAttribute('aria-label',date(r.date)+' · '+delta(r.anomaly));
    b.title=b.getAttribute('aria-label');
    const color=cellColor(r.anomaly);
    if(color)b.style.backgroundColor=color;else b.className='missing';
    b.onclick=()=>select(i);
    b.onkeydown=e=>{
      if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();select(moveCell(i,e.key,cells.length),true);
    };
    grid.append(b);cells.push(b);
  });
  const m=result.min;
  $('contrast').textContent=active.id==='brasilia'?'En Brasilia, el mínimo de NDVI empezó el 10 de junio de 2022 y el de EVI el 25 de mayo. La elección del índice cambia qué período queda primero entre los 111 comparables.':'En el Chaco, ambas superficies tuvieron su menor anomalía NDVI el 3 de diciembre de 2022. El núcleo marcó −0,206 y la zona amplia −0,178. Las áreas se superponen, por lo que no son dos observaciones independientes.';
  $('finding').textContent='El mayor descenso respecto de la referencia se registró en el período iniciado el '+date(m.date)+'. El '+variable.toUpperCase()+' fue de '+fmt(m.value)+' frente a una media estacional de '+fmt(m.referenceValue)+' ('+delta(m.anomaly)+'). Es la menor de las '+result.comparable+' anomalías calculables de esta zona.';
  $('quality').textContent='De '+cells.length+' fechas, '+result.quality.accepted+' alcanzan el umbral del 95 % de superficie válida. De ellas, '+result.comparable+' tienen además una referencia estacional suficiente. Las demás quedan sin comparación.';
  const wanted=result.series.find(r=>r.date===chosen);
  select(result.series.indexOf(wanted||m));
  $('loading').hidden=true;$('visual').hidden=false;
}
async function init(){
  const response=await fetch('/'+active.file);
  if(!response.ok)throw Error('Archivo no disponible');
  snapshot=await response.json();
  if(archiveFor(snapshot.site.area)!==active)throw Error('Límites incorrectos');
  const {lat,lon,area}=snapshot.site;
  launch.search=new URLSearchParams({lat,lon,...area,caso:active.id});
  const earlier=snapshot.receipts.filter(r=>r.granules?.some(g=>g.revision));
  $('provenance').textContent='Archivo del '+date(snapshot.verifiedAt.slice(0,10))+', centro '+lat+'°, '+lon+'°.'+(earlier.length?' El '+date(snapshot.rows[snapshot.receipts.indexOf(earlier[0])].date)+' se usó una edición anterior del mismo compuesto Terra 6.1. Ambos identificadores constan en el archivo.':'');
  render(params.get('indice')==='evi'?'evi':'ndvi',params.get('fecha'));
  document.querySelectorAll('[data-index]').forEach(el=>el.onclick=()=>render(el.dataset.index,result.series[selected].date));
  $('prev').onclick=()=>select(selected-1);$('next').onclick=()=>select(selected+1);
  $('lowest').onclick=()=>select(result.series.indexOf(result.min));
}
init().catch(()=>{$('loading').textContent='No pudimos verificar el archivo. Recargá la página para reintentar.';});
