'use strict';
/* Body and brain statistics. Region assignment is qualitative, not a measurement of muscle growth. */
(function(root){
 const regions={chest:'胸',back:'背中',shoulders:'肩',arms:'腕',core:'体幹',glutes:'臀部',legs:'脚'};
 const rules=[
  [/バーピー/i,'legs',['chest','arms','core','glutes']],
  [/腕立て|push.?up|チェストプレス|ベンチプレス/i,'chest',['arms','shoulders','core']],
  [/懸垂|チンニング|pull.?up|ローイング|ラットプル/i,'back',['arms','shoulders','core']],
  [/スクワット|ランジ|レッグプレス|squat|lunge|カーフレイズ/i,'legs',['glutes','core']],
  [/ヒップヒンジ|デッドリフト|ヒップリフト|ブリッジ|hip hinge|glute bridge/i,'glutes',['legs','core','back']],
  [/マウンテンクライマー|体幹トレーニング|腹筋|プランク|クランチ|レッグレイズ|シットアップ|plank|crunch|sit.?up/i,'core',[]],
  [/ショルダープレス|サイドレイズ|肩トレ|shoulder press/i,'shoulders',['arms']],
  [/アームカール|ダンベルカール|トライセプス|ディップス|biceps curl/i,'arms',['shoulders']],
  [/背筋|バックエクステンション|back extension/i,'back',['glutes','core']]
 ];
 const cardioPattern=/その場足踏み|サイドステップ|有酸素|HIIT|タバタ|ジャンピングジャック|バーピー|マウンテンクライマー|ウォーキング|散歩|ランニング|ジョギング|walking|running|jogging|march|cardio/i;
 const isCardio=(name,type)=>! /準備|休憩|整理運動|回復|ストレッチ/.test(type||'') && (type==='有酸素'||cardioPattern.test(normalize(name)));
 const positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>0?v:0;
 const normalize=s=>String(s||'').normalize('NFKC');
 function classify(name){const t=normalize(name);if(/ストレッチ|準備|休憩|クールダウン|ウォームアップ/i.test(t))return null;const rule=rules.find(([r])=>r.test(t));return rule?{primary:rule[1],secondary:rule[2]}:null;}
 function bodyStats(logs,progress){
  const result=Object.fromEntries(Object.keys(regions).map(key=>[key,{reps:0,seconds:0,exercises:new Map(),support:new Set(),supportScore:0,activitySeconds:0,activityNotes:new Set(),confirmed:new Set(),days:new Set()}]));
  const strengthDays=new Set();let unknown=0,cardioSeconds=0,cardioDays=new Set();
  for(const l of logs){
   if(l.kind!=='workout')continue;
   const entries=Array.isArray(l.segments)&&l.segments.length?l.segments.map(s=>({name:s.name,type:s.type,reps:0,seconds:positive(s.seconds)})):[{...progress.exercise(l),type:l.outdoorMode?'有酸素':'',seconds:positive(l.seconds)}];
   if(l.seconds>0&&Array.isArray(l.videoRegions))for(const r of l.videoRegions)if(result[r])result[r].confirmed.add(l.name);
   for(const e of entries){
    if(!positive(e.reps)&&!positive(e.seconds))continue;
    if(isCardio(e.name,e.type)&&positive(e.seconds)){cardioSeconds+=e.seconds;cardioDays.add(l.date);
      if(/足踏み|サイドステップ|ジャンピングジャック|ウォーキング|ランニング|散歩|ジョギング|walking|running|jogging/i.test(e.name)){result.legs.activitySeconds+=e.seconds;result.legs.activityNotes.add(e.name);}
    }
    const c=classify(e.name);
    if(!c){if(positive(e.reps))unknown+=e.reps;continue;}
    strengthDays.add(l.date);
    const r=result[c.primary];r.reps+=positive(e.reps);r.seconds+=positive(e.seconds);r.days.add(l.date);
    const prev=r.exercises.get(e.name)||{name:e.name,reps:0,seconds:0};prev.reps+=positive(e.reps);prev.seconds+=positive(e.seconds);r.exercises.set(e.name,prev);
    for(const s of c.secondary){result[s].support.add(e.name);result[s].supportScore+=volumeScore(e.reps,e.seconds)*.35;}
   }
  }
  return {regions:result,strengthDays:strengthDays.size,unknown,cardioSeconds,cardioDays:cardioDays.size};
 }
 // Pure display scale. This does not estimate physiological load, exertion,
 // calories, heart rate, muscle growth or fatigue.
 function volumeScore(reps,seconds){return positive(reps)/20+positive(seconds)/60;}
 function volumeShade(score){return score<=0?0:Math.min(.86,.25+.16*Math.log2(1+score));}
 function weightTrend(weights,today,progress){
  const recent=progress.step(today,-6),older=progress.step(today,-13);
  const map=new Map(weights.filter(w=>progress.validDate(w.date)&&w.date<=today&&w.date>=older&&positive(w.kg)).map(w=>[w.date,w.kg]));
  const a=[],b=[];for(const [d,kg] of map)(d>=recent?a:b).push(kg);
  const avg=arr=>arr.length?arr.reduce((s,v)=>s+v,0)/arr.length:null;
  return {current:avg(a),previous:avg(b),currentDays:a.length,previousDays:b.length,change:a.length>=3&&b.length>=3?avg(a)-avg(b):null};
 }
 function studyStats(logs){
  const sources={},languages={};let seconds=0,sessions=0;const days=new Set();
  for(const l of logs){const sec=positive(l.seconds),count=positive(l.count)||(sec?1:0);if(!count)continue;seconds+=sec;sessions+=count;days.add(l.date);sources[l.source]=(sources[l.source]||0)+sec;languages[l.language]=(languages[l.language]||0)+sec;}
  return {seconds,sessions,days:days.size,sources,languages};
 }
 const api={regions,classify,isCardio,bodyStats,volumeScore,volumeShade,weightTrend,studyStats};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.BodyBrainCore=api;
})(globalThis);
