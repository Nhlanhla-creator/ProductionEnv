/** Monthly risk-adjusted pipeline capture is the Commercial source of truth.
 * Undated legacy values are used only in the explicitly recorded legacy year.
 * A missing source stays blank; it is never copied into every future month.
 */
export function pipelineRevenue(pipeline,meta,year,month){
  const dated=pipeline?.annualData?.[year];
  const source=dated||((Number(meta?.legacySourceYear)===Number(year))?pipeline:null);
  const raw=source?.pipelineData?.riskValue?.actual?.[month];
  return raw!==null&&raw!==undefined&&raw!==''&&Number.isFinite(Number(raw))?Number(raw):null;
}
export function commercialForecastDocs(docs,pipeline,meta,now=new Date()){
  const out={...docs};
  Object.entries(docs).forEach(([key,value])=>{
    if(!key.startsWith('_pnlManual_'))return;
    const year=Number(key.slice('_pnlManual_'.length)),salesForecast=[...(value.salesForecast||Array(12).fill(null))];
    for(let month=0;month<12;month++)if(year>now.getFullYear()||year===now.getFullYear()&&month>now.getMonth())salesForecast[month]=pipelineRevenue(pipeline,meta,year,month);
    out[key]={...value,salesForecast};
  });return out;
}
