(function(){
'use strict';

const selected=new Set();
let drag=null;
let marquee=null;
let groupBox=null;
let badge=null;
let raf=0;

function $(q){return document.querySelector(q)}
function boardOpen(){const v=$('#boardView');return !!v&&!v.classList.contains('hidden')}
function modalOpen(){const b=$('#backdrop');return !!b&&!b.classList.contains('hidden')}
function selectTool(){return !!document.querySelector('.tool[data-tool="select"].active')}
function typingTarget(t){return ['INPUT','TEXTAREA','SELECT'].includes(t?.tagName)||t?.isContentEditable}
function toast(text){const el=$('#toast');if(!el)return;el.textContent=text;el.classList.remove('hidden');clearTimeout(el._multiTimer);el._multiTimer=setTimeout(()=>el.classList.add('hidden'),1800)}

function keyFor(el){
  if(el.classList.contains('window'))return `w:${el.dataset.id||''}`;
  if(el.classList.contains('note-card'))return `n:${el.dataset.nid||''}`;
  return '';
}
function allItems(){return [...document.querySelectorAll('#board .window,#board .note-card')].filter(el=>keyFor(el))}
function itemForKey(key){
  const [type,id]=key.split(':');
  if(!id)return null;
  if(type==='w')return document.querySelector(`#board .window[data-id="${CSS.escape(id)}"]`);
  if(type==='n')return document.querySelector(`#board .note-card[data-nid="${CSS.escape(id)}"]`);
  return null;
}

function ensureStyle(){
  if($('#solareMultiSelectStyle'))return;
  const st=document.createElement('style');
  st.id='solareMultiSelectStyle';
  st.textContent=`
    .solareMultiSelected{outline:2px solid #8b5cf6!important;outline-offset:5px!important}
    .solareMarquee{position:fixed;z-index:70;border:1.5px solid #8b5cf6;background:rgba(139,92,246,.09);pointer-events:none;display:none}
    .solareGroupSelection{position:fixed;z-index:69;border:1.5px solid #8b5cf6;pointer-events:none;display:none;box-shadow:0 0 0 1px rgba(139,92,246,.10)}
    .solareGroupBadge{position:fixed;z-index:71;background:#6d28d9;color:#fff;border-radius:4px;padding:4px 7px;font:700 10px/1.2 Inter,system-ui,sans-serif;pointer-events:none;display:none;box-shadow:0 4px 12px rgba(76,29,149,.18)}
  `;
  document.head.appendChild(st);
}
function ensureOverlays(){
  ensureStyle();
  if(!marquee){marquee=document.createElement('div');marquee.className='solareMarquee';document.body.appendChild(marquee)}
  if(!groupBox){groupBox=document.createElement('div');groupBox.className='solareGroupSelection';document.body.appendChild(groupBox)}
  if(!badge){badge=document.createElement('div');badge.className='solareGroupBadge';document.body.appendChild(badge)}
}

function syncClasses(){
  allItems().forEach(el=>el.classList.toggle('solareMultiSelected',selected.has(keyFor(el))));
  scheduleGroup();
}
function clearSelection(){selected.clear();syncClasses()}
function setOnly(key){selected.clear();if(key)selected.add(key);syncClasses()}
function toggle(key){if(!key)return;if(selected.has(key))selected.delete(key);else selected.add(key);syncClasses()}
function addKeys(keys){keys.forEach(k=>k&&selected.add(k));syncClasses()}
function selectAll(){selected.clear();allItems().forEach(el=>selected.add(keyFor(el)));syncClasses();toast(`${selected.size} elementos seleccionados`)}

function unionRect(){
  const els=[...selected].map(itemForKey).filter(Boolean);
  if(!els.length)return null;
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
  els.forEach(el=>{const x=el.getBoundingClientRect();if(!x.width&&!x.height)return;l=Math.min(l,x.left);t=Math.min(t,x.top);r=Math.max(r,x.right);b=Math.max(b,x.bottom)});
  if(!isFinite(l))return null;
  return{left:l,top:t,right:r,bottom:b,width:r-l,height:b-t};
}
function renderGroup(){
  raf=0;ensureOverlays();
  if(!boardOpen()||modalOpen()||!selected.size){groupBox.style.display='none';badge.style.display='none';return}
  const r=unionRect();if(!r){groupBox.style.display='none';badge.style.display='none';return}
  const pad=9;
  groupBox.style.left=`${Math.round(r.left-pad)}px`;
  groupBox.style.top=`${Math.round(r.top-pad)}px`;
  groupBox.style.width=`${Math.round(r.width+pad*2)}px`;
  groupBox.style.height=`${Math.round(r.height+pad*2)}px`;
  groupBox.style.display='block';
  badge.textContent=`${selected.size} seleccionado${selected.size===1?'':'s'}`;
  badge.style.left=`${Math.round(r.left-pad)}px`;
  badge.style.top=`${Math.round(Math.max(62,r.top-pad-25))}px`;
  badge.style.display='block';
}
function scheduleGroup(){if(raf)return;raf=requestAnimationFrame(renderGroup)}

function rectFromPoints(a,b){return{left:Math.min(a.x,b.x),top:Math.min(a.y,b.y),right:Math.max(a.x,b.x),bottom:Math.max(a.y,b.y)}}
function intersects(a,b){return a.left<=b.right&&a.right>=b.left&&a.top<=b.bottom&&a.bottom>=b.top}
function drawMarquee(a,b){
  ensureOverlays();const r=rectFromPoints(a,b);
  marquee.style.left=`${r.left}px`;marquee.style.top=`${r.top}px`;marquee.style.width=`${r.right-r.left}px`;marquee.style.height=`${r.bottom-r.top}px`;marquee.style.display='block';
}
function hitKeys(a,b){
  const r=rectFromPoints(a,b);const hits=[];
  allItems().forEach(el=>{const er=el.getBoundingClientRect();if(intersects(r,er))hits.push(keyFor(el))});
  return hits;
}
function isCanvasStart(e){
  const work=$('#work');if(!work||!work.contains(e.target))return false;
  if(e.target.closest?.('.window,.note-card,.tools,.zoom,.linkHint,.solareConnectionHit,.connection-path,.solareConnectionDeleteBtn,.themePopover'))return false;
  return true;
}

function bind(){
  ensureOverlays();

  document.addEventListener('pointerdown',e=>{
    if(!boardOpen()||modalOpen()||!selectTool()||e.button!==0)return;
    if(e.target.closest?.('.solareConnectionHit,.connection-path,.solareConnectionDeleteBtn'))return;
    const additive=e.shiftKey||e.ctrlKey||e.metaKey;
    const win=e.target.closest?.('#board .window');
    const note=e.target.closest?.('#board .note-card');
    const item=win||note;

    if(item){
      const key=keyFor(item);if(!key)return;
      if(additive){
        e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
        toggle(key);return;
      }
      const titleLike=e.target.closest?.('.titlebar,.mhead,.note-card');
      if(titleLike&&!selected.has(key))setOnly(key);
      return;
    }

    if(!isCanvasStart(e))return;
    const start={x:e.clientX,y:e.clientY};
    drag={start,current:start,base:new Set(additive?selected:[]),moved:false,additive};
    if(!additive)clearSelection();
    e.preventDefault();
  },true);

  window.addEventListener('pointermove',e=>{
    if(drag){
      drag.current={x:e.clientX,y:e.clientY};
      if(Math.hypot(drag.current.x-drag.start.x,drag.current.y-drag.start.y)>3)drag.moved=true;
      if(drag.moved){
        drawMarquee(drag.start,drag.current);
        const hits=hitKeys(drag.start,drag.current);
        selected.clear();drag.base.forEach(k=>selected.add(k));hits.forEach(k=>selected.add(k));syncClasses();
      }
      return;
    }
    if(selected.size)scheduleGroup();
  },true);

  window.addEventListener('pointerup',()=>{
    if(!drag)return;
    const moved=drag.moved;drag=null;
    if(marquee)marquee.style.display='none';
    if(moved)toast(`${selected.size} elemento${selected.size===1?'':'s'} seleccionado${selected.size===1?'':'s'}`);
    scheduleGroup();
  },true);

  document.addEventListener('keydown',e=>{
    if(!boardOpen()||modalOpen()||typingTarget(e.target))return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'){
      e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();selectAll();return;
    }
    if(e.key==='Escape'&&selected.size){clearSelection();return}
  },true);

  document.addEventListener('pointerdown',e=>{
    if(!boardOpen()||!selectTool())return;
    if(e.target.closest?.('#work .window,#work .note-card,.solareMarquee,.solareGroupSelection,.solareGroupBadge'))return;
    if(e.target.closest?.('.tools,.zoom,.boardTop,.menu,.themePopover,.solareConnectionHit,.connection-path,.solareConnectionDeleteBtn'))return;
    if(!drag&&$('#work')?.contains(e.target)&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey)clearSelection();
  });

  new MutationObserver(()=>{syncClasses();scheduleGroup()}).observe($('#board'),{childList:true,subtree:true});
  window.addEventListener('resize',scheduleGroup);
  document.addEventListener('wheel',scheduleGroup,{passive:true});
  document.addEventListener('pointerup',scheduleGroup,true);
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
