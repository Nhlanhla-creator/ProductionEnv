import {seedCodes,codePath} from './downtimeCodes';
/** Isolated preview fixtures. Never written to operational collections automatically. */
export function generateDowntimeSamples(now=new Date()){
  const nodes=seedCodes(true),leaves=nodes.filter(n=>n.terminal).map(n=>codePath(nodes,n.id));
  const planned=leaves.filter(path=>path[0].label==='Planned');
  const groups=['Engineering','Engineering','Engineering','Engineering','Production','Production','Production','Standby','Standby','Standby'];
  const selected=[...Array.from({length:10},(_,i)=>planned[i%planned.length]),...groups.map((group,i)=>{const choices=leaves.filter(path=>path[0].label==='Unplanned'&&path[1].label===group);return choices[i%choices.length];})];
  const start=new Date(now);start.setDate(start.getDate()-7);start.setHours(6,0,0,0);
  return selected.map((path,index)=>{
    const eventStart=new Date(start.getTime()+index*2*3600000),durationHours=[0.5,1,1.5,2][index%4],eventEnd=new Date(eventStart.getTime()+durationHours*3600000),asset=index%3;
    return {id:`sample-${index+1}`,eventId:`sample-${index+1}`,sample:true,assetId:`sample-asset-${asset+1}`,assetNumber:['ADT-001','RT-001','EX-001'][asset],assetName:['Articulated dump truck','Rigid haul truck','Excavator'][asset],equipmentTypeId:['adt','rigid','excavator'][asset],
      groupId:asset===2?'sample-excavators':'sample-haul',groupName:asset===2?'Excavators':'Haul trucks',siteId:'sample-north-pit',siteName:'North Pit (sample)',
      eventStart:eventStart.toISOString(),eventEnd:eventEnd.toISOString(),durationHours,durationSeconds:durationHours*3600,
      planned:path[0].label==='Planned',masterListId:'sample-mining',masterName:'Mining test taxonomy',masterVersion:1,
      classificationPath:path.map(node=>({codeId:node.id,canonicalId:node.canonicalId,label:node.label,level:node.level})),notes:'Generated test record — preview only'};
  });
}
