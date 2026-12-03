/** Reporting identities deliberately span master-code versions; stored audit identities stay intact. */
const aliases={
  engineering:'Engineering',enginering:'Engineering',enginnering:'Engineering',engeneering:'Engineering',engneering:'Engineering',
  'engineering downtime':'Engineering','engineering delays':'Engineering','engineering delay':'Engineering','engineering department':'Engineering',production:'Production',standby:'Standby','stand by':'Standby',
  planned:'Planned','planned downtime':'Planned',unplanned:'Unplanned','unplanned downtime':'Unplanned',
};
export function delayLabel(value){
  const label=String(value||'').normalize('NFKC').replace(/\s+/g,' ').trim();
  const lookup=label.toLowerCase().replace(/[.]+$/,'').trim();
  return aliases[lookup]||label||'Unclassified';
}
export const delayKey=value=>delayLabel(value).toLowerCase();
export function levelLabel(event,level){
  const part=event.classificationPath?.[level-1];
  if(part)return delayLabel(part.reportingLabel||part.label);
  if(level===1)return delayLabel(event.categoryLevel1||(event.planned===true?'Planned':event.planned===false?'Unplanned':'Unclassified'));
  if(event[`categoryLevel${level}`])return delayLabel(event[`categoryLevel${level}`]);
  return event.classificationPath?.length?'Branch ends before this level':'Unclassified';
}
export function hierarchyRows(rows,path=[]){
  return rows.filter(event=>path.every((part,index)=>delayKey(levelLabel(event,index+1))===part.key));
}
export function aggregateLevel(rows,level,catalogue=[]){
  const grouped=new Map();
  const add=(label,event)=>{
    label=delayLabel(label);const key=delayKey(label);
    if(!grouped.has(key))grouped.set(key,{key,label,hours:0,eventCount:0,assets:new Set()});
    if(event){const bar=grouped.get(key);bar.hours+=Number(event.periodDurationHours)||0;bar.eventCount++;bar.assets.add(event.assetId);}
  };
  rows.forEach(event=>add(levelLabel(event,level),event));
  catalogue.filter(code=>code.level===level).forEach(code=>add(code.label));
  const total=[...grouped.values()].reduce((sum,bar)=>sum+bar.hours,0);
  return [...grouped.values()].sort((a,b)=>b.hours-a.hours||a.label.localeCompare(b.label)).map(bar=>({...bar,assets:[...bar.assets],share:total?bar.hours/total*100:0}));
}
export function selectedDowntimeRows(rows,selection){
  if(!selection)return rows;
  if(selection.mode==='hierarchy')return hierarchyRows(rows,selection.path);
  if(selection.mode==='group')return rows.filter(event=>(event.groupId||'unassigned')===selection.key);
  return rows.filter(event=>delayKey(levelLabel(event,selection.level))===selection.key);
}
export function scopedCatalogue(catalogue,path=[]){
  return catalogue.filter(code=>!code.path||path.every((part,index)=>!code.path[index]||delayKey(code.path[index])===part.key));
}

export function downtimeScopeOptions(events,assets,groups,sites,filters={}){
  const matches=(value,selected)=>!selected||(selected==='__none__'?!value:value===selected);
  const siteRows=events.filter(event=>matches(event.siteId,filters.siteId));
  const registerId=asset=>asset.assetId||asset.id;
  const inSite=asset=>!filters.siteId||matches(asset.siteId,filters.siteId)||siteRows.some(event=>event.assetId===registerId(asset));
  const siteMap=new Map(sites.map(site=>[site.id,site.name||site.id]));
  events.forEach(event=>{if(event.siteId&&!siteMap.has(event.siteId))siteMap.set(event.siteId,event.siteName||event.siteId);});
  if(events.some(event=>!event.siteId))siteMap.set('__none__','No site recorded');
  const allowedGroups=new Set(siteRows.map(event=>event.groupId).filter(Boolean));
  assets.filter(inSite).forEach(asset=>{if(asset.equipmentGroupId||asset.groupId)allowedGroups.add(asset.equipmentGroupId||asset.groupId);});
  const groupMap=new Map(groups.filter(group=>!filters.siteId||allowedGroups.has(group.id||group.groupId)).map(group=>[group.id||group.groupId,group.name]));
  siteRows.forEach(event=>{if(event.groupId&&!groupMap.has(event.groupId))groupMap.set(event.groupId,event.groupName||event.groupId);});
  if(siteRows.some(event=>!event.groupId))groupMap.set('__none__','No group recorded');
  const scopedRows=siteRows.filter(event=>matches(event.groupId,filters.groupId));
  const candidates=assets.filter(asset=>inSite(asset)&&(!filters.groupId||matches(asset.equipmentGroupId||asset.groupId,filters.groupId)||scopedRows.some(event=>event.assetId===registerId(asset))));
  const assetMap=new Map(candidates.map(asset=>[registerId(asset),`${asset.internalNumber||registerId(asset)} · ${asset.name||'Equipment'}`]));
  scopedRows.forEach(event=>{if(!assetMap.has(event.assetId))assetMap.set(event.assetId,`${event.assetNumber||event.assetId} · ${event.assetName||'Equipment'}`);});
  const scopeLabel=[filters.assetId?assetMap.get(filters.assetId)||filters.assetId:'All equipment',filters.groupId?groupMap.get(filters.groupId)||filters.groupId:null,filters.siteId?siteMap.get(filters.siteId)||filters.siteId:null].filter(Boolean).join(' · ');
  return {sites:[...siteMap],groups:[...groupMap],assets:[...assetMap],catalogueAssets:candidates.filter(asset=>!filters.assetId||registerId(asset)===filters.assetId),scopeLabel};
}

/** A bar selection limits subsequent levels; earlier charts keep their sibling options. */
export function cascadeRows(rows,selections={},beforeLevel=6){
  return rows.filter(event=>Object.entries(selections).every(([level,selection])=>Number(level)>=beforeLevel||delayKey(levelLabel(event,Number(level)))===selection.key));
}
export function cascadeCatalogue(catalogue,selections={},beforeLevel=6){
  return catalogue.filter(code=>!code.path||Object.entries(selections).every(([level,selection])=>Number(level)>=beforeLevel||!code.path[Number(level)-1]||delayKey(code.path[Number(level)-1])===selection.key));
}
export function chooseCascade(selections,level,bar){
  const next=Object.fromEntries(Object.entries(selections).filter(([key])=>Number(key)<level));
  if(selections[level]?.key!==bar.key)next[level]={key:bar.key,label:bar.label};
  return next;
}
