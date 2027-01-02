'use strict';
(function(){
 const C=globalThis.BodyBrainCore,P=globalThis.BodyCoachProgress, dash=document.getElementById('coachDashboard'),learn=document.getElementById('brainContent'),health=document.getElementById('healthCoach');
 if(!C||!P||!dash||!learn||!health)return;
 const KEY='body-brain.study.v1',TIMER='body-brain.timer.v1', sources={native:'NativeCamp',copeak:'Copeak',other:'その他の学習'},urls={native:'https://nativecamp.net/',copeak:'https://copeak.pic-speak-story.com/'};
 const languages=['英語','中国語','韓国語','スペイン語','フランス語','ドイツ語','イタリア語','ポルトガル語','ベトナム語','タイ語','インドネシア語','日本語','その他'];
 let study=[],timer=null,bodyRange='today',region=null;
 try{const s=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(s))study=s.filter(l=>l&&P.validDate(l.date)&&l.id&&Number.isFinite(l.seconds)&&(l.seconds>0||l.count>0));const t=JSON.parse(localStorage.getItem(TIMER)||'null');if(t&&t.source in sources&&typeof t.seconds==='number'&&Number.isFinite(t.seconds)&&t.seconds>=0)timer=t;}catch{}
 const mins=s=>(s/60).toLocaleString('ja-JP',{maximumFractionDigits:1}),num=n=>n.toLocaleString('ja-JP',{maximumFractionDigits:1});
 const dateShort=d=>d.slice(5).replace('-','/'), sourceLabel=k=>sources[k]||'その他の学習', safe=v=>h(v);
 const details=(s,unit)=>`<strong>${s}<small>${unit}</small></strong>`;
 const recent=(days=7)=>study.filter(l=>l.date>=P.step(dateKey(),1-days)&&l.date<=dateKey());
 const todayStudy=()=>study.filter(l=>l.date===dateKey());
 function saveStudy(next){try{localStorage.setItem(KEY,JSON.stringify(next));study=next;return true}catch{toast('学習記録を保存できませんでした');return false}}
 function saveTimer(){try{localStorage.setItem(TIMER,JSON.stringify(timer));return true}catch{toast('タイマーを保存できませんでした');return false}}
 function record(data){const row={id:uniq(),date:data.date,source:data.source,language:data.language,skill:data.skill,seconds:data.seconds,created:Date.now()};if(!saveStudy([...study,row]))return false;render();toast('学習を記録しました');return true;}
 const COPEAK_ORIGIN='https://copeak.pic-speak-story.com',COPEAK_PATH='/body-brain-sync.html';
 let bridge=null,bridgeNonce=null;
 const langNames={en:'英語',ja:'日本語',zh:'中国語',ko:'韓国語',es:'スペイン語',fr:'フランス語',de:'ドイツ語',it:'イタリア語',pt:'ポルトガル語',vi:'ベトナム語',th:'タイ語',id:'インドネシア語',tl:'タガログ語',ru:'ロシア語',ar:'アラビア語',hi:'ヒンディー語',und:'その他'};
 const importedText=l=>l.imported?'音読 '+num(l.count)+'回'+(l.knownCount<l.count?'・一部時間未計測':''):'';
 const readingCount=rows=>rows.filter(l=>l.source==='copeak'&&l.imported).reduce((a,l)=>a+(l.count||0),0);
 function importCopeak(payload){
  if(!payload||payload.version!==1||payload.source!=='copeak'||!Array.isArray(payload.rows)||payload.rows.length>5000){toast('Copeak連携ファイルの形式が正しくありません');return false;}
  const incoming=new Map();
  for(const r of payload.rows){
   if(!r||!P.validDate(r.date)||r.date>dateKey()||typeof r.language!=='string'||!/^[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,3}$/.test(r.language)||!Number.isInteger(r.count)||r.count<1||r.count>100000||!Number.isInteger(r.knownCount)||r.knownCount<0||r.knownCount>r.count||!Number.isInteger(r.seconds)||r.seconds<0||r.seconds>r.knownCount*86400){toast('Copeak記録の内容が正しくありません');return false;}
   const id='copeak-sync:'+r.date+':'+r.language;
   incoming.set(id,{id,date:r.date,source:'copeak',language:langNames[r.language.split('-')[0]]||r.language,skill:'音読（Copeak連携）',seconds:r.seconds,count:r.count,knownCount:r.knownCount,imported:true,created:Date.now()});
  }
  if(!incoming.size){toast('取り込める音読履歴がありません');return false;}
  // Preserve manually logged NativeCamp and Copeak entries. Repeated imports
  // update each date/language snapshot without incrementing the same totals.
  const next=study.filter(l=>!incoming.has(l.id));
  if(!saveStudy([...next,...incoming.values()]))return false;
  render();toast('Copeakの音読 '+[...incoming.values()].reduce((a,r)=>a+r.count,0)+'回を反映しました');return true;
 }
 function startCopeakSync(){
  bridgeNonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
  bridge=window.open(COPEAK_ORIGIN+COPEAK_PATH+'#nonce='+bridgeNonce,'copeakBodyBrainBridge');
  if(!bridge){toast('別タブが開けません。ポップアップを許可してください');bridgeNonce=null;}
 }
 window.addEventListener('message',e=>{
  if(e.origin!==COPEAK_ORIGIN||e.source!==bridge||!bridgeNonce||e.data?.type!=='copeak-body-brain'||e.data.nonce!==bridgeNonce)return;
  if(importCopeak(e.data.payload)){e.source.postMessage({type:'copeak-body-brain-ack',nonce:bridgeNonce},COPEAK_ORIGIN);bridgeNonce=null;bridge=null;}
 });
 function fileImport(){const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.onchange=async()=>{try{const f=input.files[0];if(!f)return;if(f.size>2000000)throw Error();importCopeak(JSON.parse(await f.text()));}catch{toast('Copeak連携ファイルを読み込めませんでした')}};input.click();}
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
 function timerHtml(){if(!timer)return '';return `<div class="bb-timer"><div><span>${safe(sourceLabel(timer.source))} · ${safe(timer.language)}</span><strong class="bb-clock">00:00</strong></div><div class="bb-timer-buttons"><button class="ghost" data-bb="pause">${timer.started?'一時停止':'再開'}</button><button class="primary" data-bb="finish">記録して終了</button></div>${urls[timer.source]?`<a class="bb-link" href="${urls[timer.source]}" target="_blank" rel="noopener noreferrer">学習サービスを開く</a>`:''}</div>`;}
 function clock(){const s=elapsed(),label=`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;document.querySelectorAll('.bb-clock').forEach(e=>e.textContent=label);}
 function bodyDiagram(data,selected){
  /* Original generated 3D anatomy plate with an illustrative region overlay.
     Coordinates follow the plate. Colors indicate recorded exercise involvement,
     not measured muscle activity or growth. */
  const contours={
   chest:['M407 203 Q434 164 482 174 L494 180 L494 235 Q483 260 446 253 Q418 251 403 231Z','M503 178 Q552 163 578 188 Q595 203 596 230 Q575 257 541 254 Q515 254 503 238Z'],
   back:['M938 195 Q974 170 1025 163 L1029 346 Q1004 354 974 332 Q955 307 934 264Z','M1040 163 Q1087 171 1128 195 L1135 260 Q1117 307 1092 334 Q1063 354 1040 346Z'],
   shoulders:['M352 220 Q350 175 388 167 Q418 157 442 170 Q413 191 399 229 L383 256 Q362 250 352 220Z','M553 170 Q583 157 615 176 Q646 194 643 231 L631 255 L613 231 Q595 193 553 170Z','M885 230 Q881 186 917 170 Q949 159 979 176 Q939 192 923 225 L908 248Z','M1089 176 Q1122 159 1153 174 Q1183 192 1181 232 L1163 250 Q1148 222 1131 204Z'],
   arms:['M383 236 Q400 233 402 258 Q393 312 364 347 Q346 341 337 324 Q343 270 367 241Z','M341 330 Q364 335 366 352 Q349 407 318 453 L296 478 Q289 461 302 411 Q320 359 341 330Z','M602 250 Q618 236 634 253 Q653 281 660 326 L639 345 Q620 331 600 287Z','M642 344 Q653 332 665 331 Q686 371 699 437 L698 476 Q687 480 677 454 Q651 402 642 344Z','M917 237 Q933 226 938 250 Q929 310 905 346 L879 333 Q882 279 900 250Z','M880 337 Q895 340 903 352 Q888 411 850 464 L826 484 Q818 466 831 424 Q849 369 880 337Z','M1135 241 Q1150 231 1164 248 Q1187 279 1197 331 L1175 346 Q1146 312 1135 271Z','M1176 344 Q1193 337 1203 348 Q1229 396 1240 455 L1239 480 Q1223 478 1210 449 Q1186 399 1176 344Z'],
   core:['M414 253 Q445 250 494 247 L494 404 Q451 408 417 399 Q415 373 420 353 Q421 324 402 282Z','M503 247 Q552 250 584 253 L598 283 Q578 325 577 355 Q581 380 578 399 Q540 410 503 404Z','M953 336 Q994 350 1028 349 L1028 395 L951 398 Q946 372 953 336Z','M1041 349 Q1081 350 1115 336 L1115 397 L1041 395Z'],
   glutes:['M947 412 Q989 407 1028 415 L1028 493 Q1018 513 985 516 Q950 515 926 495Z','M1038 415 Q1079 406 1118 411 L1140 495 Q1117 515 1082 516 Q1048 513 1038 493Z'],
   legs:['M387 540 L487 551 Q477 606 467 638 L449 681 Q427 698 399 666 Q381 615 387 540Z','M400 682 Q421 705 443 683 Q455 736 439 791 Q421 845 411 931 L382 932 Q373 850 377 797 Q364 745 388 701Z','M509 550 L609 540 Q615 616 594 667 Q568 700 546 679 Q524 631 509 550Z','M551 683 Q575 706 595 682 Q625 735 618 785 Q622 834 608 931 L578 931 Q567 845 548 790 Q538 741 551 683Z','M919 544 L1024 555 Q1014 606 996 656 L977 694 Q956 706 933 678 Q916 621 919 544Z','M933 690 Q951 707 976 696 Q989 757 975 814 L949 941 L920 939 Q910 868 910 811 Q896 755 919 714Z','M1042 555 L1146 544 Q1151 620 1134 678 Q1112 704 1089 694 L1069 655 Q1054 610 1042 555Z','M1092 696 Q1118 706 1136 690 L1147 715 Q1164 758 1153 811 Q1154 868 1143 940 L1114 941 Q1096 852 1085 813 Q1072 754 1092 696Z']
  };
  const overlays=Object.entries(contours).map(([key,paths])=>{const r=data.regions[key],score=C.volumeScore(r.reps,r.seconds+r.activitySeconds),main=score>0,assist=r.support.size>0||r.confirmed.size>0;if(!main&&!assist)return '';const opacity=main?C.volumeShade(score):Math.max(r.confirmed.size?.22:0,Math.min(.35,C.volumeShade(r.supportScore)*.55));return `<g fill="${main?'#d92738':'#f3999f'}" fill-opacity="${opacity.toFixed(2)}" stroke="${main?'#ae2338':'#e69a9e'}" stroke-opacity="${key===selected?.85:.25}" stroke-width="${key===selected?3:1}" style="mix-blend-mode:multiply">${paths.map(d=>`<path d="${d}"/>`).join('')}</g>`;}).join('');
  const pulse=data.cardioSeconds>0?`<g aria-hidden="true" fill="none" stroke="#f34b68"><circle cx="505" cy="230" r="48" stroke-width="4" opacity=".45"/><circle cx="505" cy="230" r="31" fill="#f45a70" fill-opacity="${C.volumeShade(data.cardioSeconds/60)}" stroke-width="3"/><path d="M482 230h13l8-13 12 25 8-12h10" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>`:'';
  return `<div class="bb-anatomy"><svg class="bb-anatomy-svg" viewBox="260 0 1015 1024" preserveAspectRatio="xMidYMid meet" role="img" aria-label="正面・背面の立体的な身体画像。赤は記録の主働部位、淡い赤は補助部位。心肺系運動の表示は有酸素運動時間を示します"><image href="${globalThis.BODY_ANATOMY_ART||''}" x="0" y="0" width="1536" height="1024"/>${overlays}${pulse}</svg><div class="bb-anatomy-labels"><span>FRONT</span><span>BACK</span></div></div>`;
 }
 function bodyCard(logs){
  const filtered=bodyRange==='today'?logs.filter(l=>l.date===dateKey()):logs.filter(l=>l.date>=P.step(dateKey(),-6));
  const data=C.bodyStats(filtered,P),active=Object.values(data.regions).filter(r=>r.reps||r.seconds||r.activitySeconds||r.confirmed.size).length;
  let activeRegion=region&&data.regions[region]?region:Object.keys(C.regions).sort((a,b)=>C.volumeScore(data.regions[b].reps,data.regions[b].seconds+data.regions[b].activitySeconds)-C.volumeScore(data.regions[a].reps,data.regions[a].seconds+data.regions[a].activitySeconds)||data.regions[b].confirmed.size-data.regions[a].confirmed.size)[0];
  const r=data.regions[activeRegion];
  const rows=Object.entries(C.regions).map(([k,label])=>{let d=data.regions[k];return `<button class="bb-region ${k===activeRegion?'selected':''}" data-region="${k}" aria-pressed="${k===activeRegion}"><i class="${d.reps||d.seconds||d.activitySeconds?'main':d.support.size||d.confirmed.size?'support':''}"></i><b>${label}</b><span>${d.reps?num(d.reps)+'回':d.seconds?mins(d.seconds)+'分':d.activitySeconds?mins(d.activitySeconds)+'分':d.confirmed.size?'実施':d.support.size?'補助':'—'}${d.reps&&d.seconds?' · '+mins(d.seconds)+'分':''}</span></button>`;}).join('');
  const entries=[...r.exercises.values()].map(e=>`${safe(e.name)} ${e.reps?num(e.reps)+'回':''}${e.seconds?' '+mins(e.seconds)+'分':''}`).join(' / ');
  return `<section class="bb-card bb-body"><header class="bb-card-head"><div><span class="bb-kicker">BODY</span><h2>鍛えた部位</h2></div><div class="bb-tabs"><button data-body-range="today" aria-pressed="${bodyRange==='today'}">今日</button><button data-body-range="week" aria-pressed="${bodyRange==='week'}">7日間</button></div></header><div class="bb-body-layout"><div class="bb-figure"><span class="bb-figure-label">${active}<small> / 7 活動部位</small></span>${bodyDiagram(data,activeRegion)}<div class="bb-legend"><span><i class="main"></i>多い</span><span><i class="support"></i>少ない・補助・申告</span><span><i></i>未記録</span></div></div><div class="bb-regions">${rows}<div class="bb-cardio" aria-label="心肺系運動の記録"><span class="bb-heart bc-icon icon-heart" aria-hidden="true"></span><b>心肺系運動</b><strong>${data.cardioSeconds?mins(data.cardioSeconds):"0"}<small>分</small></strong><span class="cardio-track" title="30分を上限とする表示スケール（目標ではありません）"><i style="width:${Math.min(100,data.cardioSeconds/1800*100)}%"></i></span></div></div></div><div class="bb-region-detail"><b>${C.regions[activeRegion]}</b><span>${[entries,r.activitySeconds?'有酸素 '+mins(r.activitySeconds)+'分':'',r.confirmed.size?'動画で実施（部位別時間は未計測）':''].filter(Boolean).join(' ／ ')||'主働部位としての記録なし'}${r.support.size?' ／ 補助：'+safe([...r.support].join('、')):''}</span></div><p class="bb-note">赤の濃淡は記録回数・時間の目安。心肺系は有酸素運動時間です（心拍・実際の負荷・筋肉の発達は未測定）。${data.unknown?' 未分類の回数：'+data.unknown+'回。':''}</p></section>`;
 }
 function brainCard(){
  const t=C.studyStats(todayStudy()),w=C.studyStats(recent());
  return `<section class="bb-card bb-brain"><header class="bb-card-head"><div><span class="bb-kicker">BRAIN</span><h2>今日の語学学習</h2></div><button class="ghost" data-bb="manual" data-source="native">＋ 記録</button></header><div class="bb-brain-totals"><div><span>今日の学習</span>${details(mins(t.seconds),'分')}</div><div><span>直近7日</span>${details(mins(w.seconds),'分')}</div><div><span>学習日数（7日）</span>${details(w.days,'日')}</div></div><div class="bb-services">${['native','copeak'].map(k=>`<div class="bb-service ${k}"><div class="bb-service-symbol bc-icon icon-brain" aria-hidden="true"></div><div><strong>${sources[k]}</strong><small>${k==='native'?'オンライン英会話':'音読・多言語学習'} · 今日 ${mins(t.sources[k]||0)}分${k==='copeak'?' · 音読 '+readingCount(todayStudy())+'回':''}</small></div>${k==='copeak'?'<button class="bb-start" data-bb="copeak-sync">連携</button>':`<button class="bb-start" data-bb="timer" data-source="${k}" ${timer?'disabled':''}>計測</button>`}<a class="bb-open" href="${urls[k]}" target="_blank" rel="noopener noreferrer" aria-label="${sources[k]} を開く">開く</a></div>`).join('')}</div>${timerHtml()}<button class="bb-more" data-go="brain">学習グラフ・記録を見る</button><p class="bb-note">Copeakは連携で音読回数・計測済み時間を取り込みます。<button class="bb-file-link" data-bb="copeak-file">連携ファイル読込</button> <button class="bb-file-link" data-bb="timer" data-source="copeak" ${timer?'disabled':''}>手動計測</button></p></section>`;
 }
 function healthCard(logs){
  const recentLogs=logs.filter(l=>l.date>=P.step(dateKey(),-6)),s=P.summarize(recentLogs),b=C.bodyStats(recentLogs,P),t=C.weightTrend(state.weights,dateKey(),P),moderate=recentLogs.filter(l=>l.kind==='workout'&&l.intensity==='moderate').reduce((a,l)=>a+(Number(l.seconds)||0),0),intensityKnown=recentLogs.some(l=>l.kind==='workout'&&['moderate','light'].includes(l.intensity)&&l.seconds>0);
  const trend=t.change===null?'—':(t.change>0?'+':'')+t.change.toFixed(2);
  health.innerHTML=`<header class="bb-card-head"><div><span class="bb-kicker">HEALTH INSIGHTS</span><h2>運動量と体重の傾向</h2></div><span class="bb-range-label">直近7日</span></header><div class="bb-health-grid"><div class="bb-health-stat"><span>運動記録時間</span>${details(mins(s.seconds),'分 / 週')}<small>1日平均 ${mins(s.seconds/7)}分（未記録時間を除く）</small></div><div class="bb-health-stat"><span>部位を確認できた筋トレ日数</span>${details(b.strengthDays,'日 / 週')}<div class="bb-goalbar"><i style="width:${Math.min(100,b.strengthDays/3*100)}%"></i></div><small>成人の健康づくりの目安：週2〜3日</small></div><div class="bb-health-stat"><span>中強度以上の申告運動時間</span>${details(intensityKnown?mins(moderate):'—','分 / 週')}<div class="bb-goalbar"><i style="width:${Math.min(100,moderate/3600*100)}%"></i></div><small>成人の目安：週60分以上。強度未申告は集計外。</small></div><div class="bb-health-stat"><span>体重の週間変化（7日平均同士）</span>${details(trend,'kg')}<small>${t.change===null?'直近7日と前7日に各3日以上の測定で表示':`前7日 ${t.previous.toFixed(2)}kg ／ 直近7日 ${t.current.toFixed(2)}kg`}</small><small>希望の目安：週 −0.5 kg（比較用・達成判定ではありません）</small></div></div><p class="bb-note">健康づくりの一般的な成人向け指針です。体重変化は運動以外の要因でも変わるため、運動量から減量幅や必要カロリーは予測しません。体調に合わせ、休息も大切にしてください。</p><a class="bb-source" href="https://kennet.mhlw.go.jp/information/exercise/s-00-002.html" target="_blank" rel="noopener noreferrer">出典：厚生労働省「健康づくりのための身体活動・運動ガイド2023」成人版</a>`;
 }
 function brainPage(){
  const w=C.studyStats(recent()),all=C.studyStats(study),days=Array.from({length:7},(_,i)=>P.step(dateKey(),i-6)),dayStats=days.map(d=>C.studyStats(study.filter(l=>l.date===d))),max=Math.max(60,...dayStats.map(d=>d.seconds)),langs=Object.entries(w.languages).sort((a,b)=>b[1]-a[1]);
  learn.innerHTML=`<div class="bb-learn-grid">${brainCard()}<section class="bb-card"><header class="bb-card-head"><div><span class="bb-kicker">LEARNING JOURNEY</span><h2>学習の積み上げ</h2></div></header><div class="bb-brain-totals"><div><span>累計学習</span>${details(mins(all.seconds),'分')}</div><div><span>累計学習日</span>${details(all.days,'日')}</div><div><span>Copeak累計音読</span>${details(readingCount(study),'回')}</div></div><h3 class="bb-subhead">直近7日の学習時間 <small>Copeak ${readingCount(recent())}回</small></h3><div class="bb-learning-chart" role="img" aria-label="直近7日の日別学習時間">${dayStats.map((d,i)=>`<div class="bb-bar-col"><span>${d.seconds?mins(d.seconds):'—'}</span><div class="bb-bar-track"><i style="height:${d.seconds/max*100}%"></i></div><small>${dateShort(days[i])}</small></div>`).join('')}</div><h3 class="bb-subhead">言語別（7日間）</h3>${langs.length?langs.map(([lang,sec])=>`<div class="bb-lang-row"><span>${safe(lang)}</span><b>${mins(sec)}分</b><div><i style="width:${sec/Math.max(1,w.seconds)*100}%"></i></div></div>`).join(''):'<p class="bb-note">学習を記録すると言語別に集計されます。</p>'}</section></div><section class="bb-card bb-study-log"><header class="bb-card-head"><h2>学習履歴</h2><button class="ghost" data-bb="manual">＋ 記録</button></header>${study.length?[...study].sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created).map(l=>`<div class="bb-study-row"><div><b>${safe(sourceLabel(l.source))} · ${safe(l.language)}</b><small>${safe(l.date)} · ${safe(l.skill)}${l.imported&&l.knownCount<l.count?' · 一部時間未計測':''}</small></div><strong>${l.imported?num(l.count)+'回 · '+(l.knownCount?mins(l.seconds)+'分':'時間未計測'):mins(l.seconds)+'分'}</strong><button class="ghost" data-bb-delete="${safe(l.id)}">削除</button></div>`).join(''):'<p class="bb-note">まだ学習の記録はありません。タイマーまたは手動入力で追加できます。</p>'}</section><p class="bb-note">同じブラウザのCopeak記録を取り込めます。手動入力と重複する場合は履歴を確認してください。NativeCampの既存記録は保持されます。</p>`;
 }
 function renderCoach(){
  const logs=P.logsFor(state.logs,dateKey());
  dash.innerHTML=bodyCard(logs)+brainCard();healthCard(logs);brainPage();clock();
 }
 function calendarStudy(){
  document.querySelectorAll('#calendar [data-day]').forEach(btn=>{const l=study.filter(x=>x.date===btn.dataset.day);if(l.length){btn.querySelector('.day-marks')?.insertAdjacentHTML('beforeend','<i class="bc-icon icon-brain" aria-label="語学学習あり"></i>');btn.setAttribute('aria-label',btn.getAttribute('aria-label')+' 語学学習あり');}});
  const detail=document.getElementById('dayDetail');if(!detail)return;const a=study.filter(l=>l.date===selected);
  detail.insertAdjacentHTML('beforeend',`<div class="bb-calendar-detail"><b>語学学習</b><p>${a.length?a.map(l=>`${safe(sourceLabel(l.source))} · ${safe(l.language)} ${l.imported?importedText(l)+' '+(l.knownCount?mins(l.seconds)+'分':'時間未計測'):mins(l.seconds)+'分'}`).join(' / '):'学習記録なし'}</p><button class="ghost" data-bb="calendar" ${selected>dateKey()?'disabled':''}>＋ 学習</button></div>`);
 }
 document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.bodyRange){bodyRange=d.bodyRange;region=null;renderCoach();return;}
  if(d.region){region=d.region;renderCoach();dash.querySelector('[data-region="'+region+'"]')?.focus({preventScroll:true});return;}
  if(d.bbDelete){confirmModal('学習記録の削除','この学習記録を削除しますか？',()=>{if(saveStudy(study.filter(l=>l.id!==d.bbDelete)))render()});return;}
  if(!d.bb)return;
  if(d.bb==='copeak-sync')startCopeakSync();
  if(d.bb==='copeak-file')fileImport();
  if(d.bb==='manual')studyForm(d.source||'native');
  if(d.bb==='calendar')studyForm('native',selected);
  if(d.bb==='timer'&&!timer)studyForm(d.source||'native',dateKey(),true);
  if(d.bb==='pause'&&timer){if(timer.started){timer.seconds=elapsed();timer.started=0;}else timer.started=Date.now();saveTimer();renderCoach();}
  if(d.bb==='finish'&&timer){const s=elapsed();if(s<1){toast('1秒以上計測してから終了してください');return;}const old=timer;timer=null;saveTimer();if(!record({...old,seconds:s})){timer=old;saveTimer();}}
 });
 window.addEventListener('storage',e=>{if(e.key===KEY){try{study=JSON.parse(e.newValue||'[]');render();}catch{}}});
 globalThis.renderCoach=renderCoach;globalThis.renderStudyCalendar=calendarStudy;renderCoach();calendarStudy();setInterval(clock,1000);
})();
