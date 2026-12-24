import {asMulti,area,bbox} from '../out/geo.js';
import {locate} from '../out/land-model.js';
const portals={
 '06':{url:'https://geo.arba.gov.ar/geoserver/idera/wfs',type:'idera:Parcela',bounds:[-63.5,-41.3,-56.4,-33.1]},
 '30':{url:'https://geoserver.ater.gob.ar/geoserver/sit_catastro/ows',type:'sit_catastro:vwm_parcelario_base',bounds:[-60.9,-34.2,-57.7,-30]}
};
export async function identify(province,x,y,request=fetch){
 const p=Object.hasOwn(portals,province)&&portals[province];
 if(!p||![x,y].every(Number.isFinite)||x<p.bounds[0]||y<p.bounds[1]||x>p.bounds[2]||y>p.bounds[3])throw Error('outside');
 const b=[x-.00001,y-.00001,x+.00001,y+.00001,'EPSG:4326'];
 const q=new URLSearchParams({service:'WFS',version:'1.0.0',request:'GetFeature',typeName:p.type,srsName:'EPSG:4326',outputFormat:'application/json',maxFeatures:'35',bbox:b.join(',')});
 const r=await request(p.url+'?'+q,{signal:AbortSignal.timeout(18000)});
 if(!r.ok)throw Error('network');
 const result=await r.json(),a=result.features;
 if(!a||a.length>=35||result.numberMatched>a.length)throw Error('partial');
 const hits=a.filter(f=>locate({a:{polygons:asMulti(f.geometry)}},[x,y]));
 if(hits.length!==1)throw Error('ambiguous');
 const {geometry,properties:t}=hits[0],shape=asMulti(geometry);
 if(!(area(shape)>0)||shape.flat(2).length>25000)throw Error('partial');
 const code=province==='06'?t.cca:[t.departamento,t.partida].join(' / ');
 if(!code||!bbox(shape).every(Number.isFinite))throw Error('partial');
 return {shape,code:String(code),agency:province==='06'?'ARBA':'ATER',status:String(t.estado||t.tpa||''),checked:new Date().toISOString()};
}
export default async function cadastre(req,res){
 res.setHeader('Content-Type','application/json;charset=utf-8');
 if(req.method!=='GET'){res.statusCode=405;return res.end('{}');}
 const q=new URL(req.url,'https://localhost').searchParams;
 try{const d=await identify(q.get('province'),Number(q.get('x')),Number(q.get('y')));
 res.setHeader('Cache-Control','public,s-maxage=21600');
 res.end(JSON.stringify(d));
 }catch(e){res.statusCode=422;res.end(JSON.stringify({error:['outside','partial','ambiguous'].includes(e.message)?e.message:'network'}));}
}