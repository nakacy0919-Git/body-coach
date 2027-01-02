'use strict';
/* Pure, read-only aggregation of actual saved activity. No targets or inferred reps. */
(function(root){
 const number=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:0;
 const int=v=>Number.isSafeInteger(v)&&v>=0?v:0;
 const validDate=k=>typeof k==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(k)&&!isNaN(Date.parse(k+'T12:00:00Z'))&&new Date(k+'T12:00:00Z').toISOString().slice(0,10)===k;
 const step=(k,n)=>{const d=new Date(k+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
 const daysBetween=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000);
 const outdoor=l=>l.outdoorMode==='walk'||l.outdoorMode==='run'||/ウォーキング|散歩|walking|ランニング|ジョギング|running|jogging/i.test(l.name||'');
 function exercise(l){
  const name=String(l.name||'運動').normalize('NFKC').trim();
  const match=name.match(/^(.*?)\s*[:：]?\s*(\d[\d,]*)\s*(?:回|reps?)\s*(?:(?:×|x|\*)\s*(\d+)\s*(?:セット|sets?)?)?\s*$/i);
  const parsed=match?int(Number(match[2].replace(/,/g,''))*(match[3]?Number(match[3]):1)):0;
  const reps=l.kind==='workout'&&!outdoor(l)?(typeof l.reps==='number'&&Number.isSafeInteger(l.reps)&&l.reps>=0?l.reps:parsed):0;
  return {name:(String(l.exercise||'').trim()||(match&&match[1].trim())||name),reps};
 }
 const logsFor=(logs,today)=>logs.filter(l=>l&&validDate(l.date)&&l.date<=today&&(l.kind==='workout'||l.kind==='rest'));
 function summarize(logs){
  const s={reps:0,seconds:0,distance:0,distanceCount:0,estimated:0,incomplete:0,distanceUnknown:0,sessions:0,days:0,timed:0};
  const dates=new Set(),exercises=new Map();
  for(const l of logs){
   if(l.kind!=='workout')continue;
   s.sessions++;dates.add(l.date);
   s.seconds+=number(l.seconds);if(number(l.seconds)>0)s.timed++;
   const ex=exercise(l);s.reps+=ex.reps;
   if(ex.reps){let row=exercises.get(ex.name)||{name:ex.name,reps:0,sessions:0,best:0};row.reps+=ex.reps;row.sessions++;row.best=Math.max(row.best,ex.reps);exercises.set(ex.name,row);}
   if(outdoor(l)){
    if(typeof l.distanceMeters==='number'&&Number.isFinite(l.distanceMeters)&&l.distanceMeters>=0){
     s.distance+=l.distanceMeters;s.distanceCount++;
     if(l.distanceSource==='estimated')s.estimated++;
     if(l.gpsIncomplete)s.incomplete++;
    }else s.distanceUnknown++;
   }
  }
  s.days=dates.size;s.exercises=[...exercises.values()].sort((a,b)=>b.reps-a.reps||a.name.localeCompare(b.name,'ja'));return s;
 }
 function period(logs,today,range){
  const clean=logsFor(logs,today);
  const start=range==='all'?(clean.map(l=>l.date).sort()[0]||today):step(today,-(Number(range)-1));
  const count=daysBetween(start,today)+1, size=count<=31?1:Math.ceil(count/24);
  const rows=clean.filter(l=>l.date>=start);
  const buckets=Array.from({length:Math.ceil(count/size)},(_,i)=>({date:step(start,i*size),end:step(start,Math.min(count-1,(i+1)*size-1)),logs:[]}));
  for(const l of rows)buckets[Math.floor(daysBetween(start,l.date)/size)].logs.push(l);
  return {start,end:today,size,summary:summarize(rows),buckets:buckets.map(b=>({...b,...summarize(b.logs)}))};
 }
 function calendar(logs,today){
  const clean=logsFor(logs,today), map=new Map();
  for(const l of clean){const day=map.get(l.date)||{sessions:0,rest:false};if(l.kind==='workout')day.sessions++;else day.rest=true;map.set(l.date,day);}
  return Array.from({length:28},(_,i)=>{const date=step(today,i-27);return {date,...(map.get(date)||{sessions:0,rest:false})}});
 }
 const api={exercise,summarize,period,calendar,validDate,step,logsFor};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.BodyCoachProgress=api;
})(globalThis);
