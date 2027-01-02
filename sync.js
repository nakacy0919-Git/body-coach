'use strict';
/* BODY COACH cross-device sync.
   Data is encrypted in the browser (AES-GCM, key from the user's passphrase
   via PBKDF2) before upload, so the Cloudflare Worker/KV only ever stores
   ciphertext. The KV key is a SHA-256 hash derived from the passphrase;
   there is no listing endpoint. localStorage remains the offline cache. */
(function(){
const CFG_KEY='body-coach.sync.v1', META_KEY='body-coach.sync.meta.v1';
let cfg={endpoint:'',passphrase:''};
try{cfg={...cfg,...JSON.parse(localStorage.getItem(CFG_KEY)||'{}')}}catch{}
let meta={tombstones:{logs:{},weights:{}},lastSync:0,prevLogIds:[],prevWeightDates:[]};
try{meta={...meta,...JSON.parse(localStorage.getItem(META_KEY)||'{}')}}catch{}
let timer=null,busy=false,pending=false;
const saveCfg=()=>{try{localStorage.setItem(CFG_KEY,JSON.stringify(cfg))}catch{}};
const saveMeta=()=>{try{localStorage.setItem(META_KEY,JSON.stringify(meta))}catch{}};
const configured=()=>!!(cfg.endpoint&&cfg.passphrase);
function setStatus(text){const el=document.getElementById('syncStatus');if(el)el.textContent=text;}
function statusText(){
 if(!configured())return '同期オフ';
 if(busy)return '同期中…';
 if(meta.lastSync)return '同期済み '+new Intl.DateTimeFormat('ja-JP',{hour:'2-digit',minute:'2-digit'}).format(new Date(meta.lastSync));
 return '同期オン';
}
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function derive(passphrase){
 const material=await crypto.subtle.importKey('raw',enc.encode(passphrase),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode('body-coach-sync-v1'),iterations:120000,hash:'SHA-256'},material,256);
 const lookup=await crypto.subtle.digest('SHA-256',new Uint8Array([...new Uint8Array(bits),...enc.encode(':lookup')]));
 const id=[...new Uint8Array(lookup)].map(b=>b.toString(16).padStart(2,'0')).join('');
 const key=await crypto.subtle.importKey('raw',bits,'AES-GCM',false,['encrypt','decrypt']);
 return {id,key};
}
async function encryptPayload(key,payload){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(payload)));
 return {iv:b64(iv),data:b64(ct)};
}
async function decryptPayload(key,blob){
 const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(blob.iv)},key,unb64(blob.data));
 return JSON.parse(dec.decode(pt));
}
/* Track deletions so a record deleted on one device is not resurrected
   by the other device's copy. */
