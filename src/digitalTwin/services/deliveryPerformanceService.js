import {collection,getDocs} from 'firebase/firestore';
import {db} from '../../firebaseConfig';
import {calculateDelivery} from '../models/deliveryPerformance';
const localDay=timestamp=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Johannesburg',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(timestamp));
export async function linkedTimeComponents(tenantId,scope,period){
  if(!period.startFrom||!period.endTo)throw new Error('Choose a bounded reporting period for configured shift calculations.');
  const collections=['resources','shifts','assignments','downtimeEvents'];
  const snapshots=await Promise.all(collections.map(name=>getDocs(collection(db,'digitalTwinTenants',tenantId,name))));
  const [assets,shifts,assignments,events]=snapshots.map(s=>s.docs.map(d=>({...d.data(),id:d.id})));
  const dateOnly=value=>/^\d{4}-\d{2}-\d{2}$/.test(value);
  const result=calculateDelivery({assets,shifts,assignments,events},{...scope,from:localDay(period.startFrom),to:localDay(period.endTo),startFrom:dateOnly(period.startFrom)?null:period.startFrom,endTo:dateOnly(period.endTo)?null:period.endTo});
  return {...result,values:{scheduled_time:result.scheduled,available_time:result.engineeringHours,operating_time:result.engineeringHours-result.productionDowntime}};
}
