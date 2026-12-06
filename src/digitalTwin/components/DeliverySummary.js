import {useEffect,useMemo,useState} from 'react';
import {BarChart,LEVEL_COLOURS} from './DowntimeSummary';
import DowntimeDateRange from './DowntimeDateRange';
import {calculateDelivery,deliveryBars} from '../models/deliveryPerformance';
import '../styles/Downtime.css';
const label=(rows,id)=>rows.find(r=>(r.id||r.assetId)===id)?.name||id||'Not recorded';
export default function DeliverySummary({source,filters,onFiltersChange,asOf=Date.now()}){
  const [path,setPath]=useState([]),{data,loading,error}=source;
  const scopeKey=JSON.stringify(filters);
  useEffect(()=>{setPath([]);},[scopeKey]);
  const result=useMemo(()=>calculateDelivery(data,filters,asOf),[data,scopeKey,asOf]);
  const rows=result.productionRows.map(row=>({...row,siteName:label(data.sites,row.siteId),groupName:label(data.groups,row.groupId),assetName:label(data.assets,row.assetId)}));
  const amounts=deliveryBars(rows,path),sum=amounts.reduce((s,b)=>s+b.value,0),level=path.length+1;
  const choices=(key,items)=>[...new Map(items.filter(r=>r[key]).map(r=>[r[key],key==='siteId'?label(data.sites,r[key]):key==='groupId'?label(data.groups,r[key]):`${r.assetNumber||data.assets.find(a=>(a.assetId||a.id)===r[key])?.internalNumber||r[key]} · ${label(data.assets,r[key])}`])).entries()];
  const scopeRows=data.assets.filter(a=>a.resourceKind==='asset'||!a.resourceKind).map(a=>({...a,assetId:a.assetId||a.id,groupId:a.groupId||a.equipmentGroupId})).concat(rows);
  const pick=(key,value)=>onFiltersChange({...filters,[key]:value,...(key==='siteId'?{groupId:'',assetId:''}:key==='groupId'?{assetId:''}:{})});
  const select=(key,title,items)=><label className="dt-field"><span>{title}</span><select value={filters[key]||''} onChange={e=>pick(key,e.target.value)}><option value="">All {title.toLowerCase()}</option>{items.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>;
  const format=value=>value===null?'—':value.toLocaleString(undefined,{maximumFractionDigits:2});
  return <section className="dt-delivery-summary" aria-label="Delivery source analysis">
    <section className="dt-compact-filterbar"><div className="dt-compact-filterline dt-downtime-scope-line">
      {select('siteId','Site',choices('siteId',scopeRows))}
      {select('groupId','Equipment group',choices('groupId',scopeRows.filter(r=>!filters.siteId||r.siteId===filters.siteId)))}
      {select('assetId','Equipment',choices('assetId',scopeRows.filter(r=>(!filters.siteId||r.siteId===filters.siteId)&&(!filters.groupId||r.groupId===filters.groupId))))}
      <DowntimeDateRange from={filters.from} to={filters.to} onChange={range=>onFiltersChange({...filters,...range})}/>
      <button type="button" className="dt-button dt-button-small" onClick={()=>onFiltersChange({...filters,siteId:'',groupId:'',assetId:'',resetDate:true})}>Clear filters</button>
    </div></section>
    {error&&<p role="alert">Some source data could not be loaded: {error}</p>}
    {loading?<p>Loading linked source records…</p>:<>
      <div className="dt-delivery-metrics">{[['Availability',result.availability,'%',`${format(result.scheduled)} shift hours − ${format(result.engineering)} Engineering hours`],['Utilisation',result.utilisation,'%',`${format(result.engineeringHours)} Engineering hours − ${format(result.productionDowntime)} Production delay hours`],['Production volume',result.production,'t','Approved accepted output only'],['Output per rand',result.outputPerRand,'t/R','Production volume ÷ Finance Cost of Sales']].map(([title,value,unit,explanation])=><article key={title}><small>{title}</small><strong>{format(value)} {value===null?'':unit}</strong><small>{explanation}</small></article>)}</div>
      <div className="dt-hierarchy-path"><button type="button" onClick={()=>setPath([])}>All production</button>{path.map((part,i)=><button type="button" key={i} title="Deselect this category and its children" onClick={()=>setPath(path.slice(0,i))}>× {part.label}</button>)}</div>
      <div className="dt-large-drill-chart">{level>4?<p>End of this branch. Deselect a category above to explore another branch.</p>:<BarChart title={`Production volume · ${['Site','Equipment group','Equipment','Activity'][level-1]}`} bars={amounts.map(b=>({...b,hours:b.value,share:sum?b.value/sum*100:0,eventCount:rows.length}))} level={level} metric="volume" scopeLabel={filters.assetId?label(data.assets,filters.assetId):'All equipment'} context={path.map(p=>p.label).join(' › ')} colour={LEVEL_COLOURS[level-1]} onSelect={bar=>setPath([...path,{key:bar.key,label:bar.label}])}/>}</div>
      <p className="dt-analysis-hint">Shift exposure uses saved active shift definitions and registered equipment, up to the current time. Only Engineering reduces availability; only Production reduces utilisation. Output per rand uses full calendar months and company scope. Enter production targets in tonnes and output-per-rand targets in t/R; old targets in other units are retained for reference.</p>
      {result.warnings.map(w=><p className="dt-analysis-hint" key={w}>{w}</p>)}
    </>}
  </section>;
}
