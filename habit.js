'use strict';
(function(){
 const C=globalThis.BodyHabitCore,root=$('habitsPage');if(!C||!root)return;
 const ROUTINES={morning:'朝',day:'昼',evening:'夜',any:'いつでも'},TYPES={check:'チェック',count:'回数',time:'時間',avoid:'やめたい習慣',task:'単発タスク','auto-workout':'運動記録と連携','auto-study':'学習記録と連携'};
 const icons={habit:'習慣',water:'水分補給',book:'読書',stretch:'ストレッチ',lotus:'瞑想',moon:'睡眠',task:'タスク',sprout:'生活',timer:'時間',training:'運動',brain:'語学',heart:'健康'};
 const colors={blue:'#3679d8',purple:'#8b65cb',teal:'#229d9b',orange:'#db864c',green:'#53a06f'};
 const presets=[
  {name:'水分補給',type:'check',target:1,routine:'day',icon:'water',color:'teal'},
  {name:'ストレッチ',type:'time',target:5,routine:'morning',icon:'stretch',color:'teal'},
  {name:'読書',type:'time',target:10,routine:'evening',icon:'book',color:'purple'},
  {name:'瞑想',type:'time',target:5,routine:'morning',icon:'lotus',color:'purple'},
  {name:'就寝準備',type:'check',target:1,routine:'evening',icon:'moon',color:'blue'},
  {name:'スマホを控える',type:'avoid',target:1,routine:'evening',icon:'sprout',color:'green'},
  {name:'今日のタスク',type:'task',target:1,routine:'any',icon:'task',color:'orange'}
 ];
 const WEEK=['月','火','水','木','金','土','日'],TIMERKEY='body-coach.habit-timer.v1';
 let activeDate=dateKey(),view='today',filter='all',archiveView=false,pageIndex=0,capacity=3,timer=null,rendering=false,lastSignature='',resizeFrame=0;
 const esc=h,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),iOf=id=>book().items.find(x=>x.id===id),icon=(name,extra='')=>`<span class="bc-icon icon-${Object.hasOwn(icons,name)?name:'habit'} ${extra}" aria-hidden="true"></span>`;
 function activityMap(){
  const out=new Map(),get=d=>{if(!out.has(d))out.set(d,{workout:0,study:0});return out.get(d)};
  for(const l of state.logs||[])if(l?.kind==='workout'&&C.validDate(l.date))get(l.date).workout++;
  try{const rows=JSON.parse(localStorage.getItem('body-brain.study.v1')||'[]');for(const l of rows)if(l&&C.validDate(l.date)&&(Number(l.seconds)>0||Number(l.count)>0))get(l.date).study+=Number.isSafeInteger(l.count)&&l.count>0?l.count:1;}catch{}
  return out;
 }
 function book(){
  if(state.habits?.version!==1||!Array.isArray(state.habits.items)||!state.habits.entries){
   const b=C.defaults(dateKey()),a=activityMap();
   for(const item of b.items)if(C.isAuto(item)){const which=item.type==='auto-workout'?'workout':'study';const dates=[...a].filter(([_,v])=>v[which]>0).map(([d])=>d).sort();if(dates[0]&&dates[0]<item.start)item.start=dates[0];}
   state.habits=b;persist();
  }return state.habits;
 }
 function save(next){const prev=state.habits;state.habits=next;if(!persist()){state.habits=prev;return false;}render();return true;}
 function byDate(d){const b=book();return b.items.filter(x=>C.scheduled(x,d));}
 function fmt(v){return Number.isInteger(v)?v.toLocaleString('ja-JP'):v.toLocaleString('ja-JP',{maximumFractionDigits:1});}
 function amount(h,v){return h.type==='time'?fmt(v/60)+'分':h.type==='count'||C.isAuto(h)?fmt(v)+'回':v?'完了':'未完了';}
 function progressLabel(h,s){return h.type==='time'?`${fmt(s.value/60)} / ${fmt(s.target/60)}分`:h.type==='count'||C.isAuto(h)?`${fmt(s.value)} / ${fmt(s.target)}回`:s.state==='done'?'完了':s.state==='skip'?'お休み':'未完了';}
 const ratioText=v=>Math.round(v*100)+'%';
 function dayStats(b,d,a){return C.stats(b,b.items,d,a.get(d)||{},dateKey());}
 function setDate(d){if(!C.validDate(d))return;activeDate=d;pageIndex=0;renderHabits();}
 function setView(v){if(!['today','week','manage'].includes(v))return;view=v;pageIndex=0;renderHabits();}
 function actLabel(h,s){if(s.state==='skip')return 'お休み';return s.state==='done'?'達成':s.state==='partial'?'進行中':s.state==='off'?'予定':'未完了';}
 function miniWeek(b,h,d,a){const ds=C.week(d);return `<div class="habit-miniweek" aria-label="週間の達成状況">${ds.map(k=>{const s=C.status(b,h,k,a.get(k)||{},dateKey());return `<i class="hm-${s.state}" title="${k} ${actLabel(h,s)}" aria-label="${k} ${actLabel(h,s)}"></i>`}).join('')}</div>`;}
 function dayCard(b,h,d,a){
  const s=C.status(b,h,d,a.get(d)||{},dateKey()),future=d>dateKey(),auto=C.isAuto(h),streak=C.streak(b,h,dateKey(),k=>a.get(k)||{}),done=s.state==='done',simple=['check','avoid','task'].includes(h.type);
  const disabled=future||s.state==='skip';
  const actions=auto?`<button class="habit-action habit-auto" data-go="${h.type==='auto-workout'?(done?'records':'training'):'brain'}">${done?'記録を見る':'記録へ'}</button>`:simple?`<button class="habit-action ${done?'completed':''}" data-habit-action="toggle" data-hid="${esc(h.id)}" ${future?'disabled':''} aria-label="${esc(h.name)}を${done?'未完了に戻す':'完了にする'}">${done?'✓ 完了':'✓ 完了する'}</button>`:h.type==='count'?`<button class="habit-action plus" data-habit-action="increment" data-hid="${esc(h.id)}" ${disabled?'disabled':''}>＋1回</button>`:`<button class="habit-action" data-habit-action="${d===dateKey()?'timer':'detail'}" data-hid="${esc(h.id)}" ${disabled?'disabled':''}>${d===dateKey()?'タイマー':'時間を記録'}</button>`;
  return `<article class="habit-card ${done?'is-done':''} ${s.state==='skip'?'is-skip':''}" style="--hc:${colors[h.color]||colors.blue}"><div class="habit-card-main">${icon(h.icon,'habit-card-icon')}<div class="habit-card-text"><span class="habit-card-meta">${ROUTINES[h.routine]||'いつでも'} · ${auto?'自動連携':TYPES[h.type]||'習慣'}${streak?' · '+streak+'日継続':''}</span><button class="habit-name" data-habit-action="detail" data-hid="${esc(h.id)}">${esc(h.name)}</button><span class="habit-card-value">${s.state==='skip'?'お休み':progressLabel(h,s)}</span></div><div class="habit-card-actions">${actions}<button class="habit-more" data-habit-action="detail" data-hid="${esc(h.id)}" aria-label="${esc(h.name)}の詳細">•••</button></div></div><div class="habit-card-foot"><div class="habit-track" aria-label="${ratioText(s.ratio)}"><i style="width:${s.ratio*100}%"></i></div>${miniWeek(b,h,d,a)}</div></article>`;
 }
 function weekCard(b,h,a){
  const days=C.week(activeDate),statuses=days.map(d=>C.status(b,h,d,a.get(d)||{},dateKey())),done=statuses.filter(s=>s.state==='done').length,pending=statuses.filter(s=>s.scheduled&&s.state!=='off'&&s.state!=='skip').length,streak=C.streak(b,h,dateKey(),d=>a.get(d)||{});
  return `<article class="habit-card habit-week-card" style="--hc:${colors[h.color]||colors.blue}"><div class="habit-week-title">${icon(h.icon,'habit-card-icon')}<b>${esc(h.name)}</b><span>${done}/${pending}日${streak?' · '+streak+'日継続':''}</span></div><div class="habit-week-marks">${days.map((d,i)=>`<button class="hw-${statuses[i].state}" data-habit-action="week-day" data-hid="${esc(h.id)}" data-hdate="${d}" aria-label="${esc(h.name)} ${d} ${actLabel(h,statuses[i])}"><small>${WEEK[i]}</small><b>${statuses[i].state==='done'?'✓':statuses[i].state==='skip'?'休':statuses[i].state==='partial'?'◐':statuses[i].state==='off'?'–':'○'}</b></button>`).join('')}</div></article>`;
 }
 function manageCard(h){return `<article class="habit-card habit-manage-card" style="--hc:${colors[h.color]||colors.blue}">${icon(h.icon,'habit-card-icon')}<div><b>${esc(h.name)}</b><small>${TYPES[h.type]} · ${ROUTINES[h.routine]||'いつでも'} · ${h.type==='task'?esc(h.due):h.days?.length===7?'毎日':(h.days||[]).map(i=>WEEK[i]).join('・')}</small></div><button class="habit-action" data-habit-action="${h.archived?'restore':'edit'}" data-hid="${esc(h.id)}">${h.archived?'復元':'編集'}</button></article>`;}
 function rowsFor(b){const sorted=xs=>xs.sort((a,b)=>Object.keys(ROUTINES).indexOf(a.routine)-Object.keys(ROUTINES).indexOf(b.routine)||a.name.localeCompare(b.name,'ja'));
  if(view==='manage')return sorted(b.items.filter(h=>!!h.archived===archiveView));
  const ws=C.week(activeDate);return sorted(b.items.filter(h=>(filter==='all'||h.routine===filter)&&(view==='today'?C.scheduled(h,activeDate):ws.some(d=>C.scheduled(h,d)))));
 }
 function measure(){if(!root.getClientRects().length)return;const list=$('habitCards');if(!list)return;const css=getComputedStyle(list),cols=Number(css.getPropertyValue('--habit-cols'))||1,card=Number.parseFloat(css.getPropertyValue('--habit-card-h'))||88,gap=Number.parseFloat(css.rowGap)||6;const next=Math.max(1,Math.floor((list.clientHeight+gap)/(card+gap)))*cols;if(next!==capacity){capacity=next;renderCards();}}
 function scheduleMeasure(){cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(measure);}
 function renderCards(){if(rendering)return;const wrap=$('habitCards');if(!wrap)return;const b=book(),a=activityMap(),list=rowsFor(b),pages=Math.max(1,Math.ceil(list.length/capacity));pageIndex=clamp(pageIndex,0,pages-1);const subset=list.slice(pageIndex*capacity,(pageIndex+1)*capacity);wrap.innerHTML=subset.length?subset.map(h=>view==='today'?dayCard(b,h,activeDate,a):view==='week'?weekCard(b,h,a):manageCard(h)).join(''):`<div class="habit-empty"><b>${view==='manage'?'習慣がありません':'この日の習慣はありません'}</b><button class="habit-action" data-habit-action="add">＋ 習慣を追加</button></div>`;const pager=$('habitPager');pager.hidden=pages===1;pager.innerHTML=`<button data-habit-action="prev-page" ${pageIndex===0?'disabled':''}>前</button><span>${pageIndex+1} / ${pages} · ${list.length}件</span><button data-habit-action="next-page" ${pageIndex===pages-1?'disabled':''}>次</button>`;}
 function renderHabits(){
  if(rendering)return;rendering=true;try{
   const b=book(),a=activityMap(),t=dateKey(),s=dayStats(b,activeDate,a),days=C.week(activeDate),total=days.map(d=>dayStats(b,d,a)).reduce((v,x)=>({done:v.done+x.done,planned:v.planned+x.planned}),{done:0,planned:0}),rate=total.planned?total.done/total.planned:0;
   const home=$('habitHomeLink');if(home){const now=dayStats(b,t,a);home.textContent='習慣 '+now.done+'/'+now.planned;home.setAttribute('aria-label','今日の習慣 '+now.done+'/'+now.planned+'件達成');}
   root.dataset.habitView=view;
   $('habitTabs').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.habitView===view));
   $('habitDate').textContent=activeDate.replace(/-/g,'/');$('habitToday').disabled=activeDate===t;
   $('habitWeek').innerHTML=days.map((d,i)=>{const ds=dayStats(b,d,a),is=d===activeDate;return `<button class="habit-day ${is?'selected':''} ${d===t?'today':''}" data-habit-date="${d}" aria-pressed="${is}" aria-label="${d}、${ds.done}/${ds.planned}件達成"><small>${WEEK[i]}</small><b>${Number(d.slice(-2))}</b><i style="--day-rate:${ds.ratio*100}%" class="${ds.planned?'has-plan':''}"></i></button>`}).join('');
   $('habitOverview').innerHTML=view==='week'?`<div class="habit-ring" style="--ring:${rate*100}%"><strong>${ratioText(rate)}</strong></div><div><b>選択週の習慣</b><span>${total.done} / ${total.planned}件達成</span></div><div class="habit-overview-extra"><b>${days.filter(d=>dayStats(b,d,a).done>0).length}</b><small>実行した日</small></div>`:`<div class="habit-ring" style="--ring:${s.ratio*100}%"><strong>${ratioText(s.ratio)}</strong></div><div><b>${activeDate===t?'今日':'選択日'}の習慣</b><span>${s.done} / ${s.planned}件達成${s.skipped?' · 休 '+s.skipped:''}</span></div><div class="habit-overview-extra"><b>${ratioText(rate)}</b><small>週の達成率</small></div>`;
   $('habitFilters').innerHTML=view==='manage'?`<button data-habit-action="archive-toggle" aria-pressed="${!archiveView}">有効</button><button data-habit-action="archive-toggle" aria-pressed="${archiveView}">アーカイブ</button>`:`<button data-habit-filter="all" aria-pressed="${filter==='all'}">すべて</button>${Object.entries(ROUTINES).map(([k,v])=>`<button data-habit-filter="${k}" aria-pressed="${filter===k}">${v}</button>`).join('')}`;
   updateTimerBadge();
  }finally{rendering=false;}renderCards();scheduleMeasure();
 }
 function change(h,d,value,skipped=false){const next=C.record(book(),h,d,value,skipped,Date.now(),dateKey());if(!next){toast('この日は記録できません');return false;}if(!save(next))return false;return true;}
 function detail(h,d=activeDate){
  const b=book(),a=activityMap(),s=C.status(b,h,d,a.get(d)||{},dateKey()),auto=C.isAuto(h),future=d>dateKey(),time=h.type==='time',simple=['check','task','avoid'].includes(h.type);
  let fields=`<div class="habit-detail-heading">${icon(h.icon,'habit-detail-icon')}<div><b>${esc(h.name)}</b><small>${d} · ${ROUTINES[h.routine]||''}</small></div></div><p class="modal-note">${progressLabel(h,s)}${s.state==='skip'?'（お休み）':''}</p>`;
  if(auto){fields+=`<p class="modal-note">既存の${h.type==='auto-workout'?'運動':'語学学習'}記録から自動集計します。同じ記録を二重に入力する必要はありません。</p><button type="button" class="habit-action" data-habit-action="open-source" data-hid="${esc(h.id)}">元の記録を開く</button>`;}
  else if(!future&&C.scheduled(h,d)){fields+=simple?field('達成状況',`<select name="value"><option value="0" ${s.value===0?'selected':''}>未完了</option><option value="1" ${s.value>0?'selected':''}>完了</option></select>`):field(time?'実施した合計時間（分）':'実施した合計回数',`<input name="value" type="number" required min="0" max="${time?1440:100000}" step="${time?.01:1}" value="${time?Number((s.value/60).toFixed(2)):s.value}">`);fields+=`<label class="habit-skip-label"><input type="checkbox" name="skip" ${s.state==='skip'?'checked':''}> この日はお休み（達成率の計算対象外）</label>`;}
  fields+=`<div class="habit-detail-buttons"><button type="button" class="ghost" data-habit-action="edit" data-hid="${esc(h.id)}">習慣設定を編集</button>${!auto&&!future&&d===dateKey()&&time?`<button type="button" class="habit-action" data-habit-action="timer" data-hid="${esc(h.id)}">タイマー</button>`:''}</div>`;
  openModal('習慣の記録',fields,auto||future||!C.scheduled(h,d)?()=>true:f=>{const value=Number(f.get('value'));if(!Number.isFinite(value)||value<0||value>(time?1440:100000))return false;return change(h,d,time?Math.round(value*60):value,f.has('skip'));},auto||future||!C.scheduled(h,d)?'閉じる':'保存');
 }
 function edit(habit){
  const isNew=!habit,base=habit||{name:'',type:'check',target:1,routine:'any',days:[0,1,2,3,4,5,6],start:activeDate,icon:'habit',color:'blue'};
  const auto=C.isAuto(base),type=base.type,time=type==='time',task=type==='task';
  const option=(value,label,selected)=>`<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(label)}</option>`;
  const fields=(isNew?field('テンプレート（任意）',`<select name="template"><option value="">自分で作る</option>${presets.map((p,i)=>option(String(i),p.name,'')).join('')}</select>`):'')+field('習慣名',`<input name="name" maxlength="50" required value="${esc(base.name)}" placeholder="例：読書、日記、早起き">`)+`<div class="habit-form-grid">${field('記録方法',`<select name="type" ${isNew?'':'disabled'}>${(auto?[[type,TYPES[type]]]:Object.entries(TYPES).filter(([k])=>!k.startsWith('auto'))).map(([k,v])=>option(k,v,type)).join('')}</select>`)}${field('目標量',`<input name="target" type="number" min="1" max="100000" required value="${time?base.target/60:base.target}"><small id="habitTargetUnit">${time?'分':type==='count'||auto?'回':'完了チェック'}</small>`)}</div><div class="habit-form-grid">${field('時間帯',`<select name="routine">${Object.entries(ROUTINES).map(([k,v])=>option(k,v,base.routine)).join('')}</select>`)}${field('アイコン',`<select name="icon">${Object.entries(icons).map(([k,v])=>option(k,v,base.icon)).join('')}</select>`)}</div><div class="habit-form-grid">${field('開始日',`<input type="date" name="start" required value="${esc(base.start)}">`)}${field('色',`<select name="color">${Object.entries({blue:'ブルー',purple:'パープル',teal:'ターコイズ',orange:'オレンジ',green:'グリーン'}).map(([k,v])=>option(k,v,base.color)).join('')}</select>`)}</div><div id="habitSchedule"><b>実行する曜日</b><div class="habit-week-checkbox">${WEEK.map((w,i)=>`<label><input type="checkbox" name="days" value="${i}" ${base.days?.includes(i)?'checked':''}><span>${w}</span></label>`).join('')}</div></div><div id="habitDue">${field('タスクの実施日',`<input type="date" name="due" value="${esc(base.due||activeDate)}">`)}</div>`+
   (!isNew?`<button type="button" class="ghost habit-archive" data-habit-action="archive" data-hid="${esc(base.id)}">アーカイブ（過去記録は保持）</button>`:'');
  openModal(isNew?'習慣・タスクを追加':'習慣を編集',fields,f=>{
   const k=isNew?String(f.get('type')):base.type,name=String(f.get('name')||'').trim(),start=String(f.get('start')),due=String(f.get('due')),day=f.getAll('days').map(Number).filter(x=>x>=0&&x<=6),val=Number(f.get('target')),count=k==='count'||k.startsWith('auto'),timed=k==='time';
   if(!name||!C.TYPES.includes(k)||!C.validDate(start)||k==='task'&&!C.validDate(due)||k!=='task'&&!day.length||((count||timed)&&(!Number.isFinite(val)||val<=0||val>(timed?1440:100000)))){toast('名前・目標・日付・曜日を確認してください');return false;}
   const item={...base,id:habit?.id||uniq(),name,type:k,target:timed?Math.round(val*60):count?Math.round(val):1,start:k==='task'?due:start,due:k==='task'?due:undefined,routine:ROUTINES[f.get('routine')]?f.get('routine'):'any',days:day.length?day:[0,1,2,3,4,5,6],icon:Object.hasOwn(icons,f.get('icon'))?f.get('icon'):'habit',color:Object.hasOwn(colors,f.get('color'))?f.get('color'):'blue',updatedAt:Date.now(),archived:false};
   const b=book(),items=isNew?[...b.items,item]:b.items.map(x=>x.id===item.id?item:x);if(!save({...b,items}))return false;toast(isNew?'習慣を追加しました':'習慣を更新しました');return true;
  });
  const form=$('modalForm'),typeEl=form.elements.type,targetEl=form.elements.target;
  function refresh(){const k=isNew?typeEl.value:base.type,number=['count','time','auto-workout','auto-study'].includes(k);targetEl.disabled=!number;targetEl.max=k==='time'?1440:100000;targetEl.step=k==='time'?.1:1;$('habitTargetUnit').textContent=k==='time'?'分':number?'回':'完了チェック';$('habitSchedule').hidden=k==='task';$('habitDue').hidden=k!=='task';}
  typeEl.onchange=()=>{targetEl.value=typeEl.value==='time'?5:1;refresh();};
  const template=form.elements.template;if(template)template.onchange=()=>{const p=presets[Number(template.value)];if(template.value===''||!p)return;form.elements.name.value=p.name;typeEl.value=p.type;targetEl.value=p.target;form.elements.routine.value=p.routine;form.elements.icon.value=p.icon;form.elements.color.value=p.color;refresh();};
  refresh();
 }
 function setArchived(h,archived){const b=book(),items=b.items.map(x=>x.id===h.id?{...x,archived,archivedOn:archived?dateKey():undefined,updatedAt:Date.now()}:x);if(save({...b,items})){if(timer?.id===h.id&&archived){timer=null;saveTimer();updateTimerBadge();}toast(archived?'アーカイブしました':'復元しました');}}
 function saveTimer(){try{if(timer)localStorage.setItem(TIMERKEY,JSON.stringify(timer));else localStorage.removeItem(TIMERKEY);return true;}catch{toast('タイマーを保存できませんでした');return false;}}
 try{const x=JSON.parse(localStorage.getItem(TIMERKEY)||'null');if(x?.id&&C.validDate(x.date)&&Number.isFinite(x.planned)&&x.planned>0&&Number.isFinite(x.accumulated))timer=x;}catch{}
 function elapsed(){return timer?clamp(Math.floor(timer.accumulated+(timer.startedAt?Math.max(0,Date.now()-timer.startedAt)/1000:0)),0,timer.planned):0;}
 const clock=s=>[Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':');
 function updateTimerBadge(){const b=$('habitTimerBadge');if(!b)return;b.hidden=!timer;b.textContent=timer?'タイマー '+clock(Math.max(0,timer.planned-elapsed())):'';}
 function drawTimer(){if(!timer)return;const e=elapsed(),left=timer.planned-e;if(left<=0&&timer.startedAt){timer.accumulated=timer.planned;timer.startedAt=0;saveTimer();}
  const ring=$('habitClockRing');if(ring){ring.style.setProperty('--ring',`${e/timer.planned*100}%`);$('habitClock').textContent=clock(left);$('habitClockState').textContent=left<=0?'時間になりました':timer.startedAt?'計測中':'一時停止';$('habitClockControl').textContent=left<=0?'完了':timer.startedAt?'一時停止':'再開';$('habitClockControl').disabled=left<=0;$('habitClockSave').disabled=e<=0;}
  updateTimerBadge();
 }
 function openTimer(h){
  if(timer){timerDialog();return;}if(!h||h.type!=='time'||!C.scheduled(h,dateKey()))return;
  const b=book(),s=C.status(b,h,dateKey(),{},dateKey()),sec=Math.max(60,s.target>s.value?s.target-s.value:300);
  openModal(h.name+'のタイマー',`<div class="habit-timer-intro">${icon(h.icon,'habit-detail-icon')}<p>終わったら実際の時間を保存します。</p></div>`+field('タイマー時間（分）',`<input name="minutes" type="number" min="0.1" max="1440" step="0.1" value="${Number((sec/60).toFixed(1))}" required>`),f=>{
   const n=Math.round(Number(f.get('minutes'))*60);if(!Number.isFinite(n)||n<1||n>86400)return false;
   timer={id:h.id,date:dateKey(),planned:n,accumulated:0,startedAt:Date.now()};if(!saveTimer()){timer=null;return false;}setTimeout(timerDialog,0);return true;
  },'開始');
 }
 function timerDialog(){if(!timer)return;const h=iOf(timer.id);if(!h){timer=null;saveTimer();return;}
  openModal(h.name+'のタイマー',`<div class="habit-timer-display"><div id="habitClockRing" class="habit-clock-ring" style="--ring:0%"><div><strong id="habitClock">00:00</strong><small id="habitClockState"></small></div></div><div class="habit-timer-controls"><button type="button" class="ghost" id="habitClockControl" data-habit-action="pause-timer">一時停止</button><button type="button" class="habit-action" id="habitClockSave" data-habit-action="save-timer">終了して記録</button><button type="button" class="ghost" data-habit-action="discard-timer">破棄</button></div><small>閉じても計測は続きます。終了して記録するまで履歴に追加されません。</small></div>`,()=>true,'閉じる');drawTimer();}
 function timerAction(action){
  if(!timer)return;if(action==='pause-timer'){if(timer.startedAt){timer.accumulated=elapsed();timer.startedAt=0;}else if(elapsed()<timer.planned)timer.startedAt=Date.now();saveTimer();drawTimer();return;}
  if(action==='discard-timer'){confirmModal('タイマーを破棄','計測中の時間を記録せずに終了しますか？',()=>{timer=null;saveTimer();updateTimerBadge();});return;}
  if(action==='save-timer'){const item=iOf(timer.id),sec=elapsed(),d=timer.date;if(!item||sec<=0){toast('1秒以上計測してください');return;}const old=C.status(book(),item,d,{},dateKey());if(change(item,d,old.value+sec)){timer=null;saveTimer();updateTimerBadge();closeModal();toast('習慣の時間を記録しました');}}
 }
 function calendar(){
  const b=book(),a=activityMap();document.querySelectorAll('#calendar [data-day]').forEach(btn=>{const d=btn.dataset.day,items=b.items.filter(h=>!C.isAuto(h)),stats=C.stats(b,items,d,a.get(d)||{},dateKey()),partial=items.some(h=>C.status(b,h,d,a.get(d)||{},dateKey()).state==='partial');if(!stats.done&&!partial)return;const mark=btn.querySelector('.day-marks');if(mark&&!mark.querySelector('.habit-calendar-icon')){mark.insertAdjacentHTML('beforeend',`<i class="bc-icon icon-habit habit-calendar-icon" title="習慣 ${stats.done}/${stats.planned}件達成" aria-label="習慣 ${stats.done}/${stats.planned}件達成"></i>`);btn.setAttribute('aria-label',btn.getAttribute('aria-label')+' 習慣 '+stats.done+'/'+stats.planned+'件達成');}});
 }
 function calendarDetail(d){const b=book(),a=activityMap(),s=dayStats(b,d,a),entries=byDate(d).filter(x=>!C.isAuto(x)).map(h=>({h,s:C.status(b,h,d,a.get(d)||{},dateKey())}));return `<article class="day-log-card"><strong>習慣・タスク ${s.done}/${s.planned}件</strong><div class="habit-calendar-details">${entries.slice(0,4).map(({h,s})=>`<span>${icon(h.icon)} ${esc(h.name)} <b>${actLabel(h,s)}</b></span>`).join('')||'<span>習慣の記録なし</span>'}</div><button type="button" class="habit-action" data-habit-open-date="${d}">この日の習慣を開く</button></article>`;}
 document.addEventListener('click',e=>{const btn=e.target.closest('button');if(!btn)return;const d=btn.dataset;
  if(d.habitView){setView(d.habitView);return;}if(d.habitDate){setDate(d.habitDate);return;}if(d.habitFilter){filter=d.habitFilter;pageIndex=0;renderHabits();return;}
  if(d.habitOpenDate){closeModal();activeDate=d.habitOpenDate;view='today';filter='all';pageIndex=0;navigate('habits');return;}
  if(!d.habitAction)return;const item=d.hid?iOf(d.hid):null;
  switch(d.habitAction){
   case 'add':edit();break;case 'edit':if(item)edit(item);break;case 'detail':if(item)detail(item);break;
   case 'week-day':if(item){activeDate=d.hdate;detail(item,d.hdate);}break;
   case 'prev-week':setDate(C.shift(activeDate,-7));break;case 'next-week':setDate(C.shift(activeDate,7));break;case 'today':setDate(dateKey());break;
   case 'prev-page':pageIndex--;renderCards();break;case 'next-page':pageIndex++;renderCards();break;
   case 'archive-toggle':archiveView=btn.textContent==='アーカイブ';pageIndex=0;renderHabits();break;
   case 'archive':if(item)confirmModal('習慣をアーカイブ','今日以降の一覧から外します。過去の記録は残ります。',()=>setArchived(item,true));break;
   case 'restore':if(item)setArchived(item,false);break;
   case 'toggle':if(item){const s=C.status(book(),item,activeDate,{},dateKey());change(item,activeDate,s.state==='done'?0:1);}break;
   case 'increment':if(item){const s=C.status(book(),item,activeDate,{},dateKey());change(item,activeDate,s.value+1);}break;
   case 'timer':openTimer(item);break;case 'show-timer':timerDialog();break;
   case 'pause-timer':case 'save-timer':case 'discard-timer':timerAction(d.habitAction);break;
   case 'open-source':if(item){closeModal();navigate(item.type==='auto-workout'?'training':'brain');}break;
  }
 });
 globalThis.renderHabits=renderHabits;globalThis.renderHabitCalendar=calendar;globalThis.habitCalendarDetail=calendarDetail;
 new ResizeObserver(scheduleMeasure).observe($('habitCards'));window.addEventListener('resize',scheduleMeasure);
 window.addEventListener('storage',e=>{if(e.key===TIMERKEY){try{timer=JSON.parse(e.newValue||'null');drawTimer();}catch{}}});
 setInterval(()=>{if(timer)drawTimer();},500);
 renderHabits();calendar();
})();
