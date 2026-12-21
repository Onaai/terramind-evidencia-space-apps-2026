const $=id=>document.getElementById(id);
export function initPortfolio(read,write){
 const status=msg=>$('account-status').textContent=msg;
 let key='',verified=false;
 try{key=sessionStorage.getItem('tm-key')||'';}catch{}
 const remember=token=>{
  key=token;
  try{if(key)sessionStorage.setItem('tm-key',token);else sessionStorage.removeItem('tm-key');}catch{}
  $('access').value=token;
  $('forget').hidden=$('erase').hidden=!key;
  $('sync').textContent=key?'Actualizar mi cartera':'Crear cartera con mis guardados';
 };
 async function run(action){
  if(action==='delete'&&!confirm('¿Eliminar tu cartera y correo en la nube? Los favoritos locales se conservan.'))return;
  if(action==='open'&&read().length&&!confirm('Abrir reemplaza tus favoritos locales por los guardados en la nube. ¿Continuar?'))return;
  const buttons=$('account').querySelectorAll('button');
  buttons.forEach(b=>b.disabled=true);
  status('Procesando…');
  try{
   const token=$('access').value.trim();
   if(action!=='open'&&token!==key)return status('Primero abrí la cartera de esa clave.');
   const body={action,token};
   if(['create','save'].includes(action))Object.assign(body,{ids:read(),role:$('role').value,contact:$('contact').checked,email:$('contact').checked?$('email').value:'',consent:$('consent').checked});
   const res=await fetch('/api/portfolio',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(22000)});
   const data=await res.json();
   if(!res.ok)return status(data.error||'No se pudo guardar.');
   if(action==='open'){
    write(data.ids);remember(token);verified=true;$('role').value=data.role;$('contact').checked=data.contact;$('email').value=data.email;
    status('Cartera abierta. Los cambios se sincronizan al tocar Actualizar.');
   }else if(action==='delete'){
    remember('');$('portfolio').reset();status('Cartera eliminada de la nube.');
   }else{
    remember(data.token);verified=true;
    status('Guardaste '+body.ids.length+' ofertas. '+(body.contact?'Solicitud de contacto registrada. ':'')+'Copiá la clave privada para poder volver.');
   }
   $('consent').checked=false;contactState();
  }catch{status('No se pudo confirmar la operación. Tus favoritos locales se conservan.');}
  finally{buttons.forEach(b=>b.disabled=false);$('sync').disabled=!!key&&!verified;}
 }
 function contactState(){$('email-label').hidden=!$('contact').checked;$('email').required=$('contact').checked;}
 $('contact').onchange=contactState;
 $('join').onclick=$('signup').onclick=()=>{$('account').showModal();};
 $('close').onclick=()=>$('account').close();
 $('portfolio').onsubmit=e=>{e.preventDefault();run(key?'save':'create');};
 $('open').onclick=()=>run('open');
 $('erase').onclick=()=>run('delete');
 $('copy').onclick=async()=>{
  if(!key)return status('Primero creá o abrí una cartera.');
  try{await navigator.clipboard.writeText(key);status('Clave copiada. Guardala en un lugar privado.');}
  catch{$('access').type='text';$('access').select();status('Copiá la selección y guardala en un lugar privado.');}
 };
 remember(key);
 if(key){$('sync').disabled=true;status('Para sincronizar, abrí primero tu cartera.');}
 $('forget').onclick=()=>{remember('');verified=false;$('sync').disabled=false;$('portfolio').reset();contactState();status('Sesión cerrada. Los favoritos locales siguen en este navegador.');};
 contactState();
}
