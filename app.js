'use strict';
const $=id=>document.getElementById(id), all=s=>[...document.querySelectorAll(s)];
const KEY='body-coach.v1', uniq=()=>globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
const dateKey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const fromKey=k=>new Date(`${k}T12:00:00`), shift=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n), jp=k=>{const d=fromKey(k);return `${d.getMonth()+1}月${d.getDate()}日`};
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const initial={logs:[],weights:[],goal:13.1,goalWeight:72,voice:true,readiness:'normal',custom:[],choices:{}};
let state;try{state={...initial,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{state={...initial};}
function persist(){state.updatedAt=Date.now();try{localStorage.setItem(KEY,JSON.stringify(state));globalThis.__bcSync?.schedule();return true}catch{toast('保存できませんでした。ブラウザの保存設定をご確認ください。');return false}}
const ex=(name,seconds,type,instruction,symbol='◈')=>({name,seconds,type,instruction,symbol});
const warm=ex('ウォームアップ',60,'準備','ゆっくり足踏みをして、肩や腕をほぐします。','↗');
const cool=ex('クールダウン',60,'整理運動','ゆっくり呼吸し、無理のない範囲で体をほぐします。','≈');
const rest=ex('休憩',30,'休憩','呼吸を整えましょう。必要ならタイマーを止めて休憩してください。','Ⅱ');
const squat=ex('スクワット',25,'自重','椅子に座るように、無理のない深さでゆっくり行います。','↕');
const push=ex('壁腕立て伏せ',25,'自重','壁に手をつき、体をまっすぐにしてゆっくり曲げ伸ばしします。','◇');
const march=ex('その場足踏み',30,'有酸素','会話ができる程度のペースで、足を交互に上げます。','↑');
const hinge=ex('ヒップヒンジ',25,'自重','背中を丸めず、お尻を後ろへ引いてから戻ります。','↔');
const reach=ex('肩まわりストレッチ',40,'回復','痛みのない範囲で腕を動かし、肩をほぐします。','≈');
const plank=ex('壁プランク',20,'自重','壁に前腕をつき、肩からかかとを無理なく一直線に保ちます。','━');
const side=ex('サイドステップ',30,'有酸素','左右に小さく一歩ずつ、楽なペースで踏み出します。','↔');
const basePlans=[
{id:'full',name:'全身トレーニング',tag:'全身 / 初級',desc:'脚・上半身・体幹をバランスよく動かす自重メニュー。',steps:[warm,squat,rest,push,rest,hinge,rest,plank,cool]},
{id:'cardio',name:'低負荷 有酸素',tag:'有酸素 / 初級',desc:'ジャンプなしで体を動かす、やさしい有酸素サーキット。',steps:[warm,march,rest,side,rest,march,rest,side,cool]},
{id:'interval',name:'ショート インターバル',tag:'20秒 / 休憩',desc:'タバタ形式のタイマーを使った低負荷の練習。全力運動は不要です。',steps:[warm,...Array.from({length:4},(_,i)=>[ex(i%2?'サイドステップ':'その場足踏み',20,'有酸素','楽に続けられるペースで動きましょう。','↗'),ex('休憩',20,'休憩','呼吸を整えます。','Ⅱ')]).flat(),cool]},
{id:'recovery',name:'リカバリー＆ストレッチ',tag:'回復 / 軽め',desc:'疲れた日は、ゆっくり体をほぐすだけでも大丈夫。',steps:[warm,reach,ex('背伸びと呼吸',40,'回復','深呼吸しながら気持ちよく伸びます。','≈'),cool]},
{id:'upper',name:'上半身＆体幹',tag:'自重 / 初級',desc:'壁を使った腕立てと体幹の基本練習。',steps:[warm,push,rest,plank,rest,push,cool]},
{id:'tabata',name:'20 / 10 タイマー',tag:'タバタ形式',desc:'20秒の活動と10秒の休憩を8回。強度は自由に抑えられます。',steps:[warm,...Array.from({length:8},(_,i)=>[ex(i%2?'サイドステップ':'その場足踏み',20,'有酸素','無理のない強度で動きます。必要なら休憩を延ばしてください。','↗'),ex('休憩',10,'休憩','次の種目に備えて休みます。','Ⅱ')]).flat(),cool]}
];
const exerciseArtKey=name=>/スクワット/.test(name)?'squat':/腕立て/.test(name)?'push':/足踏み|ウォームアップ/.test(name)?'march':/ヒンジ/.test(name)?'hinge':/プランク|体幹/.test(name)?'plank':/サイドステップ/.test(name)?'side':/肩まわり/.test(name)?'stretch':/クールダウン|背伸び/.test(name)?'reach':/休憩/.test(name)?'rest':'march';
const art=(name,cls='')=>`<span class="exercise-photo photo-${exerciseArtKey(name)} ${cls}" aria-hidden="true"></span>`;
const planArt=p=>art(p.steps.find(e=>!['準備','休憩','整理運動'].includes(e.type))?.name||'休憩','plan-photo');
const getPlans=()=>[...basePlans,...state.custom];const total=p=>p.steps.reduce((a,x)=>a+x.seconds,0), duration=s=>s>=60?`${Math.floor(s/60)}分${s%60?`${s%60}秒`:''}`:`${s}秒`;
let selected=dateKey(), month=fromKey(selected), page='home', modalSave=null, workout=null, ticker=null, notifyTimer=null, toastTimer=null;
function toast(t){$('toast').textContent=t;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2800)}
function todaysPlan(){const today=dateKey();if(state.readiness==='rest')return null;if(state.readiness==='tired')return basePlans.find(p=>p.id==='recovery');const named=getPlans().find(p=>p.id===state.choices[today]);if(named)return named;const day=new Date().getDay();return basePlans.find(p=>p.id===['recovery','full','cardio','upper','recovery','full','interval'][day]);}
function calendarDayDetails(d=selected,pageIndex=0,segmentIndex=0){
 const logs=state.logs.filter(l=>l.date===d);
 const studyText=$('dayDetail').querySelector('.bb-calendar-detail p')?.textContent||'学習記録なし';
 const totalPages=logs.length+1+(globalThis.habitCalendarDetail?1:0),index=Math.max(0,Math.min(totalPages-1,pageIndex));
 const l=logs[index],limit=window.innerHeight<500?3:6,segments=l?.segments||[],pages=Math.max(1,Math.ceil(segments.length/limit)),part=Math.max(0,Math.min(pages-1,segmentIndex));
 const pager=(prev,next,caption)=>`<div class="day-modal-pager"><button type="button" class="ghost" ${prev}>${'前'}</button><span>${caption}</span><button type="button" class="ghost" ${next}>${'次'}</button></div>`;
 const dayPager=totalPages>1?pager(index>0?`data-date-detail="${d}" data-record-index="${index-1}"`:'disabled',index+1<totalPages?`data-date-detail="${d}" data-record-index="${index+1}"`:'disabled',`詳細 ${index+1} / ${totalPages}`):'';
 const segmentPager=pages>1?pager(part>0?`data-date-detail="${d}" data-record-index="${index}" data-segment-index="${part-1}"`:'disabled',part+1<pages?`data-date-detail="${d}" data-record-index="${index}" data-segment-index="${part+1}"`:'disabled',`種目 ${part+1} / ${pages}`):'';
 const card=l?`<article class="day-log-card"><strong>${h(logTitle(l))}</strong><span>${l.kind==='rest'?'休息':h(logDuration(l)+outdoorLogDetails(l))}${l.partial?'・途中終了':''}</span>${l.videoId?'<small>動画トレーニング</small>':''}${segments.length?`<div class="day-segments">${segments.slice(part*limit,(part+1)*limit).map(s=>`<div>${art(s.name)}<span>${h(s.name)}</span><b>${duration(s.seconds)}</b></div>`).join('')}</div>${segmentPager}`:''}${outdoorModeOf(l)?`<button type="button" class="ghost" data-outdoor-detail="${h(l.id)}">GPS・距離の詳細</button>`:''}</article>`:index===logs.length?`<article class="day-log-card"><strong>語学学習</strong><span>${h(studyText)}</span></article>`:globalThis.habitCalendarDetail?.(d)||'';
 openModal(jp(d)+'の記録',`<div class="day-modal-list"><p class="modal-note">運動 ${logs.length}件・語学学習</p>${card}${dayPager}<div class="day-modal-pager"><button type="button" class="ghost" data-action="manual">＋ 運動</button><button type="button" class="ghost" data-bb="calendar">＋ 学習</button>${globalThis.habitCalendarDetail?'<button type="button" class="ghost" data-habit-open-date="'+d+'">習慣</button>':''}</div></div>`,()=>true,'閉じる');
}
function renderCalendar(){const year=month.getFullYear(),m=month.getMonth(),start=new Date(year,m,1),offset=(start.getDay()+6)%7,count=Math.ceil((offset+new Date(year,m+1,0).getDate())/7)*7; $('monthTitle').textContent=`${year}年${m+1}月`;let html='';for(let i=0;i<count;i++){const d=new Date(year,m,1-offset+i),k=dateKey(d),logs=state.logs.filter(l=>l.date===k),done=logs.some(l=>l.kind==='workout'),isRest=logs.some(l=>l.kind==='rest'),cls=['day',d.getMonth()!==m?'other':'',i%7===5?'sat':i%7===6?'sun':'',k===dateKey()?'today':'',k===selected?'selected':''].join(' ');html+=`<button class="${cls}" data-day="${k}" aria-label="${k}${done?' 運動記録あり':isRest?' 休息日':''}" aria-pressed="${k===selected}"><span>${d.getDate()}</span><span class="day-marks">${logs.some(l=>l.kind==='workout'&&!outdoorModeOf(l))?'<i class="bc-icon icon-training" aria-label="筋トレ・有酸素運動"></i>':''}${logs.some(l=>outdoorModeOf(l)==='walk')?'<i class="bc-icon icon-walk" aria-label="ウォーキング"></i>':''}${logs.some(l=>outdoorModeOf(l)==='run')?'<i class="bc-icon icon-run" aria-label="ランニング"></i>':''}${isRest&&!done?'<span class="day-badge rest">休</span>':''}</span></button>`}$('calendar').innerHTML=html;const logs=state.logs.filter(l=>l.date===selected), minutes=logs.filter(l=>l.kind==='workout').reduce((a,l)=>a+l.seconds,0), future=selected>dateKey();$('dayDetail').innerHTML=`<strong>${jp(selected)}の記録</strong><p>${logs.length?logs.map(l=>l.kind==='rest'?'休息日':`${h(logTitle(l))}（${logDuration(l)}${outdoorLogDetails(l)}）${l.partial?'・途中終了':''}${outdoorModeOf(l)?` <button class="ghost" data-outdoor-detail="${h(l.id)}">詳細</button>`:''}`).join(' / '):'まだ記録はありません。'}${minutes?'':''}</p><div class="day-detail-actions"><button class="ghost" data-action="manual" ${future?'disabled':''}>＋ 運動</button><button class="ghost" data-action="rest" ${future?'disabled':''}>休息日</button></div>`;globalThis.renderStudyCalendar?.();globalThis.renderHabitCalendar?.();}
function planSteps(p){if(!p)return [];const map=new Map();for(const e of p.steps){let key=e.name+'|'+e.seconds;const item=map.get(key);if(item)item.count++;else map.set(key,{...e,count:1});}return [...map.values()];}
function renderPlan(){const p=todaysPlan();$('readiness').value=state.readiness;$('planTag').textContent=p?p.tag:'REST DAY';$('planImage').className='exercise-photo plan-preview photo-'+exerciseArtKey(p?.steps.find(e=>!['準備','休憩','整理運動'].includes(e.type))?.name||'休憩');$('planName').textContent=p?p.name:'今日は休息日';$('planMeta').textContent=p?`約 ${duration(total(p))}　•　${p.steps.length}ステップ`:'体調を整えることも大切なトレーニングです。';$('startBtn').textContent=p?'▶ トレーニング開始':'✓ 休息日として記録';$('heroStart').textContent=p?'▶ トレーニング開始':'✓ 休息日を記録';$('exerciseList').innerHTML=p?planSteps(p).map(e=>`<button class="exercise" data-exercise="${h(e.name)}">${art(e.name)}<span><strong>${h(e.name)}</strong><small>${h(e.type)}</small></span><span class="time">${duration(e.seconds)}${e.count>1?' ×'+e.count:''}</span></button>`).join(''):'';const recent=state.logs.filter(l=>l.kind==='workout'&&!l.partial&&l.effort==='easy').length;$('coachNote').textContent=state.readiness==='tired'?'コーチ：今日は軽いメニューを提案します。途中で休んでも大丈夫。':state.readiness==='rest'?'コーチ：休むことも継続の一部です。':recent>=3&&state.readiness==='good'?'コーチ：余裕のある日が続いています。増やす場合は少しだけ、自分でメニューを調整できます。':'コーチ：回数を競わず、フォームと心地よいペースを優先しましょう。';}
function weekDates(){const d=new Date(),m=shift(d,-(d.getDay()+6)%7);return Array.from({length:7},(_,i)=>dateKey(shift(m,i)))}
function renderStats(){const days=weekDates(), labels=['月','火','水','木','金','土','日'],stats=days.map(d=>{const a=state.logs.filter(l=>l.date===d);return {seconds:a.filter(l=>l.kind==='workout').reduce((s,l)=>s+l.seconds,0),done:a.some(l=>l.kind==='workout'),rest:a.some(l=>l.kind==='rest')}});$('weekDays').innerHTML=`${stats.filter(d=>d.done).length}<small> / 7日</small>`;$('weekMinutes').innerHTML=`${Math.round(stats.reduce((a,d)=>a+d.seconds,0)/60*10)/10}<small> 分</small>`;$('weekTrack').innerHTML=stats.map((d,i)=>`<div class="week-item">${labels[i]}<span class="week-mark ${d.done?'done':d.rest?'rest':''}">${d.done?'✓':d.rest?'休':'·'}</span></div>`).join('');const max=Math.max(60,...stats.map(d=>d.seconds));$('weekChart').innerHTML=stats.map((d,i)=>`<div class="bar-item" title="${labels[i]} ${duration(d.seconds)}"><small>${d.seconds?Math.round(d.seconds/60*10)/10:''}</small><div class="bar" style="height:${Math.round(d.seconds/max*76)}px"></div><small>${labels[i]}</small></div>`).join('');let weights=[...state.weights].sort((a,b)=>b.date.localeCompare(a.date));$('lastWeight').innerHTML=`${weights.length?h(weights[0].kg.toFixed(1)):'—'} <small>kg</small>`;$('goalNumber').innerHTML=state.goalWeight>0?`${h(state.goalWeight)} <small>kg</small>`:`${state.goal>0?'−'+h(state.goal):'—'} <small>kg</small>`;if($('dashWeight')){const cur=weights[0],first=[...state.weights].sort((a,b)=>a.date.localeCompare(b.date))[0];$('dashWeight').innerHTML=cur?`${h(cur.kg.toFixed(1))} <small>kg</small>`:'— <small>kg</small>';$('dashWeightDate').textContent=cur?jp(cur.date)+' 時点':'体重を記録しよう';const remain=cur&&state.goalWeight>0?Math.round((cur.kg-state.goalWeight)*10)/10:null;$('dashRemaining').innerHTML=remain===null?'—':remain>0?`あと ${h(remain)} <small>kg</small>`:'達成！';let pct=0;if(cur&&first&&state.goalWeight>0&&first.kg>state.goalWeight)pct=Math.min(100,Math.max(0,(first.kg-cur.kg)/(first.kg-state.goalWeight)*100));$('dashProgress').style.width=pct+'%';$('dashProgressText').textContent=cur&&first?`開始 ${first.kg.toFixed(1)}kg から ${Math.max(0,Math.round((first.kg-cur.kg)*10)/10)}kg 減・${Math.round(pct)}%`:'';}renderRecords();}
function outdoorModeOf(l){
 if(l.outdoorMode==='walk'||l.outdoorMode==='run')return l.outdoorMode;
 if(/ウォーキング|散歩|walking/i.test(l.name||''))return 'walk';
 if(/ランニング|ジョギング|running|jogging/i.test(l.name||''))return 'run';
 return null;
}
function measuredDistance(l){return Number.isFinite(l.distanceMeters)&&l.distanceMeters>=0;}
function distanceText(l){return measuredDistance(l)?(l.distanceMeters/1000).toFixed(2)+' km':'距離未計測';}
function distanceStatus(l){return l.distanceSource==='estimated'?'推定値':l.distanceSource==='manual'?'手入力':measuredDistance(l)?l.gpsIncomplete?'GPS・一部計測':'GPS計測':l.gpsRequested===false?'時間のみ':l.gpsRequested===true?'GPS未計測':'距離未計測';}
function outdoorLogDetails(l){return outdoorModeOf(l)?'・'+distanceText(l)+(measuredDistance(l)?'（'+distanceStatus(l)+'）':''):'';}
function totalDistance(logs){const known=logs.filter(measuredDistance);return {known:known.length,total:known.reduce((sum,l)=>sum+l.distanceMeters,0),incomplete:logs.some(l=>!measuredDistance(l)||l.gpsIncomplete)};}
function exerciseReps(l){return globalThis.BodyCoachProgress?.exercise(l).reps||0;}
function logDuration(l){return Number(l.seconds)>0?(l.videoElapsedSeconds>l.seconds?duration(l.videoElapsedSeconds)+"（運動 "+duration(l.seconds)+"）":duration(l.seconds)):"時間未記録";}
function logTitle(l){const ex=globalThis.BodyCoachProgress?.exercise(l);return l.kind==="rest"?"休息日":ex?.reps?ex.name+" "+ex.reps.toLocaleString("ja-JP")+"回":l.name;}
function renderToday(){
 if(!$('dailyMetrics'))return;
 const today=dateKey(),logs=state.logs.filter(l=>l.date===today),work=logs.filter(l=>l.kind==='workout'),out=work.filter(outdoorModeOf),total=totalDistance(out),seconds=work.reduce((a,l)=>a+(Number(l.seconds)||0),0);
 $('dailyDate').textContent=new Intl.DateTimeFormat('ja-JP',{year:'numeric',month:'numeric',day:'numeric',weekday:'short'}).format(new Date());
 const metric=(label,value,unit,sub,mark)=>`<div class="daily-metric"><div><span>${label}</span><i>${mark}</i></div><strong>${value}<small>${unit}</small></strong><p>${sub}</p></div>`;
 const time=seconds>=60?(Math.floor(seconds/60*10)/10).toString():String(seconds),unit=seconds>=60?'分':'秒';
 const reps=work.reduce((a,l)=>a+exerciseReps(l),0);
 $('dailyMetrics').innerHTML=metric('筋トレ回数',reps?reps.toLocaleString('ja-JP'):'—','回',reps?'実施した回数':'回数未記録','◈')+metric('運動時間',seconds?time:'—',unit,seconds?duration(seconds)+' の運動':'時間未記録','◷')+metric('移動距離',total.known?(total.total/1000).toFixed(2):'—','km',total.known?(total.incomplete||out.some(l=>l.distanceSource==='estimated')?'一部・推定値を含む':'記録した距離の合計'):'距離未計測','')+metric('運動記録',String(work.length),'件',work.length?'記録済み':'今日の記録なし','✓');
 $('dailyModes').innerHTML=[['walk','ウォーキング','W'],['run','ランニング','R']].map(([mode,label,letter])=>{
 const arr=out.filter(l=>outdoorModeOf(l)===mode),d=totalDistance(arr),s=arr.reduce((a,l)=>a+(Number(l.seconds)||0),0);
 return `<div class="daily-mode ${mode}"><div class="daily-mode-icon">${letter}</div><div class="daily-mode-info"><strong>${label}</strong><small>${arr.length?duration(s)+' ・ '+arr.length+'回':'まだ記録なし'}</small></div><div class="daily-mode-distance"><strong>${d.known?(d.total/1000).toFixed(2):'—'} <small>km</small></strong><small>${d.known?(d.incomplete?'一部計測':'距離計測済み'):arr.length?'距離未計測':'未記録'}</small></div></div>`;
 }).join('');
 $('dailyList').innerHTML=logs.length?[...logs].sort((a,b)=>(b.created||0)-(a.created||0)).map(l=>{
 const mode=outdoorModeOf(l);if(mode&&globalThis.outdoorActivityCard)return globalThis.outdoorActivityCard(l,'compact');const mark=l.kind==='rest'?'休':mode==='walk'?'W':mode==='run'?'R':'◈';
 const dist=mode? `<div class="daily-item-distance"><strong>${distanceText(l)}</strong><small>${distanceStatus(l)}</small></div>`:'';
 return `<article class="daily-item"><div class="daily-item-icon">${mark}</div><div class="daily-item-name"><strong>${h(logTitle(l))}</strong><small>${l.kind==='rest'?'休息を記録':logDuration(l)+(l.partial?' ・ 途中終了':'')}${l.created?' ・ '+new Intl.DateTimeFormat('ja-JP',{hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(l.created)):''}</small></div>${dist}${mode?`<button class="ghost daily-edit" data-edit-distance="${h(l.id)}">${measuredDistance(l)?'距離編集':'距離入力'}</button>`:''}</article>`;
 }).join(''):'<div class="daily-empty"><div class="daily-empty-icon">◷</div><div><strong>今日の運動はまだ記録されていません</strong><p>運動を終了すると、ここに時間と距離が表示されます。</p></div></div>';
 $('dailyNote').textContent=out.some(l=>!measuredDistance(l))?'距離未計測の運動は合計距離に含めていません。実測値が分かる場合は距離入力から追加できます。':total.incomplete?'GPS未取得区間がある距離は参考値です。':'';
 globalThis.renderPendingOutdoor?.();
}
function editDistance(id){
 const row=state.logs.find(l=>l.id===id&&outdoorModeOf(l));if(!row)return;
 openModal('移動距離を編集',`<p class="modal-note">${h(row.name)} ・ ${h(row.date)} ・ ${duration(row.seconds||0)}<br>実際に分かっている距離のみ入力してください。GPS計測とは区別して保存します。</p>`+field('距離（km）',`<input name="distance" type="number" min="0" max="1000" step="0.01" required value="${measuredDistance(row)?(row.distanceMeters/1000).toFixed(2):''}" placeholder="例：2.50">`),f=>{
 const km=Number(f.get('distance'));if(!Number.isFinite(km)||km<0)return false;const previous={...row};row.outdoorMode=outdoorModeOf(row);row.distanceMeters=Math.round(km*1000);row.distanceSource='manual';row.gpsIncomplete=false;if(!persist()){Object.assign(row,previous);return false;}render();toast('距離を更新しました');return true;
 });
}
function renderRecords(){const logs=[...state.logs].sort((a,b)=>b.date.localeCompare(a.date)||(b.created||0)-(a.created||0));$('history').innerHTML=logs.length?logs.map(l=>`<div class="history-row"><div><strong>${h(logTitle(l))}</strong><small>${h(l.date)}　${l.kind==='workout'?logDuration(l)+outdoorLogDetails(l)+(l.partial?'・途中終了':''):''}</small></div><div class="history-actions">${outdoorModeOf(l)?`<button class="ghost" data-outdoor-detail="${h(l.id)}">詳細</button><button class="ghost" data-edit-distance="${h(l.id)}">距離編集</button>`: ''}<button class="ghost" data-delete-log="${h(l.id)}">削除</button></div></div>`).join(''):'<p class="empty">トレーニングを始めると、ここに履歴が表示されます。</p>';const weights=[...state.weights].sort((a,b)=>a.date.localeCompare(b.date));$('weightHistory').innerHTML=weights.slice().reverse().map(w=>`<div class="history-row"><div><strong>${h(w.kg.toFixed(1))} kg</strong><small>${h(w.date)}</small></div><button class="ghost" data-delete-weight="${h(w.id)}">削除</button></div>`).join('');if(!weights.length){$('weightChart').innerHTML='<p class="empty">体重を記録するとグラフが表示されます。</p>';return;}const min=Math.min(...weights.map(w=>w.kg))-1,max=Math.max(...weights.map(w=>w.kg))+1,x=i=>weights.length===1?180:35+i*290/(weights.length-1),y=w=>140-(w.kg-min)/(max-min)*110,pts=weights.map((w,i)=>`${x(i)},${y(w)}`).join(' ');$('weightChart').innerHTML=`<svg viewBox="0 0 360 175" role="img" aria-label="記録した体重の推移"><path d="M35 30 H325 M35 85 H325 M35 140 H325" stroke="#34414a"/><polyline points="${pts}" stroke="#c5ff36" stroke-width="2.5" fill="none"/>${weights.map((w,i)=>`<circle cx="${x(i)}" cy="${y(w)}" r="4" fill="#c5ff36"><title>${h(w.date)} ${h(w.kg)}kg</title></circle>`).join('')}<text x="3" y="33">${max.toFixed(1)}</text><text x="3" y="143">${min.toFixed(1)}</text><text x="35" y="160">${h(weights[0].date.slice(5))}</text><text x="325" y="160" text-anchor="end">${h(weights.at(-1).date.slice(5))}</text></svg>`;}
function renderLibrary(){$('library').innerHTML=getPlans().map(p=>`<article class="panel library-card">${planArt(p)}<span class="tag">${h(p.tag)}</span><h3>${h(p.name)}</h3><p>${h(p.desc)}</p><p>${duration(total(p))} ・ ${p.steps.length}ステップ</p><button class="primary" data-library="${h(p.id)}">このメニューを選ぶ</button>${p.custom?`<button class="ghost" data-delete-plan="${h(p.id)}">削除</button>`:''}</article>`).join('')}
function render(){renderCalendar();renderPlan();renderStats();renderLibrary();renderToday();globalThis.renderOutdoorHistory?.();globalThis.renderProgress?.();globalThis.renderCoach?.();globalThis.renderHabits?.();}
function navigate(next){if(!['home','calendar','training','outdoor','brain','habits','records'].includes(next))next='home';page=next;all('.page').forEach(el=>el.classList.add('hidden'));$(`${page}Page`).classList.remove('hidden');all('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===(page==='outdoor'?'training':page)));$('pageTitle').textContent={home:'ダッシュボード',calendar:'トレーニングカレンダー',training:'トレーニングメニュー',outdoor:'ウォーキング・ランニング',brain:'語学学習',habits:'習慣・タスク',records:'記録と成長'}[page];document.body.classList.toggle('page-home',page==='home');if(location.hash!==`#${page}`)history.replaceState(null,'',`#${page}`);window.scrollTo(0,0);render()}
function field(label,content){return `<div class="field"><label>${label}</label>${content}</div>`}
function openModal(title,fields,onSave,button='保存'){$('modalTitle').textContent=title;$('modalFields').innerHTML=fields;$('saveModal').textContent=button;$('cancelModal').hidden=button==='閉じる';$('modalButtons').classList.toggle('hidden',!onSave);modalSave=onSave;if(!$('modal').open)$('modal').showModal()}
function closeModal(){if($('modal').open)$('modal').close();modalSave=null}
function confirmModal(title,note,fn){openModal(title,`<p class="modal-note">${h(note)}</p>`,()=>{fn();return true},'実行する')}
function addLog(l){const row={id:uniq(),created:Date.now(),updatedAt:Date.now(),...l};state.logs.push(row);if(!persist()){state.logs=state.logs.filter(x=>x.id!==row.id);return false;}render();return true;}
function markRest(d){if(d>dateKey())return;if(state.logs.some(l=>l.date===d&&l.kind==='rest')){toast('休息日は記録済みです');return;}if(addLog({date:d,kind:'rest',name:'休息日',seconds:0}))toast('休息日を記録しました');}
function manual(d=dateKey()){openModal('運動を記録',field('日付',`<input name="date" type="date" max="${dateKey()}" required value="${h(d)}">`)+field('種目','<select name="mode"><option value="other">筋トレ・その他</option><option value="walk">ウォーキング</option><option value="run">ランニング</option></select>')+field('運動名（その他の場合）','<input name="name" maxlength="60" placeholder="スクワット、腕立て伏せなど">')+field('実施回数（筋トレ・任意）','<input name="reps" type="number" min="1" max="100000" step="1" placeholder="例：52">')+field('運動時間（分・任意）','<input name="minutes" type="number" min="0" max="600" step="0.1" placeholder="時間が分かる場合のみ">')+field('運動強度（任意・自己申告）','<select name="intensity"><option value="unknown">未分類</option><option value="light">軽い運動</option><option value="moderate">息が弾む程度以上（中強度以上）</option></select>')+field('移動距離（km・任意）','<input name="distance" type="number" min="0" max="1000" step="0.01" placeholder="実測距離が分かる場合のみ">'),f=>{
 const mode=f.get('mode'),name=mode==='walk'?'ウォーキング':mode==='run'?'ランニング':f.get('name').trim()||'運動',raw=f.get('distance'),row={date:f.get('date'),name,seconds:Math.round(Number(f.get('minutes'))*60),kind:'workout',intensity:f.get('intensity')||'unknown'};
 if(mode==='other'&&f.get('reps')!==''){row.reps=Number(f.get('reps'));}if(mode==='walk'||mode==='run'){row.outdoorMode=mode;row.gpsRequested=false;if(raw!==''&&Number.isFinite(Number(raw))){row.distanceMeters=Math.round(Number(raw)*1000);row.distanceSource='manual';}}
 if(!row.seconds&&!exerciseReps(row)&&!(mode!=='other'&&raw!=='')){toast('回数・時間・距離のいずれかを入力してください');return false;}if(!addLog(row))return false;toast('運動を記録しました');return true;
})}
function logWeight(){openModal('体重を記録',field('日付',`<input name="date" type="date" max="${dateKey()}" required value="${dateKey()}">`)+field('体重（kg）','<input name="weight" type="number" min="20" max="400" step="0.1" required placeholder="例：75.0">')+'<p class="modal-note">体重は日々変動します。数値だけでなく、体調や運動習慣も大切にしましょう。</p>',f=>{const d=f.get('date'),kg=Number(f.get('weight'));state.weights=state.weights.filter(w=>w.date!==d);state.weights.push({id:uniq(),date:d,kg,updatedAt:Date.now()});persist();render();toast('体重を記録しました');return true})}
function settings(){openModal('コーチ設定',field('長期目標（減量幅のメモ・kg）',`<input name="goal" type="number" min="0" max="100" step="0.1" required value="${h(state.goal)}"><small>0で目標を非表示にします。体重目標の適切さは個人の健康状態によって異なります。</small>`)+field('目標体重（kg）',`<input name="goalWeight" type="number" min="20" max="400" step="0.1" value="${h(state.goalWeight||'')}">`)+field('タイマー音声',`<select name="voice"><option value="yes" ${state.voice?'selected':''}>オン</option><option value="no" ${!state.voice?'selected':''}>オフ</option></select>`)+`<p class="modal-note">記録は端末内に保存されます。</p><button type="button" class="ghost" id="exportData">記録をエクスポート</button>`,f=>{state.goal=Number(f.get('goal'));state.goalWeight=Number(f.get('goalWeight'))||0;state.voice=f.get('voice')==='yes';persist();render();return true});$('exportData').onclick=()=>{const href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=href;a.download=`body-coach-${dateKey()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(href),1000)}}
function choosePlan(){openModal('今日のメニューを変更',getPlans().map(p=>`<button type="button" class="modal-choice" data-choose="${h(p.id)}">${planArt(p)}<span><strong>${h(p.name)}</strong><small>${duration(total(p))} • ${h(p.tag)}</small></span></button>`).join(''),null)}
function setPlan(id){state.choices[dateKey()]=id;state.readiness='normal';persist();closeModal();navigate('home');toast('今日のメニューを変更しました')}
function customMenu(){openModal('カスタムメニュー',field('メニュー名','<input name="name" maxlength="40" required placeholder="マイサーキット">')+field('種目','<select name="exercise"><option value="squat">スクワット</option><option value="push">壁腕立て伏せ</option><option value="march">その場足踏み</option><option value="side">サイドステップ</option><option value="plank">壁プランク</option></select>')+field('活動時間（秒）','<input type="number" name="work" min="5" max="300" value="20" required>')+field('休憩時間（秒）','<input type="number" name="rest" min="10" max="300" value="30" required>')+field('セット数','<input type="number" name="sets" min="1" max="10" value="3" required>')+'<p class="modal-note">まずは余裕のある時間とセット数で。準備運動とクールダウンが自動で追加されます。</p>',f=>{const e={squat,push,march,side,plank}[f.get('exercise')],steps=[warm];for(let i=0;i<Number(f.get('sets'));i++)steps.push({...e,seconds:Number(f.get('work'))},{...rest,seconds:Number(f.get('rest'))});steps.push(cool);state.custom.push({id:uniq(),name:f.get('name').trim()||'マイメニュー',tag:'カスタム',desc:'自分で設定したインターバルメニュー。',steps,custom:true});persist();render();toast('メニューを作成しました');return true})}
let audioCtx;function cue(text){if(!state.voice)return;try{if('speechSynthesis'in window){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='ja-JP';u.rate=0.95;speechSynthesis.speak(u)}if(audioCtx){const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.frequency.value=640;g.gain.setValueAtTime(.05,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+.16);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+.17)}}catch{}}
function wakeAudio(){try{const C=window.AudioContext||window.webkitAudioContext;if(C&&!audioCtx)audioCtx=new C();audioCtx?.resume()}catch{}}
function startWorkout(){const p=todaysPlan();if(!p){markRest(dateKey());return;}wakeAudio();workout={plan:p,index:0,remaining:p.steps[0].seconds*1000,running:true,deadline:performance.now()+p.steps[0].seconds*1000,elapsed:0,phaseConsumed:0,segments:{},skipped:0,lastWhole:null,date:dateKey()};$('workout').classList.remove('hidden');document.body.style.overflow='hidden';drawTimer();cue(`${p.steps[0].name}から始めます。`);ticker=setInterval(tick,100);}
function capture(){if(!workout.running)return;const remaining=Math.max(0,workout.deadline-performance.now());const consumed=Math.max(0,workout.remaining-remaining);workout.elapsed+=consumed;const step=workout.plan.steps[workout.index];if(consumed&&step&&!["準備","休憩","整理運動","回復"].includes(step.type)){const key=String(workout.index);const entry=workout.segments[key]||(workout.segments[key]={name:step.name,type:step.type,milliseconds:0});entry.milliseconds+=consumed;}workout.remaining=remaining;}
function tick(){if(!workout||!workout.running)return;capture();const whole=Math.ceil(workout.remaining/1000);if(whole!==workout.lastWhole&&whole>0&&whole<=3){workout.lastWhole=whole;cue(String(whole))}if(workout.remaining<=0){advance(1,false);return}drawTimer()}
function drawTimer(){if(!workout)return;const w=workout,s=w.plan.steps[w.index],whole=Math.ceil(w.remaining/1000);$('timerText').textContent=`${String(Math.floor(whole/60)).padStart(2,'0')}:${String(whole%60).padStart(2,'0')}`;$('timerRing').style.setProperty('--progress',`${Math.max(0,w.remaining/(s.seconds*1000)*100)}%`);$('workoutName').textContent=s.name;$('workoutType').textContent=s.type;$('workoutInstruction').textContent=s.instruction;$('workoutCount').textContent=`${w.index+1} / ${w.plan.steps.length} ステップ`;$('workoutBar').style.width=`${(w.index+1)/w.plan.steps.length*100}%`;$('nextStep').textContent=w.plan.steps[w.index+1]?.name||'トレーニング完了';$('timerStatus').textContent=w.running?'トレーニング中':'一時停止';$('pauseTimer').textContent=w.running?'Ⅱ':'▶';$('pauseTimer').setAttribute('aria-label',w.running?'一時停止':'再開');$('soundToggle').textContent=state.voice?'♫':'♪̸';$('backStep').disabled=w.index===0;}
function advance(dir,manualSkip=true){if(!workout)return;capture();if(manualSkip&&dir===1&&workout.remaining>0)workout.skipped++;if(dir===1&&workout.index===workout.plan.steps.length-1){finishWorkout(workout.skipped>0);return;}if(workout.index+dir<0)return;workout.index+=dir;const s=workout.plan.steps[workout.index];workout.remaining=s.seconds*1000;workout.deadline=performance.now()+workout.remaining;workout.lastWhole=null;drawTimer();cue(`${s.name}。${s.seconds}秒です。`)}
function togglePause(){if(!workout)return;if(workout.running){capture();workout.running=false;try{speechSynthesis.cancel()}catch{}}else{workout.deadline=performance.now()+workout.remaining;workout.running=true;cue('再開します')}drawTimer()}
function endScreen(){clearInterval(ticker);ticker=null;try{speechSynthesis.cancel()}catch{};$('workout').classList.add('hidden');document.body.style.overflow='';workout=null;}
function finishWorkout(partial){if(!workout)return;capture();const w=workout,seconds=Math.round(w.elapsed/1000);if(seconds>0){const id=uniq();state.logs.push({id,created:Date.now(),date:w.date,name:w.plan.name,seconds,segments:Object.values(w.segments||{}).map(s=>({name:s.name,type:s.type,seconds:Math.round(s.milliseconds/1000)})).filter(s=>s.seconds>0),kind:'workout',partial});persist();endScreen();selected=w.date;month=fromKey(selected);navigate('home');cue('お疲れさまでした。');openModal(partial?'トレーニングを記録しました':'トレーニング完了！',`<p class="modal-note">${h(w.plan.name)}　${duration(seconds)}<br>${partial?'実際に取り組んだ時間を保存しました。':'今日も一歩、前進しました。'}</p>`+field('今日の運動はどうでしたか？','<select name="effort"><option value="normal">ちょうどよい</option><option value="easy">余裕があった</option><option value="hard">きつかった</option></select>'),f=>{const row=state.logs.find(l=>l.id===id);if(row)row.effort=f.get('effort');if(f.get('effort')==='hard')state.readiness='tired';persist();render();return true},'完了');}else{endScreen();toast('トレーニングを終了しました')}}
function exitWorkout(){if(!workout)return;const wasRunning=workout.running;if(wasRunning)togglePause();openModal('トレーニングを終了しますか？','<p class="modal-note">ここまでの運動時間を記録して終了できます。データは消えません。</p><button type="button" class="ghost full" id="discardWorkout">記録せず終了</button>',()=>{finishWorkout(true);return false},'記録して終了');$('discardWorkout').onclick=()=>{endScreen();closeModal()};$('modal').addEventListener('close',()=>{if(workout&&wasRunning&&!workout.running)togglePause()},{once:true})}
$('modalForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.currentTarget);if(modalSave?.(f)!==false)closeModal()};$('cancelModal').onclick=closeModal;$('closeModal').onclick=closeModal;
$('prevMonth').onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);renderCalendar()};$('nextMonth').onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);renderCalendar()};$('todayBtn').onclick=()=>{selected=dateKey();month=fromKey(selected);renderCalendar()};$('readiness').onchange=e=>{state.readiness=e.target.value;persist();renderPlan()};$('startBtn').onclick=startWorkout;$('heroStart').onclick=startWorkout;$('settingsBtn').onclick=settings;$('goalBtn').onclick=settings;$('logWeight').onclick=logWeight;$('weightBtn2').onclick=logWeight;$('manualBtn').onclick=()=>manual();if($('dailyAdd'))$('dailyAdd').onclick=()=>manual();$('changePlan').onclick=choosePlan;$('customBtn').onclick=customMenu;$('pauseTimer').onclick=togglePause;$('nextTimer').onclick=()=>advance(1);$('backStep').onclick=()=>advance(-1);$('exitWorkout').onclick=exitWorkout;$('soundToggle').onclick=()=>{state.voice=!state.voice;persist();if(!state.voice){try{speechSynthesis.cancel()}catch{}}else{wakeAudio();cue('音声をオンにしました')}drawTimer()};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if(d.page||d.go){navigate(d.page||d.go);return;}if(d.dateDetail){calendarDayDetails(d.dateDetail,Number(d.recordIndex)||0,Number(d.segmentIndex)||0);return;}if(d.day){selected=d.day;month=fromKey(selected);renderCalendar();calendarDayDetails(selected);return;}if(d.action==='manual'){manual(selected);return;}if(d.action==='rest'){markRest(selected);return;}if(d.choose||d.library){setPlan(d.choose||d.library);return;}if(d.exercise){const step=todaysPlan()?.steps.find(s=>s.name===d.exercise);if(step)openModal(step.name,`${art(step.name,"detail-photo")}<p class="modal-note">${h(step.instruction)}</p><p class="modal-note">設定時間：${duration(step.seconds)}</p>`,()=>true,'閉じる');return;}if(d.editDistance){editDistance(d.editDistance);return;}if(d.deleteLog){confirmModal('記録の削除','この運動記録を削除しますか？',()=>{state.logs=state.logs.filter(l=>l.id!==d.deleteLog);persist();render()});return;}if(d.deleteWeight){confirmModal('体重記録の削除','この日の体重記録を削除しますか？',()=>{state.weights=state.weights.filter(w=>w.id!==d.deleteWeight);persist();render()});return;}if(d.deletePlan){confirmModal('メニュー削除','このカスタムメニューを削除しますか？',()=>{state.custom=state.custom.filter(p=>p.id!==d.deletePlan);persist();render()})}});
// Chat-reported records: open the app with ?add=<url-encoded JSON> and the
// entries are merged into localStorage, then the parameter is stripped from
// the URL. Nothing is uploaded; the data only travels in the link itself.
// Example: {"goalWeight":72,"weights":[{"date":"2027-01-01","kg":85.1}],
//           "logs":[{"date":"2027-01-01","name":"腕立て伏せ 20回","seconds":0}]}
function mergeRecords(data,authoritative){
 try{
  let added=0;
  if(Number(data.goalWeight)>0)state.goalWeight=Number(data.goalWeight);
  if(Number(data.goal)>0)state.goal=Number(data.goal);
  for(const w of Array.isArray(data.weights)?data.weights:[]){
   const kg=Number(w?.kg);
   if(!/^\d{4}-\d{2}-\d{2}$/.test(w?.date||'')||!(kg>=20&&kg<=400))continue;
   state.weights=state.weights.filter(x=>x.date!==w.date);
   state.weights.push({id:w.id||uniq(),date:w.date,kg,updatedAt:Date.now()});added++;
  }
  for(const l of Array.isArray(data.logs)?data.logs:[]){
   if(!/^\d{4}-\d{2}-\d{2}$/.test(l?.date||'')||!String(l?.name||'').trim())continue;
   const row={id:l.id||uniq(),created:Date.now(),date:l.date,kind:l.kind==='rest'?'rest':'workout',name:String(l.name).slice(0,60),seconds:Math.max(0,Math.round(Number(l.seconds)||0))};
   if(l.intensity==='moderate'||l.intensity==='light')row.intensity=l.intensity;if(Array.isArray(l.segments))row.segments=l.segments.filter(s=>s&&typeof s.name==='string'&&Number.isFinite(s.seconds)&&s.seconds>0).map(s=>({name:s.name.slice(0,60),type:String(s.type||'').slice(0,30),seconds:Math.round(s.seconds)}));
   if(typeof l.videoId==='string')row.videoId=l.videoId.slice(0,40);if(Array.isArray(l.videoRegions))row.videoRegions=l.videoRegions.filter(r=>['chest','back','shoulders','arms','core','glutes','legs'].includes(r));
   if(typeof l.reps==='number'&&Number.isSafeInteger(l.reps)&&l.reps>=0)row.reps=l.reps;if(typeof l.exercise==='string')row.exercise=l.exercise.slice(0,60);
   if(l.outdoorMode==='walk'||l.outdoorMode==='run'){row.outdoorMode=l.outdoorMode;row.gpsRequested=false;const meters=l.distanceMeters!=null?Number(l.distanceMeters):l.distanceKm!=null?Number(l.distanceKm)*1000:NaN;if(Number.isFinite(meters)&&meters>=0){row.distanceMeters=Math.round(meters);row.distanceSource=l.estimated?'estimated':'manual';row.gpsIncomplete=false;}}
   // replace:true corrects an existing same-day entry (e.g. a walking log
   // whose GPS distance was wrong) instead of adding a duplicate. Pace and
   // speed are derived from seconds/distanceMeters, so they fix themselves.
   if(l.replace||authoritative){const before=state.logs.length;state.logs=state.logs.filter(x=>!(x.date===row.date&&(row.outdoorMode?outdoorModeOf(x)===row.outdoorMode:x.name===row.name)));if(state.logs.length!==before)added++;}
   const dup=state.logs.find(x=>x.id===row.id||(x.date===row.date&&x.name===row.name&&x.seconds===row.seconds));
   if(dup){Object.assign(dup,row,{id:dup.id,created:dup.created});added++;continue;}
   state.logs.push(row);added++;
  }
  persist();
  return added;
 }catch{return 0}
}
function importFromUrl(){
 try{
  const raw=new URLSearchParams(location.search).get('add');if(!raw)return 0;
  const added=mergeRecords(JSON.parse(raw),false);
  history.replaceState(null,'',location.pathname+location.hash);
  return added;
 }catch{return 0}
}
// GitHub records: data/records.json in this repo is the shared source of
// truth (Russell commits chat-reported records there). Fetch cache-busted
// on load/focus so PC and iPhone show the same records. GitHub entries win
// over same date+name local entries; local-only entries are kept.
let lastRecordsFetch=0;
async function fetchGithubRecords(){
 const now=Date.now();if(now-lastRecordsFetch<30000)return;lastRecordsFetch=now;
 try{
  const res=await fetch('data/records.json?v='+now.toString(36),{cache:'no-store'});
  if(!res.ok)return;
  const added=mergeRecords(await res.json(),true);
  if(added)render();
 }catch{}
}

// Update button: home-screen web apps can keep serving a cached copy, so
// clear Cache Storage / Service Workers and reload cache-busted.
async function forceUpdate(){
 try{toast('最新版を読み込んでいます…')}catch{}
 try{if('caches' in window){const keys=await caches.keys();await Promise.all(keys.map(k=>caches.delete(k)))}}catch{}
 try{if('serviceWorker' in navigator){const regs=await navigator.serviceWorker.getRegistrations();await Promise.all(regs.map(async r=>{try{await r.update()}catch{} try{await r.unregister()}catch{}}))}}catch{}
 const url=new URL(location.href);url.searchParams.delete('add');url.searchParams.set('v',Date.now().toString(36));location.replace(url.toString());
}
const importedCount=importFromUrl();
fetchGithubRecords();
$('updateBtn')?.addEventListener('click',forceUpdate);
window.addEventListener('hashchange',()=>navigate(location.hash.slice(1)));$('topDate').textContent=new Intl.DateTimeFormat('ja-JP',{year:'numeric',month:'numeric',day:'numeric',weekday:'short'}).format(new Date());navigate(location.hash.slice(1)||'home');if(importedCount)toast(`チャットの記録を${importedCount}件取り込みました`);

window.addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){try{state={...initial,...JSON.parse(e.newValue)};render()}catch{}}});
window.addEventListener('focus',()=>{try{const saved=localStorage.getItem(KEY);if(saved){state={...initial,...JSON.parse(saved)};render()}}catch{} fetchGithubRecords();});

