import {requestPlan,describePlan} from './request-plan.js';
import {tasksFor,runTasks,combineTiles} from './modis-jobs.js';
import {readBlock,writeBlock,storageAvailable} from './local-cache.js';
import {progress,coverageStrip,saveSelection} from './global-experience.js';
import {areaKm2,climateCells,aggregateClimate,vegetationWindow,aggregateVegetation,areaVegetationAnalysis} from './global-area.js';
import {archiveFor,validateSnapshot,validCog} from './modis-snapshot.js';
import {setupMapControls,restoreBounds,clearArea,selectedArea} from './global-map-controls.js';
import {PRESETS,coordinates,parseClimate,parseVegetation,climateAnalysis,vegetationAnalysis} from './global-data.js';
import {renderChart,escapeHtml as esc,formatNumber as fmt,formatP} from './evidence-charts.js';
const $=id=>document.getElementById(id);
let site=null,climate=null,vegetation=null,receipts=[],result=null,chart=null,mode='series',controller=null,generation=0,map,marker;
let selectedName='Gran Chaco · Argentina';
const cache=new Map(),requestCache=new Map();
let lastJob=null,focusDate=null;
const label={temp:'Temperatura',precip:'Precipitación',ndvi:'NDVI',evi:'EVI'};
const climateVariable=()=>['temp','precip'].includes($('indicator').value);
function status(message,error=false,target='status'){$(target).textContent=message;$(target).classList.toggle('error',error);}
function updatePlan(){
  $('rural').hidden=true;
  try{
    const point=coordinates($('latitude').value,$('longitude').value);
    const lat=selectedArea?(selectedArea.north+selectedArea.south)/2:point.lat;
    const lon=selectedArea?(selectedArea.east+selectedArea.west)/2:point.lon;
    if(lat>=-56&&lat<=-21&&lon>=-74&&lon<=-53){
      $('rural').href='/tierras#lat='+lat+'&lon='+lon;
      $('rural').hidden=false;
    }
    $('plan').textContent=describePlan(requestPlan({...point,area:selectedArea},$('before').value));
    $('plan').classList.remove('error');$('load').disabled=$('load').classList.contains('working');
    return true;
  }catch(error){
    $('plan').textContent=error.message;$('plan').classList.add('error');$('load').disabled=true;return false;
  }
}
$('before').addEventListener('change',updatePlan);
function busy(value){$('load').disabled=value||$('plan').classList.contains('error');$('cancel').hidden=!value;$('load').classList.toggle('working',value);$('load').setAttribute('aria-busy',String(value));}
function invalidate(){generation++;controller?.abort();controller=null;busy(false);site=null;result=null;climate=null;vegetation=null;receipts=[];lastJob=null;$('job-progress').hidden=true;$('results').hidden=true;$('analysis').hidden=true;}
function choose(lat,lon,name='Coordenadas personalizadas',keepArea=false){
  if(!keepArea)clearArea();selectedName=name;
  invalidate();const point=coordinates(lat,lon);$('latitude').value=point.lat;$('longitude').value=point.lon;
  $('selection').textContent=`${name} · ${point.lat}, ${point.lon}`;
  if(marker)marker.setLatLng([point.lat,point.lon]);updatePlan();
  $('load').textContent=selectedArea?'Analizar zona seleccionada':'Consultar punto seleccionado';
  status(selectedArea?'Zona elegida. La consulta calculará un promedio de sus celdas, ponderado por superficie.':'Ubicación elegida. Consultá NASA para cargar la evidencia de este punto.');
}
PRESETS.forEach((p,i)=>{const o=document.createElement('option');o.value=i;o.textContent=p.name;$('preset').append(o);});$('preset').value='0';
for(let y=2015;y<=2025;y++)for(const id of ['start','end']){const o=document.createElement('option');o.value=y;o.textContent=y;$(id).append(o);}$('end').value='2025';
$('preset').addEventListener('change',()=>{const p=PRESETS[$('preset').value];if(p){choose(p.lat,p.lon,p.name);map?.setView([p.lat,p.lon],4);}});
for(const id of ['latitude','longitude'])$(id).addEventListener('input',()=>{invalidate();clearArea();updatePlan();selectedName='Punto personalizado';$('preset').value='';$('selection').textContent='Coordenadas modificadas · consulta pendiente';status('Consultá de nuevo para analizar las coordenadas ingresadas.');});
async function get(kind,params,signal){
  const url='/api/earth?'+new URLSearchParams({kind,lat:site.lat,lon:site.lon,...params});
  if(requestCache.has(url))return requestCache.get(url);
  let lastError;
  for(let attempt=0;attempt<2;attempt++){
    try{
      const response=await fetch(url,{signal});
      const body=await response.json();if(!response.ok)throw new Error(body.error||'La fuente no respondió.');
      if(!body.payload||typeof body.raw!=='string'||!body.url.startsWith('https://'))throw new Error('Respuesta de procedencia inválida.');
      const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.raw));
      const receipt={...body,kind,sha256:[...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('')};
      if(signal.aborted)throw new Error('Consulta cancelada.');
      requestCache.set(url,receipt);if(requestCache.size>32)requestCache.delete(requestCache.keys().next().value);
      return receipt;
    }catch(error){if(signal.aborted)throw error;lastError=error;}
  }
  throw lastError;

}
async function loadSource(){
  if(!site)return;
  const kind=climateVariable()?'climate':'vegetation';
  if(kind==='climate'?climate:vegetation){render();return;}
  const key=JSON.stringify([site.lat,site.lon,site.area,kind]);
  if(cache.has(key)){const saved=cache.get(key);if(kind==='climate')climate=saved.rows;else{vegetation=saved.rows;lastJob=saved.job;site.modisJob=lastJob;}receipts.push(...saved.receipts);render();return;}
  controller?.abort();const token=++generation;controller=new AbortController();const signal=controller.signal;
  $('analysis').hidden=true;result=null;busy(true);$('export').disabled=true;
  $('job-progress').hidden=true;
  status(kind==='climate'?'Consultando once años de clima NASA POWER…':'Consultando disponibilidad MODIS. Puede demorar unos minutos…',false,'source-status');
  try{
    let rows,used=[];
    if(kind==='climate'){
      if(site.area){
        const cells=climateCells(site.area),payloads=[];
        for(let i=0;i<cells.length;i+=2){
          status(`Clima zonal · celda ${i+1} de ${cells.length}. Se consulta toda la grilla que intersecta el rectángulo…`,false,'source-status');
          const blocks=await Promise.all(cells.slice(i,i+2).map(c=>get(kind,{lat:c.lat,lon:c.lon},signal)));if(token!==generation)return;
          for(const response of blocks){payloads.push(response.payload);used.push(response);}
        }
        rows=aggregateClimate(cells,payloads,site.area);site.climateCells=cells;
      }else{const response=await get(kind,{},signal);if(token!==generation)return;rows=parseClimate(response.payload,site);used=[response];}
      if(!rows.some(r=>r.temp!==null||r.precip!==null))throw new Error('NASA no entregó valores climáticos válidos en esta ubicación.');
      climate=rows;
    }else{
      const plan=tasksFor(site,'cog');site.modisTiles=plan.tiles.map(t=>({id:t.id,area:t.area,window:t.window}));
      let archive;
      if(archiveFor(site.area)){
        status('Abriendo el histórico MODIS verificado…',false,'source-status');
        const response=await fetch('./'+archiveFor(site.area).file,{signal});
        if(token!==generation)return;
        if(!response.ok)throw new Error('No se pudo abrir el histórico guardado.');
        archive=validateSnapshot(await response.json(),site.area);
        if(token!==generation)return;
      }
      const persistent=!archive&&await storageAvailable();
      if(token!==generation)return;
      status(`Histórico 2015–2025 · ${plan.tiles.length} ${plan.tiles.length===1?'bloque espacial':'bloques espaciales'} · 253 fechas. ${persistent?'El avance queda guardado en este navegador.':'El navegador no permite guardar el avance entre sesiones.'}`,false,'source-status');
      const outcome=archive?{results:archive.rows.map((row,i)=>({row,receipt:archive.receipts[i]})),failed:[],reused:archive.rows.length}:await runTasks(plan.tasks,{signal,read:readBlock,write:writeBlock,stopAfterFailures:2,
        fetchTask:async(task,taskSignal)=>{
          const params=new URLSearchParams({date:task.date,...(task.tile.area||{lat:site.lat,lon:site.lon})});
          const response=await fetch('/api/modis?'+params,{signal:AbortSignal.any([taskSignal,AbortSignal.timeout(55000)])});
          let body;try{body=await response.json();}catch{throw new Error('Respuesta temporal inválida; se reintentará el bloque.');}
          if(!response.ok){const e=new Error(body.error||'La fuente no respondió.');e.retryable=body.retryable;throw e;}
          const expected=new Date(Date.UTC(+task.date.slice(1,5),0,+task.date.slice(5))).toISOString().slice(0,10);
          if(body.schema!=='modis-zonal-v5'||!validCog(body.receipt,task.date)||body.row?.date!==expected||!/^https:\/\/(?:cmr\.earthdata\.nasa\.gov|planetarycomputer\.microsoft\.com)\//.test(body.receipt?.url||'')||!/^[a-f0-9]{64}$/.test(body.receipt?.sha256||''))throw new Error('El bloque no coincide con la solicitud o su procedencia.');
          return body;
        },onProgress:p=>{if(token===generation)progress(p);}
      });if(token!==generation)return;
      rows=[];used=outcome.results.filter(Boolean).map(r=>r.receipt);
      for(let i=0;i<253;i++){
        const group=outcome.results.slice(i*plan.tiles.length,(i+1)*plan.tiles.length);
        if(group.every(Boolean))rows.push(site.area?combineTiles(group.map(r=>r.row),site.area):group[0].row);
      }
      lastJob={archivedAt:archive?.verifiedAt,expectedDates:253,completeDates:rows.length,failed:outcome.failed,totalBlocks:plan.tasks.length,reused:outcome.reused};site.modisJob=lastJob;
      if(!rows.length)throw new Error('No hay una fecha completa para esta zona. '+(outcome.failed[0]?.error||'La fuente no está disponible.')+' Se conserva el avance. Podés volver a intentarlo o abrir el histórico del Chaco.');
      vegetation=rows;
    }
    if(token!==generation)return;
    receipts.push(...used);cache.set(key,{rows,receipts:used,job:kind==='vegetation'?lastJob:null});if(cache.size>10)cache.delete(cache.keys().next().value);
    status('Datos de NASA para la ubicación indicada. El modo Pro incluye los comprobantes de origen.');render();
  }catch(error){
    if(token!==generation)return;
    status(signal.aborted?'Trabajo pausado. Los bloques MODIS recibidos quedan guardados; podés retomar esta zona.':error.message,true,'source-status');
    const retry=document.createElement('button');retry.type='button';retry.textContent='Reintentar esta fuente';retry.style.marginLeft='14px';retry.addEventListener('click',loadSource);$('source-status').append(retry);
    if(kind==='vegetation'&&!archiveFor(site.area)){
      const link=document.createElement('a');link.href='/proyecto';link.textContent='Ver los casos archivados ↗';
      link.style.marginLeft='12px';link.style.color='inherit';$('source-status').append(link);
    }
  }finally{if(token===generation){busy(false);$('export').disabled=!receipts.length;}}
}
$('location-form').addEventListener('submit',event=>{
  event.preventDefault();if(!updatePlan())return;$('indicator').value=$('before').value;let point;try{point=coordinates($('latitude').value,$('longitude').value);}catch(e){status(e.message,true);return;}
  invalidate();site={...point,name:PRESETS[$('preset').value]?.name||selectedName,area:selectedArea?structuredClone(selectedArea):null};
  $('place-title').textContent=site.area?'Zona seleccionada':site.name;$('place-detail').textContent=site.area?`${fmt(areaKm2(site.area),2)} km² · promedio ponderado por superficie · 2015–2025`:`${site.lat}°, ${site.lon}° · Consulta puntual · 2015–2025`;
  $('results').hidden=false;marker?.setLatLng([site.lat,site.lon]);
  const query=new URLSearchParams({lat:site.lat,lon:site.lon});if(site.area)for(const k of ['south','north','west','east'])query.set(k,site.area[k]);history.replaceState(null,'',`?${query}#explorer`);saveSelection(query);
  if(archiveFor(site.area)&&!climateVariable()){query.set('caso',archiveFor(site.area).id);history.replaceState(null,'','?'+query+'#results');}
  loadSource();
});
$('cancel').addEventListener('click',()=>controller?.abort());
$('indicator').addEventListener('change',()=>{$('before').value=$('indicator').value;updatePlan();controller?.abort();generation++;busy(false);$('analysis').hidden=true;result=null;loadSource();});
for(const id of ['start','end','quality'])$(id).addEventListener('change',render);
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.mode;document.querySelectorAll('[data-mode]').forEach(x=>{const selected=x===b;x.classList.toggle('active',selected);x.setAttribute('aria-pressed',String(selected));});render();}));
function render(){
  $('shared').textContent='';
  if(!site)return;const variable=$('indicator').value,isClimate=climateVariable(),start=Number($('start').value),end=Number($('end').value);
  $('quality-label').hidden=isClimate;
  if(start>end){$('analysis').hidden=true;result=null;status('El año inicial debe ser menor o igual al final.',true,'source-status');return;}
  if(!(isClimate?climate:vegetation))return;
  result=isClimate?climateAnalysis(climate,variable,start,end):(site.area?areaVegetationAnalysis:vegetationAnalysis)(vegetation,variable,start,end,$('quality').value);
  $('analysis').hidden=false;$('export').disabled=false;
  const unit=variable==='temp'?'°C':variable==='precip'?'mm':'índice';
  const legacy=archiveFor(site.area)?.id==='chaco';
  const source=isClimate?'NASA POWER · MERRA‑2 · reanálisis mensual':legacy?'NASA / ORNL DAAC · MOD13Q1 · archivo':'NASA Terra · MOD13Q1.061 · 16 días';
  status(isClimate?'Datos reales de reanálisis MERRA‑2. No son mediciones locales ni GPM IMERG. La disponibilidad mensual no equivale a calidad observacional.':`${result.quality.accepted} de ${result.quality.total} compuestos aceptados por QA (${$('quality').value==='strict'?'estricto':'ampliado'}). Identificación del producto por gránulo en NASA CMR.`,false,'source-status');
  const trend=result.trend;if(site.area)trend.warning='Inferencia exploratoria del promedio zonal; no demuestra causalidad.';
  if(site.area)status(isClimate?`Promedio zonal de ${climate[0].cells} celdas MERRA‑2, ponderadas por su intersección con ${fmt(areaKm2(site.area),2)} km². Cada mes exige 100% de cobertura. Lluvia en mm medios del área, no suma de celdas.`:`Promedio zonal MODIS de ${vegetation[0]?.cells??0} intersecciones píxel/bloque. QA por píxel; cada fecha exige ≥95% del área válida. Los píxeles excluidos no se rellenan. ${result.quality.accepted}/${result.quality.total} fechas aptas.`,false,'source-status');
  if(!isClimate&&lastJob){
    const note=document.createElement('p');note.textContent=(lastJob.archivedAt?'Archivo NASA · '+archiveFor(site.area).label+' · descargado el '+new Date(lastJob.archivedAt).toLocaleDateString('es-AR',{timeZone:'UTC'})+'. ':'')+`Histórico: ${lastJob.completeDates}/253 fechas completas · ${lastJob.totalBlocks} bloques de descarga. Los bloques espaciales pueden compartir píxeles de borde, pero sus pesos no se superponen.`;$('source-status').append(note);
    const earlier=receipts.filter(r=>r.granules?.some(g=>g.revision));
    if(earlier.length)note.append(' '+earlier.length+' fecha(s) con procesamiento anterior de Terra 6.1. Identificadores de ambas ediciones en Pro.');
    if(lastJob.failed.length){const retry=document.createElement('button');retry.textContent=`Completar ${lastJob.failed.length} bloques pendientes`;retry.onclick=()=>{vegetation=null;cache.delete(JSON.stringify([site.lat,site.lon,site.area,'vegetation']));loadSource();};$('source-status').append(retry);$('source-status').classList.add('error');}
  }
  coverageStrip(result,!!site.area,variable);
  const significance=trend.eligible?(trend.significant?'Señal exploratoria':'Sin evidencia concluyente'):'Evidencia insuficiente';
  const items=[['Qué medimos',label[variable],isClimate?'Serie mensual 2015–2025; elegí el período que querés revisar.':'Verdor de la vegetación. No diagnostica pérdida de bosque.'],['Dónde',site.area?`${fmt(areaKm2(site.area),2)} km²`:`${site.lat}°, ${site.lon}°`,site.area?`Toda la zona delimitada · ${isClimate?climate[0].cells:vegetation[0]?.cells??0} ${isClimate?'celdas':'intersecciones píxel/bloque'}. Promedio de superficie válida.`:isClimate?'Una celda de grilla 0,5° × 0,625° nominales.':'Una celda MODIS de 250 m nominales.'],['Cuánto',Number.isFinite(trend.slope)?`${fmt(trend.slope,isClimate?3:6)} ${unit}/año`:'No estimable','Pendiente de Sen sobre resúmenes anuales aptos.'],['¿Es significativo?',significance,trend.eligible?`p = ${formatP(trend.pValue)} · ${trend.n} años aptos. Exploratorio, sin ajuste por múltiples consultas.`:trend.reason]];
  $('findings').innerHTML=items.map(([title,value,note])=>`<article class="finding"><span>${esc(title)}</span><strong>${esc(value)}</strong><p>${esc(note)}</p></article>`).join('');
  document.querySelector('.chart-key').innerHTML=mode==='annual'?'<span>━━ Resumen anual apto</span><span>┄ Pendiente de Sen</span><span>× Año no apto</span>':mode==='anomaly'?'<span>Verde: sobre la referencia</span><span>Ámbar: bajo la referencia</span><span>× Ausente o excluido</span>':'<span>━━ Valores aceptados</span><span>┄ Referencia 2015–2020</span><span>× Ausente o excluido</span>';
  $('chart-source').textContent=source;$('global-chart-heading').textContent=`${label[variable]} · ${site.area?'promedio zonal · ':''}${start}–${end}`;
  chart=renderChart($('chart'),result,mode,{description:`${source}. ${site.area?'Promedio ponderado de toda la zona seleccionada':'Consulta puntual en '+site.lat+', '+site.lon}. ${start}–${end}. Huecos conservados.`,onFocus:(row,i)=>{$('cursor').value=String(i);$('readout').textContent=`${row.date} · ${fmt(row.displayValue,variable==='precip'?1:3)} ${unit}${row.accepted?'':' · Ausente o excluido'}${mode==='anomaly'?' de anomalía':''}${site.area&&mode!=='annual'?' · cobertura espacial '+fmt(100*(row.coverage??row[variable+'Coverage']??0),1)+'%':''}`;}});
  $('cursor').max=Math.max(0,chart.rows.length-1);const selected=Math.max(0,chart.rows.findIndex(r=>r.date===focusDate));chart.focus(selected);focusDate=null;
  const sourceReceipts=receipts.filter(r=>r.kind===(isClimate?'climate':'vegetation'));
  $('professional').innerHTML=`<p><b>${esc(source)}</b><br>${esc(trend.reason)}</p><p>${isClimate?'Años aptos: doce meses válidos. Temperatura anual ponderada por días. Lluvia mensual derivada del promedio diario, anual sumada. POWER no entrega QA por observación en esta consulta.':'Filtro QA MODIS antes del análisis; años con ≥80% de cobertura nominal y presencia en los cuatro trimestres estacionales. El filtro ampliado es una prueba de sensibilidad.'} No se atribuyen causas. No se combinan celdas de diferente resolución. Lite y Pro usan el mismo cálculo y los mismos criterios de calidad.</p><p>Recuperado: ${esc(sourceReceipts[0]?.retrievedAt||'Sin fecha')} · ${sourceReceipts.length} comprobantes de origen. Hash SHA‑256 incluido en el expediente. Para MODIS se conserva el resumen y la referencia del producto; los archivos crudos se procesan en el servidor y no se incluyen en el JSON.</p><p>Fuente informada en la respuesta: ${esc(isClimate?JSON.stringify(sourceReceipts[0]?.payload?.header?.sources||[]):legacy?'MOD13Q1 · archivo ORNL':'MOD13Q1.061 · NASA CMR · '+[...new Set(sourceReceipts.flatMap(r=>r.granules?.map(g=>g.provider)||[]))].join(' / '))}</p><p><a href="${esc(sourceReceipts[0]?.url||'#')}" target="_blank" rel="noopener">Ver la primera consulta en NASA</a></p>`;
  for(const g of sourceReceipts.flatMap(r=>r.granules||[]).filter(g=>g.revision)){
    const msg=document.createElement('p');
    msg.textContent='Edición disponible: '+g.id+' · en CMR: '+g.revision.current+'. Misma fecha, tesela y colección. No se asume equivalencia de valores.';
    $('professional').append(msg);
  }
  if(site.area)$('professional').insertAdjacentHTML('afterbegin',`<p><b>Agregación zonal real · ${fmt(areaKm2(site.area),2)} km²</b><br>Límites: ${esc(JSON.stringify(site.area))}. Pesos de intersección por superficie. ${isClimate?'Grilla MERRA‑2 completa; si falta una celda, ese mes queda ausente. Una zona menor que una celda no aporta más detalle.':'Recorte en proyección sinusoidal MODIS; integración numérica de bordes. Umbral espacial 95%; no es cobertura de días observados. Una huella válida cambiante puede introducir sesgo: se suspende el p-valor en ese caso.'}</p>`);
  $('rows').innerHTML=result.series.map(r=>`<tr><td>${r.date}</td><td>${esc(fmt(r.value,3))}</td><td>${r.accepted?'Aceptado':esc(r.reason||'Ausente o excluido')}</td><td>${esc(fmt(r.anomaly,3))}</td><td>${site.area?fmt(100*(r.coverage??r[variable+'Coverage']??0),1)+'%':'—'}</td></tr>`).join('');
}
$('share').addEventListener('click',async()=>{
  if(!site||!result)return;
  const q=new URLSearchParams({lat:site.lat,lon:site.lon,indicador:$('indicator').value,desde:$('start').value,hasta:$('end').value,vista:mode,calidad:$('quality').value,detalle:document.documentElement.dataset.experience,fecha:chart.rows[$('cursor').value].date});
  if(site.area)for(const k of ['south','north','west','east'])q.set(k,site.area[k]);
  const archive=archiveFor(site.area)&&!climateVariable();
  if(archive)q.set('caso',archiveFor(site.area).id);
  const url=location.origin+'/?'+q+(archive?'#results':'#explorer');
  try{
    await navigator.clipboard.writeText(url);
    $('shared').textContent=archive?'Enlace al histórico y sus filtros copiado.':'Enlace a la selección y sus filtros copiado. La otra persona deberá iniciar la consulta.';
  }catch{
    const field=document.createElement('input');field.value=url;field.readOnly=true;field.setAttribute('aria-label','Enlace para copiar');
    $('shared').textContent='Copiá este enlace ';$('shared').append(field);field.select();
  }
});
$('cursor').addEventListener('input',()=>chart?.focus($('cursor').value));
function download(name,content,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
$('export').addEventListener('click',()=>{if(!site||!receipts.length)return;download(`terramind-${site.lat}-${site.lon}.json`,JSON.stringify({schemaVersion:2,kind:site.area?'NASA-real-data-area-weighted-query':'NASA-real-data-point-query',site,exportedAt:new Date().toISOString(),analysis:result,limitations:[site.area?'Area-weighted grid values; spatial QA thresholds and source resolution apply':'Point query, not regional aggregation','Climate: MERRA-2, not IMERG',archiveFor(site.area)?.id==='chaco'?'Legacy ORNL collection not individually verified':'See granule metadata in receipts','No causal attribution; no operational predictions'],receipts},null,2),'application/json');});
$('csv').addEventListener('click',()=>{if(!result)return;const rows=['latitude,longitude,variable,date,value,accepted,anomaly,scope,area_km2,south,north,west,east,spatial_coverage',...result.series.map(r=>[site.lat,site.lon,result.variable,r.date,r.value??'',r.accepted,r.anomaly??'',site.area?'area':'point',site.area?areaKm2(site.area):'',site.area?.south??'',site.area?.north??'',site.area?.west??'',site.area?.east??'',site.area?(r.coverage??r[result.variable+'Coverage']??0):''].join(','))];download(`terramind-${site.lat}-${site.lon}-${result.variable}.csv`,rows.join('\n'),'text/csv');});
async function loadMap(){
  try{
    await Promise.all([new Promise((resolve,reject)=>{const css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';css.integrity='sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=';css.crossOrigin='anonymous';css.onload=resolve;css.onerror=reject;document.head.append(css);}),new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';script.integrity='sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';script.crossOrigin='anonymous';script.onload=resolve;script.onerror=reject;document.head.append(script);})]);
    const L=window.L;map=L.map('world-map',{scrollWheelZoom:false,worldCopyJump:true,minZoom:1,maxZoom:19}).setView([12,5],2);
    const tiles=L.tileLayer('https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg',{maxZoom:19,maxNativeZoom:8,attribution:'Imagery © NASA GIBS / Blue Marble'}).addTo(map);
    const streets=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'});
    $('map-layer').onchange=()=>{if($('map-layer').value==='streets'){map.removeLayer(tiles);streets.addTo(map);document.querySelector('.map-note').textContent='OpenStreetMap: calles y lugares para orientarte. El detalle del mapa no aumenta la resolución de los datos NASA.';}else{map.removeLayer(streets);tiles.addTo(map);document.querySelector('.map-note').textContent='NASA Blue Marble: imagen histórica de contexto. Ampliar la imagen no agrega detalle ni muestra cambios actuales.';}};
    let errors=0;tiles.on('tileerror',()=>{if(++errors===3)document.querySelector('.map-note').textContent='El fondo NASA no está disponible. Podés seguir consultando por coordenadas; no se muestran imágenes sustitutas.';});
    marker=L.marker([Number($('latitude').value),Number($('longitude').value)],{icon:L.divIcon({className:'global-marker',iconSize:[16,16],iconAnchor:[8,8]}),keyboard:false}).addTo(map);
    if($('preset').value!=='0')map.setView([Number($('latitude').value),Number($('longitude').value)],4);
    setupMapControls(L,map,choose);
  }catch{$('world-map').innerHTML='<p class="map-failure">No se pudo cargar el mapa. Usá las coordenadas o los lugares de ejemplo para consultar NASA.</p>';}
}
updatePlan();
const initial=new URLSearchParams(location.search);
if(initial.has('lat')&&initial.has('lon'))try{choose(initial.get('lat'),initial.get('lon'));$('preset').value='';}catch(e){status(e.message,true);}
loadMap().then(()=>{
  if(site)return;
  try{
    if(!selectedArea){
      const area=restoreBounds(initial);
      if(area){choose(area.center.lat,area.center.lon,'Zona seleccionada',true);$('preset').value='';}
    }
    const archive=archiveFor(selectedArea)?.id===initial.get('caso');
    const variable=initial.get('indicador');
    if(archive||initial.has('lat')&&initial.has('lon')&&initial.has('indicador')){
      $('indicator').value=(archive?['ndvi','evi']:['ndvi','evi','precip','temp']).includes(variable)?variable:archive?'ndvi':'temp';
      for(const [key,id] of [['desde','start'],['hasta','end']]){
        const year=initial.get(key);
        if([...$(id).options].some(o=>o.value===year))$(id).value=year;
      }
      if($('start').value>$('end').value){$('start').value='2015';$('end').value='2025';}
      const pro=initial.get('detalle')==='pro';
      if(pro||initial.get('detalle')==='lite')document.querySelector(pro?'[data-experience-choice="pro"]':'[data-experience-choice="lite"]').click();
      $('quality').value=pro&&initial.get('calidad')==='relaxed'?'relaxed':'strict';
      const view=initial.get('vista');
      if(['series','anomaly','annual'].includes(view))document.querySelector('[data-mode="'+view+'"]').click();
      focusDate=initial.get('fecha');
    }
    $('before').value=$('indicator').value;updatePlan();
    if(archive){
      $('location-form').requestSubmit();
      $('results').scrollIntoView({block:'start'});
    }
  }catch(e){status(e.message,true);}
});
