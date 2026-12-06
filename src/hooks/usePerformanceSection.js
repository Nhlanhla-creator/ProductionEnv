import {useCallback} from 'react';
import {useLocation,useNavigate} from 'react-router-dom';
import {performanceSections,selectedPerformanceSection} from '../config/performanceSections';

export default function usePerformanceSection(groupId){
  const location=useLocation(),navigate=useNavigate();
  const selected=selectedPerformanceSection(groupId,location.search);
  const select=useCallback(value=>{
    const next=typeof value==='function'?value(selected):value;
    if(!performanceSections[groupId].sections.some(section=>section.id===next))return;
    const params=new URLSearchParams(location.search);params.set('section',next);
    if(params.toString()===new URLSearchParams(location.search).toString())return;
    navigate({pathname:location.pathname,search:`?${params}`,hash:location.hash});
  },[groupId,selected,location.pathname,location.search,location.hash,navigate]);
  return [selected,select];
}