function noteDeletions(){
 const now=Date.now();
 const logIds=new Set((state.logs||[]).map(l=>l.id));
 for(const id of meta.prevLogIds||[])if(!logIds.has(id))meta.tombstones.logs[id]=now;
 const wDates=new Set((state.weights||[]).map(w=>w.date));
 for(const d of meta.prevWeightDates||[])if(!wDates.has(d))meta.tombstones.weights[d]=now;
 meta.prevLogIds=[...logIds];meta.prevWeightDates=[...wDates];saveMeta();
}
function localPayload(){
 noteDeletions();
 return {version:1,updatedAt:state.updatedAt||Date.now(),state,tombstones:meta.tombstones};
}
function mergePayloads(local,remote){
 if(!remote||!remote.state)return local;
 const tomb={logs:{...(remote.tombstones?.logs||{}),...(local.tombstones?.logs||{})},
             weights:{...(remote.tombstones?.weights||{}),...(local.tombstones?.weights||{})}};
 for(const k of Object.keys(tomb.logs))tomb.logs[k]=Math.max(local.tombstones?.logs?.[k]||0,remote.tombstones?.logs?.[k]||0);
 for(const k of Object.keys(tomb.weights))tomb.weights[k]=Math.max(local.tombstones?.weights?.[k]||0,remote.tombstones?.weights?.[k]||0);
 const newer=(a,b)=>((b.updatedAt||b.created||0)>(a.updatedAt||a.created||0)?b:a);
 const logMap=new Map();
 for(const l of [...(remote.state.logs||[]),...(local.state.logs||[])]){
  if(!l||!l.id)continue;
  logMap.set(l.id,logMap.has(l.id)?newer(logMap.get(l.id),l):l);
 }
 const logs=[...logMap.values()].filter(l=>(tomb.logs[l.id]||0)<=(l.updatedAt||l.created||0));
 const wMap=new Map();
 for(const w of [...(remote.state.weights||[]),...(local.state.weights||[])]){
  if(!w||!w.date)continue;
  const cur=wMap.get(w.date);
  wMap.set(w.date,cur?newer({...cur,updatedAt:cur.updatedAt||remote.updatedAt||0},{...w,updatedAt:w.updatedAt||local.updatedAt||0}):w);
 }
 const weights=[...wMap.values()].filter(w=>(tomb.weights[w.date]||0)<=(w.updatedAt||0)||!(w.date in tomb.weights));
 const customMap=new Map();
 for(const c of [...(remote.state.custom||[]),...(local.state.custom||[])])if(c&&c.id)customMap.set(c.id,c);
 const base=(remote.updatedAt||0)>(local.updatedAt||0)?remote.state:local.state;
 const habits=globalThis.BodyHabitCore?.merge(local.state.habits,remote.state.habits);
 const mergedState={...base,logs,weights,custom:[...customMap.values()],...(habits?{habits}:{})};
 return {version:1,updatedAt:Math.max(local.updatedAt||0,remote.updatedAt||0,Date.now()),state:mergedState,tombstones:tomb};
}
async function syncNow(manual){
 if(!configured()){setStatus(statusText());if(manual)openSyncSettings();return;}
 if(busy){pending=true;return;}
 busy=true;setStatus(statusText());
 try{
  const {id,key}=await derive(cfg.passphrase);
  const url=cfg.endpoint.replace(/\/+$/,'')+'/sync/'+id;
  let remote=null;
  const got=await fetch(url,{method:'GET'});
  if(got.ok){const blob=await got.json();if(blob&&blob.data)remote=await decryptPayload(key,blob);}
  else if(got.status!==404)throw new Error('GET '+got.status);
  const merged=mergePayloads(localPayload(),remote);
  const blob=await encryptPayload(key,merged);
  const put=await fetch(url,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(blob)});
  if(!put.ok)throw new Error('PUT '+put.status);
  state={...initial,...merged.state};
  meta.tombstones=merged.tombstones;meta.lastSync=Date.now();
  meta.prevLogIds=(state.logs||[]).map(l=>l.id);meta.prevWeightDates=(state.weights||[]).map(w=>w.date);
  saveMeta();
  try{localStorage.setItem(KEY,JSON.stringify(state))}catch{}
  render();
  if(manual)toast('同期しました');
 }catch(e){
  console.warn('sync failed',e);
  if(manual)toast('同期できませんでした。URLと合言葉、通信を確認してください');
 }finally{
  busy=false;setStatus(statusText());
  if(pending){pending=false;schedule(500);}
 }
}
function schedule(delay=2500){
 if(!configured())return;
 clearTimeout(timer);timer=setTimeout(()=>syncNow(false),delay);
}
function openSyncSettings(){
 const fields=
  field('同期サーバーURL（Cloudflare Worker）',`<input name="endpoint" type="url" placeholder="https://body-coach-sync.○○.workers.dev" value="${h(cfg.endpoint)}">`)+
  field('合言葉（PCとiPhoneで同じもの）',`<input name="passphrase" type="password" autocomplete="off" placeholder="長めの合言葉" value="${h(cfg.passphrase)}">`)+
  `<p class="modal-note">記録は合言葉で暗号化されてから送信されます。サーバーには暗号化されたデータだけが保存されます。合言葉を忘れると同期データは復元できません（端末内の記録は残ります）。両方を空にして保存すると同期オフになります。</p>`+
  `<p class="modal-note">状態：${h(statusText())}</p>`;
 openModal('端末間同期',fields,f=>{
  cfg.endpoint=String(f.get('endpoint')||'').trim();
  cfg.passphrase=String(f.get('passphrase')||'');
  saveCfg();setStatus(statusText());
  if(configured())syncNow(true);else toast('同期をオフにしました');
  return true;
 });
}
document.getElementById('syncBtn')?.addEventListener('click',()=>{
 if(configured())syncNow(true);else openSyncSettings();
});
document.getElementById('syncBtn')?.addEventListener('contextmenu',e=>{e.preventDefault();openSyncSettings();});
window.addEventListener('focus',()=>schedule(800));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule(800);});
setStatus(statusText());
// GitHub records.json is the default sharing path; keep the Cloudflare sync
// UI out of the way unless it has been configured on this device.
if(!configured()){const b=document.getElementById('syncBtn');if(b)b.style.display='none';const st=document.getElementById('syncStatus');if(st)st.style.display='none';}
globalThis.__bcSync={schedule,syncNow,openSyncSettings};
if(configured())schedule(1200);
})();

