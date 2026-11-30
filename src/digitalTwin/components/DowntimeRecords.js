"use client"
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { listCaptureAssets, getDowntimeEventAudit } from '../services/downtimeService';
import { listGroups, listOperatingSites } from '../services/resourceService';
import { listShifts } from '../services/shiftCaptureService';
import { filterReport, contributorRows } from '../models/downtimeReporting';
import { listDowntimeMasters } from '../services/downtimeMasterService';
import DowntimeRegisterTable from './DowntimeRegisterTable';
import DowntimeSummary from './DowntimeSummary';
import DowntimeDialog from './DowntimeDialog';
import '../styles/Downtime.css';

const blank = () => ({assetId:'',groupId:'',siteId:'',contractId:'',activityId:'',serviceId:'',shiftId:'',crew:'',status:'',type:'',search:'',from:'',to:''});
const stamp = value => value ? new Date(value).toLocaleString() : 'Ongoing';

export default function DowntimeRecords({tenantId,initialAssetId='',initialRange=null,mode='output',onNavigate,onCorrect,onOpenAsset,onRecord,onCloseEvent}) {
  const [masters,setMasters]=useState([]), [tableIds,setTableIds]=useState(null), [tableReset,setTableReset]=useState(0);
  const [events,setEvents]=useState([]), [assets,setAssets]=useState([]), [groups,setGroups]=useState([]), [sites,setSites]=useState([]), [shifts,setShifts]=useState([]);
  const [filters,setFilters]=useState(()=>({...blank(),...(initialRange||{}),assetId:initialAssetId}));
  const [asOf,setAsOf]=useState(Date.now()), [loading,setLoading]=useState(true), [error,setError]=useState(''), [audit,setAudit]=useState(null);
  const [drill,setDrill]=useState(null);
  const [dimension,setDimension]=useState('level4');
  const detailRef=useRef(null);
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
  useEffect(()=>{if(drill&&summary)detailRef.current?.scrollIntoView?.({behavior:'smooth',block:'start'});},[drill,summary]);
  const enriched=useMemo(()=>events.map(event=>{
    const asset=assets.find(a=>(a.assetId||a.id)===event.assetId);
    const master=masters.find(m=>m.id===event.masterListId);
    return {...event,assetName:asset?.name||event.assetName,assetNumber:asset?.internalNumber||event.assetNumber,
      equipmentTypeId:asset?.equipmentTypeId||event.equipmentTypeId,
      equipmentLabel:asset?.name||event.assetName,
      assetOperatingHours:asset?.operatingHours??null,
      masterName:master?.published?.name||master?.draft?.name||event.masterListId,
      groupName:groups.find(g=>(g.id||g.groupId)===event.groupId)?.name||event.groupId,
      siteName:sites.find(site=>site.id===event.siteId)?.name||event.siteId,
      shiftName:shifts.find(shift=>shift.id===event.shiftId)?.name||event.shiftId};
  }),[events,assets,groups,sites,shifts,masters]);
  const report=useMemo(()=>{
    try{return {rows:filterReport(enriched,{...filters,asOf}).sort((a,b)=>Date.parse(b.eventStart)-Date.parse(a.eventStart)),error:''};}
    catch(e){return {rows:[],error:e.message};}
  },[enriched,filters,asOf]);
  const drillRows=useMemo(()=>{
    if(!drill)return report.rows;
    const scoped=drill.equipmentKey?contributorRows(report.rows,'equipment',drill.equipmentKey):report.rows;
    return contributorRows(scoped,drill.dimension,drill.key);
  },[report.rows,drill]);
  const onVisibleRowsChange=useCallback(visible=>{
    const ids=visible.map(event=>event.id);
    setTableIds(old=>JSON.stringify(old)===JSON.stringify(ids)?old:ids);
  },[]);
  const tableRows=tableIds===null?drillRows:drillRows.filter(event=>tableIds.includes(event.id));
  const total=tableRows.reduce((sum,event)=>sum+event.periodDurationHours,0);
  const pick=(key,value)=>{setFilters(old=>({...old,[key]:value}));setDrill(null);setTableIds(null);setTableReset(x=>x+1);};
  const reset=()=>{setFilters(blank());setDrill(null);setTableIds(null);setTableReset(x=>x+1);};
  const selectBar=selection=>{
    setDrill({dimension:selection.dimension,key:selection.key,label:selection.label,title:selection.title,equipmentKey:selection.equipmentKey||null});
    setTableIds(null);setTableReset(x=>x+1);
  };
  const clearDrill=()=>{setDrill(null);setTableIds(null);setTableReset(x=>x+1);};
  const auditEvent=async event=>{
    setError('');try{setAudit({event,rows:await getDowntimeEventAudit(tenantId,event.eventId||event.id)});}catch(e){setError(e.message);}
  };
  const selectOptions=(key,label,options)=> <label className="dt-field" key={key}><span>{label}</span><select value={filters[key]} onChange={event=>pick(key,event.target.value)}>
    <option value="">All {label.toLowerCase()}</option>{options.map(([id,name])=><option key={id} value={id}>{name}</option>)}
    {filters[key]&&!options.some(([id])=>id===filters[key])&&<option value={filters[key]}>{filters[key]==='__none__'?'Not recorded':filters[key]}</option>}
  </select></label>;
  return <section className={`dt-workspace ${summary?'dt-summary-workspace':''}`}>
    <div className="dt-heading"><div><h2>{summary?'Downtime Summary':'Downtime Output'}</h2><p>{summary?'':'Review, filter and export captured downtime.'}</p></div>
      <button type="button" className="dt-button dt-button-primary" onClick={()=>onRecord?onRecord():onNavigate?.('capture',{view:'record'})}>+ Record downtime</button></div>
    {(error||report.error)&&<div role="alert" className="dt-notice dt-notice-error">{error||report.error}</div>}
    <section className={summary?'dt-compact-filterbar':'dt-panel'} aria-label={summary?'Downtime summary filters':'Reporting dates'}>
      <div className={summary?'dt-compact-filterline':'dt-summary-filters'}>
        <label className="dt-field"><span>From</span><input type="date" value={filters.from} onChange={event=>pick('from',event.target.value)}/></label>
        <label className="dt-field"><span>To</span><input type="date" value={filters.to} min={filters.from||undefined} onChange={event=>pick('to',event.target.value)}/></label>
        {summary&&<>
          {selectOptions('assetId','Equipment',assets.map(asset=>[asset.assetId||asset.id,`${asset.internalNumber||asset.assetId||asset.id} · ${asset.name}`]))}
          {selectOptions('groupId','Group',groups.map(group=>[group.id||group.groupId,group.name]))}
          {selectOptions('siteId','Site',sites.map(site=>[site.id,site.name]))}
          {selectOptions('shiftId','Shift',shifts.map(shift=>[shift.id,shift.name]))}
          {selectOptions('type','Type',[['planned','Planned'],['unplanned','Unplanned']])}
          {selectOptions('status','Status',[['open','Ongoing'],['completed','Completed']])}
          <label className="dt-field"><span>Analyse by</span><select aria-label="Chart classification" value={dimension} onChange={event=>{setDimension(event.target.value);clearDrill();}}>
            {[['level1','L1 · Downtime Type'],['level2','L2 · Delay Category'],['level3','L3 · Classification'],['level4','L4 · Subcategory'],['level5','L5 · Specific Reason'],['group','Equipment Group'],['asset','Asset ID'],['site','Site'],['shift','Shift'],['crew','Crew']].map(([key,label])=><option key={key} value={key}>{label}</option>)}
          </select></label>
        </>}
        <button type="button" className="dt-button dt-button-small" onClick={reset}>Clear all filters</button>
      </div>
    </section>
    {summary&&(loading?<div className="dt-empty">Loading downtime charts…</div>:<DowntimeSummary dimension={dimension} rows={report.rows} asOf={asOf} onSelect={selectBar} selection={drill}/>)}
    {(!summary||drill)&&<section className="dt-panel" ref={detailRef} aria-label="Downtime source records" style={{scrollMarginTop:24}}>
      <div className="dt-panel-head"><div><h3>{drill?`${drill.label} — source records`:'Downtime records'}</h3>{drill&&<p className="dt-muted">{drill.title}</p>}</div>
        {drill&&<button type="button" className="dt-button dt-button-small" onClick={clearDrill}>Clear chart selection</button>}</div>
      <p className="dt-muted">{tableRows.length} records · {total.toFixed(2)} downtime asset-hours · {tableRows.filter(event=>!event.eventEnd).length} ongoing. Export CSV uses the visible table selection.</p>
      <DowntimeRegisterTable key={`${tenantId}:${tableReset}`} tenantId={tenantId} rows={drillRows} loading={loading}
        onVisibleRowsChange={onVisibleRowsChange} onOpenAsset={onOpenAsset} onCorrect={onCorrect} onCloseEvent={onCloseEvent} onAudit={auditEvent}
        onMasterCodes={event=>onNavigate?.('setup',{masterId:event.masterListId,groupId:event.groupId||''})}/>
    </section>}
    {audit&&<DowntimeDialog title={`Audit — ${audit.event.assetNumber||audit.event.assetId}`} onClose={()=>setAudit(null)}>
      {audit.rows.length?audit.rows.map(entry=><article key={entry.id} className="dt-panel"><strong>{entry.action}</strong><p>{entry.reason||'Initial capture'}</p><small>{stamp(entry.at)} · {entry.actor?.email||entry.actor?.uid}</small></article>):<p>No audit entries for this legacy record.</p>}
    </DowntimeDialog>}
  </section>;
}
