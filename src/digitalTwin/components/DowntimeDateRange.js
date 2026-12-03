import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
const dateKey=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
export function downtimeDatePreset(preset,now=new Date()){
  const today=new Date(now.getFullYear(),now.getMonth(),now.getDate());let from=new Date(today),to=new Date(today);
  if(preset==='all')return {from:'',to:''};
  if(preset==='7')from.setDate(from.getDate()-6);
  else if(preset==='30')from.setDate(from.getDate()-29);
  else if(preset==='month')from.setDate(1);
  else if(preset==='previous'){from=new Date(today.getFullYear(),today.getMonth()-1,1);to=new Date(today.getFullYear(),today.getMonth(),0);}
  else if(preset==='quarter')from=new Date(today.getFullYear(),Math.floor(today.getMonth()/3)*3,1);
  else if(preset==='year')from=new Date(today.getFullYear(),0,1);
  return {from:dateKey(from),to:dateKey(to)};
}
export default function DowntimeDateRange({from='',to='',onChange}){
  const [start,setStart]=useState(from),[end,setEnd]=useState(to),[error,setError]=useState('');const anchor=useRef(null),menu=useRef(null);
  const [open,setOpen]=useState(false),[position,setPosition]=useState({});
  useEffect(()=>{setStart(from);setEnd(to);setError('');},[from,to]);
  const apply=range=>{onChange(range);setError('');setOpen(false);anchor.current?.focus();};
  useEffect(()=>{
    if(!open)return undefined;
    menu.current?.querySelector('button')?.focus();
    const close=event=>{if(!anchor.current?.contains(event.target)&&!menu.current?.contains(event.target))setOpen(false);};
    const escape=event=>{if(event.key==='Escape'){setOpen(false);anchor.current?.focus();}};
    const reposition=event=>{if(!menu.current?.contains(event.target))setOpen(false);};
    document.addEventListener('pointerdown',close);document.addEventListener('keydown',escape);window.addEventListener('resize',reposition);window.addEventListener('scroll',reposition,true);
    return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',escape);window.removeEventListener('resize',reposition);window.removeEventListener('scroll',reposition,true);};
  },[open]);
  return <div className="dt-date-range"><button ref={anchor} type="button" aria-label="Reporting date range" aria-expanded={open} onClick={()=>{const box=anchor.current.getBoundingClientRect();setPosition({left:Math.max(8,Math.min(box.left,window.innerWidth-370)),top:Math.max(8,Math.min(box.bottom+5,window.innerHeight-420))});setOpen(!open);}}>Date · {from||to?`${from||'Start'} – ${to||'End'}`:'All time'} <span aria-hidden="true">⌄</span></button>
    {open&&createPortal(
    <div className="dt-date-range-menu" role="group" aria-label="Choose reporting dates" ref={menu} style={position}><strong>Reporting dates</strong><div className="dt-date-presets">
      {[['all','All time'],['7','Last 7 days'],['30','Last 30 days'],['month','This month'],['previous','Last month'],['quarter','This quarter'],['year','This year']].map(([key,label])=><button type="button" key={key} onClick={()=>apply(downtimeDatePreset(key))}>{label}</button>)}
    </div><div className="dt-date-custom"><label>From<input aria-label="Custom reporting start" type="date" value={start} onChange={event=>setStart(event.target.value)}/></label><label>To<input aria-label="Custom reporting end" type="date" min={start||undefined} value={end} onChange={event=>setEnd(event.target.value)}/></label></div>
    {error&&<p role="alert">{error}</p>}<button type="button" className="dt-button dt-button-small" onClick={()=>{if(!start||!end||start>end){setError('Choose a valid start and end date.');return;}apply({from:start,to:end});}}>Apply range</button></div>,document.body)}
  </div>;
}
