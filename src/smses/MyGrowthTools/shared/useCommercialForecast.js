import {useEffect,useState} from 'react';
import {doc,onSnapshot} from 'firebase/firestore';
import {db} from '../../../firebaseConfig';
export default function useCommercialForecast(businessId){
  const [state,setState]=useState({businessId:null,pipeline:null,meta:null,error:'',loading:true});
  useEffect(()=>{let active=true;setState({businessId,pipeline:null,meta:null,error:'',loading:!!businessId});if(!businessId)return undefined;
    const pending=new Set(['pipeline','meta']),errors={};
    const stops=[['pipeline',`${businessId}_pipelineData`],['meta',`${businessId}_marketingSalesKpiMeta`]].map(([key,id])=>onSnapshot(doc(db,'marketingData',id),snap=>{if(active){pending.delete(key);delete errors[key];setState(old=>({...old,[key]:snap.exists()?snap.data():null,loading:!!pending.size,error:Object.values(errors).join(' ')}));}},e=>{if(active){pending.delete(key);errors[key]=e.message;setState(old=>({...old,[key]:null,loading:!!pending.size,error:Object.values(errors).join(' ')}));}}));
    return()=>{active=false;stops.forEach(stop=>stop());};},[businessId]);
  return state.businessId===businessId?state:{pipeline:null,meta:null,error:'',loading:!!businessId};
}
