'use strict';
(function(){
 const C=globalThis.BodyCoachProgress, mount=document.getElementById('progressDashboard');
 if(!C||!mount)return;
 let range='7',metric='reps',chartMode='cumulative';
 const metrics={
  reps:{name:'筋トレ回数',unit:'回',color:'#087e69',get:s=>s.reps,known:s=>s.reps>0},
  seconds:{name:'運動時間',unit:'分',color:'#a96016',get:s=>s.seconds/60,known:s=>s.timed>0},
  distance:{name:'移動距離',unit:'km',color:'#0e7394',get:s=>s.distance/1000,known:s=>s.distanceCount>0},
  sessions:{name:'運動記録',unit:'件',color:'#6551bd',get:s=>s.sessions,known:s=>s.sessions>0}
 };
 const fmt=(v,key)=>key==='distance'?v.toLocaleString('ja-JP',{minimumFractionDigits:2,maximumFractionDigits:2}):v.toLocaleString('ja-JP',{maximumFractionDigits:key==='seconds'?1:0});
 const short=k=>k.slice(5).replace('-','/').replace(/^0/,'').replace('/0','/');
 const button=(kind,value,label,active)=>`<button type="button" data-progress-${kind}="${value}" aria-pressed="${active}">${label}</button>`;
 const summaryTile=(label,value,unit,mark,cls='',note='')=>`<div class="pg-total ${cls}"><span><i>${mark}</i>${label}</span><strong>${value}<small>${unit}</small></strong>${note?'<small class="pg-total-note">'+note+'</small>':''}</div>`;
 function graph(p,m){
  const data=p.buckets.map(b=>m.get(b)), cumulative=data.map((_,i)=>data.slice(0,i+1).reduce((a,b)=>a+b,0));
  const values=chartMode==='cumulative'?cumulative:data, max=Math.max(...values,0);
  const top=max>0?max*(chartMode==='daily'?1.17:1.12):1;
  const W=360,left=35,right=350,y0=121,y1=12,w=right-left,st=w/Math.max(1,data.length),x=i=>left+st*(i+.5),y=v=>y0-(y0-y1)*v/top;
  const marks=[0,max/2,max], tickAt=new Set([0,values.length-1,Math.floor((values.length-1)/2)]);
  const chartLabels=p.buckets.map((b,i)=>tickAt.has(i)?`<text x="${x(i)}" y="143" text-anchor="middle">${short(b.date)}</text>`:'').join('');
  const grid=marks.map((v,i)=>`<path d="M${left} ${y(v)}H${right}" stroke="#d4e2d8" stroke-width=".65" stroke-dasharray="3 4"/>${max||i===0?`<text x="29" y="${y(v)+3}" text-anchor="end">${fmt(v,metric)}</text>`:''}`).join('');
  let shapes='';
  if(chartMode==='cumulative'){
   const points=[`${left},${y0}`,...values.map((v,i)=>`${x(i)},${y(v)}`),`${right},${y(values.at(-1)||0)}`].join(' ');
   shapes=`<polygon points="${points} ${right},${y0}" fill="url(#pgArea)"/><polyline points="${points}" fill="none" stroke="${m.color}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`+values.map((v,i)=>data[i]>0?`<circle cx="${x(i)}" cy="${y(v)}" r="3.2" fill="${m.color}" stroke="#ffffff" stroke-width="1.2"><title>${short(p.buckets[i].date)} 累計 ${fmt(v,metric)}${m.unit}</title></circle>`:'').join('');
  }else shapes=values.map((v,i)=>v>0?`<rect x="${x(i)-Math.min(st*.31,13)}" y="${y(v)}" width="${Math.min(st*.62,26)}" height="${y0-y(v)}" rx="2.8" fill="${m.color}"><title>${short(p.buckets[i].date)} ${fmt(v,metric)}${m.unit}</title></rect>`:`<path d="M${x(i)-Math.min(st*.25,10)} ${y0}h${Math.min(st*.5,20)}" stroke="#d2dfd7" stroke-width="2"/>`).join('');
  const label=chartMode==='cumulative'?'期間内の累計':p.size===1?'日ごとの量':p.size+'日ごとの量';
  return `<div class="pg-chart-box"><svg class="pg-chart" viewBox="0 0 ${W} 151" role="img" aria-label="${h(m.name)}・${label}・${fmt(m.get(p.summary),metric)}${m.unit}"><defs><linearGradient id="pgArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${m.color}" stop-opacity=".27"/><stop offset="100%" stop-color="${m.color}" stop-opacity=".01"/></linearGradient></defs>${grid}${shapes}${chartLabels}</svg>${!m.known(p.summary)?'<div class="pg-chart-empty">まだこの項目の記録がありません</div>':''}</div><div class="pg-chart-caption"><span><i style="background:${m.color}"></i>${label}</span><span>${short(p.start)} — ${short(p.end)}</span></div><details class="pg-chart-data"><summary>グラフの数値を見る</summary><div>${p.buckets.map((b,i)=>`<span>${short(b.date)}${b.date===b.end?'':'–'+short(b.end)} <b>${m.known(b)||chartMode==='cumulative'&&m.known(p.summary)?fmt(values[i],metric)+m.unit:'—'}</b></span>`).join('')}</div></details>`;
 }
 function renderProgress(){
  const today=dateKey(),logs=C.logsFor(state.logs,today),life=C.summarize(logs),p=C.period(logs,today,range),m=metrics[metric],s=p.summary,heat=C.calendar(logs,today);
  const activeDays=heat.filter(d=>d.sessions>0).length;
  const dateLabel=range==='all'?'全期間':range+'日間';
  const distanceNote=s.estimated||s.incomplete?'推定・一部計測の距離を含む':s.distanceUnknown?'距離未計測の記録を除く':s.distanceCount?'記録した距離の合計':'距離を記録すると表示';
  const exerciseRows=s.exercises.length?s.exercises.map((e,i)=>`<div class="pg-exercise"><div class="pg-exercise-head"><span><i class="pg-rank">${String(i+1).padStart(2,'0')}</i>${h(e.name)}</span><strong>${fmt(e.reps,'reps')}<small>回</small></strong></div><div class="pg-exercise-track"><i style="width:${100*e.reps/s.exercises[0].reps}%"></i></div><small>${e.sessions}件の記録 · 1記録の最多 ${fmt(e.best,'reps')}回</small></div>`).join(''):'<p class="pg-muted">回数を記録すると、種目ごとに積み上がります。</p>';
  mount.innerHTML=`<div class="pg-head"><div><h2>トレーニングの積み上げ</h2><p>今日の一歩が、これまでの力になる。</p></div><span class="pg-head-icon" aria-hidden="true">↗</span></div>
  <div class="pg-totals" aria-label="全期間の記録">${summaryTile('累計筋トレ回数',life.reps?fmt(life.reps,'reps'):'—','回','◈','reps')}${summaryTile('累計移動距離',life.distanceCount?fmt(life.distance/1000,'distance'):'—','km','↗','dist',life.estimated||life.incomplete?'推定・一部計測を含む':life.distanceUnknown?'未計測の記録を除く':'')}${summaryTile('累計運動時間',life.timed?fmt(life.seconds/60,'seconds'):'—','分','◷','time')}${summaryTile('活動した日',life.days,'日','✓','days')}</div>
  <div class="pg-grid"><section class="pg-card pg-trend" aria-label="運動量の推移"><div class="pg-card-head"><h3>運動量の推移</h3><div class="pg-seg pg-range" aria-label="集計期間">${[['7','7日'],['30','30日'],['90','90日'],['all','全期間']].map(([k,label])=>button('range',k,label,k===range)).join('')}</div></div><div class="pg-seg pg-metrics" aria-label="集計項目">${Object.entries(metrics).map(([k,v])=>button('metric',k,v.name,k===metric)).join('')}</div><div class="pg-statline"><div><span>${dateLabel}の${m.name}</span><strong style="color:${m.color}">${m.known(s)?fmt(m.get(s),metric):'—'}<small>${m.unit}</small></strong></div><div class="pg-seg" aria-label="グラフ表示">${button('chart','cumulative','累計',chartMode==='cumulative')}${button('chart','daily',p.size===1?'日別':'期間別',chartMode==='daily')}</div></div>${graph(p,m)}<p class="pg-muted">${metric==='distance'?distanceNote:metric==='seconds'?'時間を記録した運動のみ集計':metric==='reps'?'回数が記録された自重・筋力トレーニングを集計':'保存した運動の記録件数'}</p></section>
  <section class="pg-card pg-heat" aria-label="直近28日の活動"><div class="pg-card-head"><h3>活動カレンダー</h3><span class="pg-muted">直近28日</span></div><div class="pg-heat-count"><strong>${activeDays}<small> / 28日</small></strong><span>運動を記録した日</span></div><div class="pg-heat-week">${heat.map(d=>`<div class="pg-heat-cell ${d.sessions?'level-'+Math.min(d.sessions,3):d.rest?'rest':''} ${d.date===today?'is-today':''}" title="${d.date} ${d.sessions?d.sessions+'件':d.rest?'休息':'記録なし'}" aria-label="${d.date} ${d.sessions?d.sessions+'件':d.rest?'休息':'記録なし'}">${Number(d.date.slice(-2))}${d.rest&&!d.sessions?'<small>休</small>':''}</div>`).join('')}</div><div class="pg-heat-key"><span><i></i>記録なし</span><span><i class="rest"></i>休息</span><span><i class="level-1"></i>1件</span><span><i class="level-3"></i>3件以上</span></div></section>
  <section class="pg-card pg-breakdown" aria-label="種目別の記録"><div class="pg-card-head"><h3>種目別の積み上げ</h3><span class="pg-muted">${dateLabel}</span></div>${exerciseRows}</section></div>`;
 }
 mount.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.progressRange)range=b.dataset.progressRange;else if(b.dataset.progressMetric)metric=b.dataset.progressMetric;else if(b.dataset.progressChart)chartMode=b.dataset.progressChart;else return;const selector=b.hasAttribute('data-progress-range')?'[data-progress-range="'+range+'"]':b.hasAttribute('data-progress-metric')?'[data-progress-metric="'+metric+'"]':'[data-progress-chart="'+chartMode+'"]';renderProgress();mount.querySelector(selector)?.focus({preventScroll:true});});
 globalThis.renderProgress=renderProgress;renderProgress();
})();
