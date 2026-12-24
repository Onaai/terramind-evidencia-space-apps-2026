import {randomBytes,createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {sources} from './price-feed.js';
const ids=new Set(sources.map(o=>o.id));
const hash=t=>createHash('sha256').update(t).digest('hex');
const random=()=>randomBytes(32).toString('hex');
const valid=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t);
const same=(x,y)=>valid(x)&&valid(y)&&timingSafeEqual(Buffer.from(x),Buffer.from(y));
const email=v=>typeof v==='string'&&v.length<=160&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v)?v.trim().toLowerCase():'';
const origin='https://terramind-global.vercel.app';
const allowed=['06','14','30','82'];
const stamp=()=>new Date().toISOString();
const ensure=(ok,code='invalid')=>{if(!ok)throw Object.assign(new Error(code),{reason:code});};
const withoutPrivate=({_etag,customer,access,email,checkout,payment,collector,...rest})=>rest;
export function capabilities(env){
 return {mail:!!(env.RESEND_API_KEY&&env.TM_FROM&&!/@(?:resend\.dev|gmail\.com)\b/i.test(env.TM_FROM)),pay:!!(env.MP_ACCESS_TOKEN&&!env.MP_ACCESS_TOKEN.startsWith('TEST-')&&env.MP_WEBHOOK_SECRET)};
}
export async function sendMail(env,to,subject,text,call=fetch){
 const r=await call('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:env.TM_FROM,to:[to],subject,text}),signal:AbortSignal.timeout(10000)});
 ensure(r.ok,'delivery');
}
export async function mp(env,route,body,call=fetch){
 const r=await call('https://api.mercadopago.com/'+route,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+env.MP_ACCESS_TOKEN,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});
 ensure(r.ok,'payment');
 return r.json();
}
export function verifiesPayment(payment,row,collector){
 return String(payment.collector_id)===String(collector)&&payment.external_reference===row.id&&row.currency==='ARS'&&payment.currency_id==='ARS'&&row.amount>0&&Number(payment.transaction_amount)===row.amount&&payment.live_mode===true;
}
export function authenticEvent(headers,id,secret){
 if(!secret||!/^\d{1,24}$/.test(id||'')||!headers['x-request-id'])return false;
 const parts=Object.fromEntries(String(headers['x-signature']||'').split(',').map(k=>k.trim().split('=')));
 if(!/^\d{10,13}$/.test(parts.ts||''))return false;
 const msg='id:'+id+';request-id:'+headers['x-request-id']+';ts:'+parts.ts+';';
 return same(createHmac('sha256',secret).update(msg).digest('hex'),parts.v1);
}
export function desk(db,env=process.env,call=fetch){
 const caps=capabilities(env);
 const operator=t=>valid(t)&&same(hash(t),env.TM_OPERATOR_HASH);
 const selected=a=>{ensure(Array.isArray(a)&&a.length<=30&&a.every(id=>ids.has(id)));return [...new Set(a)]};
 async function account(token){
  ensure(valid(token),'access');
  const path='sessions/'+hash(token)+'.json',session=await db.read(path);
  ensure(session&&session.until>Date.now(),'access');
  const k='accounts/'+session.account+'.json',record=await db.read(k);
  ensure(record&&record.session===hash(token),'access');
  return {k,record,path,session};
 }
 async function order(id){
  ensure(typeof id==='string'&&/^[a-f0-9]{32}$/.test(id));
  const k='orders/'+id+'.json',row=await db.read(k);
  ensure(row,'access');return {k,row};
 }
 return async b=>{
  const {action,token}=b;
  if(action==='status')return caps;
  if(action==='mail'||action==='test-mail'){
   const trial=action==='test-mail';
   if(trial)ensure(operator(token),'access');
   ensure(trial?!!env.RESEND_API_KEY:caps.mail,'mail_off');
   const dest=email(b.email);ensure(dest&&b.consent===true);
   const secret=random(),k='verify/'+hash(dest)+'.json',old=await db.read(k);
   ensure(!old||Date.now()-old.start>90000,'limit');
   const verify={start:Date.now(),proof:hash(secret),_etag:old?._etag};
   await db.write(k,verify);
   const address=origin+(b.en?'/en':'/invertir')+'#verify='+hash(dest)+'.'+secret;
   try{
    await sendMail(trial?{...env,TM_FROM:'TerraMind <onboarding@resend.dev>'}:env,dest,b.en?'TerraMind · Verify your email':'TerraMind · Verificá tu correo',
    (b.en?'Open this single-use link within 15 minutes to sign in. If you did not request this email, ignore it.':'Usá este enlace de un solo uso en los próximos 15 minutos para entrar. Si no lo pediste, ignorá el mensaje.')+'\n\n'+address,call);
   }catch{throw Object.assign(Error(),{reason:'delivery'});}
   return {sent:true};
  }
  if(action==='verify'){
   const [key,secret]=String(b.proof||'').split('.');
   ensure(valid(key)&&valid(secret),'access');
   const k='verify/'+key+'.json',v=await db.read(k);
   ensure(v&&Date.now()-v.start<900000&&same(v.proof,hash(secret)),'access');
   await db.remove(k,v._etag);
   const path='accounts/'+key+'.json',old=await db.read(path);
   const access=random(),record={...old,session:hash(access),ids:old?.ids||[],verifiedAt:stamp()};
   await db.write('sessions/'+record.session+'.json',{account:key,until:Date.now()+7*86400000});
   await db.write(path,record);
   if(old?.session)await db.remove('sessions/'+old.session+'.json').catch(()=>{});
   return {token:access,ids:record.ids};
  }
  if(['favorites','logout','delete-account'].includes(action)){
   const {k,record,path,session}=await account(token);
   if(action==='favorites'){record.ids=selected(b.ids);await db.write(k,record);return {ids:record.ids};}
   if(action==='delete-account')await db.remove(k,record._etag);
   await db.remove(path,session._etag);return {ok:true};
  }
  if(action==='request'){
   ensure(b.consent===true&&allowed.includes(b.province)&&['buyer','agency','producer','other'].includes(b.role));
   const dest=email(b.email);ensure(dest);
   const id=random().slice(0,32),access=random(),picked=selected(b.ids);
   ensure(picked.length<=1&&(!picked.length||sources.some(s=>s.id===picked[0]&&s.province===b.province)));
   const row={id,province:b.province,role:b.role,lang:b.en?'en':'es',ids:picked,customer:hash(access),email:dest,state:'requested',created:stamp()};
   await db.write('orders/'+id+'.json',row);
   return {id,token:access,state:row.state};
  }
  if(action==='study'){
   ensure(b.consent===true&&valid(token)&&['buyer','agency'].includes(b.role)&&['yes','no','unsure'].includes(b.same)&&['sale','ask','unsure'].includes(b.price)&&Number.isInteger(b.rating)&&b.rating>=1&&b.rating<=5&&['map','price','cost','none','other'].includes(b.issue));
   const path='study-v1/'+hash(token)+'.json';
   ensure(!await db.read(path),'duplicate');
   await db.write(path,{created:stamp(),role:b.role,same:b.same,price:b.price,rating:b.rating,issue:b.issue,lang:b.en?'en':'es',version:1});
   return {ok:true};
  }
  if(action==='withdraw'){
   ensure(valid(token));
   const path='study-v1/'+hash(token)+'.json',entry=await db.read(path);
   if(entry)await db.remove(path,entry._etag);
   return {ok:true};
  }
  if(action==='refresh'){
   ensure(operator(token),'access');
   return db.runDaily();
  }
  if(action==='admin'){
   ensure(operator(token),'access');
   const jobs=await db.recent('orders/'),study=await db.recent('study-v1/');
   return {setup:{resend:!!env.RESEND_API_KEY,mp:!!env.MP_ACCESS_TOKEN,webhook:!!env.MP_WEBHOOK_SECRET,mpTest:env.MP_ACCESS_TOKEN?.startsWith('TEST-')||false},jobs:jobs.map(r=>({...withoutPrivate(r),email:r.email})),study:study.map(withoutPrivate),...caps};
  }
  if(action==='quote'){
   ensure(operator(token),'access');
   const {row,k}=await order(b.id);
   ensure(row.state==='requested','state');
   ensure(Number.isSafeInteger(b.amount)&&b.amount>=1&&b.amount<=1000000000&&Number.isInteger(b.days)&&b.days>=1&&b.days<=90);
   Object.assign(row,{state:'quoted',amount:b.amount,currency:'ARS',days:b.days,quoted:stamp(),until:Date.now()+7*86400000});
   await db.write(k,row);return withoutPrivate(row);
  }
  if(action==='notify'){
   ensure(operator(token),'access');ensure(caps.mail,'mail_off');
   const {row}=await order(b.id);ensure(row.state==='quoted','state');
   const en=row.lang==='en';
   await sendMail(env,row.email,en?'TerraMind · Quote available':'TerraMind · Presupuesto disponible',
    (en?'Use your private reference to review the proposal.':'Usá tu código privado de solicitud para consultar la propuesta.')+'\n'+origin+(en?'/en':'/invertir')+'#orders',call);
   return {sent:true};
  }
  if(action==='track'||action==='pay'||action==='cancel'){
   const {k,row}=await order(b.id);
   ensure(valid(token)&&same(hash(token),row.customer),'access');
   if(action==='track')return {...withoutPrivate(row),canCancel:row.state==='quoted'&&!row.checkout};
   if(action==='cancel'){
    ensure(['requested','quoted'].includes(row.state)&&!row.checkout,'state');
    await db.remove(k,row._etag);
    return {ok:true};
   }
   ensure(row.state==='quoted'&&Date.now()<row.until&&b.consent===true,'state');
   ensure(caps.pay,'pay_off');
   if(!row.checkout){
    const url=origin+(row.lang==='en'?'/en':'/invertir')+'#orders';
    const pref=await mp(env,'checkout/preferences',{
     items:[{id:row.id,title:'TerraMind · Revisión de campo / Land review',quantity:1,currency_id:'ARS',unit_price:row.amount}],
     external_reference:row.id,notification_url:origin+'/api/desk?event=mp',
     back_urls:{success:url,pending:url,failure:url},expires:true,
     expiration_date_from:new Date().toISOString(),expiration_date_to:new Date(row.until).toISOString()
    },call);
    const collector=String(pref.collector_id??'');
    ensure(/^[1-9]\d{0,19}$/.test(collector)&&(!env.MP_COLLECTOR_ID||collector===String(env.MP_COLLECTOR_ID)),'payment');
    ensure(pref.external_reference===row.id&&pref.live_mode!==false,'payment');
    row.collector=collector;
    const dest=new URL(pref.init_point);
    ensure(['https://www.mercadopago.com.ar','https://mercadopago.com.ar'].includes(dest.origin),'payment');
    row.checkout=dest.href;
    await db.write(k,row);
   }
   return {url:row.checkout};
  }
  if(action==='payment-event'){
   ensure(caps.pay&&authenticEvent(b.headers,b.id,env.MP_WEBHOOK_SECRET),'access');
   const p=await mp(env,'v1/payments/'+b.id,null,call);
   ensure(String(p.id)===b.id,'payment');
   const {k,row}=await order(p.external_reference);
   const expected=row.collector||env.MP_COLLECTOR_ID;
   ensure(expected&&row.checkout&&verifiesPayment(p,row,expected),'payment');
   ensure(!row.payment||row.payment===b.id,'state');
   const status=p.status==='refunded'||p.status==='charged_back'||p.transaction_amount_refunded>0?'review':p.status==='approved'?'paid':null;
   if(status&&status!==row.state&&row.state!=='review'){
    Object.assign(row,{state:status,payment:b.id,updated:stamp()});
    await db.write(k,row);
   }
   return {ok:true};
  }
  ensure(false);
 };
}
