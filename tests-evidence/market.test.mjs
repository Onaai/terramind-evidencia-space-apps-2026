import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {desk} from '../lib/desk.js';
import {sources,parseOffer,refresh} from '../lib/price-feed.js';
import {identify} from '../api/cadastre.js';
import {box} from '../out/geo.js';
const token='a'.repeat(64),other='b'.repeat(64);
const env={TM_OPERATOR_HASH:createHash('sha256').update(token).digest('hex'),TM_FROM:'test',RESEND_API_KEY:'test',MP_ACCESS_TOKEN:'test',MP_COLLECTOR_ID:'42',MP_WEBHOOK_SECRET:'test'};
const item=sources[0],request={action:'request',consent:true,role:'buyer',email:'test@example.com',province:item.province,ids:[item.id]};
function setup(conf=env){
 const m=new Map(),calls=[];
 const db={read:async k=>structuredClone(m.get(k)),write:async(k,v)=>m.set(k,structuredClone(v)),remove:async k=>m.delete(k),recent:async p=>[...m.keys()].filter(k=>k.startsWith(p)).map(k=>m.get(k))};
 const payment={id:90,status:'approved',currency_id:'ARS',transaction_amount:123,collector_id:42,live_mode:true};
 const api=desk(db,conf,async(url,opts)=>{
  calls.push([url,JSON.parse(opts.body||'{}')]);
  return Response.json(url.endsWith('preferences')?{init_point:'https://www.mercadopago.com.ar/pay',collector_id:42,external_reference:JSON.parse(opts.body).external_reference}:payment);
 });
 return {api,m,calls,payment};
}
test('15 fichas de cuatro provincias con trazabilidad y sin coordenadas inventadas',()=>{
 const rows=JSON.parse(readFileSync('out/market.json'));
 assert.equal(new Set(rows.map(r=>r.province)).size,4);
 assert.equal(rows.length,sources.length);
 for(const row of rows){
  assert.ok(!row.lat&&!row.lon&&sources.some(s=>s.id===row.id&&s.url===row.url));
  if(row.status==='listed')assert.ok(row.ha>0&&row.usd>0&&Date.parse(row.checked));
 }
});
test('Avisos inconsistentes, retirados y cambios de precio',async()=>{
 const ref=sources.find(r=>r.city==='Pergamino');
 const html='<title>Campo 20 HAS Pergamino Buenos Aires US$400,000 USD</title>Área terreno:</strong>20 HECTAREA Precio de venta <p class="pr1">US$400,000</p>/'+ref.id;
 assert.equal(parseOffer(html,ref).usd,400000);
 for(const bad of ['Vendido'+html,html.replace('20 HAS','10 HAS'),html.replace('400,000','600,000')])assert.equal(parseOffer(bad,ref),null);
 const rows=await refresh([{...ref,usd:350000}],async url=>url===ref.url?new Response(html):new Response('',{status:410}));
 assert.equal(rows.find(r=>r.id===ref.id).change.was,350000);
 assert.ok(rows.filter(r=>r.id!==ref.id).every(r=>r.status==='removed'&&!r.usd));
});
test('Catastros reconocen el polígono y rechazan selecciones ambiguas',async()=>{
 for(const [pr,x,y] of [['06',-59.121,-35.223],['30',-59.23,-32.42]]){
  const f={geometry:{type:'MultiPolygon',coordinates:box([x-.01,y-.01,x+.01,y+.01])},properties:{cca:'1',departamento:'A',partida:'2',estado:'Datos parcialmente validados'}};
  const query=features=>identify(pr,x,y,async()=>Response.json({features}));
  assert.equal((await query([f])).status,f.properties.estado);
  await assert.rejects(query([f,f]),/ambiguous/);
  await assert.rejects(query([]),/ambiguous/);
 }
 await assert.rejects(identify('82',-61,-32),/outside/);
});
test('Piloto con consentimiento, un registro por código y retiro',async()=>{
 const {api}=setup();
 const study={action:'study',token:other,role:'agency',rating:4,same:'no',price:'ask',issue:'map'};
 await assert.rejects(api(study));
 await api({...study,consent:true});
 await assert.rejects(api({...study,consent:true}),/duplicate/);
 const res=await api({action:'admin',token});
 assert.equal(res.study.length,1);assert.ok(!JSON.stringify(res).includes(other));
 await api({action:'withdraw',token:other});assert.equal((await api({action:'admin',token})).study.length,0);
});
test('Sin proveedores no se puede enviar correo ni pagar',async()=>{
 const {api,calls}=setup({TM_OPERATOR_HASH:env.TM_OPERATOR_HASH});
 assert.deepEqual(await api({action:'status'}),{mail:false,pay:false});
 await assert.rejects(api({action:'mail',email:request.email,consent:true}),/mail_off/);
 const job=await api(request);
 await assert.rejects(api({...job,action:'pay',consent:true}),/state/);
 await api({action:'quote',id:job.id,token,amount:5,days:3});
 await assert.rejects(api({...job,action:'pay',consent:true}),/pay_off/);
 assert.equal(calls.length,0);
 await api({...job,action:'cancel'});await assert.rejects(api({...job,action:'track'}));
});
test('Enlace vencido, de un uso, recuperación, favoritos y cierre de sesión',async()=>{
 const {api,calls,m}=setup();
 async function login(){
  await api({action:'mail',email:request.email,consent:true});
  const proof=calls.at(-1)[1].text.split('#verify=')[1];
  return {action:'verify',proof};
 }
 const expired=await login();[...m.values()][0].start=0;
 await assert.rejects(api(expired),/access/);
 const challenge=await login(),a=await api(challenge);
 await assert.rejects(api(challenge),/access/);
 await api({action:'favorites',token:a.token,ids:request.ids});
 const b=await api(await login());assert.deepEqual(b.ids,request.ids);
 await assert.rejects(api({action:'favorites',token:a.token,ids:[]}));
 await api({action:'logout',token:b.token});
 await assert.rejects(api({action:'favorites',token:b.token,ids:[]}));
});
test('Cotización privada antes del checkout, firma, monto, cobrador y reversión',async()=>{
 const {api,payment,calls}=setup();
 await assert.rejects(api({action:'admin',token:other}));
 await assert.rejects(api({action:'refresh',token:other}));
 const job=await api(request),track={...job,action:'track'};
 await assert.rejects(api({...track,token:other}));
 assert.ok(!(await api(track)).email);
 const quote={action:'quote',id:job.id,token,amount:123,days:4};
 await assert.rejects(api({...quote,token:job.token}));
 await api(quote);await assert.rejects(api(quote));
 await assert.rejects(api({...job,action:'pay'}));
 await api({...job,action:'pay',amount:1,consent:true});
 assert.equal(calls[0][1].items[0].unit_price,123);
 const ts=Math.floor(Date.now()/1000);
 const sig=createHmac('sha256','test').update('id:90;request-id:evt;ts:'+ts+';').digest('hex');
 const event={action:'payment-event',id:'90',headers:{'x-request-id':'evt','x-signature':'ts='+ts+',v1='+sig}};
 payment.external_reference=job.id;
 await assert.rejects(api({...event,headers:{}}));
 for(const [k,v] of [['transaction_amount',1],['currency_id','USD'],['collector_id',14],['live_mode',false]]){
  const prev=payment[k];payment[k]=v;await assert.rejects(api(event));payment[k]=prev;
 }
 assert.equal((await api(track)).state,'quoted');
 await api(event);await api(event);assert.equal((await api(track)).state,'paid');
 payment.status='refunded';await api(event);assert.equal((await api(track)).state,'review');
});

