"use client"
import { useState } from 'react';
import { aggregateReport, contributorRows } from '../models/downtimeReporting';

const DIMENSIONS = {
  level1:'Downtime Type',level2:'Delay Category',level3:'Classification',
  level4:'Subcategory',level5:'Specific Reason',group:'Equipment Group',
  asset:'Asset ID',site:'Operating Site',shift:'Shift',crew:'Crew',
};

function Breakdown({title,rows,dimension,onSelect,selection,equipmentKey=null,chartHeight}) {
  const bars=aggregateReport(rows,dimension);
  const hours=bars.reduce((sum,bar)=>sum+bar.hours,0);
  const width=440,left=174,plot=206,top=10,rowHeight=25;
  const height=Math.max(chartHeight,top+bars.length*rowHeight+38);
  const maximum=bars.length?Math.max(10,Math.ceil(bars[0].share/10)*10):100;
  const ticks=[0,maximum/2,maximum];
  const axisY=height-26;
  const choose=bar=>onSelect({dimension,key:bar.key,label:bar.label,title,equipmentKey});
  return <figure className="dt-compact-chart" aria-label={title}>
    <figcaption><strong>{title}</strong><span>{hours.toFixed(2)} h</span></figcaption>
    <div className="dt-compact-plot">
      {bars.length?<svg viewBox={`0 0 ${width} ${height}`} role="group" aria-label={`${title}: downtime percentage by ${DIMENSIONS[dimension]||'classification'}`}>
        {ticks.map(tick=><g key={tick} aria-hidden="true">
          <line x1={left+tick/maximum*plot} x2={left+tick/maximum*plot} y1={top} y2={axisY} className="dt-chart-grid"/>
          <text x={left+tick/maximum*plot} y={axisY+17} textAnchor="middle" className="dt-chart-axis">{tick}%</text>
        </g>)}
        {bars.map((bar,index)=>{
          const y=top+index*rowHeight;
          const active=selection?.dimension===dimension&&selection?.key===bar.key&&selection?.equipmentKey===equipmentKey;
          const label=bar.label.length>27?`${bar.label.slice(0,26)}…`:bar.label;
          return <g key={bar.key} className="dt-chart-bar" role="button" tabIndex={0} aria-pressed={!!active}
            aria-label={`${title}: ${bar.label}, ${bar.share.toFixed(1)} percent, ${bar.hours.toFixed(2)} hours, ${bar.eventCount} records. View records.`}
            onClick={()=>choose(bar)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();choose(bar);}}}>
            <title>{`${bar.label}: ${bar.hours.toFixed(2)} hours · ${bar.share.toFixed(1)}% · ${bar.eventCount} records`}</title>
            <rect className="dt-chart-hit" x="0" y={y} width={width} height={rowHeight}/>
            <text x={left-9} y={y+15} textAnchor="end" className="dt-chart-label">{label}</text>
            <rect className="dt-chart-value" x={left} y={y+5} width={Math.max(1,bar.share/maximum*plot)} height="13" rx="1"/>
            <text x={left+bar.share/maximum*plot+6} y={y+16} className="dt-chart-percent">{bar.share.toFixed(1)}%</text>
          </g>;
        })}
      </svg>:<div className="dt-compact-empty">No downtime in this selection.</div>}
    </div>
  </figure>;
}

export default function DowntimeSummary({rows,asOf,onSelect,selection,dimension='level4'}) {
  const [page,setPage]=useState(0);
  const equipment=aggregateReport(rows,'equipment');
  const paginated=equipment.length+1>10;
  const pageSize=paginated?9:equipment.length;
  const pageCount=paginated?Math.ceil(equipment.length/pageSize):1;
  const currentPage=Math.min(page,pageCount-1);
  const visible=paginated?equipment.slice(currentPage*pageSize,currentPage*pageSize+pageSize):equipment;
  const total=rows.reduce((sum,row)=>sum+row.periodDurationHours,0);
  const contributors=aggregateReport(rows,dimension);
  const maxBars=Math.max(contributors.length,...visible.map(group=>aggregateReport(contributorRows(rows,'equipment',group.key),dimension).length),1);
  const chartHeight=10+maxBars*25+38;
  const ongoing=rows.filter(row=>!row.eventEnd).length;
  return <section className="dt-compact-summary">
    <div className="dt-compact-summary-head"><h3>Downtime analysis <span>· {DIMENSIONS[dimension]||'Classification'}</span></h3>
      <span>{total.toFixed(2)} h <i>·</i> {rows.length} events <i>·</i> {new Set(rows.map(row=>row.assetId)).size} equipment</span>
    </div>
    <div className="dt-compact-chart-grid">
      <Breakdown title="All equipment" rows={rows} dimension={dimension} onSelect={onSelect} selection={selection} chartHeight={chartHeight}/>
      {visible.map(group=><Breakdown key={group.key} title={group.label} equipmentKey={group.key} rows={contributorRows(rows,'equipment',group.key)} dimension={dimension} onSelect={onSelect} selection={selection} chartHeight={chartHeight}/>)}
    </div>
    <div className="dt-compact-chart-footer"><span>Share of downtime within each chart. Click a bar for records; hover for hours.</span>
      {paginated&&<div className="dt-actions"><button type="button" className="dt-button dt-button-small" aria-label="Previous equipment charts" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>←</button>
        <span>{currentPage*pageSize+1}–{Math.min(currentPage*pageSize+pageSize,equipment.length)} of {equipment.length} equipment types</span>
        <button type="button" className="dt-button dt-button-small" aria-label="Next equipment charts" disabled={currentPage===pageCount-1} onClick={()=>setPage(currentPage+1)}>→</button></div>}
    </div>
    {contributors[0]&&<p className="dt-compact-observation"><strong>Largest contributor:</strong> {contributors[0].label} — {contributors[0].hours.toFixed(2)} h ({contributors[0].share.toFixed(1)}%).
      {ongoing>0&&<span> {ongoing} ongoing event(s); provisional hours as of {new Date(asOf).toLocaleString()}.</span>}</p>}
  </section>;
}
