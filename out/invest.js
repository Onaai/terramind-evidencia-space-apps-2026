import {tilesFor} from './sf-grid.js';
import {area,simpleRing} from './geo.js';
import {rental} from './land-model.js';
const en=location.pathname==='/en', t=(es,eng)=>en?eng:es, $=id=>document.getElementById(id);
const lang=t('es-AR','en-US'),num=(v,n=0)=>v.toLocaleString(lang,{maximumFractionDigits:n});
const date=v=>new Date(v).toLocaleString(lang,{dateStyle:'medium',timeStyle:'short',timeZone:'America/Argentina/Buenos_Aires'})+' ART';
const provinces={'06':'Buenos Aires','14':'Córdoba','30':'Entre Ríos','82':'Santa Fe'};
const use={mixed:t('Mixto','Mixed'),farm:t('Agrícola','Cropland'),forest:t('Forestal','Forestry'),ranch:t('Ganadero','Livestock')};
const opts=d=>Object.entries(d).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const put=(k,v)=>localStorage.setItem('tm8.'+k,JSON.stringify(v)),get=(k,v)=>JSON.parse(localStorage.getItem('tm8.'+k)||'null')??v;
const active=r=>r.status==='listed'&&Date.now()-Date.parse(r.checked)<48*3600000;
let rows=[],districts={},picked,seq=0,points=null,session=sessionStorage.getItem('tm8.session'),saved=session?JSON.parse(sessionStorage.getItem('tm8.ids')||'[]'):get('ids',[]),caps={},timer;
document.documentElement.lang=lang;
document.documentElement.classList.toggle('dark',get('dark',false));
document.title=t('Mercado rural','Farmland explorer')+' · TerraMind';
const fragment=location.hash.slice(1);
if(fragment)history.replaceState(null,'',location.pathname);
$('app').innerHTML=`<header><div class="bar"><a class="brand" href="/"><img src="/mark.svg" alt="">TerraMind</a>
<nav><button id="orders">${t('Mis solicitudes','Requests')}</button><a href="${t('/en','/invertir')}">${t('EN','ES')}</a><button id="theme" aria-label="${t('Cambiar tema','Switch theme')}">◐</button><button id="account">${t('Mi cuenta','My account')}</button></nav></div></header>
<main><div class="spread intro"><div><p class="kicker">Argentina &nbsp; / &nbsp; ${t('Mercado rural','Land market')}</p>
<h1>${t('Explorá campos en venta','Explore farmland for sale')}</h1></div>
<aside><strong>${t('Buscamos 5 compradores o inmobiliarias','Calling 5 land buyers or agents')}</strong><br><button id="pilot">${t('Probá TerraMind y contanos cómo te fue','Try TerraMind and give feedback')} ↗</button></aside></div>
<div class="layout"><section class="card"><div class="pad stack">
<div class="spread"><h2 id="count">${t('Cargando…','Loading…')}</h2><button id="favorites">☆ ${t('Guardados','Saved')}</button></div>
<div class="pair"><label>${t('Provincia','Province')}<select id="province"><option value="">${t('Todas','All')}</option>${opts(provinces)}</select></label>
<label>${t('Ordenar por','Sort by')}<select id="sort">${opts({low:t('Menor USD/ha','Lowest USD/ha'),total:t('Menor total','Lowest total'),large:t('Mayor superficie','Largest area')})}</select></label></div>
<small>${t('Precios pedidos en USD. Confirmá disponibilidad con Ávalo Propiedades. Verificación diaria de las publicaciones.','Asking prices in USD. Confirm availability with Ávalo Propiedades. Listings checked daily.')}</small></div>
<div id="list" class="list"></div><div class="pad small" id="fresh"></div></section>
<div class="stack"><section class="card pad stack" id="detail"></section>
<section class="card pad stack"><div class="spread"><h2>${t('Explorador parcelario','Parcel explorer')}</h2><select id="region" style="width:auto" aria-label="${t('Catastro','Cadastre')}">${opts(provinces)}</select></div>
<p class="small" id="hint"></p><div id="map"></div><small id="scit" role="status" hidden></small>
<div class="tools"><button id="draw">${t('Dibujar','Draw')}</button><button id="finish" disabled>${t('Medir','Measure')}</button><button id="clear">${t('Borrar','Clear')}</button><button id="zoom">${t('Acercar','Zoom in')}</button><a id="source" target="_blank" rel="noopener"></a></div>
<form id="locate" class="pair"><label>${t('Latitud','Latitude')}<input name="lat" required type="number" step="any" min="-42" max="-27" placeholder="-35.223"></label><label>${t('Longitud','Longitude')}<input name="lon" type="number" required step="any" min="-68" max="-55" placeholder="-59.121"></label><button>${t('Ir al lote','Go to parcel')}</button></form>
<div id="parcel" role="status" class="note"></div>
<small>${t('La geometría es orientativa. Verificá título, límites y superficie con Catastro y un agrimensor.','Boundaries are approximate. Confirm title, area and limits with the land registry and a surveyor.')}</small></section>
<details class="card pad"><summary>${t('Fuentes y alcance','Sources and scope')}</summary>
<p>${t('Muestra acotada de avisos de Ávalo Propiedades. Se comparan precio y hectáreas en dos partes de cada ficha. Se ocultan avisos con errores o más de 48 horas sin validar. El precio por ha divide el precio total por la superficie publicada.','A curated set of Ávalo Propiedades listings. Prices and hectares must match in two parts of each listing. Errors and checks older than 48 hours are excluded. USD/ha is the total asking price divided by advertised area.')}</p><br>
<p>${t('La vista inicial usa un centro de partido o departamento. Parcelas de ARBA, ATER y Catastro Córdoba. En Santa Fe se visualiza la capa de SCIT vía IDESF. Superficies estimadas sobre una esfera. Para suelos, inundabilidad y ofertas históricas de Córdoba visitá','Maps open at a district reference point. Parcel services by ARBA, ATER and Córdoba. Santa Fe displays the SCIT layer via IDESF. Areas are spherical estimates. Soil, flood exposure and historical offers in Córdoba are available in Spanish at')} <a href="/campos">TerraMind Campos</a>.</p></details></div></div>
<footer><strong>TerraMind · ${t('Creado por Emi','Created by Emi')}</strong><a href="/">NASA · ${t('Clima y vegetación','Climate & vegetation')} (ES)</a><a href="/tierras">${t('Campañas y renta','Production & returns')} (ES)</a><button id="study">${t('Participar de la prueba','Participate in the pilot')}</button></footer></main>`;
$('theme').onclick=()=>put('dark',document.documentElement.classList.toggle('dark'));
function toast(s){$('notice').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('notice').textContent='',3600);}
const map=L.map('map',{scrollWheelZoom:false}).setView([-34.91549,-59.95842],10);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
const layer=L.layerGroup().addTo(map),boundaries=L.layerGroup().addTo(map);
function showDistrict(){
 boundaries.clearLayers();
 if(map.getZoom()>11)return;
 const polygons=districts[picked?.key]?.polygons;
 if(polygons&&$('region').value===picked?.province){
  L.geoJSON({type:'MultiPolygon',coordinates:polygons},{interactive:false,style:{color:'#127552',weight:2,fillOpacity:.08,dashArray:'6 5'}}).addTo(boundaries);
 }
}
map.on('zoomend',showDistrict);
let sfTimer,viewId=0;
const sf=L.layerGroup();
function sfView(){
 clearTimeout(sfTimer);sf.clearLayers();const current=++viewId;
 const box=$('scit');box.hidden=$('region').value!=='82';
 if(box.hidden||map.getZoom()<13){box.textContent='';return;}
 box.textContent=t('Consultando SCIT…','Loading SCIT…');
 sfTimer=setTimeout(()=>{
  const b=map.getBounds(),size=map.getSize();
  const [west,south,east,north]=[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()];
  const tiles=tilesFor([west,south,east,north],map.getZoom());
  if(tiles.length){
   let remaining=tiles.length,failed=0;
   const done=ok=>{
    if(current!==viewId)return;
    if(!ok)failed++;
    remaining--;
    if(remaining)return;
    if(failed===tiles.length){sf.clearLayers();legacy();return;}
    box.textContent=failed?t('SCIT / IDESF · Cobertura parcial. Faltan sectores del mapa. ','SCIT / IDESF · Partial coverage. Some areas are missing. '):
      t('SCIT / IDESF · Parcelario de referencia. Los límites visibles dependen de la cobertura provincial.','SCIT / IDESF · Reference parcels. Visible boundaries depend on provincial coverage.');
    if(failed){
     const retry=document.createElement('button');retry.textContent=t('Reintentar','Retry');retry.onclick=sfView;box.append(retry);
    }
   };
   for(const tile of tiles){
    const overlay=L.imageOverlay(tile.url,tile.bounds,{opacity:.78,pane:'tilePane',zIndex:300,attribution:'SCIT / IDESF'});
    overlay.once('load',()=>done(true)).once('error',()=>done(false)).addTo(sf);
   }
  }else legacy();
  function legacy(){
  const params=new URLSearchParams({b:[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()].map(x=>x.toFixed(7)).join(','),w:Math.min(1100,size.x),h:Math.min(1100,size.y)});
  const image=L.imageOverlay('/api/santafe?'+params,b,{opacity:.82,pane:'tilePane',zIndex:300,attribution:'SCIT / IDESF'});
  image.on('load',()=>{if(current===viewId)box.textContent=t('SCIT / IDESF · Parcelas. Origen 18/08/2009 · ficha actualizada 17/08/2026.','SCIT / IDESF · Parcels. Created 18 Aug 2009 · metadata updated 17 Aug 2026.');});
  let fallback=false;
  image.on('error',()=>{
   if(current!==viewId)return;
   if(!fallback){
    fallback=true;
    box.textContent=t('Reintentando desde IDESF…','Retrying via IDESF…');
    const q=new URLSearchParams({SERVICE:'WMS',VERSION:'1.1.1',REQUEST:'GetMap',LAYERS:'scit_parcelas,scit_parcelas_identificador',STYLES:'',FORMAT:'image/png',TRANSPARENT:'TRUE',SRS:'EPSG:4326',WIDTH:params.get('w'),HEIGHT:params.get('h'),BBOX:params.get('b')});
    image.setUrl('https://aswe.santafe.gov.ar/idesf/wms?'+q);
    return;
   }
   box.textContent=t('El catastro de Santa Fe no respondió. El mapa base admite trazado manual. Consultá el visor IDESF. ','Santa Fe cadastre unavailable. Draw on the base map or open the IDESF viewer. ');
   const btn=document.createElement('button');btn.textContent=t('Reintentar','Retry');btn.onclick=sfView;box.append(btn,document.createTextNode(' '),$('source').cloneNode(true));box.lastChild.removeAttribute('id');
  });
  image.addTo(sf);
  }
 },420);
}
map.on('moveend resize',sfView);
const portals={'06':['ARBA','https://ideba.gba.gob.ar/es/node/329',-35.223,-59.121],'14':['Córdoba','/campos',-32.4,-63.6],'30':['ATER','https://www.ater.gov.ar/ater2/Catastro/visorabierto.asp',-32.42,-59.23],'82':[t('Visor IDESF','IDESF viewer'),'https://www.santafe.gob.ar/idesf/visualizador',-31.305,-61.62]};

