(function(){
'use strict';

const SUPABASE_URL='https://oixqitkoxwoglqfugorb.supabase.co';
const SUPABASE_KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
const selected=new Set();
const rememberedPositions=new Map();
let drag=null;
let moveDrag=null;
let duplicating=false;
let marquee=null;
let groupBox=null;
let badge=null;
let raf=0;
let guides=[];
function clearGuides(){guides.forEach(g=>g.remove());guides=[]}
function guide(axis,value,from,to){const el=document.createElement('div');el.className='solareSmartGuide';Object.assign(el.style,axis==='x'?{left:value+'px',top:from+'px',height:Math.max(1,to-from)+'px',width:'1px'}:{top:value+'px',left:from+'px',width:Math.max(1,to-from)+'px',height:'1px'});document.body.appendChild(el);guides.push(el)}
function snappedDelta(state,dx,dy,bypass){clearGuides();if(bypass)return {dx,dy};const z=state.scale, moving=state.entries.map(x=>x.el.getBoundingClientRect());if(!moving.length)return {dx,dy};const previous=state.applied||{dx:0,dy:0};const predicted=moving.map(r=>({left:r.left+(dx-previous.dx)*z,right:r.right+(dx-previous.dx)*z,top:r.top+(dy-previous.dy)*z,bottom:r.bottom+(dy-previous.dy)*z}));const box={left:Math.min(...predicted.map(r=>r.left)),right:Math.max(...predicted.map(r=>r.right)),top:Math.min(...predicted.map(r=>r.top)),bottom:Math.max(...predicted.map(r=>r.bottom))};const refs=allItems().filter(el=>!state.entries.some(x=>x.el===el)).map(el=>el.getBoundingClientRect());for(const axis of ['x','y']){const lo=axis==='x'?'left':'top',hi=axis==='x'?'right':'bottom',crossLo=axis==='x'?'top':'left',crossHi=axis==='x'?'bottom':'right';const anchors=r=>[r[lo],(r[lo]+r[hi])/2,r[hi]];let best=null;for(const r of refs){for(const a of anchors(box))for(const b of anchors(r)){const d=b-a;if(Math.abs(d)<=6&&(!best||Math.abs(d)<Math.abs(best.d)))best={d,b,r}}}if(best){if(axis==='x')dx+=best.d/z;else dy+=best.d/z;guide(axis,best.b,Math.min(box[crossLo],best.r[crossLo]),Math.max(box[crossHi],best.r[crossHi]));}}return {dx,dy}}

function $(q){return document.querySelector(q)}
function boardOpen(){const v=$('#boardView');return !!v&&!v.classList.contains('hidden')}
function modalOpen(){const b=$('#backdrop');return !!b&&!b.classList.contains('hidden')}
function selectTool(){return !!document.querySelector('.tool[data-tool="select"].active')}
function typingTarget(t){return ['INPUT','TEXTAREA','SELECT'].includes(t?.tagName)||t?.isContentEditable}
function toast(text){const el=$('#toast');if(!el)return;el.textContent=text;el.classList.remove('hidden');clearTimeout(el._multiTimer);el._multiTimer=setTimeout(()=>el.classList.add('hidden'),1800)}
function setSync(text){const el=$('#syncState');if(el)el.textContent=text}

function token(){
  try{
    const exact=localStorage.getItem('sb-oixqitkoxwoglqfugorb-auth-token');
    if(exact){const v=JSON.parse(exact);const t=v?.access_token||v?.currentSession?.access_token||v?.session?.access_token;if(t)return t}
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i)||'';
      if(!/^sb-.*-auth-token$/.test(key))continue;
      const raw=localStorage.getItem(key);if(!raw)continue;
      const v=JSON.parse(raw);const t=v?.access_token||v?.currentSession?.access_token||v?.session?.access_token;if(t)return t;
    }
  }catch(_e){}
  return null;
}

