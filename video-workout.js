'use strict';
/* Video viewing and independently timed, user-confirmed movement segments.
   Do not infer moves from an unverified video ID or count video viewing as exercise. */
(function(){
 const videos=[
  {id:'wCceRJszohA',name:'4分 全身HIIT',label:'HIIT・20秒／10秒',art:'march',initial:'HIIT（有酸素）',tabata:true,seconds:240},
  {id:'g6K7NRCUBA8',name:'体幹トレーニング',label:'体幹・自重',art:'plank',initial:'体幹トレーニング'},
  {id:'OzpcgezW4kQ',name:'4分 腹筋トレーニング',label:'腹筋・HIIT形式',art:'plank',initial:'腹筋',seconds:240},
  {id:'-uVgBvG1gYM',name:'7分 腹筋トレーニング',label:'腹筋・体幹',art:'plank',initial:'腹筋',seconds:420}
 ];
 const moves=['未分類の運動','HIIT（有酸素）','その場足踏み','サイドステップ','スクワット','腕立て伏せ','壁腕立て伏せ','ランジ','マウンテンクライマー','バーピー','ジャンピングジャック','体幹トレーニング','プランク','腹筋','ヒップヒンジ','ヒップリフト','背筋','肩トレ','アームカール','休憩'];
 const grid=$('videoSlides');
 if(!grid)return;
 grid.innerHTML=videos.map(v=>`<article class="video-card"><button type="button" class="video-view" data-video-id="${v.id}" aria-label="${h(v.name)} を開く"><span class="video-thumb photo-${v.art}"><img src="https://img.youtube.com/vi/${v.id}/hqdefault.jpg" alt="" loading="eager" decoding="async" onerror="this.hidden=true"><span class="video-play" aria-hidden="true">▶</span></span><span class="video-card-info"><strong>${h(v.name)}</strong><small>${h(v.label)}</small></span></button><button type="button" class="video-log" data-video-log="${v.id}">＋ 後から記録</button></article>`).join('');
 function retrospective(id){
  const item=videos.find(x=>x.id===id);if(!item)return;
  const total=item.seconds||'',active=item.tabata?160:item.seconds||'';
  openModal(item.name+' を後から記録',field('実施日',`<input name="date" type="date" required max="${dateKey()}" value="${dateKey()}">`)+`<div class="retro-times">${field('動画・経過時間（秒）',`<input name="total" type="number" required min="1" max="86400" value="${total}">`)}${field('実際に動いた時間（秒）',`<input name="active" type="number" required min="1" max="86400" value="${active}">`)}</div>`+field('実際に行った種目',`<select name="move">${moves.filter(m=>m!=='休憩').map(m=>`<option ${m===item.initial?'selected':''}>${h(m)}</option>`).join('')}</select>`)+`<label class="vs-cardio"><input type="checkbox" name="cardio" ${item.tabata?'checked':''}> 有酸素運動として記録</label><div class="vs-region-picks"><b>実際に鍛えた部位（任意）</b><div>${Object.entries(globalThis.BodyBrainCore.regions).map(([k,label])=>`<label><input type="checkbox" name="regions" value="${k}" ${item.initial==='腹筋'&&k==='core'?'checked':''}> ${label}</label>`).join('')}</div></div><p class="modal-note">${item.tabata?'4分＝経過240秒、20秒×8＝運動160秒の初期値です。実際に合わせて変更してください。':'初期値は動画メニューの目安です。実際の経過・運動時間を入力してください。'} 1回分を保存します。</p>`,f=>{
   const date=f.get('date'),elapsed=Number(f.get('total')),seconds=Number(f.get('active')),name=f.get('move');
   if(!globalThis.BodyCoachProgress.validDate(date)||date>dateKey()||!Number.isInteger(elapsed)||!Number.isInteger(seconds)||seconds<1||elapsed<seconds||elapsed>86400){toast('運動時間は経過時間以下で入力してください');return false;}
   if(!addLog({date,kind:'workout',name:item.name+'（動画）',seconds,segments:[{name,type:makeType(name,f.has('cardio')),seconds}],videoId:item.id,videoRegions:f.getAll('regions'),videoMode:'manual',videoElapsedSeconds:elapsed,retrospective:true}))return false;
   toast('動画トレーニング1回分を記録しました');return true;
  },'1回分を保存');
 }
 const dlg=document.createElement('dialog');dlg.id='videoSession';dlg.innerHTML=`
 <div class="video-session-inner"><header class="video-session-head"><div><h2 id="vsTitle"></h2><small id="vsLabel"></small></div><button type="button" class="icon-btn" id="vsClose" aria-label="閉じる">×</button></header>
 <div class="video-frame" id="vsFrame"></div>
 <div class="video-session-controls">
 <div class="video-session-status"><div><span>計測時間</span><strong id="vsClock">00:00</strong></div><div><span id="vsPhase">準備</span><strong id="vsInterval">—</strong></div><div><span>運動時間</span><strong id="vsActive">00:00</strong></div></div>
 <div class="vs-options"><label>実際に行う種目<select id="vsMove">${moves.map(m=>`<option>${h(m)}</option>`).join('')}</select></label><label>タイマー<select id="vsMode"><option value="free">自由計測</option><option value="tabata">20秒運動・10秒休憩×8</option></select></label></div>
 <label class="vs-cardio"><input type="checkbox" id="vsCardio"> 有酸素サーキットとして行う（心肺系にも集計）</label>
 <div class="vs-actions"><button type="button" id="vsStart" class="primary">運動計測開始</button><button type="button" id="vsRest" class="ghost" disabled>休憩</button><button type="button" id="vsFinish" class="ghost" disabled>記録を確認</button></div>
 <p class="vs-note" id="vsNote">動画とタイマーは別操作です。動画を再生し、運動を始めるときに計測開始を押してください。</p><a id="vsExternal" class="vs-external" target="_blank" rel="noopener noreferrer">YouTubeで動画を開く</a>
 <section id="vsReview" class="vs-review hidden"></section></div></div>`;
 document.body.append(dlg);
 let v=null,session=null,interval=null;
 const time=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
 const activeMs=()=>session?Object.values(session.segments).reduce((a,x)=>a+x.ms,0):0;
 const selectedMove=()=>$('vsMove').value;
 function makeType(name,cardio){return name==='休憩'?'休憩':cardio||globalThis.BodyBrainCore?.isCardio(name,'')?'有酸素':'自重';}
 function runMode(){return $('vsMode').value;}
 function capture(now=performance.now()){
  if(!session||!session.running)return;
  let delta=Math.max(0,now-session.last);session.last=now;
  if(session.mode==='tabata')delta=Math.min(delta,Math.max(0,240000-session.elapsed));
  while(delta>0){
   const phase=session.mode==='tabata'?session.elapsed%30000:0;
   const rest=session.manualRest||session.mode==='tabata'&&phase>=20000||session.move==='休憩';
   let slice=session.mode==='tabata'?Math.min(delta,(phase<20000?20000:30000)-phase):delta;
   if(slice<=0)break;
   if(!rest){
    const type=makeType(session.move,session.cardio),key=session.move+'|'+type;
    const row=session.segments[key]||(session.segments[key]={name:session.move,type,ms:0});row.ms+=slice;
   }
   session.elapsed+=slice;delta-=slice;
  }
  if(session.mode==='tabata'&&session.elapsed>=240000){session.running=false;session.complete=true;}
 }
 function update(){
  const s=session;
  $('vsClock').textContent=time(Math.floor((s?.elapsed||0)/1000));$('vsActive').textContent=time(Math.floor(activeMs()/1000));
  const phase=s?.elapsed%30000||0;
  $('vsPhase').textContent=!s?'準備':s.complete?'完了':!s.running?'一時停止':s.manualRest||s.move==='休憩'||s.mode==='tabata'&&phase>=20000?'休憩':'運動中';
  $('vsInterval').textContent=s?.mode==='tabata'?s.complete?'8/8':Math.ceil((phase<20000?20000-phase:30000-phase)/1000)+'秒 · '+(Math.floor(s.elapsed/30000)+1)+'/8':'—';
  $('vsStart').textContent=!s?'運動計測開始':s.complete?'計測完了':s.running?'一時停止':'再開';
  $('vsStart').disabled=!!s?.complete;$('vsMode').disabled=!!s;$('vsRest').disabled=!s||!s.running||s.mode==='tabata';$('vsRest').textContent=s?.manualRest?'運動再開':'休憩';$('vsFinish').disabled=!s||activeMs()<1000;
 }
 function openVideo(id){
  if(session||dlg.open)return;
  v=videos.find(x=>x.id===id);if(!v)return;
  $('vsTitle').textContent=v.name;$('vsLabel').textContent=v.label;$('vsMove').value=v.initial;$('vsMode').value=v.tabata?'tabata':'free';$('vsCardio').checked=!!v.tabata;
  $('vsExternal').href='https://www.youtube.com/watch?v='+v.id;$('vsFrame').innerHTML=`<iframe src="https://www.youtube-nocookie.com/embed/${v.id}?rel=0" title="${h(v.name)}" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
  $('vsReview').classList.add('hidden');$('vsNote').textContent='動画とタイマーは別操作です。実際の種目を選び、運動開始時に計測してください。';update();dlg.showModal();
 }
 function close(){
  clearInterval(interval);interval=null;session=null;v=null;$('vsFrame').replaceChildren();$('vsReview').classList.add('hidden');dlg.close();
 }
 function pause(){if(session?.running){capture();session.running=false;update();}}
 function showReview(){
  pause();if(activeMs()<1000){toast('実際に運動した時間を計測してください');return;}
  const rows=Object.values(session.segments).map(x=>({name:x.name,type:x.type,seconds:Math.floor(x.ms/1000)})).filter(x=>x.seconds>0);
  if(!rows.length){toast('1秒以上の運動を計測してください');return;}
  const secs=rows.reduce((a,b)=>a+b.seconds,0);
  // Every timed segment is editable before save; no default repetitions.
  $('vsReview').innerHTML=`<h3>実施した種目を確認</h3><p>合計運動時間 ${duration(secs)}。実際の種目と一致しているか確認してください。</p><div class="vs-review-rows">${rows.map((row,i)=>`<label><select data-review-move="${i}">${moves.filter(m=>m!=='休憩').map(m=>`<option ${row.name===m?'selected':''}>${h(m)}</option>`).join('')}</select><b>${duration(row.seconds)}</b><span><input type="checkbox" data-review-cardio="${i}" ${row.type==='有酸素'?'checked':''}> 有酸素</span></label>`).join('')}</div><div class="vs-region-picks"><b>動画で動かした部位（任意・時間未計測）</b><div>${Object.entries(globalThis.BodyBrainCore.regions).map(([k,label])=>`<label><input type="checkbox" value="${k}" data-vs-region> ${label}</label>`).join('')}</div></div><div class="vs-actions"><button type="button" class="ghost" id="vsBack">計測に戻る</button><button type="button" class="primary" id="vsSave">記録して終了</button></div>`;
  $('vsReview').classList.remove('hidden');
  $('vsBack').onclick=()=>$('vsReview').classList.add('hidden');
  $('vsSave').onclick=()=>{
   const segments=rows.map((r,i)=>{const name=dlg.querySelector('[data-review-move="'+i+'"]').value;return {name,type:makeType(name,dlg.querySelector('[data-review-cardio="'+i+'"]').checked),seconds:r.seconds};});
   const row={date:session.date,kind:'workout',name:v.name+'（動画）',seconds:secs,segments,videoId:v.id,videoRegions:[...dlg.querySelectorAll('[data-vs-region]:checked')].map(x=>x.value),videoMode:session.mode,videoElapsedSeconds:Math.floor(session.elapsed/1000),partial:session.mode==='tabata'&&!session.complete};
   if(!addLog(row))return;
   close();navigate('home');const home=$('homePage');home.dataset.homeView='body';home.querySelectorAll('[data-home-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.homeView==='body'));globalThis.refreshCompact?.();toast('動画の運動を記録しました');
  };
 }
 grid.addEventListener('click',e=>{const log=e.target.closest('[data-video-log]');if(log){retrospective(log.dataset.videoLog);return;}const b=e.target.closest('[data-video-id]');if(b)openVideo(b.dataset.videoId);});
 $('vsStart').onclick=()=>{
  if(!session){session={date:dateKey(),mode:runMode(),elapsed:0,last:performance.now(),move:selectedMove(),cardio:$('vsCardio').checked,segments:{},running:true,manualRest:false,complete:false};interval=setInterval(()=>{capture();update();},200);}
  else if(session.running)pause();
  else if(!session.complete){session.running=true;session.last=performance.now();}
  update();
 };
 $('vsMove').onchange=()=>{if(session){capture();session.move=selectedMove();update();}};
 $('vsCardio').onchange=()=>{if(session){capture();session.cardio=$('vsCardio').checked;}};
 $('vsRest').onclick=()=>{if(session){capture();session.manualRest=!session.manualRest;update();}};
 $('vsFinish').onclick=showReview;
 $('vsClose').onclick=()=>{
  if(!session||activeMs()<1000){close();return;}
  pause();$('vsReview').innerHTML='<h3>動画トレーニングを終了しますか？</h3><p>これまでの運動を記録するか、計測を続けてください。</p><div class="vs-actions"><button class="ghost" id="vsDiscard">記録しない</button><button class="ghost" id="vsContinue">続ける</button><button class="primary" id="vsCheck">記録を確認</button></div>';$('vsReview').classList.remove('hidden');$('vsDiscard').onclick=close;$('vsContinue').onclick=()=>$('vsReview').classList.add('hidden');$('vsCheck').onclick=showReview;
 };
 dlg.addEventListener('cancel',e=>{e.preventDefault();$('vsClose').click();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&session?.running){pause();$('vsNote').textContent='画面を離れたため計測を一時停止しました。再開を押してください。';}});
})();
