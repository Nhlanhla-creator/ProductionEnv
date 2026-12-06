import {CONFIDENCE_PRECEDENCE} from './enums';
import {shiftWindow,wallTime} from './shiftCapture';
import {levelLabel,delayKey} from './downtimeHierarchy';

const HOUR=3600000;
const idOf=a=>a.assetId||a.id;
export const deliveryMetric=name=>({'production volume':'production','availability':'availability','utilization':'utilisation','utilisation':'utilisation','unit cost':'outputPerRand','output per rand':'outputPerRand'}[String(name).toLowerCase()]);
export function deliveryWindow(from,to){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to)||from>to)throw new Error('Select a valid date range.');
  if(new Date(`${to}T12:00:00Z`).toISOString().slice(0,10)!==to)throw new Error('Select a valid date range.');
  const next=new Date(`${to}T12:00:00Z`);next.setUTCDate(next.getUTCDate()+1);
  return {start:wallTime(from,'00:00','Africa/Johannesburg'),end:wallTime(next.toISOString().slice(0,10),'00:00','Africa/Johannesburg')};
}
export function deliveryContext(asset,date,assignments=[]){
  const active=assignments.filter(a=>a.resourceId===idOf(asset)&&(!a.effectiveFrom||a.effectiveFrom<=date)&&(!a.effectiveTo||date<a.effectiveTo)).sort((a,b)=>Number(b.isPrimary)-Number(a.isPrimary)||String(b.effectiveFrom).localeCompare(String(a.effectiveFrom)));
  return Object.assign({},asset,...active.slice().reverse());
}
export const matchesDeliveryScope=(row,scope={})=>['siteId','assetId','groupId','activityId','serviceId','contractId'].every(key=>!scope[key]||(key==='groupId'?(row.groupId||row.equipmentGroupId):row[key])===scope[key])&&(!scope.assetIds||scope.assetIds.includes(row.assetId));
function union(intervals){
  const sorted=intervals.filter(([s,e])=>e>s).sort((a,b)=>a[0]-b[0]),merged=[];
  sorted.forEach(([s,e])=>{const last=merged[merged.length-1];if(last&&s<=last[1])last[1]=Math.max(last[1],e);else merged.push([s,e]);});return merged;
}
const hours=intervals=>union(intervals).reduce((n,[s,e])=>n+(e-s)/HOUR,0);
/** Ratios use summed source components. No averages of equipment percentages. */
export function calculateDelivery(data,{from,to,...scope},asOf=Date.now()){
  const window=deliveryWindow(from,to),warnings=[];
  if(scope.startFrom)window.start=Math.max(window.start,Date.parse(scope.startFrom));
  if(scope.endTo)window.end=Math.min(window.end,Date.parse(scope.endTo));
  const end=Math.min(window.end,asOf);
  const shifts=(data.shifts||[]).filter(s=>s.active!==false&&(!scope.shiftId||s.id===scope.shiftId)),assets=(data.assets||[]).filter(a=>a.resourceKind==='asset'||!a.resourceKind);
  let scheduled=0,engineering=0,productionDowntime=0;
  const inputs=new Set(),productionRows=[];
  const startDate=new Date(window.start-2*86400000).toISOString().slice(0,10);
  const dates=[];for(let day=new Date(`${startDate}T12:00:00Z`);day.toISOString().slice(0,10)<=to;day.setUTCDate(day.getUTCDate()+1))dates.push(day.toISOString().slice(0,10));
  assets.forEach(asset=>{
    const assetId=idOf(asset),scheduledIntervals=[];
    dates.forEach(date=>{
      const context={...deliveryContext(asset,date,data.assignments),assetId};
      if(!matchesDeliveryScope(context,scope)||asset.effectiveFrom&&date<asset.effectiveFrom||asset.effectiveTo&&date>=asset.effectiveTo)return;
      if(['retired','inactive','planned'].includes(asset.status)&&!asset.effectiveTo)return;
      shifts.forEach(shift=>{if(shift.effectiveFrom&&date<shift.effectiveFrom||shift.effectiveTo&&date>=shift.effectiveTo)return;
        try{const w=shiftWindow(date,shift);scheduledIntervals.push([Math.max(Date.parse(w.startTimestamp),window.start),Math.min(Date.parse(w.endTimestamp),end)]);}catch(e){warnings.push(e.message);}
      });
    });
    const scheduledUnion=union(scheduledIntervals);scheduled+=hours(scheduledUnion);
    const events=(data.events||[]).filter(e=>e.assetId===assetId&&e.validationStatus!=='void'&&!['void','voided','rejected'].includes(e.state));
    const intervals=category=>events.filter(e=>delayKey(levelLabel(e,2))===delayKey(category)).flatMap(e=>{
      const a=Date.parse(e.eventStart),b=e.eventEnd?Date.parse(e.eventEnd):asOf;
      const clips=scheduledUnion.map(([s,t])=>[Math.max(s,a),Math.min(t,b)]);
      if(clips.some(([s,t])=>t>s))inputs.add(e.eventId||e.id);return clips;
    });
    const eng=union(intervals('Engineering')),prod=union(intervals('Production'));
    engineering+=hours(eng);
    // An engineering interval cannot also reduce engineering hours as production.
    let overlap=0;eng.forEach(([a,b])=>prod.forEach(([s,t])=>{overlap+=Math.max(0,Math.min(b,t)-Math.max(a,s))/HOUR;}));
    productionDowntime+=Math.max(0,hours(prod)-overlap);
  });
  const seen=new Set();
  (data.measurements||[]).filter(m=>m.component==='accepted_output'&&m.state==='approved'&&!m.tags?.intermediate&&!m.tags?.rehandled).sort((a,b)=>CONFIDENCE_PRECEDENCE.indexOf(b.confidence||'unknown')-CONFIDENCE_PRECEDENCE.indexOf(a.confidence||'unknown')||String(b.updatedAt||'').localeCompare(String(a.updatedAt||''))).forEach(m=>{
    const start=Date.parse(m.startTimestamp),finish=Date.parse(m.endTimestamp||m.startTimestamp);
    if(start<window.start||start>=end||finish>end){if(start<end&&finish>window.start)warnings.push('A production capture crosses the period boundary; select its complete shift to include the output.');return;}
    const asset=assets.find(a=>idOf(a)===m.assetId),context={...deliveryContext(asset||{assetId:m.assetId},m.startTimestamp.slice(0,10),data.assignments),...Object.fromEntries(Object.entries(m).filter(([,value])=>value!==null&&value!==undefined))};
    context.groupId=context.groupId||context.equipmentGroupId;
    if(!matchesDeliveryScope(context,scope)||scope.shiftId&&m.shiftId!==scope.shiftId)return;
    const identity=m.idempotencyKey||m.externalSourceId||m.measurementId||m.id;const key=identity?`${m.assetId}:${identity}`:null;if(!key||seen.has(key))return;seen.add(key);
    const value=Number(m.canonicalValue);if(!Number.isFinite(value))return;
    if(m.canonicalUnit!=='tonnes'){warnings.push('Production with a non-tonnes canonical unit is excluded; convert units before reporting.');return;}
    inputs.add(m.measurementId||m.id);productionRows.push({...context,value});
  });
  const production=productionRows.length?productionRows.reduce((n,m)=>n+m.value,0):null;
  let cost=0,hasCost=true;
  const first=new Date(`${from}T12:00:00Z`),last=new Date(`${to}T12:00:00Z`);
  if(scope.siteId||scope.groupId||scope.assetId){hasCost=false;warnings.push('Output per rand uses company Cost of Sales; clear equipment/site scope to use it.');}
  if(first.getUTCDate()!==1||last.getUTCDate()!==new Date(Date.UTC(last.getUTCFullYear(),last.getUTCMonth()+1,0)).getUTCDate()){hasCost=false;warnings.push('Select complete calendar months for output per rand to match monthly Finance costs.');}
  for(let d=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth(),1));d<=last;d.setUTCMonth(d.getUTCMonth()+1)){
    const raw=data.finance?.[`_pnlManual_${d.getUTCFullYear()}`]?.cogs?.[d.getUTCMonth()];
    if(raw===null||raw===undefined||raw===''||!Number.isFinite(Number(raw)))hasCost=false;else cost+=Number(raw);
  }
  const engineeringHours=scheduled-engineering;
  const sourceErrors=data.sourceErrors||{};
  const timeReady=!['assets','shifts','assignments','events'].some(key=>sourceErrors[key]);
  const productionReady=!sourceErrors.measurements;
  for(let year=first.getUTCFullYear();year<=last.getUTCFullYear();year++)if(sourceErrors[`Finance ${year}`])hasCost=false;
  if(!shifts.length)warnings.push('Configure active shifts before calculating availability and utilisation.');
  return {production:productionReady?production:null,scheduled,engineering,productionDowntime,engineeringHours,costOfSales:hasCost?cost:null,
    availability:timeReady&&scheduled>0?engineeringHours/scheduled*100:null,
    utilisation:timeReady&&engineeringHours>0?(engineeringHours-productionDowntime)/engineeringHours*100:null,
    outputPerRand:productionReady&&production!==null&&hasCost&&cost>0?production/cost:null,productionRows:productionReady?productionRows:[],contributingIds:[...inputs],warnings:[...new Set(warnings)]};
}
export function deliveryBars(rows,path=[]){
  const dimensions=['siteId','groupId','assetId','activityId'];const field=dimensions[Math.min(path.length,3)];
  const filtered=rows.filter(row=>path.every((part,index)=>(row[dimensions[index]]||'__none__')===part.key)),groups=new Map();
  filtered.forEach(row=>{const key=row[field]||'__none__',label=row[field.replace('Id','Name')]||row[field.replace('Id','Label')]||(field==='assetId'?row.assetNumber:null)||row[field]||'Not recorded';if(!groups.has(key))groups.set(key,{key,label,value:0});groups.get(key).value+=row.value;});
  return [...groups.values()].sort((a,b)=>b.value-a.value);
}

/** Preserve legacy entries for audit; targets in incompatible units need re-entry. */
export function upgradeDeliveryKpis(structure){
  return (structure||[]).map(cat=>cat.id!=='delivery'?cat:{...cat,subCategories:cat.subCategories.map(sub=>({...sub,kpis:sub.kpis.map(k=>{
    const metric=deliveryMetric(k.name);if(!metric)return k;
    const changedUnits=metric==='outputPerRand'&&k.units!=='t/R'||metric==='production'&&!['t','tonnes'].includes(k.units);
    const entries=changedUnits?Object.fromEntries(Object.entries(k.entries||{}).map(([key,value])=>[key,{...value,actual:null,budget:null}])):k.entries;
    return {...k,sourceLinked:true,deliveryFormulaVersion:2,name:metric==='outputPerRand'?'Output per rand':k.name,units:metric==='production'?'t':metric==='outputPerRand'?'t/R':'%',direction:'higher',entries,
      ...(changedUnits?{legacyDeliveryEntries:k.legacyDeliveryEntries||{units:k.units,entries:k.entries||{}},targetNotice:'Enter targets in the new units. Legacy entries are retained for reference.'}:{})};
  })}))});
}
