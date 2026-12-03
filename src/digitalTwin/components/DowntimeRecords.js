"use client"
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { listCaptureAssets, getDowntimeEventAudit } from '../services/downtimeService';
import { listGroups, listOperatingSites } from '../services/resourceService';
import { listShifts } from '../services/shiftCaptureService';
import { filterReport } from '../models/downtimeReporting';
import { listDowntimeMasters } from '../services/downtimeMasterService';
import DowntimeRegisterTable from './DowntimeRegisterTable';
import { generateDowntimeSamples } from "../models/downtimeSamples";
import { delayCatalogue } from "../models/delayCatalogue";
import { downtimeScopeOptions } from "../models/downtimeHierarchy";
import DowntimeDateRange from "./DowntimeDateRange";
import DowntimeSummary from './DowntimeSummary';
import DowntimeDialog from './DowntimeDialog';
import '../styles/Downtime.css';

const blank = () => ({siteId:'',groupId:'',assetId:'',from:'',to:''});
const stamp = value => value ? new Date(value).toLocaleString() : 'Ongoing';

export default function DowntimeRecords({tenantId,initialAssetId='',initialRange=null,mode='output',onNavigate,onCorrect,onOpenAsset,onRecord,onCloseEvent}) {
  const [masters,setMasters]=useState([]), [tableIds,setTableIds]=useState(null), [tableReset,setTableReset]=useState(0);
  const [events,setEvents]=useState([]), [assets,setAssets]=useState([]), [groups,setGroups]=useState([]), [sites,setSites]=useState([]), [shifts,setShifts]=useState([]);
  const [filters,setFilters]=useState(()=>({...blank(),siteId:initialRange?.siteId||'',groupId:initialRange?.groupId||'',from:initialRange?.from||'',to:initialRange?.to||'',assetId:initialAssetId}));
  const [asOf,setAsOf]=useState(Date.now()), [loading,setLoading]=useState(true), [error,setError]=useState(''), [audit,setAudit]=useState(null);
  const [sampleRecords,setSampleRecords]=useState(null);
  const [scopeReset,setScopeReset]=useState(0);
  const summary=mode==='summary';
  useEffect(()=>{
    let live=true;setError('');setAssets([]);setGroups([]);setSites([]);setShifts([]);setMasters([]);
    if(!tenantId)return undefined;
    Promise.all([listCaptureAssets(tenantId,{includeInactive:true}),listGroups(tenantId,{status:null}),listOperatingSites(tenantId,{activeOnly:false}),listShifts(tenantId),listDowntimeMasters(tenantId)])
      .then(([a,g,s,h,m])=>{if(live){setAssets(a);setGroups(g);setSites(s);setShifts(h);setMasters(m);}})
      .catch(e=>{if(live)setError(e.message);});
    return()=>{live=false;};
  },[tenantId]);
  useEffect(()=>{const timer=setInterval(()=>setAsOf(Date.now()),30000);return()=>clearInterval(timer);},[]);
  useEffect(()=>{
    setLoading(true);setEvents([]);
    if(!tenantId){setLoading(false);return undefined;}
    return onSnapshot(collection(db,'digitalTwinTenants',tenantId,'downtimeEvents'),snapshot=>{
      setAsOf(Date.now());setEvents(snapshot.docs.map(doc=>({...doc.data(),id:doc.id})));setLoading(false);
    },e=>{setError(e.message);setLoading(false);});
  },[tenantId]);
  const enriched=useMemo(()=>(sampleRecords||events).map(event=>{
    const asset=assets.find(a=>(a.assetId||a.id)===event.assetId);
    const master=masters.find(m=>m.id===event.masterListId);
    return {...event,assetName:asset?.name||event.assetName,assetNumber:asset?.internalNumber||event.assetNumber,
      equipmentTypeId:asset?.equipmentTypeId||event.equipmentTypeId,
      equipmentLabel:asset?.name||event.assetName,
      assetOperatingHours:asset?.operatingHours??null,
      masterName:master?.published?.name||master?.draft?.name||event.masterListId,
      groupName:groups.find(g=>(g.id||g.groupId)===event.groupId)?.name||event.groupName||event.groupId,
      siteName:sites.find(site=>site.id===event.siteId)?.name||event.siteName||event.siteId,
      shiftName:shifts.find(shift=>shift.id===event.shiftId)?.name||event.shiftName||event.shiftId};
  }),[events,assets,groups,sites,shifts,masters,sampleRecords]);
  const scope=useMemo(()=>downtimeScopeOptions(enriched,sampleRecords?[]:assets,sampleRecords?[]:groups,sampleRecords?[]:sites,filters),[enriched,assets,groups,sites,filters,sampleRecords]);
  const catalogue=useMemo(()=>sampleRecords?[]:delayCatalogue(masters,scope.catalogueAssets,{}),[masters,scope,sampleRecords]);
  const report=useMemo(()=>{
    try{return {rows:filterReport(enriched,{...filters,asOf}).sort((a,b)=>Date.parse(b.eventStart)-Date.parse(a.eventStart)),error:''};}
    catch(e){return {rows:[],error:e.message};}
  },[enriched,filters,asOf]);
  const onVisibleRowsChange=useCallback(visible=>{
    const ids=visible.map(event=>event.id);
    setTableIds(old=>JSON.stringify(old)===JSON.stringify(ids)?old:ids);
  },[]);
  const tableRows=tableIds===null?report.rows:report.rows.filter(event=>tableIds.includes(event.id));
  const total=tableRows.reduce((sum,event)=>sum+event.periodDurationHours,0);
  const pick=(key,value)=>{setFilters(old=>({...old,[key]:value,...(key==='siteId'?{groupId:'',assetId:''}:key==='groupId'?{assetId:''}:{})}));setTableIds(null);setTableReset(x=>x+1);};
  const reset=()=>{setScopeReset(value=>value+1);setFilters(blank());setTableIds(null);setTableReset(x=>x+1);};
  const resetTableSelection=()=>{setTableIds(null);setTableReset(x=>x+1);};
  const auditEvent=async event=>{
    setError('');try{setAudit({event,rows:await getDowntimeEventAudit(tenantId,event.eventId||event.id)});}catch(e){setError(e.message);}
  };
  const selectOptions=(key,label,options)=> <label className="dt-field" key={key}><span>{label}</span><select value={filters[key]} onChange={event=>pick(key,event.target.value)}>
    <option value="">All {label.toLowerCase()}</option>{options.map(([id,name])=><option key={id} value={id}>{name}</option>)}
    {filters[key]&&!options.some(([id])=>id===filters[key])&&<option value={filters[key]}>{filters[key]==='__none__'?'Not recorded':filters[key]}</option>}
  </select></label>;
  return <section className={`dt-workspace ${summary?'dt-summary-workspace':''}`}>
    <div className="dt-heading"><div><h2>{summary?'Downtime Summary Output':'Downtime Summary Table'}</h2><p>{summary?'':'Review, filter and export captured downtime.'}</p></div>
      <button type="button" className="dt-button dt-button-primary" onClick={()=>onRecord?onRecord():onNavigate?.('capture',{view:'record'})}>+ Record downtime</button></div>
    <div className="dt-actions" style={{marginBottom:10}}><button type="button" className="dt-button dt-button-small" onClick={()=>{setSampleRecords(generateDowntimeSamples());reset();}}>Load downtime test data</button>{sampleRecords&&<><strong className="dt-badge">TEST PREVIEW · 10 Planned + 10 Unplanned · one site · three assets</strong><button type="button" className="dt-button dt-button-small" onClick={()=>{setSampleRecords(null);reset();}}>Return to live records</button><small>Unplanned: 4 Engineering, 3 Production, 3 Standby. No live records are changed.</small></>}</div>
    {(error||report.error)&&<div role="alert" className="dt-notice dt-notice-error">{error||report.error}</div>}
    <section className="dt-compact-filterbar" aria-label="Downtime scope filters">
      <div className="dt-compact-filterline dt-downtime-scope-line">
        {selectOptions('siteId','Site',scope.sites)}
        {selectOptions('groupId','Equipment group',scope.groups)}
        {selectOptions('assetId','Equipment',scope.assets)}
        <button type="button" className="dt-button dt-button-small" onClick={reset}>Clear filters</button>
        <DowntimeDateRange from={filters.from} to={filters.to} onChange={range=>{setFilters(old=>({...old,...range}));resetTableSelection();}}/>
      </div>
    </section>
    {summary&&(loading&&!sampleRecords?<div className="dt-empty">Loading downtime charts…</div>:<DowntimeSummary scopeKey={JSON.stringify([tenantId,filters,!!sampleRecords,scopeReset])} scopeLabel={scope.scopeLabel} catalogue={catalogue} rows={report.rows} asOf={asOf}/>)}
    {!summary&&<section className="dt-panel" aria-label="Downtime source records" style={{scrollMarginTop:24}}>
      <div className="dt-panel-head"><h3>Downtime records</h3></div>
      <p className="dt-muted">{tableRows.length} records · {total.toFixed(2)} downtime asset-hours · {tableRows.filter(event=>!event.eventEnd).length} ongoing. Export CSV uses the visible table selection.</p>
      <DowntimeRegisterTable key={`${tenantId}:${tableReset}`} tenantId={tenantId} rows={report.rows} loading={loading&&!sampleRecords}
        onVisibleRowsChange={onVisibleRowsChange} onOpenAsset={onOpenAsset} onCorrect={sampleRecords?undefined:onCorrect} onCloseEvent={sampleRecords?undefined:onCloseEvent} onAudit={sampleRecords?undefined:auditEvent}
        onMasterCodes={event=>onNavigate?.('setup',{masterId:event.masterListId,groupId:event.groupId||''})}/>
    </section>}
    {audit&&<DowntimeDialog title={`Audit — ${audit.event.assetNumber||audit.event.assetId}`} onClose={()=>setAudit(null)}>
      {audit.rows.length?audit.rows.map(entry=><article key={entry.id} className="dt-panel"><strong>{entry.action}</strong><p>{entry.reason||'Initial capture'}</p><small>{stamp(entry.at)} · {entry.actor?.email||entry.actor?.uid}</small></article>):<p>No audit entries for this legacy record.</p>}
    </DowntimeDialog>}
  </section>;
}