function keyFor(el){
  if(el.classList.contains('window'))return `w:${el.dataset.id||''}`;
  if(el.classList.contains('note-card'))return `n:${el.dataset.nid||''}`;
  return '';
}
function allItems(){return [...document.querySelectorAll('#board .window,#board .note-card')].filter(el=>!el.classList.contains('solareDuplicateGhost')&&keyFor(el))}
function itemForKey(key){
  const [type,id]=key.split(':');
  if(!id)return null;
  if(type==='w')return document.querySelector(`#board .window[data-id="${CSS.escape(id)}"]`);
  if(type==='n')return document.querySelector(`#board .note-card[data-nid="${CSS.escape(id)}"]`);
  return null;
}
function parsePos(el){return{x:parseFloat(el?.style?.left)||0,y:parseFloat(el?.style?.top)||0}}
function viewScale(){
  const view=$('#view');if(!view)return 1;
  try{const m=new DOMMatrixReadOnly(getComputedStyle(view).transform);return Math.abs(m.a)||1}catch(_e){}
  const z=parseFloat($('#ztext')?.textContent||'100')/100;return z||1;
}
function applyRememberedPositions(){
  rememberedPositions.forEach((pos,key)=>{
    const el=itemForKey(key);if(!el)return;
    el.style.left=`${pos.x}px`;el.style.top=`${pos.y}px`;
  });
}

