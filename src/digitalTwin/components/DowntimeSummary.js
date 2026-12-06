"use client"
import {useEffect,useState} from 'react';
import {aggregateLevel,hierarchyRows,scopedCatalogue,cascadeRows,cascadeCatalogue,chooseCascade} from '../models/downtimeHierarchy';

export const LEVEL_COLOURS=['#654236','#2563a6','#168075','#c17a22','#8552a1'];
const LEVEL_NAMES=['Downtime Type','Delay Category','Classification','Subcategory','Specific Reason'];

export function BarChart({title,bars,level,metric='hours',scopeLabel,onSelect,selection,colour,context=''}){
  const left=174,plot=206,width=440,rowHeight=25,top=10,height=Math.max(148,top+bars.length*rowHeight+38),axisY=height-26;
  const unit=metric==='volume'?'t':metric==='hours'?'h':'%';
  const amount=bar=>metric==='percentage'?bar.share:bar.hours,maximum=Math.max(1,...bars.map(amount));
  const total=bars.reduce((sum,bar)=>sum+bar.hours,0);
  const choose=bar=>onSelect(bar);
  return <figure className="dt-compact-chart dt-analysis-chart" aria-label={title} style={{'--level-colour':colour}}>
    <figcaption><div><strong>{title}</strong><small title={scopeLabel}>Equipment: {scopeLabel}</small>{context&&<small className="dt-chart-context" title={context}>{context}</small>}</div><span>{total.toFixed(2)} {metric==='volume'?'t':'h'}</span></figcaption>
    <div className="dt-compact-plot">{bars.length?<svg viewBox={`0 0 ${width} ${height}`} role="group" aria-label={`${title}, ${metric==='volume'?'production tonnes':metric==='hours'?'downtime hours':'percentage of downtime'}`}>
      {[0,maximum/2,maximum].map(tick=><g key={tick} aria-hidden="true"><line x1={left+tick/maximum*plot} x2={left+tick/maximum*plot} y1={top} y2={axisY} className="dt-chart-grid"/><text x={left+tick/maximum*plot} y={axisY+17} textAnchor="middle" className="dt-chart-axis">{Number(tick.toFixed(1))}{unit}</text></g>)}
      {bars.map((bar,index)=>{const y=top+index*rowHeight,active=selection?.key===bar.key&&selection?.level===level;
        return <g key={bar.key} className="dt-chart-bar" role="button" tabIndex={0} aria-pressed={!!active} aria-label={`${bar.label}, ${bar.hours.toFixed(2)} ${metric==='volume'?'tonnes':'hours'}, ${bar.share.toFixed(1)} percent, ${bar.eventCount} records`}
          onClick={()=>choose(bar)} onKeyDown={event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();choose(bar);}}}>
          <title>{`${bar.label}: ${bar.hours.toFixed(2)} ${metric==='volume'?'t':'h'} · ${bar.share.toFixed(1)}% · ${bar.eventCount} records`}</title><rect className="dt-chart-hit" x="0" y={y} width={width} height={rowHeight}/>
          <text x={left-9} y={y+15} textAnchor="end" className="dt-chart-label">{bar.label.length>27?`${bar.label.slice(0,26)}…`:bar.label}</text>
          <rect className="dt-chart-value" x={left} y={y+5} width={bar.hours?Math.max(1,amount(bar)/maximum*plot):0} height="13" rx="1" style={{fill:colour}}/>
          <text x={left+amount(bar)/maximum*plot+6} y={y+16} className="dt-chart-percent">{amount(bar).toFixed(1)}{unit}</text>
        </g>;})}
    </svg>:<p className="dt-compact-empty">{metric==='volume'?'No approved production capture matches this scope.':'No matching downtime or configured codes.'}</p>}</div>
  </figure>;
}

