// One SCIT WMS view for the current map extent. No feature download or storage.
export function imageUrl(params){
 const [w,s,e,n]=String(params.get('b')).split(',').map(Number);
 const width=Number(params.get('w')),height=Number(params.get('h'));
 if(![width,height].every(v=>Number.isInteger(v)&&v>=100&&v<=1100)
  ||![w,s,e,n].every(Number.isFinite)||w>=e||s>=n||w< -64||s< -35||e> -57.7||n> -27
  ||e-w>.24||n-s>.18)throw Error('extent');
 const q=new URLSearchParams({SERVICE:'WMS',VERSION:'1.1.1',REQUEST:'GetMap',LAYERS:'scit_parcelas,scit_parcelas_identificador',STYLES:'',FORMAT:'image/png',TRANSPARENT:'TRUE',SRS:'EPSG:4326',WIDTH:width,HEIGHT:height,BBOX:[w,s,e,n].join(',')});
 return 'https://aswe.santafe.gov.ar/idesf/wms?'+q;
}
export default async function image(req,res){
 res.setHeader('Cache-Control','private,no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Cross-Origin-Resource-Policy','same-origin');
 if(req.method!=='GET'){res.statusCode=405;return res.end();}
 try{
  const url=imageUrl(new URL(req.url,'https://localhost').searchParams);
  const request=target=>fetch(target,{redirect:'error',signal:AbortSignal.timeout(14000)});
  let result;
  try{
   result=await request(url);
   if(!result.ok||!result.headers.get('content-type')?.includes('image/png'))throw Error('upstream');
  }catch{
   result=await request(url.replace('aswe.santafe.gov.ar','aswe.santafe.gob.ar'));
  }
  if(!result.ok)throw Error('upstream');
  if(!result.headers.get('content-type')?.includes('image/png'))throw Error('format');
  const data=Buffer.from(await result.arrayBuffer());
  if(data.length>3500000||data.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('format');
  res.setHeader('Content-Type','image/png');res.end(data);
 }catch(e){
  res.setHeader('X-Map-Status',['upstream','extent','format'].includes(e.message)?e.message:e.name==='TimeoutError'?'timeout':e.cause?.code==='UND_ERR_CONNECT_TIMEOUT'?'connection-timeout':'network');
  res.statusCode=e.message==='extent'?400:502;res.end();}
}
