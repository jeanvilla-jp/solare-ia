(function(){
'use strict';
const DEFAULT_WIDTH=520;
const MIN_WIDTH=120;
const $=q=>document.querySelector(q);
let desc=null,box=null,badge=null,selected=null,drag=null,raf=0,currentSectionId=null,draftHtml=null,draftTitle=null,draftAssignee=null;
let draftGuardUntil=0,draftGuardTimer=null,draftGuardObserver=null,restoringDraft=false;
function ensure(){
  desc=$('#desc');
  if(!desc)return false;
  if(!box){
    box=document.createElement('div');box.className='solareImageResizeBox hidden';
    ['nw','n','ne','e','se','s','sw','w'].forEach(dir=>{const h=document.createElement('span');h.className='solareImageHandle';h.dataset.dir=dir;h.addEventListener('pointerdown',startResize);box.appendChild(h)});
    badge=document.createElement('span');badge.className='solareImageSizeBadge';box.appendChild(badge);document.body.appendChild(box);
  }
  return true;
}
function modalOpen(){return !$('#backdrop')?.classList.contains('hidden')}
function contentMax(){if(!desc)return DEFAULT_WIDTH;const cs=getComputedStyle(desc);const pad=(parseFloat(cs.paddingLeft)||0)+(parseFloat(cs.paddingRight)||0);return Math.max(MIN_WIDTH,desc.clientWidth-pad-4)}
function naturalLimit(img){return img.naturalWidth>0?img.naturalWidth:Infinity}
function clampWidth(v,img=selected){return Math.round(Math.max(MIN_WIDTH,Math.min(v,contentMax(),naturalLimit(img))))}
function ratio(img){const w=img.naturalWidth||img.getBoundingClientRect().width||1,h=img.naturalHeight||img.getBoundingClientRect().height||1;return w/Math.max(h,1)}
function updateDraft(){
  if(!desc||!modalOpen()||restoringDraft)return;
  draftHtml=desc.innerHTML;
  const title=$('#mtitle'),assignee=$('#assignee');
  if(title)draftTitle=title.value;
  if(assignee)draftAssignee=assignee.value;
}
function normalizeImage(img){
  if(!img||img.tagName!=='IMG')return false;
  img.draggable=false;img.style.maxWidth='100%';img.style.height='auto';
  let changed=false;const rect=img.getBoundingClientRect(),inline=parseFloat(img.style.width)||0,attr=parseFloat(img.getAttribute('width'))||0;
  if(!inline&&!attr){const target=clampWidth(DEFAULT_WIDTH,img);img.style.width=target+'px';changed=true}
  else if(rect.width>contentMax()+1){img.style.width=clampWidth(rect.width,img)+'px';changed=true}
  return changed;
}
function normalizeAll({save=false}={}){if(!ensure())return;let changed=false;desc.querySelectorAll('img').forEach(img=>{if(normalizeImage(img))changed=true});if(changed||save){updateDraft();if(save)saveDesc()}if(selected&&!selected.isConnected)deselect();scheduleBox()}
function select(img){if(!ensure()||!img||!desc.contains(img))return;selected=img;normalizeImage(img);updateDraft();box.classList.remove('hidden');updateBox()}
function deselect(){selected=null;drag=null;box?.classList.add('hidden')}
function updateBox(){if(!selected||!selected.isConnected||!modalOpen()){deselect();return}const r=selected.getBoundingClientRect();box.style.left=r.left+'px';box.style.top=r.top+'px';box.style.width=r.width+'px';box.style.height=r.height+'px';badge.textContent=`${Math.round(r.width)} × ${Math.round(r.height)} px`}
function scheduleBox(){cancelAnimationFrame(raf);raf=requestAnimationFrame(updateBox)}
function startResize(e){if(!selected)return;e.preventDefault();e.stopPropagation();const dir=e.currentTarget.dataset.dir,r=selected.getBoundingClientRect();drag={id:e.pointerId,dir,x:e.clientX,y:e.clientY,w:r.width,h:r.height,ratio:ratio(selected)};e.currentTarget.setPointerCapture?.(e.pointerId);window.addEventListener('pointermove',moveResize,true);window.addEventListener('pointerup',endResize,true);window.addEventListener('pointercancel',endResize,true)}
function moveResize(e){if(!drag||e.pointerId!==drag.id||!selected)return;e.preventDefault();const dx=e.clientX-drag.x,dy=e.clientY-drag.y;let next=drag.w,d=drag.dir;if(d==='e')next=drag.w+dx;else if(d==='w')next=drag.w-dx;else if(d==='s')next=drag.w+dy*drag.ratio;else if(d==='n')next=drag.w-dy*drag.ratio;else{const sx=d.includes('e')?dx:-dx,sy=d.includes('s')?dy:-dy,fromY=sy*drag.ratio;next=drag.w+(Math.abs(sx)>=Math.abs(fromY)?sx:fromY)}next=clampWidth(next);selected.style.width=next+'px';selected.style.height='auto';updateDraft();updateBox()}
function endResize(e){if(!drag||e.pointerId!==drag.id)return;window.removeEventListener('pointermove',moveResize,true);window.removeEventListener('pointerup',endResize,true);window.removeEventListener('pointercancel',endResize,true);drag=null;updateDraft();saveDesc();scheduleBox()}
function saveDesc(){if(!desc)return;desc.dispatchEvent(new Event('input',{bubbles:true}))}
function afterInsert(){setTimeout(()=>normalizeAll({save:true}),0);setTimeout(()=>normalizeAll({save:true}),100)}
function stopDraftGuard(){
  draftGuardUntil=0;clearTimeout(draftGuardTimer);draftGuardTimer=null;
  draftGuardObserver?.disconnect();draftGuardObserver=null;
}
function restoreDraftNow(){
  if(draftHtml===null||!desc||!modalOpen()||Date.now()>draftGuardUntil)return;
  let changed=false;restoringDraft=true;
  if(desc.innerHTML!==draftHtml){desc.innerHTML=draftHtml;changed=true}
  const title=$('#mtitle'),assignee=$('#assignee');
  if(title&&draftTitle!==null&&title.value!==draftTitle){title.value=draftTitle;changed=true}
  if(assignee&&draftAssignee!==null&&assignee.value!==draftAssignee){assignee.value=draftAssignee;changed=true}
  restoringDraft=false;
  if(changed){desc.querySelectorAll('img').forEach(normalizeImage);scheduleBox()}
}
function armDraftGuard(ms=5000){
  if(!ensure()||!modalOpen())return;
  updateDraft();
  draftGuardUntil=Math.max(draftGuardUntil,Date.now()+ms);
  if(!draftGuardObserver){
    draftGuardObserver=new MutationObserver(()=>{
      if(restoringDraft||Date.now()>draftGuardUntil||!modalOpen())return;
      if(draftHtml!==null&&desc.innerHTML!==draftHtml)queueMicrotask(restoreDraftNow);
    });
    draftGuardObserver.observe(desc,{childList:true,subtree:true,characterData:true});
  }
  clearTimeout(draftGuardTimer);
  const tick=()=>{
    if(!modalOpen()||Date.now()>draftGuardUntil){stopDraftGuard();return}
    restoreDraftNow();draftGuardTimer=setTimeout(tick,120);
  };
  draftGuardTimer=setTimeout(tick,0);
}
function restoreDraftAfterRefresh(){armDraftGuard(5000)}
function resetDraft(){stopDraftGuard();draftHtml=null;draftTitle=null;draftAssignee=null}
function beginSection(id){currentSectionId=id||null;resetDraft();deselect();setTimeout(()=>{normalizeAll({save:true});updateDraft()},90)}
function bind(){if(!ensure())return;
  desc.addEventListener('click',e=>{const img=e.target.closest?.('img');if(img&&desc.contains(img)){e.preventDefault();e.stopPropagation();select(img)}});
  desc.addEventListener('paste',afterInsert);
  desc.addEventListener('drop',afterInsert);
  desc.addEventListener('input',()=>{updateDraft();setTimeout(()=>normalizeAll({save:false}),0)});
  $('#mtitle')?.addEventListener('input',updateDraft);
  $('#assignee')?.addEventListener('input',updateDraft);
  document.addEventListener('pointerdown',e=>{if(!selected)return;if(e.target===selected||e.target.closest?.('.solareImageResizeBox'))return;if(!e.target.closest?.('#desc'))deselect()},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&selected)deselect()},true);
  document.addEventListener('click',e=>{
    const row=e.target.closest?.('.row[data-sid]');if(row)beginSection(row.dataset.sid);
    if(e.target.closest?.('.backlink-item')){resetDraft();currentSectionId=null;deselect();setTimeout(()=>normalizeAll({save:true}),120)}
    if(e.target.closest?.('#star,#watch,#colors .color')){armDraftGuard(5000)}
    if(e.target.closest?.('#modalClose')||e.target===$('#backdrop')){deselect();setTimeout(()=>{if(!modalOpen()){resetDraft();currentSectionId=null}},0)}
  },true);
  const backdrop=$('#backdrop');if(backdrop)new MutationObserver(()=>{if(backdrop.classList.contains('hidden')){deselect();resetDraft();currentSectionId=null}else setTimeout(()=>{normalizeAll({save:true});if(draftHtml===null)updateDraft()},80)}).observe(backdrop,{attributes:true,attributeFilter:['class']});
  const scroller=$('.modalMain');scroller?.addEventListener('scroll',scheduleBox,{passive:true});
  window.addEventListener('resize',()=>{normalizeAll({save:false});scheduleBox()},{passive:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