function clear(){
 seq++;points=null;layer.clearLayers();$('parcel').textContent='';$('finish').disabled=true;$('draw').classList.remove('active');
}
function region(id,center){
 clear();$('region').value=id;
 const [name,href,lat,lon]=portals[id];
 $('source').textContent=name+' ↗';$('source').href=href;
 if(map.hasLayer(sf))map.removeLayer(sf);
 map.setView(center?[center[1],center[0]]:[lat,lon],center?10:14,{animate:false});
 if(id==='82')sf.addTo(map);sfView();
 $('hint').textContent=(center?t('Vista del distrito, sin ubicación exacta del aviso. ','District context only. The listing has no exact location here. '):t('Vista de referencia independiente del aviso. ','Separate reference view, unrelated to the listing. '))+(id==='82'?t('Acercá a nivel 13 o más para ver el parcelario de IDESF. Dibujá para medir.','Zoom to level 13 or higher to view IDESF parcels. Draw to measure.'):t('Tocá una parcela para consultar su polígono.','Select a parcel to retrieve its outline.'));
 $('locate').reset();showDistrict();
}
$('region').onchange=e=>region(e.target.value);
$('clear').onclick=clear;
$('zoom').onclick=()=>map.setZoom(Math.max(14,map.getZoom()+1));
$('draw').onclick=()=>{clear();points=[];$('draw').classList.add('active');$('parcel').textContent=t('Marcá al menos tres vértices y elegí Medir.','Mark at least three corners and select Measure.');};
function outline(shape,ref){
 layer.clearLayers();
 const g=L.geoJSON({type:'MultiPolygon',coordinates:shape},{style:{color:'#005f49',fillColor:'#94db59',fillOpacity:.4,weight:3}}).addTo(layer);
 map.fitBounds(g.getBounds(),{padding:[25,25],maxZoom:17});
 $('parcel').textContent=ref+' · ≈ '+num(area(shape),2)+' ha';
}
$('finish').onclick=()=>{
 try{const shape=simpleRing(points,([w,s,e,n])=>w>-68&&e<-55&&s>-42&&n<-27&&e-w<.13&&n-s<.13);clear();outline(shape,t('Trazado manual','Manual outline'));}
 catch{$('parcel').textContent=t('Revisá cruces, vértices repetidos o tamaño. Usá entre 100 m² y 0,13° por lado.','Check crossings, duplicate vertices or size. Minimum 100 m², maximum 0.13° per side.');}
};
async function locate(lat,lng){
 if(points){
  points.push([lng,lat]);layer.clearLayers();L.polygon(points.map(([x,y])=>[y,x]),{color:'#087053'}).addTo(layer);
  L.circleMarker([lat,lng],{radius:4,color:'#087053'}).addTo(layer);$('finish').disabled=points.length<3;return;
 }
 clear();const id=$('region').value,run=seq;
 L.circleMarker([lat,lng],{radius:4,color:'#c95415'}).addTo(layer);
 if(id==='82'){map.setView([lat,lng],Math.max(map.getZoom(),14));$('parcel').textContent=t('Capa visual de SCIT. Usá Dibujar para estimar el área.','SCIT visual layer. Draw to estimate area.');return;}
 $('parcel').textContent=t('Consultando catastro…','Retrieving parcel…');
 try{
  const url=id==='14'?'/api/parcel?b='+[lng,lat].join(','):'/api/cadastre?province='+id+'&x='+lng+'&y='+lat;
  const r=await fetch(url,{signal:AbortSignal.timeout(30000)});const d=await r.json();
  if(!r.ok||!d.shape)throw Error();
  if(run!==seq)return;
  outline(d.shape,[d.agency||'Catastro Córdoba',d.code,d.status].filter(Boolean).join(' · ')+(en&&/parcial/i.test(d.status)?' · Partially validated':''));
 }catch{if(run===seq)$('parcel').textContent=t('No se pudo verificar una única parcela en esta provincia. Revisá el punto o dibujá el límite.','Could not verify a single parcel in this province. Check the point or draw manually.');}
}
map.on('click',({latlng:p})=>locate(p.lat,p.lng));
$('locate').onsubmit=e=>{e.preventDefault();const f=e.currentTarget,x=Number(f.lon.value),y=Number(f.lat.value);clear();map.setView([y,x],14);locate(y,x);};
let onlySaved=false;
function render(selectFirst=false){
 const p=$('province').value;
 const list=rows.filter(r=>active(r)&&(!p||r.province===p)&&(!onlySaved||saved.includes(r.id)));
 const by={low:r=>r.usd/r.ha,total:r=>r.usd,large:r=>-r.ha}[$('sort').value];
 list.sort((a,b)=>by(a)-by(b));
 $('count').textContent=list.length+t(' avisos',' listings');
 $('favorites').textContent='☆ '+t('Guardados','Saved')+' · '+saved.length;
 $('favorites').classList.toggle('active',onlySaved);
 if(selectFirst||!list.includes(picked)){
  picked=list[0];$('list').scrollTop=0;
  if(picked){detail();region(picked.province,districts[picked.key]?.center);}
  else{$('detail').innerHTML=t('No hay avisos verificados para esta selección. Podés seguir consultando el mapa.','No verified listings here. You can still explore parcels.');region(p||'06');}
 }
 $('list').innerHTML=list.map(r=>`<button class="offer ${r===picked?'active':''}" aria-pressed="${r===picked}" data-id="${r.id}"><span>${r.city}${saved.includes(r.id)?' ★':''}<small>${provinces[r.province]} · ${num(r.ha,2)} ha</small></span><span>${num(r.usd/r.ha)} USD/ha<small>USD ${num(r.usd)}</small></span></button>`).join('');
 $('fresh').textContent=t('Se excluyen fichas con errores o más de 48 h sin verificar.','Checks older than 48 h and inconsistent listings are excluded.')+' '+t('Excluidas','Excluded')+' · '+rows.filter(r=>!active(r)).length;
}
$('list').onclick=e=>{
 const btn=e.target.closest('[data-id]');if(!btn)return;
 picked=rows.find(r=>r.id===btn.dataset.id);render();detail();region(picked.province,districts[picked.key]?.center);
 if(innerWidth<781)$('detail').scrollIntoView();
};
$('province').onchange=$('sort').onchange=()=>render(true);
$('favorites').onclick=()=>{onlySaved=!onlySaved;render(true);};
function detail(){
 const r=picked;
 $('detail').innerHTML=`<div class="spread"><div><p class="kicker">${provinces[r.province]} · ${use[r.use]}</p><h2>${r.city}</h2></div><button id="save">${saved.includes(r.id)?'★ '+t('Guardado','Saved'):'☆ '+t('Guardar','Save')}</button></div>
 <div class="metrics"><div><small>${t('Precio pedido','Asking price')}</small><span class="metric">USD ${num(r.usd)}</span></div><div><small>USD / ha</small><span class="metric">${num(r.usd/r.ha)}</span></div><div><small>${t('Superficie','Area')}</small><span class="metric">${num(r.ha,2)} ha</span></div></div>
 <small>${t('Ficha revisada','Listing checked')} · ${date(r.checked)} ${r.change?t(' · Antes ',' · Previously ')+'USD '+num(r.change.was)+' ('+date(r.change.changed)+')':''}</small>
 <div class="row"><button class="primary" id="request">${t('Pedir presupuesto','Get a quote')}</button><a class="btn" href="${r.url}" target="_blank" rel="noopener noreferrer">${t('Ver aviso','View listing')} ↗</a></div>
 <details><summary>${t('Simular renta anual','Estimate annual rental yield')}</summary>
 <form id="sim" class="stack"><div class="pair">${[['usable',t('ha útiles','Usable ha'),r.ha],['rent',t('Alquiler anual USD/ha','Annual rent USD/ha'),''],['cost',t('Gastos anuales USD','Annual costs USD'),0],['closing',t('Gastos de compra %','Closing costs %'),0],['target',t('Retorno objetivo %','Target return %'),''],['shock',t('Caída del alquiler %','Rent decline %'),0]].map(([name,label,v])=>`<label>${label}<input name="${name}" required min="${['target','usable'].includes(name)?.01:0}" step="any" type="number" value="${v}"></label>`).join('')}</div>
 <button>${t('Calcular escenario','Calculate scenario')}</button><output class="result" id="result">${t('Ingresá tus supuestos. Se usa la superficie publicada. Sin financiamiento ni reventa.','Enter your assumptions. Uses advertised area. Excludes financing and resale.')}</output></form></details>`;
 $('sim').oninput=()=>$('result').textContent=t('Volvé a calcular con tus cambios.','Recalculate with your changes.');
 $('sim').onsubmit=e=>{
  e.preventDefault();const a=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,+v]));
  const s=rental({...a,ha:r.ha,price:r.usd/r.ha});
  $('result').textContent=s?`${t('Neto anual','Annual net')} USD ${num(s.net)} · ${num(s.rate,2)}% · ${t('Con caída','Downside')} ${num(s.stressRate,2)}% · ${t('Alquiler necesario','Required rent')} USD ${num(s.needed,2)}/ha`:t('Revisá porcentajes y superficie.','Review percentages and area.');
 };
 $('request').onclick=()=>request(r);
 $('save').onclick=async e=>{
  const ids=saved.includes(r.id)?saved.filter(id=>id!==r.id):[...saved,r.id];e.target.disabled=true;
  try{if(session)await api('favorites',{token:session,ids});saved=ids;if(session)sessionStorage.setItem('tm8.ids',JSON.stringify(ids));else put('ids',ids);render();if(picked)detail();toast(session?t('Sincronizado','Synced'):t('Guardados en este dispositivo','Saved on this device'));}
  catch{e.target.disabled=false;toast(t('No se pudo sincronizar. Revisá tu sesión.','Sync failed. Check your session.'));}
 };
}
async function api(action,data={}){
 const r=await fetch('/api/desk',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,en,...data}),signal:AbortSignal.timeout(30000)});
 const d=await r.json();
 if(!r.ok)throw Error(d.error);return d;
}
const modal=$('modal');
function show(title,html){
 modal.innerHTML=`<div class="stack"><div class="spread"><h2>${title}</h2><button id="close" aria-label="${t('Cerrar','Close')}">×</button></div>${html}</div><div id="error" role="alert"></div>`;
 $('close').onclick=()=>modal.close();if(!modal.open)modal.showModal();modal.scrollTop=0;
}
function bind(id,fn){
 const el=$(id);
 el[el.tagName==='FORM'?'onsubmit':'onclick']=async e=>{
  e.preventDefault();const btn=e.submitter||el;btn.disabled=true;
  try{await fn(Object.fromEntries(new FormData(el.tagName==='FORM'?el:document.createElement('form'))));}
  catch(e){$('error').textContent=({access:t('Código inválido o vencido.','Invalid or expired code.'),duplicate:t('Ya recibimos tu respuesta.','Response already recorded.'),limit:t('Esperá dos minutos y volvé a intentar.','Wait two minutes before retrying.'),state:t('El estado cambió o la oferta venció.','Status changed or quote expired.'),invalid:t('Revisá los datos.','Check your details.')})[e.message]||t('El servicio no pudo completar la operación. Reintentá más tarde.','Service unavailable. Try again later.');}
  finally{btn.disabled=false;}
 };
}
const consent=s=>`<label class="check"><input type="checkbox" required>${s}</label>`;
const email=`<label>Email<input name="email" type="email" autocomplete="email" required maxlength="160"></label>`;
const roles={buyer:t('Comprador/a','Buyer'),agency:t('Inmobiliaria','Agent')};
const field=(name,title,options)=>`<label>${title}<select required name="${name}"><option value="">${t('Elegí','Choose')}</option>${opts(options)}</select></label>`;
function study(){
 const title=t('Prueba con compradores','Land buyer pilot');
 if(get('answer',false)){
  show(title,`<p>${t('Gracias. Tu respuesta ya está registrada.','Thank you. Your feedback is recorded.')}</p><button id="withdraw">${t('Retirar respuesta','Withdraw response')}</button>`);
  bind('withdraw',async()=>{await api('withdraw',{token:get('pilot')});put('answer',false);modal.close();});return;
 }
 show(title,`<p>${t('Buscamos cinco personas que estén por comprar un campo o trabajen en una inmobiliaria rural.','We are looking for five prospective farmland buyers or rural real estate professionals.')}</p>
 <div class="note">${t('Elegí un aviso, buscá el valor por hectárea, revisá el mapa y probá el simulador. Volvé acá al terminar.','Choose a listing, find its price per hectare, check the map and try the simulator. Then return here.')}</div>
 <button class="primary" id="try">${t('Ir a los avisos','Explore listings')}</button>
 <form id="answer" class="stack">
 ${field('role',t('¿Cuál es tu perfil?','Your role'),roles)}
 ${field('price',t('¿Qué representa el precio?','What does the price represent?'),{sale:t('Venta cerrada','Final sale price'),ask:t('Precio solicitado','Asking price'),unsure:t('No lo sé','Unsure')})}
 ${field('same',t('¿El mapa inicial ubica el lote exacto?','Does the initial map locate the exact parcel?'),{yes:t('Sí','Yes'),no:'No',unsure:t('No lo sé','Unsure')})}
 ${field('rating',t('Utilidad · 1 baja a 5 alta','Usefulness · 1 low to 5 high'),{1:1,2:2,3:3,4:4,5:5})}
 ${field('issue',t('Mayor dificultad','Main difficulty'),{map:t('Mapa','Map'),price:t('Precios','Prices'),cost:t('Simulador','Calculator'),none:t('Ninguna','None'),other:t('Otra','Other')})}
 ${consent(t('Hice la prueba y acepto guardar estas respuestas sin nombre ni correo para mejorar TerraMind. Puedo retirarlas desde este mismo navegador.','I tried the product and agree to share these answers without my name or email to improve TerraMind. I can withdraw from this browser.'))}
 <button class="primary">${t('Enviar respuesta','Submit feedback')}</button></form>`);
 $('try').onclick=()=>modal.close();
 bind('answer',async d=>{
  const token=get('pilot')||Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
  put('pilot',token);
  try{await api('study',{...d,rating:+d.rating,consent:true,token});}catch(e){if(e.message!=='duplicate')throw e;}
  put('answer',true);study();
 });
}
$('pilot').onclick=$('study').onclick=study;
const title=t('Mis solicitudes','My requests');
function request(r){
 show(t('Revisión de campo','Land review'),`<strong>${r.city} · ${num(r.ha,2)} ha · #${r.id}</strong>
 <p>${t('Pedí una cotización individual para revisar el aviso, sus datos y las verificaciones pendientes. Recibirás el importe en pesos argentinos y el plazo de entrega antes de decidir.','Request an individual quote to review the listing, its data and outstanding checks. You will see a fee in Argentine pesos and a delivery time before deciding.')}</p>
 <form id="quote" class="stack">${email}${field('role',t('Perfil','Role'),{...roles,producer:t('Productor/a','Farmer'),other:t('Otro','Other')})}
 ${consent(t('Acepto que Emi guarde mi correo y selección para gestionar esta consulta y contactarme. La solicitud es gratuita.','Emi may store my email and selection to manage this inquiry and contact me. The request is free.'))}
 <button class="primary">${t('Solicitar sin cargo','Request free quote')}</button></form>`);
 bind('quote',async d=>{
  const q=await api('request',{...d,consent:true,ids:[r.id],province:r.province});
  const code=q.id+'.'+q.token;put('orders',[code,...get('orders',[])]);
  show(t('Solicitud recibida','Request received'),`<p>${t('Guardá este código privado. Consultá la respuesta en Mis solicitudes. No se hizo ningún cobro.','Save this private code to check your quote under Requests. No payment was made.')}</p><code>${code}</code><button id="track">${title}</button>`);
  $('track').onclick=orders;
 });
}
function orders(){
 const codes=get('orders',[]);
 show(title,`<p class="small">${t('Los códigos quedan en este navegador. Guardá una copia privada antes de borrar sus datos.','Codes stay in this browser. Save a private copy before clearing browser data.')}</p>
 ${codes.map((c,i)=>`<button id="q${i}">${t('Consultar','Check')} #${escape(c.slice(0,9))} ↗</button>`).join('')}
 <form class="stack" id="lookup"><label>${t('Código privado','Private code')}<input name="code" required maxlength="97" autocomplete="off"></label><button>${t('Consultar estado','Check status')}</button></form>`);
 codes.forEach((c,i)=>bind('q'+i,()=>track(c)));bind('lookup',d=>track(d.code.trim()));
}
async function track(code){
 const [id,token]=code.split('.');const r=await api('track',{id,token});
 const pay=r.state==='quoted'&&r.until>Date.now();
 const states={requested:t('Pendiente de cotización','Awaiting quote'),quoted:pay?t('Presupuesto disponible','Quote available'):t('Presupuesto vencido','Quote expired'),paid:t('Pago confirmado','Payment confirmed'),review:t('Pago en revisión','Payment under review')};
 show(title,`<strong>${states[r.state]} · ${provinces[r.province]} #${r.ids[0]}</strong><code>${escape(code)}</code>
 ${r.amount?`<p>ARS ${num(r.amount)} · ${r.days} ${t('días de entrega desde el pago','days for delivery after payment')}</p><small>${t('Vencimiento del presupuesto','Quote expires')} · ${date(r.until)}</small>`:''}
 ${pay?caps.pay?`<form class="stack" id="pay">${consent(t('Acepto esta cotización por la revisión.','I accept this quote for the review.'))}<button class="primary">${t('Ir a Mercado Pago','Continue to Mercado Pago')}</button></form>`:`<p>${t('Cobro en línea aún no habilitado.','Online payments are not yet enabled.')}</p>`:''}
 ${r.state==='requested'||r.canCancel?`<button id="cancel">${t('Cancelar y borrar solicitud','Cancel and erase request')}</button>`:''}`);
 if($('pay'))bind('pay',async()=>{const d=await api('pay',{id,token,consent:true});location.assign(d.url);});
 if($('cancel'))bind('cancel',async()=>{if(!confirm(t('¿Borrar esta solicitud?','Delete this request?')))return;await api('cancel',{id,token});put('orders',get('orders',[]).filter(c=>c!==code));orders();});
}
$('orders').onclick=orders;
function account(){
 const title=t('Mi cuenta','My account');
 if(session){
  show(title,`<p>${t('Correo verificado. Tus avisos se sincronizan al guardar.','Email verified. Listings sync when saved.')}</p><button id="logout">${t('Salir','Sign out')}</button><button id="erase">${t('Eliminar cuenta','Delete account')}</button>`);
  for(const action of ['logout','erase'])bind(action,async()=>{
   if(action==='erase'&&!confirm(t('¿Borrar tu cuenta y favoritos?','Delete account and favorites?')))return;
   try{await api(action==='erase'?'delete-account':'logout',{token:session});}catch(e){if(e.message!=='access')throw e;}
   session=null;sessionStorage.removeItem('tm8.session');sessionStorage.removeItem('tm8.ids');saved=get('ids',[]);render(true);modal.close();
  });return;
 }
 show(title,`<p>${t('Tus favoritos quedan en este dispositivo. Las solicitudes tienen su propio código de seguimiento.','Favorites are saved on this device. Requests have their own tracking code.')}</p>
 ${caps.mail?`<p>${t('Para crear una cuenta o recuperar acceso pedí un enlace de un solo uso. Al ingresar verás los favoritos de tu cuenta.','Create or recover your account with a single-use link. Signing in loads your account favorites.')}</p><form id="mail" class="stack">${email}${consent(t('Acepto recibir un enlace de acceso y guardar favoritos en mi cuenta.','Send me a sign-in link and store my account favorites.'))}<button>${t('Solicitar acceso','Request access')}</button></form>`:`<div class="note">${t('La verificación y recuperación por correo todavía no están habilitadas.','Email verification and recovery are not enabled yet.')}</div>`}
 <a href="/campos">${t('Abrir cartera histórica de Córdoba','Open legacy Córdoba portfolio')} (ES)</a>`);
 if($('mail'))bind('mail',async d=>{await api('mail',{...d,consent:true});show(title,t('Revisá tu correo. El enlace vence en 15 minutos.','Check your email. Your link expires in 15 minutes.'));});
}
$('account').onclick=account;
async function load(url){const r=await fetch(url);if(!r.ok)throw Error();return r.json();}
async function start(){
 const [catalog,geo,status]=await Promise.all([load('/api/market').catch(()=>load('/market.json')).catch(()=>[]),load('/tierras.json').catch(()=>({})),api('status').catch(()=>({}))]);
 rows=catalog;districts=geo.districts||{};caps=status;render(true);
 if(!rows.length)$('fresh').textContent=t('Catálogo no disponible.','Catalog unavailable.');
 if(fragment==='santafe'){
  $('province').value='82';render(true);region('82');
  $('map').scrollIntoView({block:'center'});
 }
 if(fragment==='study')study();
 if(fragment==='orders')orders();
 if(fragment.startsWith('verify=')){
  show(t('Verificá tu correo','Verify email'),`<button id="verify">${t('Entrar en mi cuenta','Sign in')}</button>`);
  bind('verify',async()=>{
   const data=await api('verify',{proof:fragment.slice(7)});
   if(!data.ids.length&&saved.length){
    data.ids=(await api('favorites',{token:data.token,ids:saved})).ids;
   }
   sessionStorage.setItem('tm8.session',session=data.token);sessionStorage.setItem('tm8.ids',JSON.stringify(saved=data.ids));render(true);account();
  });
 }
}
start();
