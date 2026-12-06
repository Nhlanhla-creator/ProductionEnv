import React from 'react';

/** The same reporting shortcuts used above the KPI tables. */
export default function ChartPeriodFilters({periods,period,onChange,hasCustomRange=false}){
  return <nav aria-label="Chart reporting period" style={{display:'flex',gap:5,flexWrap:'wrap',padding:6,marginBottom:18,borderRadius:10,background:'#f1eeeb'}}>
    {periods.map(option=><button key={option.key} type="button" aria-pressed={period===option.key} disabled={option.key==='custom'&&!hasCustomRange}
      title={option.key==='custom'&&!hasCustomRange?'Select a custom date range above the table first':undefined}
      onClick={()=>onChange(option.key)} style={{font:'inherit',fontSize:12,padding:'8px 11px',borderRadius:7,border:'1px solid transparent',background:period===option.key?'white':'transparent',color:'#4a352f',fontWeight:period===option.key?700:500,cursor:option.key==='custom'&&!hasCustomRange?'default':'pointer',opacity:option.key==='custom'&&!hasCustomRange?0.45:1,boxShadow:period===option.key?'0 1px 4px #38271c15':'none'}}>{option.label}</button>)}
  </nav>;
}