export default function DowntimeSummary({rows,asOf,catalogue=[],scopeLabel='All equipment',scopeKey=''}){
  const [view,setView]=useState('explore'),[metric,setMetric]=useState('hours'),[path,setPath]=useState([]),[levelChoices,setLevelChoices]=useState({});
  useEffect(()=>{setPath([]);setLevelChoices({});},[scopeKey]);
  const total=rows.reduce((sum,event)=>sum+event.periodDurationHours,0),ongoing=rows.filter(event=>!event.eventEnd).length;
  const drillRows=hierarchyRows(rows,path),nextLevel=Math.min(5,path.length+1),drillCatalogue=scopedCatalogue(catalogue,path);
  const terminal=path.length===5||(path.length>0&&!drillRows.some(event=>event.classificationPath?.[path.length]||event[`categoryLevel${path.length+1}`])&&!drillCatalogue.some(code=>code.level===path.length+1));
  const detail=level=>{
    const levelRows=cascadeRows(rows,levelChoices,level),levelCatalogue=cascadeCatalogue(catalogue,levelChoices,level);
    const context=Object.entries(levelChoices).filter(([key])=>Number(key)<level).sort(([a],[b])=>Number(a)-Number(b)).map(([,value])=>value.label).join(' › ');
    return <BarChart key={level} title={`Level ${level} — ${LEVEL_NAMES[level-1]}`} bars={aggregateLevel(levelRows,level,levelCatalogue)} level={level} metric={metric} scopeLabel={scopeLabel} context={context} colour={LEVEL_COLOURS[level-1]} selection={levelChoices[level]?{...levelChoices[level],level}:null} onSelect={bar=>setLevelChoices(previous=>chooseCascade(previous,level,bar))}/>;
  };
  return <section className="dt-compact-summary">
    <div className="dt-compact-summary-head"><h3>Downtime analysis</h3><span>{total.toFixed(2)} h · {rows.length} events · {new Set(rows.map(event=>event.assetId)).size} equipment</span>
      <div className="dt-analysis-units" role="group" aria-label="Chart units">{[['hours','Hours'],['percentage','%']].map(([key,label])=><button type="button" key={key} aria-pressed={metric===key} onClick={()=>setMetric(key)}>{label}</button>)}</div>
    </div>
    <nav className="dt-analysis-views" aria-label="Analysis view"><button type="button" aria-pressed={view==='explore'} onClick={()=>setView('explore')}>Explore hierarchy</button><button type="button" aria-pressed={view==='overview'} onClick={()=>setView('overview')}>Detailed levels</button></nav>
    {view==='explore'?<>
      <div className="dt-hierarchy-path" aria-label="Hierarchy selections"><button type="button" onClick={()=>setPath([])}>All downtime</button>{path.map((part,index)=><button type="button" key={`${index}:${part.key}`} title="Deselect this category and its children" onClick={()=>setPath(path.slice(0,index))}>× {part.label}</button>)}{path.length>0&&<button type="button" onClick={()=>setPath(path.slice(0,-1))}>← Back one level</button>}</div>
      <div className="dt-large-drill-chart">{terminal?<div className="dt-compact-empty">End of this branch. Deselect a category above to explore another branch.</div>:<BarChart title={`Level ${nextLevel} — ${LEVEL_NAMES[nextLevel-1]}`} bars={aggregateLevel(drillRows,nextLevel,drillCatalogue)} level={nextLevel} metric={metric} scopeLabel={scopeLabel} context={path.map(p=>p.label).join(' › ')} colour={LEVEL_COLOURS[nextLevel-1]} onSelect={bar=>setPath([...path,{key:bar.key,label:bar.label}])}/>}</div>
    </>:<>
      <div className="dt-cascade-toolbar"><span>Select a bar to filter the next level; select it again to restore the broader view.</span>{Object.keys(levelChoices).length>0&&<button type="button" onClick={()=>setLevelChoices({})}>Reset level selections</button>}</div>
      <section className="dt-level-section" aria-label="Levels 1 to 3"><h4>Levels 1–3</h4><div className="dt-detailed-row dt-detailed-row-three">{[1,2,3].map(detail)}</div></section>
      <section className="dt-level-section" aria-label="Levels 4 to 5"><h4>Levels 4–5</h4><div className="dt-detailed-row dt-detailed-row-two">{[4,5].map(detail)}</div></section>
    </>}
    <p className="dt-compact-chart-footer">Selections filter the charts without opening the table. Matching classification labels are combined across master-code versions.{ongoing>0&&` ${ongoing} ongoing event(s); provisional hours as of ${new Date(asOf).toLocaleString()}.`}</p>
  </section>;
}
