import {codeAppliesToEquipment} from './equipmentDowntime';
import {codePath,appliesTo} from './downtimeCodes';
/** Published classifications assigned to this equipment scope, including codes with zero events. */
export function delayCatalogue(masters=[],assets=[],levels={}){
  const result=[];
  masters.forEach(master=>{
    const published=master.published;if(!published||!assets.some(asset=>appliesTo(published.assignment,asset)))return;
    const eligibleAssets=assets.filter(asset=>appliesTo(published.assignment,asset));
    (published.nodes||[]).filter(node=>eligibleAssets.some(asset=>codeAppliesToEquipment(node,asset.equipmentTypeId))&&node.active!==false&&node.level>=1&&node.level<=5).forEach(node=>{
      const path=codePath(published.nodes,node.id);
      const keyFor=n=>n.canonicalId||`${master.id}:${n.id}`;
      if(Object.entries(levels).some(([level,key])=>key&&Number(level)<node.level&&keyFor(path[Number(level)-1]||{})!==key))return;
      result.push({level:node.level,key:keyFor(node),label:node.reportingLabel||node.label,path:path.map(part=>part.reportingLabel||part.label)});
    });
  });
  return [...new Map(result.map(node=>[`${node.level}:${node.key}:${node.path.join(">")}`,node])).values()];
}
