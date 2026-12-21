import {simpleRing,bbox,box,analyze,peers,area} from './geo.js';
import {initPortfolio} from './portfolio-access.js';
const $=id=>document.getElementById(id);
const n=(v,d=0)=>v.toLocaleString('es-AR',{maximumFractionDigits:d,minimumFractionDigits:d});
const esc=s=>String(s??'—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const price=o=>o.usd/o.ha;
const cached=new Set([148222,148016,147921,148226]);
const map=L.map('map',{scrollWheelZoom:false,preferCanvas:true}).setView([-32,-64],7);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
const pins=L.layerGroup(),soils=L.layerGroup().addTo(map),water=L.layerGroup().addTo(map),outline=L.layerGroup().addTo(map),draft=L.layerGroup().addTo(map);
let matches=[],offers=[],current=null,shape=null,request=0,limit=15,mode='',points=[],favorites=[],only=false,controller;
try{favorites=JSON.parse(localStorage.getItem('tm-fields')||'[]').filter(Number.isInteger).slice(0,30);}catch{}
const detail=(x,y)=>'<div><span>'+x+'</span><b>'+y+'</b></div>';
const feature=g=>({type:'MultiPolygon',coordinates:g});
const plot=(group,g,style)=>L.geoJSON(feature(g),{style,interactive:false}).addTo(group);
const notice=s=>$('message').textContent=s;
const say=s=>$('status').textContent=s;
function updateSaved(){
 try{localStorage.setItem('tm-fields',JSON.stringify(favorites));}catch{notice('Este navegador no permite guardar favoritos.');}
 $('saved').textContent='Guardados · '+favorites.length;
 $('saved').setAttribute('aria-pressed',String(only));
 const choices=offers.filter(o=>favorites.includes(o.id)&&o.id!==current?.id&&o.key);
 $('pair').hidden=!current?.key||!choices.length;
 $('second').replaceChildren(...choices.map(o=>new Option(o.zone+' · '+n(o.ha,1)+' ha · #'+o.id,o.id)));
 const link=()=>{$('compare').href='/tierras?omi='+current?.id+'&otra='+$('second').value;};
 $('second').onchange=link;link();
 $('save').textContent=favorites.includes(current?.id)?'★ Guardado':'☆ Guardar';
}
function persist(ids){favorites=ids;only=true;resetFilters();updateSaved();list();}
function resetFilters(){
 for(const k of ['min','max','zone','use','year'])$(k).value='';
 $('order').value='recent';limit=15;
}
function list(){
 const filter=k=>$(k).value;
 const rows=offers.filter(o=>(!only||favorites.includes(o.id))&&(!filter('zone')||filter('zone')===o.zone)&&(!filter('year')||o.date.startsWith(filter('year')))&&(!filter('use')||o.use===filter('use'))&&o.ha>=Number(filter('min'))&&(!filter('max')||price(o)<=Number(filter('max'))));
 const sort={low:(a,b)=>price(a)-price(b),high:(a,b)=>price(b)-price(a),size:(a,b)=>b.ha-a.ha}[filter('order')];
 if(sort)rows.sort(sort);
 matches=rows;
 if(map.hasLayer(pins))showPins();
 $('count').textContent=n(rows.length)+(rows.length===1?' oferta':' ofertas');
 $('list').innerHTML=rows.slice(0,limit).map(o=>`<button data-offer="${o.id}" aria-current="${o.id===current?.id}"><em>${o.date} · ${esc(o.use)} <b>${favorites.includes(o.id)?'★ ':''}${n(o.ha,1)} ha</b></em><strong>USD ${n(price(o))} / ha</strong><span>${esc(o.zone)} · #${o.id}</span></button>`).join('')||'<p>No hay coincidencias. Cambiá los filtros o guardá otra ficha.</p>';
 $('more').hidden=rows.length<=limit;
}
function hidePins(){
 pins.remove();pins.clearLayers();
 $('overview').textContent='Ver ofertas en el mapa';
 $('overview').setAttribute('aria-pressed','false');
}
function showPins(){
 pins.clearLayers();
 if(!matches.length){hidePins();center();return say('No hay ofertas para esos filtros.');}
 pins.addTo(map);
 const coords=matches.map(o=>[o.y,o.x]);
 for(const o of matches){
  const m=L.circleMarker([o.y,o.x],{radius:5,color:'white',weight:1,fillColor:'#00785d',fillOpacity:.86});
  m.bindTooltip(esc(o.zone)+' · USD '+n(price(o))+'/ha · '+o.date);
  m.on('click',()=>openOffer(o));m.addTo(pins);
 }
 $('overview').textContent='Volver al lote';
 $('overview').setAttribute('aria-pressed','true');
 map.fitBounds(coords,{maxZoom:13,padding:[30,45]});
 say('Vista regional. Tocá un punto verde para abrir la ficha. Los indicadores de abajo siguen correspondiendo a la selección anterior.');
}
$('overview').onclick=()=>{
 if(map.hasLayer(pins)){hidePins();center();say($('status').dataset.source||'Volviste a la selección anterior.');}
 else{edit('');showPins();}
};
$('coords').onsubmit=e=>{
 e.preventDefault();$('finder').open=false;
 const y=$('lat').valueAsNumber,x=$('lng').valueAsNumber;
 map.setView([y,x],14);manual(null,[x,y]);
};
function reset(){
 hidePins();
 request++;controller?.abort();controller=new AbortController();
 for(const g of [soils,water,outline,draft])g.clearLayers();
 $('print').disabled=$('export').disabled=true;
 shape=null;$('status').dataset.source='';
 for(const k of ['facts','details','actions'])$(k).replaceChildren();
 notice('');edit('');
}
function edit(next){
 mode=next;points=[];draft.clearLayers();
 $('cancel').hidden=!mode;
 $('undo').hidden=$('finish').hidden=mode!=='draw';
 for(const k of ['pick','draw'])$(k).setAttribute('aria-pressed',String(mode===k));
 if(mode)hidePins();
 $('map').style.cursor=mode?'crosshair':'';
 if(mode)say(mode==='draw'?'Marcá el contorno. Al completar al menos tres vértices, elegí Analizar dibujo.':'Tocá el interior de una parcela rural de Córdoba para consultar Catastro.');
}
function openOffer(o){
 reset();current=o;updateSaved();list();
 history.replaceState(null,'','?oferta='+o.id);
 $('origin').textContent='OMI #'+o.id+' · '+o.date+' · OFERTA HISTÓRICA';
 $('place').textContent=o.zone+' · '+o.use;
 $('price').innerHTML=detail('Precio publicado','USD '+n(o.usd))+detail('Superficie publicada',n(o.ha,2)+' ha')+detail('Precio por ha','USD '+n(price(o)));
 $('review').hidden=$('save').hidden=$('simulate').hidden=$('share').hidden=false;
 $('simulate').href='/tierras?omi='+o.id+'#renta';
 $('simulate').hidden=!o.key;
 map.setView([o.y,o.x],13);
 inspect([o.x,o.y],cached.has(o.id)?o.id:null);
}
function manual(g,point){
 reset();current=null;updateSaved();list();
 history.replaceState(null,'','/campos');
 $('origin').textContent='CÓRDOBA · CONSULTA SIN PRECIO ASOCIADO';
 $('place').textContent=g?'Límite aportado por el usuario':'Consulta catastral';
 $('price').replaceChildren();
 $('review').hidden=$('save').hidden=$('share').hidden=$('simulate').hidden=true;
 if(g){shape=g;center();inspect(bbox(g));}else inspect(point);
}
function center(){
 if(!shape){if(current)map.setView([current.y,current.x],14);return;}
 map.invalidateSize();
 map.fitBounds(L.geoJSON(feature(shape)).getBounds(),{paddingTopLeft:[34,63],paddingBottomRight:[34,24],maxZoom:17,animate:false});
}
function drawOutline(){
 outline.clearLayers();
 if(shape){
  plot(outline,shape,{weight:5,color:'#fff',fill:false});
  plot(outline,shape,{weight:2.7,color:'#142d27',fill:false});
 }
 if(current)L.circleMarker([current.y,current.x],{radius:6,fillColor:'#fc8b23',color:'white',weight:2,fillOpacity:1,interactive:false}).addTo(outline);
}
async function inspect(coords,id){
 const seq=++request;
 controller?.abort();controller=new AbortController();
 const signal=controller.signal;
 $('refresh').disabled=true;
 say('Consultando parcela, carta de suelo y escenario fluvial…');
 drawOutline();
 try{
  const r=await fetch(id?'/omi-'+id+'.json':'/api/parcel?b='+coords.join(','),{signal});
  const data=await r.json();
  if(seq!==request)return;
  if(!r.ok)throw Error(data.error||'El servicio no respondió.');
  if(data.shape)shape=data.shape;
  if(!shape)throw Error('No hay geometría para analizar.');
  const report=analyze(shape,data,polygonClipping);
  soils.clearLayers();water.clearLayers();
  for(const s of data.soils||[])plot(soils,s.g,{color:'#64552e',weight:.9,fillColor:s.ip==null?'#c0c1ac':s.ip<30?'#dfad6e':s.ip<60?'#c6cc78':'#65ac77',fillOpacity:.68});
  for(const [c,...b] of data.cells)plot(water,box(b),{stroke:false,fillColor:['','#66bbec','#187aca','#2149a5','#291568'][c],fillOpacity:.78});
  drawOutline();center();
  const source=data.code?'Catastro · '+data.code:'Dibujo o archivo propio · sin validación catastral';
  $('status').dataset.source=source+' · '+data.queried+(id?' · recorte archivado':' · consulta al servicio');
  say($('status').dataset.source);
  render(report,data);
  $('export').disabled=$('print').disabled=false;
 }catch(e){
  if(seq!==request)return;
  say((e.name==='SyntaxError'?'Servicio de parcelas no disponible.':e.message)+' No se puede concluir sobre la aptitud del lote.');
  if(shape){drawOutline();$('export').disabled=false;}
  if(current)$('actions').textContent='El precio corresponde a la ficha de OMI. Solicitá la mensura y volvé a consultar con un contorno confirmado.';
 }finally{if(seq===request)$('refresh').disabled=false;}
}
function render(r,data){
 const {ha,ip,ratio,wet,soil,flood}=r;
 $('facts').innerHTML=detail(data.code?'Área cartográfica':'Área dibujada',n(ha,2)+' ha')+detail('IP ponderado',ip==null?'Sin base':n(ip,1)+' / 100')+detail('Huella fluvial · RP100',wet>0?n(wet,2)+' ha · '+n(100*wet/ha,1)+' %':'Sin señal');
 const notes=[];
 if(current){
  const {median,n:k}=peers(current,offers);
  notes.push('<b>Precio pedido.</b> '+(median?'Mediana de '+k+' ofertas similares de '+current.date.slice(0,4)+', USD '+n(median)+'/ha. Esta ficha está '+n(Math.abs(100*(price(current)/median-1)),1)+' % '+(price(current)>=median?'por encima.':'por debajo.'):'Referencias similares disponibles · '+k+'. Se requieren cinco para mostrar la mediana.')+' Mismo departamento, uso y año, entre la mitad y el doble de hectáreas. Pedí precios de cierre documentados.');
  notes.push('<b>Confirmá los límites.</b> La diferencia de superficie es de '+n(Math.abs(ha-current.ha),2)+' ha. Se tomó la parcela que contiene el punto OMI. Aun si las áreas coinciden, el aviso puede incluir otras fracciones. Pedí plano y nomenclatura.');
 }
 notes.push('<b>Suelo.</b> '+(ip==null?'Falta cobertura suficiente o hay inconsistencias. No se informa un promedio.':'La unidad de mayor superficie es '+esc(soil[0].simbolo)+', clase '+esc(soil[0].cap)+'. Contrastá con calicatas, análisis de suelo y rindes del establecimiento.'));
 notes.push('<b>Agua.</b> '+(wet>0?'El área azul coincide con el escenario de desborde, no con un evento observado. Pedí antecedentes de interrupción de accesos y drenaje.':'La falta de señal no descarta inundaciones. Verificá napa, bajos y anegamientos en campo.'));
 $('actions').innerHTML=notes.map(t=>'<p>'+t+'</p>').join('');
 $('details').innerHTML='<h3>Suelo · '+n(100*ratio,1)+' % cartografiado</h3>'+(soil.length?'<table><tr><th>Unidad</th><th>Clase</th><th>IP</th><th>ha</th><th>Escala</th></tr>'+soil.map(s=>'<tr>'+[s.simbolo,s.cap,s.ip,n(s.ha,2),s.escala].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</table>':'Sin datos de IDECOR. Probá volver a consultar.')+'<p>Ocre · IP inferior a 30. Lima · 30 a 59. Verde · 60 o más. Cortes visuales de TerraMind.</p><h3>Profundidad simulada · RP100</h3><p>'+flood.map((v,i)=>['Menos de 1 m','1 a menos de 3 m','3 a menos de 10 m','Más de 10 m'][i]+' · '+n(v,2)+' ha').join(' &nbsp; / &nbsp; ')+'</p><p>Azul más oscuro indica mayor profundidad. El resto queda sin clasificar. Área calculada por intersección de cada celda con el límite negro.</p>';
}
function drawDraft(){
 draft.clearLayers();
 if(points.length)L.polyline(points.map(([x,y])=>[y,x]),{color:'#cc401c',weight:3}).addTo(draft);
 for(const [x,y] of points)L.circleMarker([y,x],{radius:4,color:'#b73d10',fillColor:'white',fillOpacity:1}).addTo(draft);
 say(points.length+' vértices · marcá los límites y elegí Analizar dibujo.');
}
map.on('click',e=>{
 const pt=[e.latlng.lng,e.latlng.lat].map(v=>+v.toFixed(7));
 if(mode==='pick')manual(null,pt);
 else if(mode==='draw'){if(points.length>=500)return say('Máximo de 500 vértices.');points.push(pt);drawDraft();}
});
function useRing(ring){
 try{manual(simpleRing(ring));}catch(e){say(e.message);}
}
$('draw').onclick=()=>edit('draw');
$('pick').onclick=()=>edit('pick');
$('undo').onclick=()=>{points.pop();drawDraft();};
$('cancel').onclick=()=>{edit('');say('Edición cancelada. Se conserva la última consulta.');};
$('finish').onclick=()=>useRing(points);
$('upload').onclick=()=>$('file').click();
$('file').onchange=async()=>{
 const file=$('file').files[0];$('file').value='';
 if(!file)return;
 try{
  if(file.size>250000)throw Error();
  const data=JSON.parse(await file.text());
  const f=data.type==='FeatureCollection'&&data.features.length===1?data.features[0]:data;
  const g=f.type==='Feature'?f.geometry:f;
  const polygon=g.type==='MultiPolygon'&&g.coordinates.length===1?g.coordinates[0]:g.type==='Polygon'?g.coordinates:null;
  if(!polygon||polygon.length!==1)throw Error();
  useRing(polygon[0]);
 }catch{say('Importá un único polígono GeoJSON WGS84 sin huecos, de hasta 250 kB.');}
};
$('export').onclick=()=>{
 if(!shape)return;
 const f={type:'Feature',properties:{area_ha:area(shape),referencia:current?.id||null,fuente:$('status').dataset.source||'Aportado por el usuario'},geometry:feature(shape)};
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(f)],{type:'application/geo+json'}));
 a.download='TerraMind-'+(current?.id||'lote')+'.geojson';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
$('focus').onclick=()=>{hidePins();center();};
$('refresh').onclick=()=>{
 if(current){const o=current;reset();inspect([o.x,o.y]);}
 else if(shape&&$('status').dataset.source.startsWith('Catastro')){say('Volvé a elegir el punto de la parcela.');edit('pick');}
 else if(shape){const g=shape;reset();shape=g;inspect(bbox(g));}
 else edit('pick');
};
for(const [id,group] of [['water',water],['ground',soils]])$(id).onchange=()=>{
 if($(id).checked)group.addTo(map);else group.remove();
 if(map.hasLayer(water))water.eachLayer(l=>l.bringToFront());
 outline.eachLayer(l=>l.bringToFront());
};
$('print').onclick=()=>{hidePins();edit('');say($('status').dataset.source);center();window.print();};
window.addEventListener('beforeprint',center);
window.addEventListener('afterprint',center);
$('share').onclick=async()=>{
 if(!current)return;
 try{await navigator.clipboard.writeText(location.href);notice('Enlace a la oferta copiado. No incluye tu cartera.');}
 catch{notice('Copiá la dirección de esta ficha desde la barra del navegador.');}
};
$('list').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 openOffer(offers.find(o=>o.id===+b.dataset.offer));
 if(innerWidth<831)document.querySelector('.inspector').scrollIntoView();
};
$('review').onclick=()=>{
 if(!current)return;
 if(!favorites.includes(current.id)){
  if(favorites.length>=30)return notice('Quitá un favorito antes de pedir una revisión.');
  favorites.push(current.id);updateSaved();list();
 }
 $('account-status').textContent='Se agregó la oferta a tus guardados. Para solicitar la revisión, marcá la opción de contacto e ingresá tu correo.';
 $('account').showModal();
};
$('save').onclick=()=>{
 if(!current)return;
 if(favorites.includes(current.id))favorites=favorites.filter(id=>id!==current.id);
 else if(favorites.length<30)favorites.push(current.id);
 else return notice('Tenés 30 favoritos. Quitá uno antes de agregar otro.');
 updateSaved();list();notice('Cambios en este dispositivo. Para sincronizar, abrí Mi cartera.');
};
$('more').onclick=()=>{limit+=15;list();};
$('saved').onclick=()=>{only=!only;resetFilters();updateSaved();list();};
$('clean').onclick=()=>{only=false;resetFilters();updateSaved();list();};
for(const key of ['zone','year','use','order','min','max'])$(key).oninput=()=>{limit=15;list();};
function guide(open,target){
 $('guide').hidden=!open;
 $('guide-button').setAttribute('aria-expanded',String(open));
 if(target){
   const el=$(target);
   el.focus({preventScroll:true});
   el.scrollIntoView({block:'center'});
 }
}
$('guide-button').onclick=()=>guide($('guide').hidden);
$('guide-close').onclick=()=>guide(false,'guide-button');
$('guide').onkeydown=e=>{if(e.key==='Escape')guide(false,'guide-button');};
$('guide-prices').onclick=()=>guide(false,'zone');
$('guide-parcel').onclick=()=>{$('finder').open=true;guide(false,'lat');};
$('guide-compare').onclick=()=>location.assign('/tierras?omi=148222&otra=148016#renta');
async function init(){
 offers=await (await fetch('/ofertas.json')).json();
 for(const k of ['zone','use'])for(const val of [...new Set(offers.map(o=>o[k]))].sort((a,b)=>a.localeCompare(b,'es')))$(k).add(new Option(val,val));
 const id=new URLSearchParams(location.search).get('oferta');
 const selected=offers.find(o=>o.id===Number(id||148222));
 openOffer(selected||offers.find(o=>o.id===148222));
 if(!selected)notice('Esa oferta no figura en la muestra. Se abrió la ficha de referencia.');
 initPortfolio(()=>favorites,persist);
 for(const k of ['signup','join','review'])$(k).disabled=false;
}
init().catch(()=>notice('No pudimos abrir el archivo de ofertas. Recargá para reintentar.'));
