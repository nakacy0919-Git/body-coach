'use strict';
(function(){
 const C=globalThis.BodyBrainCore,P=globalThis.BodyCoachProgress, dash=document.getElementById('coachDashboard'),learn=document.getElementById('brainContent'),health=document.getElementById('healthCoach');
 if(!C||!P||!dash||!learn||!health)return;
 const KEY='body-brain.study.v1',TIMER='body-brain.timer.v1', sources={native:'NativeCamp',copeak:'Copeak',other:'その他の学習'},urls={native:'https://nativecamp.net/',copeak:'https://copeak.pic-speak-story.com/'};
 const languages=['英語','中国語','韓国語','スペイン語','フランス語','ドイツ語','イタリア語','ポルトガル語','ベトナム語','タイ語','インドネシア語','日本語','その他'];
 let study=[],timer=null,bodyRange='today',region=null;
 try{const s=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(s))study=s.filter(l=>l&&P.validDate(l.date)&&l.id&&Number.isFinite(l.seconds)&&l.seconds>0);const t=JSON.parse(localStorage.getItem(TIMER)||'null');if(t&&t.source in sources&&typeof t.seconds==='number'&&Number.isFinite(t.seconds)&&t.seconds>=0)timer=t;}catch{}
 const mins=s=>(s/60).toLocaleString('ja-JP',{maximumFractionDigits:1}),num=n=>n.toLocaleString('ja-JP',{maximumFractionDigits:1});
 const dateShort=d=>d.slice(5).replace('-','/'), sourceLabel=k=>sources[k]||'その他の学習', safe=v=>h(v);
 const details=(s,unit)=>`<strong>${s}<small>${unit}</small></strong>`;
 const recent=(days=7)=>study.filter(l=>l.date>=P.step(dateKey(),1-days)&&l.date<=dateKey());
 const todayStudy=()=>study.filter(l=>l.date===dateKey());
 function saveStudy(next){try{localStorage.setItem(KEY,JSON.stringify(next));study=next;return true}catch{toast('学習記録を保存できませんでした');return false}}
 function saveTimer(){try{localStorage.setItem(TIMER,JSON.stringify(timer));return true}catch{toast('タイマーを保存できませんでした');return false}}
 function record(data){const row={id:uniq(),date:data.date,source:data.source,language:data.language,skill:data.skill,seconds:data.seconds,created:Date.now()};if(!saveStudy([...study,row]))return false;render();toast('学習を記録しました');return true;}
 const sourceOptions=selected=>Object.entries(sources).map(([k,v])=>`<option value="${k}" ${k===selected?'selected':''}>${v}</option>`).join('');
 const languageOptions=selected=>languages.map(l=>`<option ${l===selected?'selected':''}>${l}</option>`).join('');
 const skillOptions=selected=>['英会話','音読・シャドーイング','リスニング','語彙','読解・文法','その他'].map(l=>`<option ${l===selected?'selected':''}>${l}</option>`).join('');
 function studyForm(source='native',date=dateKey(),isTimer=false){
  openModal(isTimer?'学習タイマーを開始':'語学学習を記録',field('サービス',`<select name="source">${sourceOptions(source)}</select>`)+field('言語',`<select name="language">${languageOptions('英語')}</select>`)+field('学習内容',`<select name="skill">${skillOptions(source==='copeak'?'音読・シャドーイング':'英会話')}</select>`)+(isTimer?'':field('日付',`<input name="date" type="date" max="${dateKey()}" value="${safe(date)}" required>`)+field('学習時間（分）','<input name="minutes" type="number" required min="0.1" max="600" step="0.1" placeholder="例：25">')),f=>{
   const data={source:f.get('source'),language:f.get('language'),skill:f.get('skill')};
   if(isTimer){if(timer)return false;timer={...data,date:dateKey(),seconds:0,started:Date.now()};if(!saveTimer()){timer=null;return false;}renderCoach();toast('学習タイマーを開始しました');return true;}
   const seconds=Math.round(Number(f.get('minutes'))*60);if(!(seconds>0)||!P.validDate(f.get('date'))||f.get('date')>dateKey())return false;
   return record({...data,date:f.get('date'),seconds});
  },isTimer?'開始':'保存');
 }
 function elapsed(){return timer?Math.max(0,Math.round(timer.seconds+(timer.started?Math.max(0,Date.now()-timer.started)/1000:0))):0;}
 function timerHtml(){if(!timer)return '';return `<div class="bb-timer"><div><span>${safe(sourceLabel(timer.source))} · ${safe(timer.language)}</span><strong class="bb-clock">00:00</strong></div><div class="bb-timer-buttons"><button class="ghost" data-bb="pause">${timer.started?'一時停止':'再開'}</button><button class="primary" data-bb="finish">記録して終了</button></div>${urls[timer.source]?`<a class="bb-link" href="${urls[timer.source]}" target="_blank" rel="noopener noreferrer">学習サービスを開く ↗</a>`:''}</div>`;}
 function clock(){const s=elapsed(),label=`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;document.querySelectorAll('.bb-clock').forEach(e=>e.textContent=label);}
 function bodyDiagram(data,selected){
  const style=k=>{const r=data.regions[k],primary=r.reps||r.seconds,support=r.support.size;return `fill="${primary?'#117f6c':support?'#a7dcca':'#e4eae8'}" stroke="${selected===k?'#143b39':'#ffffff'}" stroke-width="${selected===k?2:1.6}"`;};
  const g=(key,paths)=>`<g ${style(key)}>${paths.map(d=>`<path d="${d}"/>`).join('')}</g>`;
  const head='<ellipse cx="60" cy="20" rx="13" ry="16" fill="#e4eae8"/><path d="M52 34 L50 45 L70 45 L68 34" fill="#e4eae8" stroke="#fff" stroke-width="1.5"/>';
  const shoulders=g('shoulders',['M49 44 Q29 45 25 66 L39 78 L49 64Z','M71 44 Q91 45 95 66 L81 78 L71 64Z']);
  const arms=g('arms',['M25 67 L39 78 L31 101 L24 128 L14 126 L17 98Z','M95 67 L81 78 L89 101 L96 128 L106 126 L103 98Z','M14 125 L24 128 L22 143 Q17 150 11 143Z','M106 125 L96 128 L98 143 Q103 150 109 143Z']);
  const legs=g('legs',['M42 127 L59 135 L59 173 L52 196 L51 229 L37 229 L34 194 L30 172 L34 145Z','M78 127 L61 135 L61 173 L68 196 L69 229 L83 229 L86 194 L90 172 L86 145Z']);
  const feet='<path d="M37 229 H51 L53 239 Q43 244 27 240 Q26 234 37 229M69 229 H83 Q94 234 93 240 Q77 244 67 239Z" fill="#e4eae8" stroke="#fff" stroke-width="1.6"/>';
  const front=g('chest',['M49 44 L59 48 V83 Q47 89 39 78 L45 60Z','M71 44 L61 48 V83 Q73 89 81 78 L75 60Z'])+g('core',['M40 81 Q49 90 59 84 V135 L42 127 Q45 111 40 81Z','M80 81 Q71 90 61 84 V135 L78 127 Q75 111 80 81Z'])+'<path d="M48 97 H58 M62 97 H72 M48 109 H58 M62 109 H72 M48 121 H58 M62 121 H72" stroke="#fff" stroke-opacity=".72" stroke-width="1.5"/>';
  const back=g('back',['M50 44 L59 48 V110 Q50 118 42 113 L39 78 L47 60Z','M70 44 L61 48 V110 Q70 118 78 113 L81 78 L73 60Z'])+g('core',['M43 112 L59 110 V128 L42 127Z','M77 112 L61 110 V128 L78 127Z'])+g('glutes',['M42 128 L59 129 V146 Q48 158 34 145Z','M78 128 L61 129 V146 Q72 158 86 145Z']);
  return `<svg class="bb-body-svg" viewBox="0 0 264 267" role="img" aria-label="運動種目から分類した身体の部位図。緑は主働部位、薄緑は補助部位"><g transform="translate(4 0)">${head}${shoulders}${arms}${legs}${feet}${front}</g><g transform="translate(140 0)">${head}${shoulders}${arms}${legs}${feet}${back}</g><text x="64" y="263">FRONT</text><text x="200" y="263">BACK</text></svg>`;
 }
 function bodyCard(logs){
  const filtered=bodyRange==='today'?logs.filter(l=>l.date===dateKey()):logs.filter(l=>l.date>=P.step(dateKey(),-6));
  const data=C.bodyStats(filtered,P),active=Object.values(data.regions).filter(r=>r.reps||r.seconds).length;
  let activeRegion=region&&data.regions[region]?region:Object.keys(C.regions).sort((a,b)=>data.regions[b].reps-data.regions[a].reps||data.regions[b].seconds-data.regions[a].seconds)[0];
  const r=data.regions[activeRegion];
  const rows=Object.entries(C.regions).map(([k,label])=>{let d=data.regions[k];return `<button class="bb-region ${k===activeRegion?'selected':''}" data-region="${k}" aria-pressed="${k===activeRegion}"><i class="${d.reps||d.seconds?'main':d.support.size?'support':''}"></i><b>${label}</b><span>${d.reps?num(d.reps)+'回':d.seconds?mins(d.seconds)+'分':d.support.size?'補助':'—'}${d.reps&&d.seconds?' · '+mins(d.seconds)+'分':''}</span></button>`;}).join('');
  const entries=[...r.exercises.values()].map(e=>`${safe(e.name)} ${e.reps?num(e.reps)+'回':''}${e.seconds?' '+mins(e.seconds)+'分':''}`).join(' / ');
  return `<section class="bb-card bb-body"><header class="bb-card-head"><div><span class="bb-kicker">BODY</span><h2>鍛えた部位</h2></div><div class="bb-tabs"><button data-body-range="today" aria-pressed="${bodyRange==='today'}">今日</button><button data-body-range="week" aria-pressed="${bodyRange==='week'}">7日間</button></div></header><div class="bb-body-layout"><div class="bb-figure"><span class="bb-figure-label">${active}<small> / 7 主働部位</small></span>${bodyDiagram(data,activeRegion)}<div class="bb-legend"><span><i class="main"></i>主働</span><span><i class="support"></i>補助</span><span><i></i>未分類・未記録</span></div></div><div class="bb-regions">${rows}</div></div><div class="bb-region-detail"><b>${C.regions[activeRegion]}</b><span>${entries||'主働部位としての記録なし'}${r.support.size?' ／ 補助：'+safe([...r.support].join('、')):''}</span></div><p class="bb-note">種目から推定した主働・補助部位です。回数は主働部位のみに集計し、筋肉の発達量や疲労度は測定していません。${data.unknown?' 未分類の回数：'+data.unknown+'回。':''}</p></section>`;
 }
 function brainCard(){
  const t=C.studyStats(todayStudy()),w=C.studyStats(recent());
  return `<section class="bb-card bb-brain"><header class="bb-card-head"><div><span class="bb-kicker">BRAIN</span><h2>今日の語学学習</h2></div><button class="ghost" data-bb="manual" data-source="native">＋ 記録</button></header><div class="bb-brain-totals"><div><span>今日の学習</span>${details(mins(t.seconds),'分')}</div><div><span>直近7日</span>${details(mins(w.seconds),'分')}</div><div><span>学習日数（7日）</span>${details(w.days,'日')}</div></div><div class="bb-services">${['native','copeak'].map(k=>`<div class="bb-service ${k}"><div class="bb-service-symbol">${k==='native'?'NC':'C'}</div><div><strong>${sources[k]}</strong><small>${k==='native'?'オンライン英会話':'音読・多言語学習'} · 今日 ${mins(t.sources[k]||0)}分</small></div><button class="bb-start" data-bb="timer" data-source="${k}" ${timer?'disabled':''}>計測</button><a class="bb-open" href="${urls[k]}" target="_blank" rel="noopener noreferrer" aria-label="${sources[k]} を開く">↗</a></div>`).join('')}</div>${timerHtml()}<button class="bb-more" data-go="brain">学習グラフ・記録を見る <span>→</span></button><p class="bb-note">外部サービスの履歴は自動取得せず、ここで記録・計測します。</p></section>`;
 }
 function healthCard(logs){
  const recentLogs=logs.filter(l=>l.date>=P.step(dateKey(),-6)),s=P.summarize(recentLogs),b=C.bodyStats(recentLogs,P),t=C.weightTrend(state.weights,dateKey(),P),moderate=recentLogs.filter(l=>l.kind==='workout'&&l.intensity==='moderate').reduce((a,l)=>a+(Number(l.seconds)||0),0),intensityKnown=recentLogs.some(l=>l.kind==='workout'&&['moderate','light'].includes(l.intensity)&&l.seconds>0);
  const trend=t.change===null?'—':(t.change>0?'+':'')+t.change.toFixed(2);
  health.innerHTML=`<header class="bb-card-head"><div><span class="bb-kicker">HEALTH INSIGHTS</span><h2>運動量と体重の傾向</h2></div><span class="bb-range-label">直近7日</span></header><div class="bb-health-grid"><div class="bb-health-stat"><span>運動記録時間</span>${details(mins(s.seconds),'分 / 週')}<small>1日平均 ${mins(s.seconds/7)}分（未記録時間を除く）</small></div><div class="bb-health-stat"><span>部位を確認できた筋トレ日数</span>${details(b.strengthDays,'日 / 週')}<div class="bb-goalbar"><i style="width:${Math.min(100,b.strengthDays/3*100)}%"></i></div><small>成人の健康づくりの目安：週2〜3日</small></div><div class="bb-health-stat"><span>中強度以上の申告運動時間</span>${details(intensityKnown?mins(moderate):'—','分 / 週')}<div class="bb-goalbar"><i style="width:${Math.min(100,moderate/3600*100)}%"></i></div><small>成人の目安：週60分以上。強度未申告は集計外。</small></div><div class="bb-health-stat"><span>体重の週間変化（7日平均同士）</span>${details(trend,'kg')}<small>${t.change===null?'直近7日と前7日に各3日以上の測定で表示':`前7日 ${t.previous.toFixed(2)}kg → 直近7日 ${t.current.toFixed(2)}kg`}</small><small>希望の目安：週 −0.5 kg（比較用・達成判定ではありません）</small></div></div><p class="bb-note">健康づくりの一般的な成人向け指針です。体重変化は運動以外の要因でも変わるため、運動量から減量幅や必要カロリーは予測しません。体調に合わせ、休息も大切にしてください。</p><a class="bb-source" href="https://kennet.mhlw.go.jp/information/exercise/s-00-002.html" target="_blank" rel="noopener noreferrer">出典：厚生労働省「健康づくりのための身体活動・運動ガイド2023」成人版 ↗</a>`;
 }
 function brainPage(){
  const w=C.studyStats(recent()),all=C.studyStats(study),days=Array.from({length:7},(_,i)=>P.step(dateKey(),i-6)),dayStats=days.map(d=>C.studyStats(study.filter(l=>l.date===d))),max=Math.max(60,...dayStats.map(d=>d.seconds)),langs=Object.entries(w.languages).sort((a,b)=>b[1]-a[1]);
  learn.innerHTML=`<div class="bb-learn-grid">${brainCard()}<section class="bb-card"><header class="bb-card-head"><div><span class="bb-kicker">LEARNING JOURNEY</span><h2>学習の積み上げ</h2></div></header><div class="bb-brain-totals"><div><span>累計学習</span>${details(mins(all.seconds),'分')}</div><div><span>累計学習日</span>${details(all.days,'日')}</div><div><span>記録件数</span>${details(all.sessions,'件')}</div></div><h3 class="bb-subhead">直近7日の学習時間</h3><div class="bb-learning-chart" role="img" aria-label="直近7日の日別学習時間">${dayStats.map((d,i)=>`<div class="bb-bar-col"><span>${d.seconds?mins(d.seconds):'—'}</span><div class="bb-bar-track"><i style="height:${d.seconds/max*100}%"></i></div><small>${dateShort(days[i])}</small></div>`).join('')}</div><h3 class="bb-subhead">言語別（7日間）</h3>${langs.length?langs.map(([lang,sec])=>`<div class="bb-lang-row"><span>${safe(lang)}</span><b>${mins(sec)}分</b><div><i style="width:${sec/Math.max(1,w.seconds)*100}%"></i></div></div>`).join(''):'<p class="bb-note">学習を記録すると言語別に集計されます。</p>'}</section></div><section class="bb-card bb-study-log"><header class="bb-card-head"><h2>学習履歴</h2><button class="ghost" data-bb="manual">＋ 記録</button></header>${study.length?[...study].sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created).map(l=>`<div class="bb-study-row"><div><b>${safe(sourceLabel(l.source))} · ${safe(l.language)}</b><small>${safe(l.date)} · ${safe(l.skill)}</small></div><strong>${mins(l.seconds)}分</strong><button class="ghost" data-bb-delete="${safe(l.id)}">削除</button></div>`).join(''):'<p class="bb-note">まだ学習の記録はありません。タイマーまたは手動入力で追加できます。</p>'}</section><p class="bb-note">学習記録はこの端末のブラウザに保存されます。NativeCampやCopeakのアカウントとは未連携です。</p>`;
 }
 function renderCoach(){
  const logs=P.logsFor(state.logs,dateKey());
  dash.innerHTML=bodyCard(logs)+brainCard();healthCard(logs);brainPage();clock();
 }
 function calendarStudy(){
  document.querySelectorAll('#calendar [data-day]').forEach(btn=>{const l=study.filter(x=>x.date===btn.dataset.day);if(l.length){btn.insertAdjacentHTML('beforeend','<span class="bb-calendar-mark" aria-label="語学学習あり">B</span>');btn.setAttribute('aria-label',btn.getAttribute('aria-label')+' 語学学習あり');}});
  const detail=document.getElementById('dayDetail');if(!detail)return;const a=study.filter(l=>l.date===selected);
  detail.insertAdjacentHTML('beforeend',`<div class="bb-calendar-detail"><b>語学学習</b><p>${a.length?a.map(l=>`${safe(sourceLabel(l.source))} · ${safe(l.language)} ${mins(l.seconds)}分`).join(' / '):'学習記録なし'}</p><button class="ghost" data-bb="calendar" ${selected>dateKey()?'disabled':''}>＋ 学習</button></div>`);
 }
 document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.bodyRange){bodyRange=d.bodyRange;region=null;renderCoach();return;}
  if(d.region){region=d.region;renderCoach();dash.querySelector('[data-region="'+region+'"]')?.focus({preventScroll:true});return;}
  if(d.bbDelete){confirmModal('学習記録の削除','この学習記録を削除しますか？',()=>{if(saveStudy(study.filter(l=>l.id!==d.bbDelete)))render()});return;}
  if(!d.bb)return;
  if(d.bb==='manual')studyForm(d.source||'native');
  if(d.bb==='calendar')studyForm('native',selected);
  if(d.bb==='timer'&&!timer)studyForm(d.source||'native',dateKey(),true);
  if(d.bb==='pause'&&timer){if(timer.started){timer.seconds=elapsed();timer.started=0;}else timer.started=Date.now();saveTimer();renderCoach();}
  if(d.bb==='finish'&&timer){const s=elapsed();if(s<1){toast('1秒以上計測してから終了してください');return;}const old=timer;timer=null;saveTimer();if(!record({...old,seconds:s})){timer=old;saveTimer();}}
 });
 window.addEventListener('storage',e=>{if(e.key===KEY){try{study=JSON.parse(e.newValue||'[]');render();}catch{}}});
 globalThis.renderCoach=renderCoach;globalThis.renderStudyCalendar=calendarStudy;renderCoach();calendarStudy();setInterval(clock,1000);
})();
