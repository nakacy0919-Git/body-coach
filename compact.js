'use strict';
(function(){
 const root=document.getElementById('homePage'),progress=document.getElementById('progressDashboard');
 if(!root||!progress)return;
 let progressView='trend',pending=false,layoutReady=false;
 const $id=id=>document.getElementById(id);
 const pageState=new Map(),pagers=new Map();
 const config=[
  ['dailyList','.daily-item,.activity-card'],['exerciseList','.exercise'],['library','.library-card'],
  ['history','.history-row'],['weightHistory','.history-row'],['outdoorHistory','.activity-card'],
  
  ['studyRows','.bb-study-row'],['exerciseBreakdown','.pg-exercise'],['languageRows','.bb-lang-row']
 ];
 function markTabs(container,attr,value){container?.querySelectorAll('button['+attr+']').forEach(b=>b.setAttribute('aria-pressed',b.getAttribute(attr)===value?'true':'false'));}
 function homeView(value){if(!['body','brain','progress','health','journal'].includes(value))return;root.dataset.homeView=value;markTabs(root.querySelector('.home-tabs'),'data-home-view',value);schedule();}
 function sectionView(id,value){const el=$id(id);if(!el)return;el.dataset.sectionView=value;markTabs(el.querySelector('.section-tabs'),'data-view',value);schedule();}
 function setupProgress(){
  if(!progress.querySelector('.progress-panes')){
   const tabs=document.createElement('nav');tabs.className='compact-tabs progress-panes';tabs.setAttribute('aria-label','運動グラフの表示');tabs.innerHTML='<button data-progress-pane="trend">推移グラフ</button><button data-progress-pane="heat">活動日</button><button data-progress-pane="breakdown">種目別</button>';
   progress.querySelector('.pg-grid')?.before(tabs);
  }
  progress.dataset.pane=progressView;markTabs(progress.querySelector('.progress-panes'),'data-progress-pane',progressView);
  // Keep long histories in a paged list instead of expanding down the page.
  const breakCard=progress.querySelector('.pg-breakdown');if(breakCard&&!$id('exerciseBreakdown')){
   const row=document.createElement('div');row.id='exerciseBreakdown';row.className='fit-list';[...breakCard.querySelectorAll('.pg-exercise')].forEach(e=>row.append(e));if(row.children.length)breakCard.append(row);
  }
 }
 function setupBrain(){
  const log=document.querySelector('#brainContent .bb-study-log');if(log&&!$id('studyRows')){
   const row=document.createElement('div');row.id='studyRows';row.className='fit-list';[...log.querySelectorAll('.bb-study-row')].forEach(e=>row.append(e));if(row.children.length)log.append(row);
  }
  const lang=document.querySelector('#brainContent .bb-learn-grid>section:nth-child(2)');if(lang&&!$id('languageRows')){
   const row=document.createElement('div');row.id='languageRows';row.className='fit-list';[...lang.querySelectorAll('.bb-lang-row')].forEach(e=>row.append(e));if(row.children.length)lang.append(row);
  }
 }
 function setupCalendar(){
  const d=$id('dayDetail');if(!d||d.querySelector('#dayMore'))return;
  const btn=document.createElement('button');btn.id='dayMore';btn.type='button';btn.className='ghost compact-detail';btn.textContent='詳細';d.querySelector('.day-detail-actions')?.append(btn);
 }
 function setupPager(el){
  let pg=pagers.get(el.id);
  if(pg&&pg.parentNode!==el.parentNode)pg.remove();
  if(!pg||!pg.isConnected){
   pg=document.createElement('div');pg.className='compact-pager';pg.setAttribute('aria-label','記録のページ切替');pg.innerHTML='<button type="button" data-pager-dir="-1" aria-label="前のページ">前</button><span aria-live="polite"></span><button type="button" data-pager-dir="1" aria-label="次のページ">次</button>';pg.dataset.pagerFor=el.id;el.after(pg);pagers.set(el.id,pg);
  }
  return pg;
 }
 function fitList(el,selector,forced){
  if(!el)return;const previous=pagers.get(el.id);if(!el.getClientRects().length){if(previous)previous.hidden=true;return;}
  const cards=[...el.children].filter(x=>x.matches(selector)),old=pagers.get(el.id);
  if(!cards.length){if(old)old.hidden=true;return;}
  el.classList.add('fit-list');const pg=setupPager(el);pg.hidden=true;
  for(const card of cards)card.classList.remove('fit-hide');
  // Each list uses its flexible panel height. Find the number of whole
  // rows/cards that actually fit at the current viewport and text size.
  function countFit(){const bounds=el.getBoundingClientRect();return cards.filter(c=>c.getBoundingClientRect().bottom<=bounds.bottom+.5).length;}
  let fit=forced||countFit();
  if(fit<cards.length){pg.hidden=false;fit=forced||countFit();}
  fit=Math.max(1,Math.min(cards.length,fit));
  const pages=Math.ceil(cards.length/fit),index=Math.min(pages-1,Math.max(0,pageState.get(el.id)||0));pageState.set(el.id,index);
  cards.forEach((card,i)=>card.classList.toggle('fit-hide',i<index*fit||i>=(index+1)*fit));
  const label=pg.querySelector('span'),str=(index+1)+' / '+pages+'　('+cards.length+'件)';
  if(label.textContent!==str)label.textContent=str;
  pg.firstElementChild.disabled=index===0;pg.lastElementChild.disabled=index===pages-1;pg.hidden=pages<=1;
 }
 function fitAll(){pending=false;setupProgress();setupBrain();setupCalendar();for(const [id,selector,forced] of config)fitList($id(id),selector,forced);}
 function schedule(){if(pending)return;pending=true;requestAnimationFrame(fitAll);}
 document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(b){const d=b.dataset;
   if(d.homeView){homeView(d.homeView);return;}
   if(d.trainingView){if(d.trainingView!=='walkrun'){sectionView('trainingPage',d.trainingView);navigate('training');}return;}
   if(d.section&&d.view){if(d.section==='trainingPage'&&d.view==='walkrun'){navigate('outdoor');return;}sectionView(d.section,d.view);return;}
   if(d.progressPane){progressView=d.progressPane;schedule();return;}
   if(d.pagerDir){const id=b.closest('.compact-pager')?.dataset.pagerFor;if(!id)return;pageState.set(id,(pageState.get(id)||0)+Number(d.pagerDir));schedule();return;}
   if(b.id==='dayMore'){calendarDayDetails(selected);return;}
   if(b.id==='outdoorInfo'){const p=document.querySelector('.outdoor-privacy p');openModal('GPS計測について','<p class="modal-note">'+h(p?.textContent||'')+'</p>',()=>true,'閉じる');return;}
   if(b.matches('.bb-more')){sectionView('brainPage','progress');}
  }
  const summary=e.target.closest('.pg-chart-data summary');if(summary){e.preventDefault();const values=[...summary.parentElement.querySelectorAll('div>span')].map(x=>x.textContent);openModal('グラフの数値',values.map(t=>'<p class="modal-note">'+h(t)+'</p>').join(''),()=>true,'閉じる');}
 });
 // Mutation observers follow existing data renders (including imports, sync,
 // timer changes and filters), rather than changing the source records.
 const watch=['homePage','calendarPage','trainingPage','outdoorPage','brainPage','recordsPage'];
 const observer=new MutationObserver(m=>{if(m.some(r=>!r.target.closest?.('.compact-pager')&&!r.target.closest?.('.bb-clock')&&[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!(n.classList?.contains('compact-pager')))))schedule();});
 for(const id of watch){let el=$id(id);if(el)observer.observe(el,{childList:true,subtree:true,attributes:false});}
 window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);window.addEventListener('hashchange',schedule);
 new ResizeObserver(schedule).observe(document.querySelector('main'));
 globalThis.refreshCompact=schedule;schedule();
})();
