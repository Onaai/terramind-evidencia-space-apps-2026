import {analyze} from './evidence-science.js';
import {analyzePrecipitation} from './precipitation-science.js';

export function pilotReport(vegetation,precipitation,quality='strict'){
  const params={startYear:2015,endYear:2025};
  const modis=analyze(vegetation.points,{...params,quality,variable:'ndvi'});
  const rain=analyzePrecipitation(precipitation.points,params);
  const years=modis.annual.map((year,i)=>({
    year:year.year,rain:rain.annual[i],vegetation:year,
    months:rain.series.filter(r=>r.year===year.year),
    observations:modis.series.filter(r=>r.year===year.year)
  }));
  return {quality,modis,rain,years,excluded:modis.series.filter(r=>!r.accepted)};
}

export function auditCSV(report){
  return ['date,quality,ndvi,accepted,represented_days,reliability,vi_quality,reasons',
    ...report.modis.series.map(r=>[r.date,report.quality,r.value??'',r.accepted,r.accepted?r.daysRepresented:0,
      r.reliability??'',r.viQuality??'','"'+r.reasons.join(' | ').replaceAll('"','""')+'"'].join(','))
  ].join('\n');
}