function ensureStyle(){
  if($('#solareMultiSelectStyle'))return;
  const st=document.createElement('style');
  st.id='solareMultiSelectStyle';
  st.textContent=`
    .solareDuplicateGhost{pointer-events:none!important;opacity:.78;z-index:35!important}.solareDuplicateGhost *{pointer-events:none!important}
    .solareSmartGuide{position:fixed;z-index:75;background:#f05278;pointer-events:none;box-shadow:0 0 1px rgba(240,82,120,.4)}
    .solareMultiSelected{outline:2px solid #8b5cf6!important;outline-offset:5px!important}
    .solareMultiMoving{cursor:grabbing!important;user-select:none!important}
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
  applyRememberedPositions();
  allItems().forEach(el=>el.classList.toggle('solareMultiSelected',selected.has(keyFor(el))));
  scheduleGroup();
}
function clearSelection(){selected.clear();syncClasses()}
function setOnly(key){selected.clear();if(key)selected.add(key);syncClasses()}
function toggle(key){if(!key)return;if(selected.has(key))selected.delete(key);else selected.add(key);syncClasses()}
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
function canMoveFrom(e,item){
  if(!item)return false;
  if(e.target.closest?.('button,input,textarea,select,[contenteditable="true"],.reorder,.dots'))return false;
  if(item.classList.contains('window'))return !!e.target.closest?.('.titlebar');
  if(item.classList.contains('note-card'))return true;
  return false;
}
function startGroupMove(e,item,key){
  if(!selected.has(key))setOnly(key);
  const entries=[...selected].map(k=>{const el=itemForKey(k);return el?{key:k,el,start:parsePos(el)}:null}).filter(Boolean);
  if(!entries.length||duplicating)return false;
  if(e.altKey){
    for(const entry of entries){
      const ghost=entry.el.cloneNode(true);ghost.removeAttribute('data-id');ghost.removeAttribute('data-nid');ghost.removeAttribute('id');ghost.querySelectorAll('[id]').forEach(x=>x.removeAttribute('id'));ghost.querySelectorAll('[contenteditable]').forEach(x=>x.setAttribute('contenteditable','false'));ghost.classList.add('solareDuplicateGhost');ghost.style.pointerEvents='none';entry.original=entry.el;entry.el=ghost;entry.original.parentElement.appendChild(ghost);
    }
  }
  moveDrag={startX:e.clientX,startY:e.clientY,lastX:e.clientX,lastY:e.clientY,scale:viewScale(),entries,moved:false,duplicate:e.altKey};
  entries.forEach(x=>x.el.classList.add('solareMultiMoving'));
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  return true;
}
async function patchPosition(key,pos,accessToken){
  const [type,id]=key.split(':');
  const table=type==='w'?'pages':type==='n'?'notes':null;
  if(!table||!id)throw new Error('Elemento no compatible');
  const url=new URL(`${SUPABASE_URL}/rest/v1/${table}`);
  url.searchParams.set('id',`eq.${id}`);
  const response=await fetch(url,{method:'PATCH',headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({x:pos.x,y:pos.y})});
  if(!response.ok)throw new Error(`${table} HTTP ${response.status}`);
}
async function finishGroupMove(state){
  const accessToken=token();
  if(!accessToken){
    state.entries.forEach(x=>{x.el.style.left=`${x.start.x}px`;x.el.style.top=`${x.start.y}px`});
    toast('No se pudo validar tu sesión. El grupo no se movió.');scheduleGroup();return;
  }
  const {dx,dy}=state.applied||{dx:(state.lastX-state.startX)/state.scale,dy:(state.lastY-state.startY)/state.scale};
  const final=state.entries.map(x=>({key:x.key,pos:{x:x.start.x+dx,y:x.start.y+dy},el:x.el,start:x.start}));
  final.forEach(x=>rememberedPositions.set(x.key,x.pos));
  setSync('Guardando…');
  try{
    await Promise.all(final.map(x=>patchPosition(x.key,x.pos,accessToken)));
    setSync('Guardado');
    toast(`${final.length} elemento${final.length===1?'':'s'} movido${final.length===1?'':'s'} y guardado${final.length===1?'':'s'}`);
    // El renderer principal conserva su estado interno. Re-renderizamos y el observer
    // reaplica las coordenadas ya guardadas antes de que se redibujen las conexiones.
    requestAnimationFrame(()=>document.querySelector('.tool[data-tool="select"]')?.click());
  }catch(err){
    final.forEach(x=>{rememberedPositions.delete(x.key);x.el.style.left=`${x.start.x}px`;x.el.style.top=`${x.start.y}px`});
    setSync('Error al guardar');
    toast('No se pudo guardar el movimiento. Se restauró la posición anterior.');
    console.warn('SOLARE group move:',err?.message||err);
  }
  scheduleGroup();
}

function bind(){
  ensureOverlays();

  document.addEventListener('pointerdown',e=>{
    if(!boardOpen()||modalOpen()||!selectTool()||e.button!==0)return;
    if(e.target.closest?.('.solareConnectionHit,.connection-path,.solareConnectionDeleteBtn,.solare-text-resize,.solarePageAnchor'))return;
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
      if(e.altKey&&!e.target.closest?.('button,input,select,.solare-text-resize,.solarePageAnchor')||canMoveFrom(e,item)){
        startGroupMove(e,item,key);return;
      }
      const titleLike=e.target.closest?.('.titlebar,.mhead,.note-card');
      if(titleLike&&!selected.has(key))setOnly(key);
      return;
    }

    if(!isCanvasStart(e))return;
    if(document.activeElement?.closest?.('#board .note-card'))document.activeElement.blur();
    const start={x:e.clientX,y:e.clientY};
    drag={start,current:start,base:new Set(additive?selected:[]),moved:false,additive};
    if(!additive)clearSelection();
    e.preventDefault();
  },true);

  window.addEventListener('pointermove',e=>{
    if(moveDrag){
      moveDrag.lastX=e.clientX;moveDrag.lastY=e.clientY;
      const {dx,dy}=snappedDelta(moveDrag,(e.clientX-moveDrag.startX)/moveDrag.scale,(e.clientY-moveDrag.startY)/moveDrag.scale,false);moveDrag.applied={dx,dy};
      if(Math.hypot(e.clientX-moveDrag.startX,e.clientY-moveDrag.startY)>2)moveDrag.moved=true;
      moveDrag.entries.forEach(x=>{x.el.style.left=`${x.start.x+dx}px`;x.el.style.top=`${x.start.y+dy}px`});
      scheduleGroup();return;
    }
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
    if(moveDrag){
      const state=moveDrag;moveDrag=null;clearGuides();state.entries.forEach(x=>x.el.classList.remove('solareMultiMoving'));
      if(state.duplicate){
        state.entries.forEach(x=>x.el.remove());
        if(state.moved&&!duplicating&&typeof window.solareDuplicateSelection==='function'){
          duplicating=true;const {dx,dy}=state.applied||{dx:0,dy:0};
          window.solareDuplicateSelection(state.entries.map(x=>({key:x.key,x:x.start.x+dx,y:x.start.y+dy}))).then(keys=>{if(boardOpen()&&keys.length){selected.clear();keys.forEach(k=>selected.add(k));syncClasses()}}).catch(err=>{console.warn('Solare duplicate',err);toast('No se pudo duplicar')}).finally(()=>{duplicating=false;scheduleGroup()});
        }else scheduleGroup();
      }else if(state.moved)finishGroupMove(state);else scheduleGroup();
      return;
    }
    if(!drag)return;
    const moved=drag.moved;drag=null;
    if(marquee)marquee.style.display='none';
    if(moved)toast(`${selected.size} elemento${selected.size===1?'':'s'} seleccionado${selected.size===1?'':'s'}`);
    scheduleGroup();
  },true);

  window.addEventListener('pointercancel',()=>{clearGuides();if(moveDrag){moveDrag.entries.forEach(x=>{if(moveDrag.duplicate){x.el.remove();return}x.el.classList.remove('solareMultiMoving');x.el.style.left=x.start.x+'px';x.el.style.top=x.start.y+'px'});moveDrag=null;scheduleGroup()}});
  document.addEventListener('keydown',e=>{
    if(!boardOpen()||modalOpen())return;
    if(e.key==='Escape'){if(moveDrag?.duplicate){moveDrag.entries.forEach(x=>x.el.remove());moveDrag=null}clearSelection();clearGuides();if(drag){drag=null;if(marquee)marquee.style.display='none'}if(e.target?.closest?.('#board .note-card textarea,#board .solare-text-editor'))e.target.blur();return}
    if(typingTarget(e.target))return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'){
      e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();selectAll();return;
    }
    if(e.key==='Escape'&&selected.size){clearSelection();return}
  },true);

  document.addEventListener('pointerdown',e=>{
    if(!boardOpen()||!selectTool())return;
    if(e.target.closest?.('#work .window,#work .note-card,.solareMarquee,.solareGroupSelection,.solareGroupBadge'))return;
    if(e.target.closest?.('.tools,.zoom,.boardTop,.menu,.themePopover,.solareConnectionHit,.connection-path,.solareConnectionDeleteBtn'))return;
    if(!drag&&!moveDrag&&$('#work')?.contains(e.target)&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey)clearSelection();
  });

  window.addEventListener('pointerdown',e=>{if(!boardOpen()||modalOpen()||e.button!==0||e.shiftKey||e.ctrlKey||e.metaKey)return;if(e.target.closest?.('#board .window,#board .note-card,.solare-text-formatbar,.solarePageAnchor,.solareConnectionHit,.connection-path,.solareConnectionDeleteBtn,.spc-hit,.spc-segment-handle,.solarePageConnectorDelete'))return;if($('#work')?.contains(e.target)){const active=document.activeElement;if(active?.closest?.('#board .note-card'))active.blur();clearSelection();}},true);
  const board=$('#board');
  if(board)new MutationObserver(()=>{applyRememberedPositions();syncClasses();scheduleGroup()}).observe(board,{childList:true,subtree:true});
  window.addEventListener('resize',scheduleGroup);
  document.addEventListener('wheel',scheduleGroup,{passive:true});
  document.addEventListener('pointerup',scheduleGroup,true);
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
