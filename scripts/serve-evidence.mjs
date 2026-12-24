import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import santafe from '../api/santafe.js';
import desk from '../api/desk.js';
import cadastre from '../api/cadastre.js';
import market from '../api/market.js';
import earth from '../api/earth.js';
import places from '../api/places.js';
import parcel from '../api/parcel.js';
import portfolio from '../api/portfolio.js';
import modis from '../api/modis.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../out');
const port=Number(process.env.PORT||4180);
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.json':'application/json;charset=utf-8','.md':'text/plain;charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg'};
const server=http.createServer(async(req,res)=>{
  try{
    const api=new URL(req.url,'http://localhost').pathname;
    if(api==='/api/santafe')return await santafe(req,res);
    if(api==='/api/desk')return await desk(req,res);
    if(api==='/api/cadastre')return await cadastre(req,res);
    if(api==='/api/market')return await market(req,res);
    if(new URL(req.url,'http://localhost').pathname==='/api/parcel')return await parcel(req,res);
    if(new URL(req.url,'http://localhost').pathname==='/api/portfolio')return await portfolio(req,res);
    if(new URL(req.url,'http://localhost').pathname==='/api/modis')return await modis(req,res);
    if(new URL(req.url,'http://localhost').pathname==='/api/places')return await places(req,res);
    if(new URL(req.url,'http://localhost').pathname==='/api/earth')return await earth(req,res);
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{'Allow':'GET, HEAD'});return res.end();}
    const requestPath=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const route=['/invertir','/en'].includes(requestPath)?'/invest.html':requestPath==='/operador'?'/operator.html':['/proyecto','/ruta','/evidencia','/tierras','/campos'].includes(requestPath)?requestPath+'.html':requestPath;
    const target=resolve(root,'.'+(route==='/'?'/index.html':route));
    if(!target.startsWith(root+sep)){res.writeHead(403);return res.end('Acceso fuera del sitio.');}
    const bytes=await readFile(target);
    res.writeHead(200,{'Content-Type':mime[extname(target)]||'application/octet-stream','Content-Length':bytes.length,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
    res.end(req.method==='HEAD'?undefined:bytes);
  }catch(error){res.writeHead(error.code==='ENOENT'?404:400);res.end('Recurso no disponible.');}
});
server.listen(port,'127.0.0.1',()=>console.log(`TerraMind Evidencia: http://127.0.0.1:${port}`));
process.on('SIGINT',()=>server.close(()=>process.exit(0)));
