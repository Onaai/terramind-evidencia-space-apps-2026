const $=id=>document.getElementById(id);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let token;
const labels={buyer:'Comprador',producer:'Productor',agency:'Inmobiliaria',other:'Otro',requested:'A cotizar',quoted:'Cotizado',review:'Revisar pago',paid:'Pagado',none:'Ninguna',cost:'Simulador',price:'Precios',map:'Mapa','06':'Buenos Aires','14':'Córdoba','82':'Santa Fe','30':'Entre Ríos'};
const date=x=>new Date(x).toLocaleString('es-AR');
async function send(action,data={}){
 const res=await fetch('/api/desk',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,token,...data})});
 if(!res.ok)throw Error();
 return res.json();
}
async function run(fn){
 $('error').textContent='';
 try{await fn();}catch{$('error').textContent='No se pudo completar la operación. Revisá el acceso y actualizá el panel antes de reintentar.';}
}
async function render(){
 const {jobs,study,mail,pay,setup}=await send('admin');
 $('login').style.display='none';
 const good=study.filter(s=>s.same==='no'&&s.price==='ask').length;
 $('queue').innerHTML=`<div class="card pad stack"><div class="spread"><h2>${study.length} respuestas · meta 5</h2><button id="reload">Actualizar</button></div>
 <p>${good} interpretaron bien el precio y la ubicación. Perfiles autodeclarados, sin verificación de identidad.</p>
 ${study.map(s=>`<div>${labels[s.role]} · ${date(s.created)} · ${s.rating}/5 · Dificultad: ${labels[s.issue]}<small>Comprende precio ${s.price==='ask'?'✓':'—'} · mapa ${s.same==='no'?'✓':'—'} · ${s.lang}</small></div>`).join('')}
 <small>Correo ${mail?'activo':'pendiente'} · Checkout ${pay?'configurado':'pendiente'} · Se muestran hasta 100 registros por sección.</small></div>
 <section class="card pad stack">
 <h2>Correo y cobros</h2>
 <h3>Resend · ${mail?'remitente configurado':setup.resend?'pruebas privadas':'falta conectar'}</h3>
 <small>Para probar sin dominio, usá la dirección con la que abriste Resend. El remitente de prueba solo entrega a ese buzón. Para habilitar las cuentas públicas necesitás verificar tu dominio.</small>
 ${setup.resend?'<form id="trial" class="stack"><label>Correo de tu cuenta de Resend<input name="dest" type="email" required maxlength="160"></label><button>Enviar enlace de prueba</button><p id="trialResult" role="status"></p></form>':'<a href="https://resend.com/api-keys" rel="noreferrer" target="_blank">Crear clave de envío en Resend ↗</a>'}
 <h3>Mercado Pago · ${pay?'credenciales configuradas':setup.mpTest?'token de prueba, cobros desactivados':'pendiente'}</h3>
 <small>Checkout Pro con preferencias · Token ${setup.mp?'cargado':'pendiente'} · Firma de notificaciones ${setup.webhook?'cargada':'pendiente'}. Configurá el evento Pagos en producción y comprobá su recepción antes de ofrecer el servicio.</small>
 <code>https://terramind-global.vercel.app/api/desk?event=mp</code>
 <div class="row"><a href="https://www.mercadopago.com.ar/developers/panel/app" target="_blank" rel="noreferrer">Tus integraciones ↗</a><a href="https://vercel.com/onaais-projects/terramind-global/settings/environment-variables" target="_blank" rel="noreferrer">Variables privadas en Vercel ↗</a></div>
 <small>Usá Production y Secret para RESEND_API_KEY, MP_ACCESS_TOKEN y MP_WEBHOOK_SECRET. Volvé a publicar después de cada cambio. Nunca compartas las claves en el chat.</small>
 </section>
 <div class="card pad stack"><h3>Control diario de avisos</h3><button id="refresh">Revisar precios ahora</button><p id="report" role="status"></p></div>
 <h2>${jobs.length} solicitudes</h2>
 ${jobs.map((r,i)=>`<section class="card pad stack"><div class="spread"><strong>${labels[r.province]} · #${r.ids[0]} · ${labels[r.role]} · ${r.lang}</strong><span class="tag">${labels[r.state]}</span></div>
 <p>${esc(r.email)} · ${date(r.created)}</p><small>${r.id}</small>
 ${r.state==='requested'?`<form class="stack" id="f${i}"><div class="pair"><label>Honorarios totales en ARS<input required min="1" max="1000000000" name="amount" type="number"></label><label>Días de entrega<input name="days" required type="number" min="1" max="90"></label></div><button class="primary">Publicar cotización por 7 días</button></form>`:`<p>ARS ${r.amount} · ${r.days} días · Vencimiento ${date(r.until)}</p>`}
 ${mail&&r.state==='quoted'&&r.until>Date.now()?`<button id="n${i}">Notificar al solicitante por correo</button>`:''}</section>`).join('')}`;
 if($('trial'))$('trial').onsubmit=e=>{
  e.preventDefault();const dest=new FormData(e.target).get('dest');
  if(!confirm('¿Enviar un enlace de acceso de prueba a tu cuenta de Resend?'))return;
  run(async()=>{
   $('trialResult').textContent='Enviando…';
   try{await send('test-mail',{email:dest,consent:true});$('trialResult').textContent='Resend aceptó el mensaje. Abrí el enlace en los próximos 15 minutos.';}
   catch{$('trialResult').textContent='No se pudo enviar. Revisá la clave y el correo de tu cuenta de Resend. Esperá dos minutos antes de repetir.';}
  });
 };
 $('refresh').onclick=()=>run(async()=>{
  $('refresh').disabled=true;
  $('report').textContent='Consultando las fichas…';
  try{
   const r=await send('refresh');
   $('report').textContent=r.checked+' de '+r.total+' publicadas. La caché puede tardar 10 minutos en renovarse.';
  }finally{$('refresh').disabled=false;}
 });
 $('reload').onclick=()=>run(render);
 jobs.forEach(({id,email},i)=>{
  if($('f'+i))$('f'+i).onsubmit=e=>{
   e.preventDefault();const d=new FormData(e.target),amount=+d.get('amount'),days=+d.get('days');
   if(confirm('¿Publicar ARS '+amount+' y '+days+' días para '+email+'? No se cobrará automáticamente.'))run(async()=>{await send('quote',{id,amount,days});await render();});
  };
  if($('n'+i))$('n'+i).onclick=()=>{if(confirm('¿Enviar aviso a '+email+'?'))run(async()=>{await send('notify',{id});$('n'+i).textContent='Aviso enviado';$('n'+i).disabled=true;});};
 });
}
$('login').onsubmit=e=>{e.preventDefault();token=$('token').value;$('token').value='';run(render);};
$('logout').onclick=()=>location.reload();
window.onpagehide=()=>{token=null;$('queue').replaceChildren();};
