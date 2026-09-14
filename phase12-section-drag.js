(function(){
'use strict';

let drag=null;
let indicator=null;

function $(q,root=document){return root.querySelector(q)}
function $$(q,root=document){return [...root.querySelectorAll(q)]}
function boardOpen(){const v=$('#boardView');return !!v&&!v.classList.contains('hidden')}
function modalOpen(){const b=$('#backdrop');return !!b&&!b.classList.contains('hidden')}
function toast(text){const el=$('#toast');if(!el)return;el.textContent=text;el.classList.remove('hidden');clearTimeout(el._sectionDragTimer);el._sectionDragTimer=setTimeout(()=>el.classList.add('hidden'),1800)}
function syncText(){return ($('#syncState')?.textContent||'').trim()}

function ensureStyle(){
  if($('#solareSectionDragStyle'))return;
  const st=document.createElement('style');
  st.id='solareSectionDragStyle';
  st.textContent=`
    #board .row .dots{cursor:grab!important;touch-action:none!important;user-select:none!important}
    #board .row.solareSectionDragSource{opacity:.45!important}
    .solareSectionDropLine{position:fixed;z-index:95;height:3px;background:#0067ff;border-radius:99px;pointer-events:none;box-shadow:0 0 0 1px rgba(255,255,255,.85),0 2px 8px rgba(0,103,255,.25);display:none}
    body.solareSectionDragging,body.solareSectionDragging *{cursor:grabbing!important;user-select:none!important}
  `;
  document.head.appendChild(st);
}
function ensureIndicator(){
  ensureStyle();
  if(indicator)return indicator;
  indicator=document.createElement('div');
  indicator.className='solareSectionDropLine';
  document.body.appendChild(indicator);
  return indicator;
}
function prepareHandles(root=document){
  $$('#board .row .dots',root).forEach(h=>{
    h.draggable=false;
    h.setAttribute('draggable','false');
    h.title='Arrastra para cambiar la posición';
  });
}
function rowsFor(row){const c=row?.closest('.rows');return c?$$(':scope > .row',c):[]}
function ids(rows){return rows.map(r=>r.dataset.sid||'').join('|')}
function rowBySid(sid){return document.querySelector(`#board .row[data-sid="${CSS.escape(sid)}"]`)}

function insertionIndex(rows,y){
  for(let i=0;i<rows.length;i++){
    const r=rows[i].getBoundingClientRect();
    if(y<r.top+r.height/2)return i;
  }
  return rows.length;
}
function showIndicator(rows,insertIndex){
  const line=ensureIndicator();
  if(!rows.length){line.style.display='none';return}
  const container=rows[0].closest('.rows')?.getBoundingClientRect();
  if(!container){line.style.display='none';return}
  let y;
  if(insertIndex>=rows.length)y=rows[rows.length-1].getBoundingClientRect().bottom;
  else y=rows[insertIndex].getBoundingClientRect().top;
  line.style.left=`${Math.round(container.left+6)}px`;
  line.style.top=`${Math.round(y-1)}px`;
  line.style.width=`${Math.round(Math.max(20,container.width-12))}px`;
  line.style.display='block';
}
function clearVisual(state=drag){
  if(state?.sourceRow?.isConnected)state.sourceRow.classList.remove('solareSectionDragSource');
  document.body.classList.remove('solareSectionDragging');
  if(indicator)indicator.style.display='none';
}
function wait(ms){return new Promise(r=>setTimeout(r,ms))}
async function waitFor(predicate,timeout=2400){
  const start=Date.now();
  while(Date.now()-start<timeout){if(predicate())return true;await wait(35)}
  return false;
}

async function moveOneStep(sid,dir){
  const row=rowBySid(sid);if(!row)return false;
  const beforeRows=rowsFor(row),before=ids(beforeRows);
  const btn=$(dir<0?'.reorder .up':'.reorder .down',row);
  if(!btn||btn.disabled)return false;
  btn.click();
  const changed=await waitFor(()=>{
    const current=rowBySid(sid);return current&&ids(rowsFor(current))!==before;
  },1200);
  if(!changed)return false;
  await waitFor(()=>syncText()==='Guardado'||syncText()==='Error al guardar',2600);
  return syncText()!=='Error al guardar';
}
async function commitMove(sid,startIndex,targetIndex){
  const delta=targetIndex-startIndex;
  if(!delta)return;
  const dir=delta<0?-1:1,count=Math.abs(delta);
  toast('Reordenando sección…');
  let moved=0;
  for(let i=0;i<count;i++){
    const ok=await moveOneStep(sid,dir);
    if(!ok)break;
    moved++;
  }
  if(moved===count)toast('Posición guardada');
  else toast('No se pudo completar todo el movimiento');
}

function onPointerDown(e){
  if(!boardOpen()||modalOpen()||e.button!==0)return;
  const handle=e.target.closest?.('#board .row .dots');
  if(!handle)return;
  const row=handle.closest('.row'),rows=rowsFor(row);
  if(!row||rows.length<2)return;
  const startIndex=rows.indexOf(row);if(startIndex<0)return;
  drag={
    sid:row.dataset.sid,
    sourceRow:row,
    container:row.closest('.rows'),
    startIndex,
    insertIndex:startIndex,
    targetIndex:startIndex,
    pointerId:e.pointerId,
    moved:false,
    startY:e.clientY
  };
  row.classList.add('solareSectionDragSource');
  document.body.classList.add('solareSectionDragging');
  handle.setPointerCapture?.(e.pointerId);
  showIndicator(rows,startIndex);
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
}
function onPointerMove(e){
  if(!drag||e.pointerId!==drag.pointerId)return;
  const source=rowBySid(drag.sid)||drag.sourceRow;
  const rows=rowsFor(source);
  if(!rows.length)return;
  if(Math.abs(e.clientY-drag.startY)>3)drag.moved=true;
  const insert=insertionIndex(rows,e.clientY);
  let target=insert;
  if(insert>drag.startIndex)target=insert-1;
  target=Math.max(0,Math.min(rows.length-1,target));
  drag.insertIndex=insert;drag.targetIndex=target;
  showIndicator(rows,insert);
  e.preventDefault();e.stopPropagation();
}
async function onPointerUp(e){
  if(!drag||e.pointerId!==drag.pointerId)return;
  const state=drag;drag=null;
  clearVisual(state);
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  if(!state.moved||state.targetIndex===state.startIndex)return;
  await commitMove(state.sid,state.startIndex,state.targetIndex);
}
function cancelDrag(){if(!drag)return;const state=drag;drag=null;clearVisual(state)}

function bind(){
  ensureIndicator();prepareHandles();
  document.addEventListener('pointerdown',onPointerDown,true);
  window.addEventListener('pointermove',onPointerMove,true);
  window.addEventListener('pointerup',onPointerUp,true);
  window.addEventListener('pointercancel',cancelDrag,true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')cancelDrag()},true);
  const board=$('#board');
  if(board)new MutationObserver(()=>prepareHandles()).observe(board,{childList:true,subtree:true});
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