import {imageUrl} from '../api/santafe.js';
test('SCIT limita la vista a una imagen y una extensión provincial',()=>{
 const url=new URL(imageUrl(new URLSearchParams({b:'-61.65,-31.32,-61.59,-31.28',w:690,h:335})));
 assert.equal(url.host,'aswe.santafe.gov.ar');
 assert.equal(url.searchParams.get('REQUEST'),'GetMap');
 assert.throws(()=>imageUrl(new URLSearchParams({b:'-61,-33,-55,-32',w:800,h:400})));
 assert.throws(()=>imageUrl(new URLSearchParams({b:'-61.65,-31.32,-61.59,-31.28',w:9999,h:400})));
});

import {tilesFor} from '../out/sf-grid.js';
test('WMTS de IDESF cubre la vista y conserva la orientación de Santa Fe',()=>{
 const tiles=tilesFor([-61.65,-31.32,-61.59,-31.28],14);
 assert.ok(tiles.length>1&&tiles.length<=30);
 const contains=([x,y])=>tiles.filter(({bounds:[[s,w],[n,e]]})=>x>=w&&x<e&&y<n&&y>=s);
 for(const pt of [[-61.649,-31.319],[-61.62,-31.305],[-61.591,-31.281]])assert.equal(contains(pt).length,1);
 const center=contains([-61.62,-31.305])[0];
 const q=new URL(center.url).searchParams;
 assert.equal(q.get('LAYER'),'buscadorParcelas');
 assert.equal(q.get('TILEMATRIX'),'EPSG:4326:8');
 assert.equal(q.get('TILECOL'),'230');assert.equal(q.get('TILEROW'),'210');
 assert.deepEqual(tilesFor([-61.65,-31.32,-61.59,-31.28],12),[]);
 assert.deepEqual(tilesFor([0,0,1,1],15),[]);
});

test('Prueba Resend privada sin dominio, controles públicos desactivados',async()=>{
 const {api,calls}=setup({...env,TM_FROM:'',MP_ACCESS_TOKEN:'TEST-sample'});
 assert.deepEqual(await api({action:'status'}),{mail:false,pay:false});
 const attempt={action:'test-mail',consent:true,email:request.email};
 await assert.rejects(api({...attempt,token:other}),/access/);
 await assert.rejects(api({...attempt,action:'mail'}),/mail_off/);
 await api({...attempt,token});
 assert.equal(calls.length,1);
 assert.equal(calls[0][1].from,'TerraMind <onboarding@resend.dev>');
 const proof=calls[0][1].text.split('#verify=')[1];
 assert.ok((await api({action:'verify',proof})).token);
});
test('Mercado Pago vincula la cuenta de la preferencia y rechaza otra cuenta',async()=>{
 for(const collector of ['','99']){
  const {api,m}=setup({...env,MP_COLLECTOR_ID:collector});
  const job=await api(request);
  await api({action:'quote',token,id:job.id,days:1,amount:123});
  const action=api({...job,consent:true,action:'pay'});
  if(collector)await assert.rejects(action,/payment/);
  else{
   await action;
   assert.equal(m.get('orders/'+job.id+'.json').collector,'42');
   assert.ok(!('collector' in await api({...job,action:'track'})));
  }
 }
});
