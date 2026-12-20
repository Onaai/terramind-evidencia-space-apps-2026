import {climateCells,areaKm2} from './global-area.js';
import {coordinates} from './global-data.js';
import {archiveFor} from './modis-snapshot.js';
import {tasksFor} from './modis-jobs.js';

export function requestPlan(site,indicator){
  coordinates(site.lat,site.lon);
  const area=site.area?areaKm2(site.area):null;
  if(['temp','precip'].includes(indicator)){
    const blocks=area===null?1:climateCells(site.area).length;
    return {area,source:'POWER',blocks,requests:blocks,archive:false};
  }
  if(!['ndvi','evi'].includes(indicator))throw Error('Indicador desconocido.');
  const plan=tasksFor(site,'cog'),archive=!!archiveFor(site.area);
  return {area,source:'MODIS',blocks:plan.tiles.length,requests:archive?0:plan.tasks.length,archive};
}
export function describePlan(plan){
  const place=plan.area===null?'Punto':plan.area.toLocaleString('es-AR',{maximumFractionDigits:2})+' km²';
  if(plan.archive)return place+' · Archivo verificado con 253 fechas. Una lectura local del sitio, sin solicitudes en vivo.';
  const climate=plan.source==='POWER',unit=climate?'celda':'bloque';
  const job=plan.blocks+' '+unit+(plan.blocks===1?'':'s')+(climate?'':' × 253 fechas');
  return place+' · '+job+' · '+plan.requests.toLocaleString('es-AR')+' solicitud'+(plan.requests===1?'':'es')+' a la API de TerraMind antes de caché y reintentos.';
}
