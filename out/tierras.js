import {rental,compare,locate} from './land-model.js';
const $=id=>document.getElementById(id);
const n=(value,d=0)=>value.toLocaleString('es-AR',{minimumFractionDigits:d,maximumFractionDigits:d});
const usd=v=>'USD '+n(v,2);
const campaign=y=>y+'/'+String(y+1).slice(-2);
const names=['A','B'];
const params=new URLSearchParams(location.hash.startsWith("#lat=")?location.hash.slice(1):location.search);
const fields=[
  ['ha','Superficie total · ha'],['usable','Arrendables · ha'],
  ['price','Precio · USD/ha total'],['closing','Gastos de compra · %'],
  ['rent','Alquiler anual · USD/ha arrendable'],['cost','Gasto anual total del dueño · USD']
];
const tasks=[
  'Título, mensura, gravámenes y acceso con escribanía.',
  'Hectáreas utilizables, drenaje, agua y suelos con agronomía. <a href="https://visor.inta.gob.ar/es">Visor INTA ↗</a>',
  'Uso permitido, ordenamiento y permisos provinciales. <a href="https://www.argentina.gob.ar/ambiente/bosques/umsef">Bosques nativos ↗</a>',
  'Contrato, garantías, moneda, gastos y ventas comparables documentadas.',
  'Si hay capital extranjero, revisar el caso con asesoría local. <a href="https://www.argentina.gob.ar/justicia/tierrasrurales">Tierras Rurales ↗</a>'
];
let db,ids,slot=0,examples=[false,false];
try{document.documentElement.dataset.theme=localStorage.getItem('terramind-theme')||'light';}catch{}
$('theme').onclick=()=>{
  const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';
  document.documentElement.dataset.theme=theme;
  try{localStorage.setItem('terramind-theme',theme);}catch{}
};
const label=d=>d.name+' · '+d.province;
const value=id=>$(id).validity.valid?$(id).valueAsNumber:NaN;
const pair=()=>ids.map(k=>db[k]);
const project=([x,y])=>[(x+60.5)*19+175,(-y-22)*22+16];
function buildMap(){
  const svg=$('districts');
  for(const [id,d] of Object.entries(db)){
    const p=document.createElementNS(svg.namespaceURI,'path');
    const count=d.records.filter(r=>r?.[3]!=null).length;
    const shape=d.polygons.flat().map(ring=>'M'+ring.map(pt=>project(pt).map(v=>v.toFixed(2)).join(',')).join('L')+'Z').join('');
    p.setAttribute('d',shape);p.dataset.id=id;
    p.setAttribute('fill',count?'hsl(155 45% '+(19+count*4)+'%)':'#838888');
    p.onpointerenter=()=>{$('hover').textContent=label(d)+' · '+count+'/10';};
    p.onclick=()=>{select(slot,id);activate(1-slot);};
    svg.append(p);
  }
}
function activate(i){
  slot=i;
  document.querySelectorAll('[data-slot]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.slot===i)));
}
function select(i,k){
  if(k!==ids[i]){
    const dirty=fields.some(([key])=>$(key+i).value)||$('review'+i).querySelector(':checked');
    if(dirty&&!confirm('Cambiar la zona '+names[i]+' borra los importes y controles de esa oferta. ¿Continuar?')){
      $('zone'+i).value=ids[i];return;
    }
    ids[i]=k;
    reset(i);
    $('review'+i).querySelectorAll('input').forEach(el=>el.checked=false);
    $('notice').hidden=true;
    history.replaceState(null,'','?a='+ids[0]+'&b='+ids[1]);
  }
  draw();
}
function draw(){
  const zones=pair();
  const {stats,common}=compare(...zones.map(d=>d.records));
  $('common').textContent=common.length+' de 10 en común';
  $('districts').querySelectorAll('g').forEach(g=>g.remove());
  $('districts').querySelectorAll('.picked').forEach(p=>p.classList.remove('picked'));
  zones.forEach((d,i)=>{
    $('zone'+i).value=ids[i];
    $('paper'+i).textContent=label(d);
    const s=stats[i];
    $('stat'+i).innerHTML=s?'<strong>'+n(s.median,1)+'</strong> kg/ha · mediana<br>Mínimo '+n(s.low)+' · '+campaign(s.year):'Menos de 5 pares válidos';
    const [lon,lat]=d.center;
    $('nasa'+i).href='/?lat='+lat.toFixed(4)+'&lon='+lon.toFixed(4)+'&indicador=precip#explorer';
    $('districts').querySelector('[data-id="'+ids[i]+'"]').classList.add('picked');
    const [x,y]=project(d.center), dx=x>175?-34:34,dy=i?25:-25;
    $('districts').insertAdjacentHTML('beforeend',`<g transform="translate(${x} ${y})"><path d="M0 0l${dx} ${dy}" stroke="white"/><circle r="4" fill="white"/><circle cx="${dx}" cy="${dy}" r="13" fill="${i?'#ffc568':'#9af2cf'}"/><text fill="#12312e" text-anchor="middle" x="${dx}" y="${dy+5}">${names[i]}</text></g>`);
    for(const k of ['title','check'])$(k+i).textContent=names[i]+' · '+label(d);
  });
  $('finding').textContent=ids[0]===ids[1]?'Mismo contexto departamental. Podés contrastar dos ofertas distintas en esta zona.':
    stats[0]?'La diferencia entre medianas fue de '+n(Math.abs(stats[0].median-stats[1].median),1)+' kg/ha en las campañas compartidas. Revisá los años bajos y pedí rindes del lote antes de extrapolar.':
    'Hay menos de cinco campañas en común. Se muestran los registros individuales sin comparar medianas.';
  drawChart(zones);
  $('records').innerHTML=zones[0].records.map((_,i)=>'<tr><th>'+campaign(2015+i)+'</th>'+zones.map(d=>'<td>'+reading(d.records[i])+'</td>').join('')+'</tr>').join('');
  const copy=$('records').closest('table').cloneNode(true);
  copy.querySelector('tbody').removeAttribute('id');
  $('print-data').replaceChildren(copy);
  $('hover').textContent='A · '+zones[0].name+'   /   B · '+zones[1].name;
  update();
}
function reading(r){return !r?'—':r[3]==null?'S/C':n(r[3]);}
function drawChart(zones){
  const x=i=>48+60*i,y=v=>188-v*.038;
  let drawing=[0,1000,2000,3000,4000].map(v=>`<path d="M40 ${y(v)}H604" stroke="var(--border)" stroke-dasharray="4 3"/><text x="32" y="${y(v)+4}" text-anchor="end">${n(v)}</text>`).join('');
  const buttons=[];
  zones.forEach((z,j)=>{
    let line='',dots='',move=true;
    z.records.forEach((r,i)=>{
      if(r?.[3]==null){move=true;return;}
      const pt=x(i)+' '+y(r[3]);
      line+=(move?'M':'L')+pt;move=false;
      dots+=`<circle cx="${x(i)}" cy="${y(r[3])}" r="4.5" fill="var(--panel)" stroke-width="3"/>`;
    });
    drawing+=`<g stroke="var(--${names[j]})"><path fill="none" d="${line}" stroke-width="3.5" stroke-linejoin="round" stroke-dasharray="${j?'7 4':'none'}"/>${dots}</g>`;
  });
  for(let i=0;i<10;i++){
    drawing+=`<text x="${x(i)}" y="211" text-anchor="middle">${String(2015+i).slice(2)}/${String(2016+i).slice(2)}</text>`;
    buttons.push(`<button type="button" aria-label="Campaña ${campaign(2015+i)}"></button>`);
  }
  $('chart').innerHTML='<svg viewBox="0 0 636 223" aria-hidden="true">'+drawing+'<line id="marker" y1="10" y2="190" stroke="currentColor" stroke-dasharray="3 4"/></svg><div>'+buttons.join('')+'</div>';
  function focus(i){
    for(const k of ['x1','x2'])$('marker').setAttribute(k,x(i));
    $('legend').innerHTML='<b>'+campaign(i+2015)+'</b>'+zones.map((z,j)=>'<span class="'+names[j]+'">'+names[j]+' &nbsp; '+reading(z.records[i])+'</span>').join('');
  }
  $('chart').querySelectorAll('button').forEach((b,i)=>b.onpointerenter=b.onfocus=b.onclick=()=>focus(i));
  focus(9);
}
function reset(i){
  $(i===0?'listing':'listingB').hidden=true;
  fields.forEach(([key])=>$(key+i).value='');examples[i]=false;
}
function update(){
  $('stress-label').textContent='−'+$('shock').value+' %';
  $('mode').textContent=examples.some(Boolean)?'SIMULACIÓN FICTICIA · '+names.filter((_,i)=>examples[i]).join(' y ')+' contienen cifras de ejemplo, incluso si las editaste. Limpiá las ofertas antes de ingresar datos propios.':'SUPUESTOS DEL USUARIO · Sin precios de mercado verificados.';
  $('mode').classList.toggle('demo',examples.some(Boolean));
  const results=names.map((name,i)=>{
    const input=Object.fromEntries(fields.map(([key])=>[key,value(key+i)]));
    const result=rental({...input,target:value('target'),shock:value('shock')});
    const panel=$('result'+i);
    if(!result){
      panel.textContent=input.usable>input.ha?'Las hectáreas arrendables superan la superficie total.':'Completá todos los importes y el objetivo. Usá 0 si no hay gastos.';
      return null;
    }
    const r=result;
    panel.innerHTML='<strong>'+n(r.rate,2)+' %</strong> de renta anual simple'+
      [['Capital inicial',usd(r.capital)],['Flujo anual',usd(r.net)],['Con caída del cobro',n(r.stressRate,2)+' % · '+usd(r.stressed)],
       ['Alquiler requerido / ha',usd(r.needed)],['Precio compatible / ha',r.threshold==null?'Sin solución positiva':usd(r.threshold)]]
      .map(([label,v])=>'<div class="row"><span>'+label+'</span><b>'+v+'</b></div>').join('')+
      '<p>'+(r.gap>=0?'Excedente sobre el objetivo de ':'Faltan ')+usd(Math.abs(r.gap))+' al año'+(r.gap<0?' para llegar al objetivo.':'.')+'</p>';
    return r;
  });
  $('balance').textContent=results.every(Boolean)?'Diferencia de renta anual entre ofertas · '+n(Math.abs(results[0].rate-results[1].rate),2)+' puntos porcentuales. Con el recorte de cobro, '+(names.filter((_,i)=>results[i].stressRate>=value('target')).join(' y ')||'ninguna oferta')+' alcanza'+(results.every(r=>r.stressRate>=value('target'))?'n':'')+' el objetivo.':'';
  names.forEach((_,i)=>{$('total'+i).textContent=$('review'+i).querySelectorAll(':checked').length+' de '+tasks.length+' revisados';});
}
function download(){
  const lines=['lado,codigo,provincia,departamento,campania,sembrada_ha,cosechada_ha,produccion_t,rinde_kg_ha,estado,fuente'];
  pair().forEach((d,i)=>d.records.forEach((r,t)=>{
    const cols=[names[i],ids[i],d.province,d.name,campaign(2015+t),...(r||['','','','']),!r?'ausente':r[3]==null?'sin_cosecha':'valido','MAGyP Soja'];
    lines.push(cols.map(c=>'"'+String(c??'').replaceAll('"','""')+'"').join(','));
  }));
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
  a.download='TerraMind-soja-'+ids.join('-')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
async function init(){
  const {districts,audit}=await (await fetch('/tierras.json')).json();
  db=districts;
  const keys=Object.keys(db).sort((a,b)=>db[a].province.localeCompare(db[b].province,'es')||db[a].name.localeCompare(db[b].name,'es'));
  ids=['a','b'].map((k,i)=>keys.includes(params.get(k))?params.get(k):['06623','14098'][i]);
  $('notice').hidden=true;
  if(params.has('lat')&&params.has('lon')){
    const k=locate(db,[Number(params.get('lon')),Number(params.get('lat'))]);
    if(k)ids[0]=k;
    $('notice').hidden=false;
    $('notice').textContent=k?'A corresponde al punto o centro de la selección en el mapa. Los rindes son de todo el departamento o partido.':'No encontramos datos para el centro de tu selección. Se muestran dos zonas de ejemplo en Argentina.';
  }
  names.forEach((name,i)=>{
    $('selectors').insertAdjacentHTML('beforeend',`<div class="${name}"><label>Zona ${name}<span class="print-only" id="paper${i}"></span><select id="zone${i}"></select></label><span id="stat${i}"></span><a id="nasa${i}">Centro en mapa NASA ↗</a></div>`);
    const selectBox=$('zone'+i);
    for(const k of keys)selectBox.add(new Option(label(db[k]),k));
    selectBox.onchange=()=>select(i,selectBox.value);
    $('offers').insertAdjacentHTML('beforeend',`<article><h3 id="title${i}" class="${name}"></h3><div class="inputs">${fields.map(([key,caption])=>`<label>${caption}<input type="number" autocomplete="off" inputmode="decimal" min="${['price','ha','usable'].includes(key)?0.01:0}" max="${key==='closing'?100:1e10}" required step="any" id="${key+i}"></label>`).join('')}</div><div class="result" id="result${i}"></div></article>`);
    $('checks').insertAdjacentHTML('beforeend',`<article id="review${i}"><h3 class="${name}" id="check${i}"></h3><b id="total${i}"></b>${tasks.map(t=>'<label><input autocomplete="off" type="checkbox"><span>'+t+'</span></label>').join('')}</article>`);
  });
  document.querySelectorAll('[data-slot]').forEach(b=>b.onclick=()=>activate(+b.dataset.slot));
  $('audit').textContent=n(audit.rows)+' registros de soja en diez campañas. '+n(audit.unmatched)+' sin código geográfico coincidente y '+audit.noHarvest+' sin superficie cosechada. Quedan '+n(audit.valid)+' rindes válidos en una base de '+keys.length+' partidos y departamentos. '+audit.complete+' tienen los diez rindes. Cada campaña compartida pesa igual. Sin interpolación.';
  $('example').onclick=()=>{
    if(fields.some(([key])=>names.some((_,i)=>$(key+i).value))&&!confirm('¿Reemplazar los importes que cargaste con dos ejemplos ficticios?'))return;
    $('listing').hidden=$('listingB').hidden=true;
    [[100,90,5000,5,300,3500],[130,100,4200,4,260,4000]].forEach((arr,i)=>{
      fields.forEach(([key],j)=>$(key+i).value=arr[j]);examples[i]=true;
    });
    update();
  };
  $('clear').onclick=()=>{reset(0);reset(1);update();};
  $('workspace').oninput=update;
  $('csv').onclick=download;
  $('print').onclick=$('report').onclick=()=>window.print();
  if(params.has('omi')){
    const offers=await (await fetch('/ofertas.json')).json();
    for(const [i,field] of ['omi','otra'].entries()){
      const o=offers.find(x=>x.id===Number(params.get(field)));
      if(!o||!db[o.key])continue;
      ids[i]=o.key;
      $('ha'+i).value=o.ha;
      $('price'+i).value=(o.usd/o.ha).toFixed(2);
      const info=$(i?'listingB':'listing');
      info.hidden=false;
      info.textContent=names[i]+' · Referencia inicial OMI #'+o.id+' · '+o.date+' · USD '+n(o.usd)+' por '+n(o.ha,2)+' ha. Precio histórico editable. Verificá vigencia y superficie útil.';
    }
  }
  buildMap();draw();
  $('workspace').hidden=false;$('print').disabled=false;
}
init().catch(err=>{console.error(err);$('notice').hidden=false;$('notice').textContent='No se pudo cargar la base de Agricultura. Recargá la página para reintentar.';});
