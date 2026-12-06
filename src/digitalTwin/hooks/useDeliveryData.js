import {useEffect,useState} from 'react';
import {collection,doc,onSnapshot} from 'firebase/firestore';
import {db} from '../../firebaseConfig';
const EMPTY={assets:[],events:[],measurements:[],shifts:[],assignments:[],groups:[],sites:[],finance:{},sourceErrors:{}};
/** Live source subscriptions are isolated per business and disposed on navigation. */
export default function useDeliveryData(businessId,years=[]){
  const [state,setState]=useState({businessId:null,data:EMPTY,loading:true,error:''});
  const yearKey=[...new Set(years)].sort().join(',');
  useEffect(()=>{
    let alive=true;const stops=[],pending=new Set(),errors={};setState({businessId,data:EMPTY,loading:!!businessId,error:''});
    if(!businessId)return undefined;
    const watch=(key,ref,apply)=>{pending.add(key);stops.push(onSnapshot(ref,snap=>{if(!alive)return;pending.delete(key);delete errors[key];setState(old=>({...old,data:{...apply(old.data,snap),sourceErrors:{...errors}},loading:pending.size>0,error:Object.values(errors).join(' ')}));},e=>{if(!alive)return;pending.delete(key);errors[key]=`${key}: ${e.message}`;setState(old=>({...old,data:{...old.data,sourceErrors:{...errors}},loading:pending.size>0,error:Object.values(errors).join(' ')}));}));};
    [['assets','resources'],['events','downtimeEvents'],['measurements','measurements'],['shifts','shifts'],['assignments','assignments'],['groups','groups'],['sites','nodes']].forEach(([key,col])=>watch(key,collection(db,'digitalTwinTenants',businessId,col),(old,snap)=>({...old,[key]:snap.docs.map(d=>({...d.data(),id:d.id})).filter(row=>key!=='sites'||row.nodeType==='site')})));
    yearKey.split(',').filter(Boolean).forEach(year=>watch(`Finance ${year}`,doc(db,'users',businessId,'financialData',`_pnlManual_${year}`),(old,snap)=>({...old,finance:{...old.finance,[`_pnlManual_${year}`]:snap.exists()?snap.data():{}}})));
    return()=>{alive=false;stops.forEach(stop=>stop());};
  },[businessId,yearKey]);
  return state.businessId===businessId?state:{businessId,data:EMPTY,loading:!!businessId,error:''};
}
