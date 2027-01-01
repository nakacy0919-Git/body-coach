'use strict';
(()=>{
const core=globalThis.BodyCoachOutdoor, el=id=>document.getElementById(id);
const modes={walk:{name:'ウォーキング',badge:'WALK',symbol:'W'},run:{name:'ランニング',badge:'RUN',symbol:'R'}};
const SESSION_KEY='body-coach.outdoor.pending.v1';
let session=null,watchId=null,watchGeneration=0,timer=null,wakeLock=null,wakeGeneration=0,recovery=null,lastCheckpoint=0,historyFilter='all';
function elapsed(s=session){return s?s.elapsedMs+(s.running?Math.max(0,Date.now()-s.startedAt):0):0;}
function fmtTime(ms){const n=Math.max(0,Math.floor(ms/1000)),m=Math.floor(n/60),sec=String(n%60).padStart(2,'0');return m>=60?`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}:${sec}`:`${String(m).padStart(2,'0')}:${sec}`;}
function fmtPace(seconds,meters){if(!Number.isFinite(meters)||meters<30||seconds<=0)return '—';const p=Math.round(seconds/(meters/1000));return `${Math.floor(p/60)}:${String(p%60).padStart(2,'0')}`;}
function gpsStatus(status,text,note=''){if(!session)return;session.gpsStatus=status;session.gpsText=text;session.gpsNote=note;draw();}
function checkpoint(force=false){if(!session)return;const now=Date.now();if(!force&&now-lastCheckpoint<5000)return;lastCheckpoint=now;try{localStorage.setItem(SESSION_KEY,JSON.stringify({mode:session.mode,startedDate:session.startedDate,elapsedMs:elapsed(),gps:session.gps,distance:session.tracker.hasMeasurement?session.tracker.distance:null,partial:session.tracker.incomplete,goal:session.goal,sessionId:session.id,startedAtEpoch:session.startedAtEpoch}));}catch{}}
function clearCheckpoint(){try{localStorage.removeItem(SESSION_KEY)}catch{}}
function draw(){
 if(!session)return;
 const s=session,t=elapsed(s),seconds=t/1000,meters=s.tracker.hasMeasurement?s.tracker.distance:null;
 el('outdoorMode').textContent=modes[s.mode].name;
 el('outdoorModeBadge').textContent=modes[s.mode].badge;
 el('outdoorActivityStatus').textContent=s.running?'計測中':'一時停止中';
 el('outdoorElapsed').textContent=fmtTime(t);
 el('outdoorGoalText').textContent=s.goal? t>=s.goal*60000?'設定時間に到達':`目標 ${s.goal} 分`:'自由計測';
 el('outdoorRing').style.setProperty('--out-progress',s.goal?`${Math.min(100,t/(s.goal*60000)*100)}%`:'100%');
 el('outdoorDistance').innerHTML=`${meters===null?'—':(meters/1000).toFixed(2)} <small>km</small>`;
 el('outdoorPace').innerHTML=`${fmtPace(seconds,meters)} <small>/km</small>`;
 el('outdoorSpeed').innerHTML=`${meters===null||seconds<5?'—':(meters/seconds*3.6).toFixed(1)} <small>km/h</small>`;
 el('gpsDot').dataset.state=s.gpsStatus;
 el('gpsStatusText').textContent=s.gpsText;
 const partial=s.tracker.incomplete?' GPS未取得の区間があるため、距離・ペースは参考値です。':'';
 el('outdoorGpsNote').textContent=(s.gpsNote||'')+partial;
 el('outdoorPause').textContent=s.running?'Ⅱ　 一時停止':'▶　再開';
 el('outdoorRetry').classList.toggle('hidden',!(s.running&&s.gps&&['error','weak','waiting'].includes(s.gpsStatus)&&!document.hidden));
}
function stopGPS(){watchGeneration++;if(watchId!==null){try{navigator.geolocation.clearWatch(watchId)}catch{}watchId=null;}}
function releaseWake(){wakeGeneration++;const old=wakeLock;wakeLock=null;try{old?.release()?.catch(()=>{})}catch{}}
async function requestWake(){
 if(!session?.running||document.hidden||!navigator.wakeLock?.request||wakeLock)return;
 const gen=++wakeGeneration;
 try{const lock=await navigator.wakeLock.request('screen');if(gen!==wakeGeneration||!session?.running||document.hidden){await lock.release();return;}wakeLock=lock;lock.addEventListener('release',()=>{if(wakeLock===lock)wakeLock=null;});}catch{}
}
function startGPS(){
 const s=session;if(!s||!s.running||!s.gps)return;
 stopGPS();s.tracker.breakSegment(false);
 if(!window.isSecureContext||!navigator.geolocation){gpsStatus('error','GPS利用不可','HTTPSまたは対応ブラウザが必要です。時間のみ記録します。');s.tracker.incomplete=true;return;}
 gpsStatus('waiting','GPS取得中','屋外の開けた場所でGPSが安定するまでお待ちください。');
 const gen=watchGeneration;
 try{
 watchId=navigator.geolocation.watchPosition(p=>{
   if(!session||session!==s||gen!==watchGeneration||!s.running)return;
   const hadFix=s.tracker.hasFix;
   const result=s.tracker.add(p);
   if(!hadFix&&s.tracker.hasFix&&elapsed(s)>10000)s.tracker.incomplete=true;
   if(result.status==='duplicate')return;
   if(result.status==='stale'){if(s.lastFixAt&&Date.now()-s.lastFixAt>20000)s.tracker.breakSegment(true);gpsStatus('waiting','GPS更新待ち','新しい位置情報を待っています。');return;}
   if(result.status==='weak'){gpsStatus('weak',`GPS精度が低い ±${Math.round(result.accuracy)}m`,'精度が改善するまで距離加算を保留します。');return;}
   s.lastFixAt=Date.now();
   const note=['jump','gap'].includes(result.status)?'GPSの途切れ・位置の飛びを除外しました。':'移動距離はGPSから推定しています。';
   gpsStatus('good',`GPS${s.tracker.hasMeasurement?'距離計測中':'測位完了'} ±${Math.round(result.accuracy)}m`,s.tracker.hasMeasurement?note:'位置情報を取得しました。次の測位から距離を計算します。');
   checkpoint(result.status==='moving'||result.status==='fix');
 },e=>{
   if(!session||session!==s||gen!==watchGeneration)return;
   s.tracker.breakSegment(true);
   if(e.code===1){stopGPS();gpsStatus('error','位置情報の許可が必要です','設定で位置情報を許可して再接続するか、時間のみ計測を続けてください。');}
   else{gpsStatus('error','GPS接続待ち','位置情報を取得できませんでした。自動で再接続します。');setTimeout(()=>{if(session===s&&s.running&&s.gps)startGPS();},5000);}
   checkpoint(true);
 },{enableHighAccuracy:true,maximumAge:5000,timeout:30000});
 }catch{stopGPS();s.tracker.breakSegment(true);gpsStatus('error','GPS利用不可','時間のみ計測します。');}
}
function tick(){
 if(!session)return;
 const s=session;
 if(s.running&&s.gps&&!document.hidden&&s.gpsStatus==='good'&&s.lastFixAt&&Date.now()-s.lastFixAt>45000){s.tracker.breakSegment(true);gpsStatus('waiting','GPS更新待ち','位置情報の更新が途切れています。時間計測は継続中です。');}
 if(s.running&&s.goal&&!s.goalReached&&elapsed(s)>=s.goal*60000){s.goalReached=true;toast('設定した運動時間に到達しました。');}
 draw();checkpoint();
}
function start(mode,gps,goal,restored=null){
 if(session||typeof workout!=='undefined'&&workout)return;
 const tracker=new core.DistanceTracker(mode);
 if(restored){tracker.hasFix=Number.isFinite(restored.distance);tracker.hasMeasurement=tracker.hasFix;tracker.distance=tracker.hasFix?restored.distance:0;tracker.incomplete=Boolean(restored.gps);}
 session={id:restored?.sessionId||uniq(),mode,gps,goal:Number(goal)||0,goalReached:false,tracker,running:true,startedAt:Date.now(),elapsedMs:restored?.elapsedMs||0,startedDate:restored?.startedDate||dateKey(),startedAtEpoch:restored?.startedAtEpoch||(!restored?Date.now():null),gpsStatus:gps?'waiting':'off',gpsText:gps?'GPS取得中':'GPSオフ',gpsNote:gps?'':'時間のみを計測しています。',lastFixAt:null};
 el('outdoorTracker').classList.remove('hidden');document.body.style.overflow='hidden';draw();checkpoint(true);
 if(gps)startGPS();requestWake();timer=setInterval(tick,250);
}
function setup(mode){
 if(!modes[mode])return;
 if(recovery){openRecovery();return;}
 openModal(modes[mode].name+'の計測',field('計測方式','<select name="gps"><option value="on">GPSで距離も計測</option><option value="off">時間のみ計測</option></select>')+field('目標時間（任意）','<select name="goal"><option value="0">自由計測</option><option value="5">5分</option><option value="10">10分</option><option value="15">15分</option><option value="20">20分</option><option value="30">30分</option><option value="45">45分</option><option value="60">60分</option></select>')+'<p class="modal-note">GPSは開始時に許可を求めます。距離は端末の位置情報から推定し、座標は保存しません。画面ロックや他アプリ表示中はブラウザによりGPSが止まる場合があります。</p>',f=>{start(mode,f.get('gps')==='on',Number(f.get('goal')));return true},'計測スタート');
}
function pause(){
 if(!session?.running)return;
 session.elapsedMs=elapsed();session.running=false;session.tracker.breakSegment(false);stopGPS();releaseWake();
 gpsStatus('paused',session.gps?'GPS一時停止':'GPSオフ','休憩中の時間と移動距離は含めません。');checkpoint(true);
}
function resume(){
 if(!session||session.running)return;
 session.startedAt=Date.now();session.running=true;session.lastFixAt=null;
 if(session.gps)startGPS();else gpsStatus('off','GPSオフ','時間のみを計測しています。');
 requestWake();draw();checkpoint(true);
}
function closeTracker(){stopGPS();releaseWake();clearInterval(timer);timer=null;el('outdoorTracker').classList.add('hidden');document.body.style.overflow='';session=null;}
function logFor(s,part=false){
 const seconds=Math.round(elapsed(s)/1000);
 if(seconds<1)return null;
 const meters=s.tracker.hasMeasurement?Math.round(s.tracker.distance):null;
 return {id:s.id,date:s.startedDate,kind:'workout',name:modes[s.mode].name,seconds,outdoorMode:s.mode,distanceMeters:meters,distanceSource:meters!==null?'gps':null,gpsRequested:s.gps,startedAtEpoch:s.startedAtEpoch,gpsIncomplete:Boolean(s.gps&&(s.tracker.incomplete||meters===null)),partial:part};
}
function showSaved(row){
 openModal('記録を保存しました',`<div class="activity-detail">${activityCard(row,'preview')}</div><p class="modal-note">ホームと全履歴からいつでも確認できます。</p>`,()=>true,'ホームで確認');
}
function saveSession(){
 const s=session;if(!s)return;
 pause();checkpoint(true);
 const row=logFor(s);
 if(row&&!state.logs.some(l=>l.id===row.id)){state.logs.push({...row,created:Date.now()});if(!persist()){state.logs=state.logs.filter(l=>l.id!==row.id);toast('記録を保存できませんでした。もう一度お試しください。');return;}}
 closeTracker();clearCheckpoint();recovery=null;closeModal();selected=row?.date||dateKey();month=fromKey(selected);navigate('home');
 if(row){toast(`${modes[s.mode].name}の記録を保存しました。`);showSaved(row);}else toast('計測を終了しました。');
}
function finish(){if(session)saveSession();}
function exit(){
 if(!session)return;
 const was=session.running;pause();
 const s=session,meters=s.tracker.hasMeasurement?s.tracker.distance:null;
 openModal('計測を終了しますか？',`<div class="outdoor-finish-summary"><div><span>運動時間</span><strong>${fmtTime(elapsed())}</strong></div><div><span>移動距離</span><strong>${meters===null?'未計測':(meters/1000).toFixed(2)+' km'}</strong></div></div><p class="modal-note">記録をホームとカレンダーに保存します。</p><button type="button" class="ghost full" id="discardOutdoor">記録せず終了</button>`,()=>{saveSession();return false},'記録して終了');
 el('discardOutdoor').onclick=()=>{if(!confirm('計測中の記録を破棄しますか？'))return;closeTracker();clearCheckpoint();recovery=null;closeModal();navigate('home');toast('記録せず終了しました。');};
 el('modal').addEventListener('close',()=>{if(session===s&&was)resume()},{once:true});
}
function restorePending(){
 try{
   const item=JSON.parse(localStorage.getItem(SESSION_KEY)||'null');
   if(item&&modes[item.mode]&&Number.isFinite(item.elapsedMs)&&item.elapsedMs>=0&&typeof item.sessionId==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(item.startedDate)&&!state.logs.some(l=>l.id===item.sessionId))recovery=item;
   else if(item&&state.logs.some(l=>l.id===item.sessionId))clearCheckpoint();
 }catch{ /* A malformed checkpoint is not deleted automatically. */ }
}
function recoveredLog(item){
 return {id:item.sessionId,created:Date.now(),date:item.startedDate,kind:'workout',name:modes[item.mode].name,seconds:Math.round(item.elapsedMs/1000),outdoorMode:item.mode,distanceMeters:Number.isFinite(item.distance)?Math.max(0,Math.round(item.distance)):null,gpsIncomplete:Boolean(item.gps),distanceSource:Number.isFinite(item.distance)?'gps':null,gpsRequested:Boolean(item.gps),startedAtEpoch:item.startedAtEpoch||null,partial:true};
}
function saveRecovery(){
 const item=recovery;if(!item)return false;
 const row=recoveredLog(item);
 if(row.seconds<1){toast('記録できる運動時間がありません。続きを計測できます。');return false;}
 if(!state.logs.some(l=>l.id===row.id)){
   state.logs.push(row);
   if(!persist()){state.logs=state.logs.filter(l=>l.id!==row.id);return false;}
 }
 recovery=null;clearCheckpoint();selected=row.date;month=fromKey(selected);historyFilter='all';closeModal();navigate('home');toast('前回の計測記録を保存しました。');return true;
}
function openRecovery(){
 const item=recovery;if(!item)return;
 openModal('前回の計測を復元',`<div class="activity-detail">${activityCard(recoveredLog(item),'preview')}</div><p class="modal-note">終了操作前に保存された最後の計測値です。中断後の移動や時間は復元できません。</p><button class="ghost full" type="button" id="resumeOutdoor">続きから計測</button><button class="ghost full" style="margin-top:8px" type="button" id="discardPending">記録を破棄</button>`,()=>{saveRecovery();return false},'この記録を保存');
 el('resumeOutdoor').onclick=()=>{if(session||workout)return;closeModal();start(item.mode,item.gps,item.goal,item);if(session){recovery=null;renderOutdoorHistory();}};
 el('discardPending').onclick=()=>{if(!confirm('前回の計測記録を破棄しますか？'))return;recovery=null;clearCheckpoint();closeModal();renderOutdoorHistory();toast('前回の記録を破棄しました');};
}
function activityIcon(mode){
 const walk='<circle cx="14" cy="4" r="2"/><path d="m7 21 4-7 2-5 3 4 4 1M13 9l-5 2-2 4m5-1 5 3 2 4"/>';
 const run='<circle cx="16" cy="4" r="2"/><path d="m4 18 5-2 4-5m-1-4 5 5 4 0M12 7l-4 3-4 0m9 1 3 5-2 5m-6-5-3 5"/>';
 return `<span class="activity-icon ${mode==='run'?'run':''}" aria-hidden="true"><svg viewBox="0 0 24 24">${mode==='run'?run:walk}</svg></span>`;
}
function knownDistance(l){return Number.isFinite(l.distanceMeters)&&l.distanceMeters>=0;}
function timing(l){const seconds=Number.isFinite(l.seconds)?Math.max(0,l.seconds):0;return {seconds,meters:knownDistance(l)?l.distanceMeters:null};}
function stat(label,value,unit=''){return `<div class="activity-stat"><span>${h(label)}</span><strong>${h(value)}${unit?`<small>${h(unit)}</small>`:''}</strong></div>`;}
function activityCard(l,view='full'){
 const {seconds,meters}=timing(l),mode=outdoorModeOf(l),meta=modes[mode],partial=l.gpsIncomplete||l.partial;
 const hasDistance=meters!==null;
 const pace=fmtPace(seconds,meters),speed=hasDistance&&seconds>=5?(meters/seconds*3.6).toFixed(1):'—';
 const tag=l.distanceSource==='manual'?'手入力':l.gpsRequested===false?'時間のみ':l.partial?'途中保存':l.gpsIncomplete?'一部計測':hasDistance?'GPS計測':l.gpsRequested?'GPS未取得':'時間のみ';
 const startTime=Number.isFinite(l.startedAtEpoch)&&l.startedAtEpoch>0?new Date(l.startedAtEpoch).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'}):'';
 const note=l.distanceSource==='manual'?'手入力した距離です。':l.gpsIncomplete?'GPS未取得の区間があるため、計測値は参考です。':l.partial?'中断前に保存された計測結果です。':hasDistance?'GPSから推定した距離です。':'距離は記録されていません。';
 const actions=view==='full'?`<div class="activity-actions"><button type="button" class="ghost" data-outdoor-detail="${h(l.id)}">詳細</button><button type="button" class="ghost" data-edit-distance="${h(l.id)}">${hasDistance?'距離編集':'距離入力'}</button><button type="button" class="ghost" data-delete-log="${h(l.id)}">削除</button></div>`:view==='compact'?`<div class="activity-actions"><button type="button" class="ghost" data-outdoor-detail="${h(l.id)}">詳細</button><button type="button" class="ghost" data-edit-distance="${h(l.id)}">${hasDistance?'距離編集':'距離入力'}</button></div>`:'';
 return `<article class="activity-card"><div class="activity-card-header">${activityIcon(mode)}<div class="activity-card-title"><strong>${h(l.name||meta.name)}</strong><small>${h(l.date)}${startTime?'　'+h(startTime)+' 開始':''}</small></div><span class="activity-pill ${partial?'partial':''}">${h(tag)}</span></div><div class="activity-stats">${stat('運動時間',fmtTime(seconds*1000))}${stat('移動距離',hasDistance?(meters/1000).toFixed(2):'—','km')}${stat('平均ペース',pace,'/km')}${stat('平均速度',speed,'km/h')}</div><div class="activity-card-footer"><span class="activity-note">${h(note)}</span>${actions}</div></article>`;
}
function pendingCard(){
 if(!recovery)return '';
 return `<div class="activity-pending" role="status"><div><strong>未保存の計測があります</strong><p>${h(modes[recovery.mode].name)}・${fmtTime(recovery.elapsedMs)}${Number.isFinite(recovery.distance)?'・'+(recovery.distance/1000).toFixed(2)+' km':''}</p></div><button type="button" class="primary" data-outdoor-recover>記録を復元</button></div>`;
}
function latestSummary(log){
 const heading='<div class="activity-home-heading"><h2>最新の屋外運動</h2><button type="button" class="ghost" data-go="outdoor">全履歴 ›</button></div>';
 if(log)return pendingCard()+heading+activityCard(log,'compact');
 return pendingCard()+`<div class="activity-home-empty"><div><strong>屋外運動の記録</strong><p>まだ保存済みの屋外運動はありません。</p></div><button type="button" class="ghost" data-go="outdoor">履歴へ ›</button></div>`;
}
function showActivity(id){
 const l=state.logs.find(x=>x.id===id&&outdoorModeOf(x));if(!l)return;
 openModal('屋外運動の詳細',`<div class="activity-detail">${activityCard(l,'preview')}</div><p class="modal-note">記録はこのブラウザに保存されています。${l.gpsIncomplete?' GPSが中断した区間の距離は計測結果に含まれていません。':''} 位置座標・歩行ルートは保存していません。</p>`,()=>true,'閉じる');
}
globalThis.outdoorActivityCard=activityCard;
globalThis.renderPendingOutdoor=()=>{const box=el('dailyPending');if(!box)return;box.classList.toggle('hidden',!recovery);box.innerHTML=pendingCard();};
globalThis.renderOutdoorHistory=()=>{
 const logs=state.logs.filter(x=>x&&outdoorModeOf(x)).sort((a,b)=>String(b.date).localeCompare(String(a.date))||(b.created||0)-(a.created||0));
 for(const mode of ['walk','run']){
   const known=logs.filter(l=>outdoorModeOf(l)===mode&&knownDistance(l));
   el(mode+'Total').innerHTML=known.length?`${(known.reduce((a,l)=>a+l.distanceMeters,0)/1000).toFixed(2)} <small>km</small>`:'— <small>km</small>';
 }
 el('outdoorTotalTime').textContent=duration(logs.reduce((a,l)=>a+timing(l).seconds,0));
 const filtered=logs.filter(l=>historyFilter==='all'||outdoorModeOf(l)===historyFilter);
 document.querySelectorAll('[data-outdoor-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.outdoorFilter===historyFilter)));
 el('outdoorHistory').innerHTML=filtered.length?filtered.map(l=>activityCard(l)).join(''):`<div class="activity-home-empty"><p>${logs.length?'この種類の運動記録はありません。':'まだ屋外運動の保存記録はありません。'}</p><button type="button" class="ghost" data-outdoor-manual>＋ 手動記録</button></div>`;
 el('outdoorPending').innerHTML=pendingCard();
 el('homeOutdoorHistory').innerHTML=logs[0]&&logs[0].date!==dateKey()?latestSummary(logs[0]).replace(pendingCard(),''):'';
 renderPendingOutdoor();
 el('recordsOutdoorHistory').innerHTML=latestSummary(logs[0]);
};
document.addEventListener('click',e=>{
 const button=e.target.closest('button');if(!button)return;const d=button.dataset;
 if(d.outdoorStart)setup(d.outdoorStart);
 else if(d.outdoorDetail)showActivity(d.outdoorDetail);
 else if('outdoorRecover' in d)openRecovery();
 else if('outdoorManual' in d)manual(dateKey());
 else if(d.outdoorFilter){historyFilter=d.outdoorFilter;renderOutdoorHistory();}
});
el('outdoorPause').onclick=()=>session?.running?pause():resume();
el('outdoorFinish').onclick=finish;el('outdoorExit').onclick=exit;
el('outdoorRetry').onclick=()=>{if(session?.running){session.tracker.breakSegment(true);startGPS();}};
document.addEventListener('visibilitychange',()=>{
 if(!session)return;
 // Keep watchPosition alive while hidden: stopping it guaranteed lost
 // distance on every screen lock / app switch. Browsers may still throttle
 // updates in the background, which the tracker treats as a gap.
 if(document.hidden){releaseWake();checkpoint(true);}
 else if(session.running){if(session.gps&&watchId===null)startGPS();requestWake();tick();}
});
window.addEventListener('pagehide',()=>{if(session?.running&&session.gps)session.tracker.breakSegment(true);checkpoint(true);stopGPS();releaseWake();});
window.addEventListener('pageshow',e=>{if(e.persisted&&session?.running){if(session.gps)startGPS();requestWake();tick();}});
restorePending();render();
})();
