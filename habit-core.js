'use strict';
/* Small, pure habit ledger. The exercise and learning habits are read-only
   projections of the existing record stores, never duplicate entries. */
(function(root){
 const TYPES=['check','count','time','avoid','task','auto-workout','auto-study'];
 const ROUTINES=['morning','day','evening','any'];
 const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
 const shift=(d,n)=>{const v=new Date(d+'T12:00:00Z');v.setUTCDate(v.getUTCDate()+n);return v.toISOString().slice(0,10)};
 const dow=d=>(new Date(d+'T12:00:00Z').getUTCDay()+6)%7;
 const week=d=>Array.from({length:7},(_,i)=>shift(d,i-dow(d)));
 const allDays=[0,1,2,3,4,5,6];
 const key=(id,date)=>id+'|'+date;
 const isAuto=h=>h.type==='auto-workout'||h.type==='auto-study';
 const goal=(h)=>Math.max(1,Number.isFinite(h.target)?h.target:1);
 function defaults(today){
  const base={start:today,days:allDays,updatedAt:0,archived:false};
  return {version:1,items:[
   {...base,id:'body-auto',name:'運動',type:'auto-workout',target:1,routine:'any',icon:'training',color:'blue'},
   {...base,id:'brain-auto',name:'語学学習',type:'auto-study',target:1,routine:'any',icon:'brain',color:'purple'},
   {...base,id:'stretch-default',name:'ストレッチ',type:'time',target:300,routine:'morning',icon:'stretch',color:'teal'},
   {...base,id:'water-default',name:'水分補給',type:'check',target:1,routine:'day',icon:'water',color:'teal'},
   {...base,id:'reading-default',name:'読書',type:'time',target:600,routine:'evening',icon:'book',color:'purple'}
  ],entries:{}};
 }
 function ledger(v,today){return v&&v.version===1&&Array.isArray(v.items)&&v.entries&&typeof v.entries==='object'&&!Array.isArray(v.entries)?v:defaults(today);}
 function scheduled(h,d){
  if(!validDate(d)||!validDate(h.start)||d<h.start||(h.archived&&(!h.archivedOn||d>=h.archivedOn)))return false;
  return h.type==='task'?h.due===d:(h.days||allDays).includes(dow(d));
 }
 function status(book,h,d,activity={workout:0,study:0},today=d){
  if(!scheduled(h,d)||d>today)return {state:'off',value:0,target:goal(h),ratio:0,scheduled:scheduled(h,d)};
  const e=book.entries[key(h.id,d)],target=isAuto(h)?goal(h):Math.max(1,e?.target||goal(h));
  const value=isAuto(h)?Math.max(0,Number(activity[h.type==='auto-workout'?'workout':'study'])||0):Math.max(0,Number(e?.value)||0);
  const skipped=!isAuto(h)&&!!e?.skipped;
  return {state:skipped?'skip':value>=target?'done':value>0?'partial':'pending',value,target,ratio:Math.min(1,value/target),scheduled:true};
 }
 function stats(book,items,d,activity,today){
  const rows=items.map(h=>status(book,h,d,activity,today)).filter(s=>s.scheduled&&s.state!=='off');
  const skipped=rows.filter(s=>s.state==='skip').length,planned=rows.length-skipped,done=rows.filter(s=>s.state==='done').length;
  return {planned,done,skipped,ratio:planned?done/planned:0};
 }
 function streak(book,h,today,activityFor){
  let count=0;for(let i=0;i<3660;i++){
   const d=shift(today,-i);if(d<h.start)break;const s=status(book,h,d,activityFor(d),today);
   if(!s.scheduled||s.state==='skip')continue;
   if(s.state==='done'){count++;continue;}
   if(i===0)continue; // unfinished today is not a broken streak until tomorrow
   break;
  }return count;
 }
 function record(book,h,d,value,skipped,now,today){
  if(!scheduled(h,d)||d>today||isAuto(h)||!Number.isFinite(value)||value<0)return null;
  const k=key(h.id,d),v=h.type==='check'||h.type==='avoid'||h.type==='task'?(value?1:0):Math.min(8640000,Math.round(value));
  const old=book.entries[k];return {...book,entries:{...book.entries,[k]:{id:h.id,date:d,value:v,skipped:!!skipped,target:old?.target||goal(h),updatedAt:now}}};
 }
 function merge(local,remote){
  if(!local)return remote;if(!remote)return local;
  const select=(a,b)=>(Number(b.updatedAt)||0)>=(Number(a.updatedAt)||0)?b:a;
  const map=new Map();for(const h of [...(remote.items||[]),...(local.items||[])])if(h?.id)map.set(h.id,map.has(h.id)?select(map.get(h.id),h):h);
  const entries={...remote.entries};for(const [k,v] of Object.entries(local.entries||{}))if(v&&typeof v==='object')entries[k]=entries[k]?select(entries[k],v):v;
  return {version:1,items:[...map.values()],entries};
 }
 const api={TYPES,ROUTINES,validDate,shift,dow,week,key,isAuto,goal,defaults,ledger,scheduled,status,stats,streak,record,merge};if(typeof module==='object'&&module.exports)module.exports=api;else root.BodyHabitCore=api;
})(globalThis);
