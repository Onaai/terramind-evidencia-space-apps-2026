import {areaVegetationAnalysis} from './global-area.js';
import {validateSnapshot} from './modis-snapshot.js';
export function study(snapshot,variable){
  if(!['ndvi','evi'].includes(variable))throw new Error('Índice inválido.');
  const {rows}=validateSnapshot(snapshot,snapshot.site.area);
  const result=areaVegetationAnalysis(rows,variable,2015,2025,'strict');
  const comparable=result.series.filter(r=>Number.isFinite(r.anomaly));
  const min=comparable.reduce((low,r)=>!low||r.anomaly<low.anomaly?r:low,null);
  if(!min)throw new Error('Sin fechas comparables.');
  return {...result,min,comparable:comparable.length};
}
export function cellColor(value){
  if(!Number.isFinite(value))return null;
  const base=[45,71,72],end=value<0?[255,173,79]:[142,238,181];
  const mix=Math.min(1,Math.abs(value)/0.2)**0.72;
  return 'rgb('+base.map((n,i)=>Math.round(n+(end[i]-n)*mix)).join(',')+')';
}
export function moveCell(i,key,length){
  const step={ArrowUp:-23,ArrowDown:23,ArrowLeft:-1,ArrowRight:1}[key];
  return step && i+step>=0 && i+step<length ? i+step : i;
}
