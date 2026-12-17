(function(){
'use strict';

const SUPABASE_URL='https://oixqitkoxwoglqfugorb.supabase.co';
const SUPABASE_KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
const NS='http://www.w3.org/2000/svg';
const SIDES=['top','right','bottom','left'];
let boardId=null;
let boardProbePage=null;
let connections=[];
let selectedId=null;
let createDrag=null;
let editDrag=null;
let raf=0;
let loadSeq=0;
let loadedOnce=false;

const $=(q,r=document)=>r.querySelector(q);
const $$=(q,r=document)=>[...r.querySelectorAll(q)];
function boardOpen(){const v=$('#boardView');return !!v&&!v.classList.contains('hidden')}
function modalOpen(){const v=$('#backdrop');return !!v&&!v.classList.contains('hidden')}
function connectMode(){return !!$('.tool[data-tool="connect"].active')&&boardOpen()&&!modalOpen()}
function typingTarget(t){return ['INPUT','TEXTAREA','SELECT'].includes(t?.tagName)||t?.isContentEditable}
function setSync(t){const el=$('#syncState');if(el)el.textContent=t}
function toast(t){const el=$('#toast');if(!el)return;el.textContent=t;el.classList.remove('hidden');clearTimeout(el._manualConnTimer);el._manualConnTimer=setTimeout(()=>el.classList.add('hidden'),2200)}

function token(){
  try{
    const exact=localStorage.getItem('sb-oixqitkoxwoglqfugorb-auth-token');
    if(exact){const v=JSON.parse(exact);const t=v?.access_token||v?.currentSession?.access_token||v?.session?.access_token;if(t)return t}
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i)||'';if(!/^sb-.*-auth-token$/.test(k))continue;
      const raw=localStorage.getItem(k);if(!raw)continue;
      const v=JSON.parse(raw);const t=v?.access_token||v?.currentSession?.access_token||v?.session?.access_token;if(t)return t;
    }
  }catch(_e){}
  return null;
}

async function rest(path,{method='GET',body=null,prefer=''}={}){
  const access=token();if(!access)throw new Error('No hay sesión activa');
  const res=await fetch(`${SUPABASE_URL}/rest/v1/${path}`,{
    method,
    headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${access}`,...(body?{'Content-Type':'application/json'}:{}),...(prefer?{Prefer:prefer}:{})},
    body:body?JSON.stringify(body):undefined
  });
  if(!res.ok)throw new Error(`HTTP ${res.status}`);
  const txt=await res.text();if(!txt)return null;
  try{return JSON.parse(txt)}catch(_e){return txt}
}

function ensureStyle(){
  if($('#solareManualPageConnectorStyle'))return;
  const st=document.createElement('style');st.id='solareManualPageConnectorStyle';
  st.textContent=`
    #solarePageConnections{position:absolute;inset:0;width:8000px;height:6000px;overflow:visible;z-index:1;pointer-events:none}
    #solarePageConnections .spc-path{fill:none;stroke:var(--board-accent,#8b5cf6);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
    #solarePageConnections .spc-path.selected{stroke:#6d28d9;stroke-width:3.4;filter:drop-shadow(0 0 2px rgba(109,40,217,.3))}
    #solarePageConnections .spc-hit{fill:none;stroke:transparent;stroke-width:18;pointer-events:stroke;cursor:pointer}
    #solarePageConnections .spc-segment-handle{fill:#fff;stroke:#6d28d9;stroke-width:1.5;pointer-events:all;cursor:move}
    #solarePageConnections .spc-preview{fill:none;stroke:#0067ff;stroke-width:2.4;stroke-dasharray:6 5;opacity:.9;pointer-events:none}
    .solarePageAnchor{position:absolute!important;width:12px!important;height:12px!important;min-width:12px!important;padding:0!important;border-radius:50%!important;border:2px solid #0067ff!important;background:#fff!important;box-shadow:0 1px 5px rgba(0,103,255,.28)!important;z-index:20!important;display:none!important;cursor:crosshair!important;transform:translate(-50%,-50%)!important;opacity:1!important}
    body.solarePageConnectMode .window .solarePageAnchor{display:block!important}
    .solarePageAnchor[data-side="top"]{left:50%!important;top:0!important}
    .solarePageAnchor[data-side="bottom"]{left:50%!important;top:100%!important}
    .solarePageAnchor[data-side="left"]{left:0!important;top:22.5px!important}
    .solarePageAnchor[data-side="right"]{left:100%!important;top:22.5px!important}
    .solarePageAnchor.is-target{background:#0067ff!important;box-shadow:0 0 0 5px rgba(0,103,255,.15)!important}
    .solarePageConnectorDelete{position:fixed;z-index:121;width:30px;height:30px;border:1px solid #d8dee6;background:#fff;color:#b42318;font:700 20px/26px system-ui,sans-serif;border-radius:6px;box-shadow:0 5px 16px rgba(17,24,39,.18);cursor:pointer;display:none}
    body.solarePageConnectMode #board .row{cursor:default}
  `;
  document.head.appendChild(st);
}

function layer(){
  let svg=$('#solarePageConnections');if(svg)return svg;
  const view=$('#view'),board=$('#board');if(!view||!board)return null;
  svg=document.createElementNS(NS,'svg');svg.id='solarePageConnections';svg.setAttribute('width','8000');svg.setAttribute('height','6000');
  view.insertBefore(svg,board);
  return svg;
}
function ensureMarker(svg){
  let defs=$('defs',svg);if(!defs){defs=document.createElementNS(NS,'defs');svg.appendChild(defs)}
  if($('#solarePageArrow',defs))return;
  const marker=document.createElementNS(NS,'marker');marker.id='solarePageArrow';marker.setAttribute('viewBox','0 0 10 10');marker.setAttribute('refX','9');marker.setAttribute('refY','5');marker.setAttribute('markerWidth','6');marker.setAttribute('markerHeight','6');marker.setAttribute('orient','auto-start-reverse');
  const p=document.createElementNS(NS,'path');p.setAttribute('d','M 0 0 L 10 5 L 0 10 z');p.setAttribute('fill','var(--board-accent,#8b5cf6)');marker.appendChild(p);defs.appendChild(marker);
}
function deleteButton(){
  let b=$('.solarePageConnectorDelete');if(b)return b;
  b=document.createElement('button');b.className='solarePageConnectorDelete';b.type='button';b.title='Eliminar conexión';b.textContent='×';
  b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation()});
  b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();removeSelected()});
  document.body.appendChild(b);return b;
}

function screenToSvg(x,y){
  const svg=layer();if(!svg)return{x,y};
  const m=svg.getScreenCTM();if(!m)return{x,y};
  const pt=svg.createSVGPoint();pt.x=x;pt.y=y;return pt.matrixTransform(m.inverse());
}
function pageEl(id){return document.querySelector(`#board .window[data-id="${CSS.escape(id)}"]`)}
function headerEl(id){return pageEl(id)?.querySelector('.titlebar')||null}
function headerPoint(id,side){
  const w=pageEl(id),h=headerEl(id);if(!w||!h)return null;
  const p=window.solareConnectorGeometry.anchorPoint(w.getBoundingClientRect(),h.getBoundingClientRect(),side);
  return screenToSvg(p.x,p.y);
}
function nearestSide(rect,x,y){
  const d={top:Math.abs(y-rect.top),right:Math.abs(x-rect.right),bottom:Math.abs(y-rect.bottom),left:Math.abs(x-rect.left)};
  return SIDES.reduce((a,b)=>d[b]<d[a]?b:a,'top');
}
function offset(p,side,d=30){
  if(side==='top')return{x:p.x,y:p.y-d};if(side==='bottom')return{x:p.x,y:p.y+d};if(side==='left')return{x:p.x-d,y:p.y};return{x:p.x+d,y:p.y};
}
function cleanPoints(points){
  const out=[];
  for(const p of points){
    const q={x:Math.round(p.x*100)/100,y:Math.round(p.y*100)/100};
    const last=out[out.length-1];if(last&&Math.abs(last.x-q.x)<.1&&Math.abs(last.y-q.y)<.1)continue;out.push(q);
  }
  let changed=true;
  while(changed&&out.length>2){changed=false;for(let i=1;i<out.length-1;i++){const a=out[i-1],b=out[i],c=out[i+1];if((Math.abs(a.x-b.x)<.1&&Math.abs(b.x-c.x)<.1)||(Math.abs(a.y-b.y)<.1&&Math.abs(b.y-c.y)<.1)){out.splice(i,1);changed=true;break}}}
  return out;
}
function autoInterior(start,end,fromSide,toSide){
  if(fromSide==='bottom'&&toSide==='top'){const route=window.solareConnectorGeometry.downward(start,end);if(route)return route.slice(1,-1)}
  const a=offset(start,fromSide,34),b=offset(end,toSide,34);let pts=[a];
  const fh=fromSide==='left'||fromSide==='right',th=toSide==='left'||toSide==='right';
  if(fh&&th){const mx=(a.x+b.x)/2;pts.push({x:mx,y:a.y},{x:mx,y:b.y})}
  else if(!fh&&!th){const my=(a.y+b.y)/2;pts.push({x:a.x,y:my},{x:b.x,y:my})}
  else if(fh){pts.push({x:b.x,y:a.y})}
  else{pts.push({x:a.x,y:b.y})}
  pts.push(b);return cleanPoints(pts);
}
function fullPoints(c){
  const start=headerPoint(c.from_page_id,c.from_side),end=headerPoint(c.to_page_id,c.to_side);if(!start||!end)return null;
  const manual=window.solareConnectorGeometry.validWaypoints(c.route?.waypoints,start,end,c.from_side,c.to_side);
  return cleanPoints([start,...(manual||autoInterior(start,end,c.from_side,c.to_side)),end]);
}
function roundedPath(points,radius=10){
  if(!points?.length)return'';if(points.length===1)return`M ${points[0].x} ${points[0].y}`;
  let d=`M ${points[0].x} ${points[0].y}`;
  for(let i=1;i<points.length;i++){
    const cur=points[i];if(i===points.length-1){d+=` L ${cur.x} ${cur.y}`;continue}
    const prev=points[i-1],next=points[i+1];const l1=Math.hypot(cur.x-prev.x,cur.y-prev.y),l2=Math.hypot(next.x-cur.x,next.y-cur.y),rr=Math.min(radius,l1/2,l2/2);
    if(rr<.5){d+=` L ${cur.x} ${cur.y}`;continue}
    const b={x:cur.x+(prev.x-cur.x)*(rr/l1),y:cur.y+(prev.y-cur.y)*(rr/l1)};
    const a={x:cur.x+(next.x-cur.x)*(rr/l2),y:cur.y+(next.y-cur.y)*(rr/l2)};
    d+=` L ${b.x} ${b.y} Q ${cur.x} ${cur.y} ${a.x} ${a.y}`;
  }
  return d;
}
function midPoint(points){
  if(!points?.length)return null;let total=0,lens=[];for(let i=0;i<points.length-1;i++){const l=Math.hypot(points[i+1].x-points[i].x,points[i+1].y-points[i].y);lens.push(l);total+=l}
  let target=total/2;for(let i=0;i<lens.length;i++){if(target<=lens[i]){const a=points[i],b=points[i+1],t=lens[i]?target/lens[i]:0;return{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}}target-=lens[i]}
  return points[points.length-1];
}

function svgEl(name,attrs={}){const el=document.createElementNS(NS,name);for(const[k,v]of Object.entries(attrs))el.setAttribute(k,String(v));return el}
function selectConnection(id){selectedId=id;scheduleRender()}
function positionDelete(points){
  const b=deleteButton();if(!selectedId||!points){b.style.display='none';return}
  const p=midPoint(points),svg=layer(),m=svg?.getScreenCTM();if(!p||!m){b.style.display='none';return}
  const sp=svg.createSVGPoint();sp.x=p.x;sp.y=p.y;const scr=sp.matrixTransform(m);b.style.left=`${Math.round(scr.x-15)}px`;b.style.top=`${Math.round(scr.y-39)}px`;b.style.display='block';
}
function clearSelection(){selectedId=null;deleteButton().style.display='none';scheduleRender()}

function render(){
  raf=0;const svg=layer();if(!svg)return;svg.innerHTML='';ensureMarker(svg);
  let selectedPoints=null;
  for(const c of connections){
    const pts=fullPoints(c);if(!pts)continue;const d=roundedPath(pts);
    const hit=svgEl('path',{d,class:'spc-hit','data-id':c.id});hit.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation()});hit.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();selectConnection(c.id)});svg.appendChild(hit);
    const path=svgEl('path',{d,class:`spc-path${selectedId===c.id?' selected':''}`,'data-id':c.id,'data-from-page':c.from_page_id,'data-to-page':c.to_page_id});if(c.arrow_end!==false)path.setAttribute('marker-end','url(#solarePageArrow)');svg.appendChild(path);
    if(selectedId===c.id){selectedPoints=pts;renderSegmentHandles(svg,c,pts)}
  }
  if(createDrag?.previewPoints){const p=svgEl('path',{d:roundedPath(createDrag.previewPoints),class:'spc-preview'});p.setAttribute('marker-end','url(#solarePageArrow)');svg.appendChild(p)}
  positionDelete(selectedPoints);
}
function scheduleRender(){if(raf)return;raf=requestAnimationFrame(render)}

function materializeRoute(c,points){
  const start=points[0],end=points[points.length-1];if(!window.solareConnectorGeometry.validWaypoints(c.route?.waypoints,start,end,c.from_side,c.to_side))c.route={...(c.route||{}),waypoints:points.slice(1,-1).map(p=>({x:p.x,y:p.y}))};
}
function renderSegmentHandles(svg,c,points){
  const full=points;
  for(let i=1;i<full.length-2;i++){
    const a=full[i],b=full[i+1],horizontal=Math.abs(a.y-b.y)<1,vertical=Math.abs(a.x-b.x)<1;if(!horizontal&&!vertical)continue;
    const x=(a.x+b.x)/2,y=(a.y+b.y)/2;const h=svgEl('rect',{x:x-5,y:y-5,width:10,height:10,rx:2,class:'spc-segment-handle','data-id':c.id,'data-segment':i});
    h.addEventListener('pointerdown',e=>startEdit(e,c,i,horizontal?'h':'v'));svg.appendChild(h);
  }
}
function startEdit(e,c,segmentIndex,orientation){
  const pts=fullPoints(c);if(!pts)return;materializeRoute(c,pts);
  editDrag={id:c.id,segmentIndex,orientation,pointerId:e.pointerId,original:JSON.parse(JSON.stringify(c.route.waypoints))};
  e.currentTarget.setPointerCapture?.(e.pointerId);e.preventDefault();e.stopPropagation();
}
function moveEdit(e){
  if(!editDrag||e.pointerId!==editDrag.pointerId)return;const c=connections.find(x=>x.id===editDrag.id);if(!c)return;const p=screenToSvg(e.clientX,e.clientY);const i=editDrag.segmentIndex;
  const left=i-1,right=i;const w=c.route.waypoints;if(!w[left]||!w[right])return;
  if(editDrag.orientation==='h'){w[left].y=p.y;w[right].y=p.y}else{w[left].x=p.x;w[right].x=p.x}
  scheduleRender();e.preventDefault();e.stopPropagation();
}
async function finishEdit(e){
  if(!editDrag||e.pointerId!==editDrag.pointerId)return;const state=editDrag;editDrag=null;const c=connections.find(x=>x.id===state.id);if(!c)return;
  setSync('Guardando…');
  try{await rest(`page_connections?id=eq.${encodeURIComponent(c.id)}`,{method:'PATCH',body:{route:c.route,updated_at:new Date().toISOString()},prefer:'return=minimal'});setSync('Guardado');toast('Recorrido de la conexión guardado')}
  catch(err){c.route.waypoints=state.original;setSync('Error al guardar');toast('No se pudo guardar el recorrido');scheduleRender();console.warn('manual connector route',err)}
}

function prepareAnchors(){
  const on=connectMode();document.body.classList.toggle('solarePageConnectMode',on);
  $$('#board .window').forEach(w=>{
    const id=w.dataset.id;if(!id)return;
    for(const side of SIDES){let a=w.querySelector(`.solarePageAnchor[data-side="${side}"]`);if(!a){a=document.createElement('button');a.type='button';a.className='solarePageAnchor';a.dataset.side=side;a.dataset.pageId=id;a.setAttribute('aria-label',`Conectar desde ${side}`);a.addEventListener('pointerdown',startCreate);w.appendChild(a)}else a.dataset.pageId=id}
  });
  if(on){const hint=$('#linkHint');if(hint){hint.textContent='Arrastra desde un punto de la ventana hacia otra ventana';hint.classList.remove('hidden')}}
}
function clearTargetAnchors(){$$('.solarePageAnchor.is-target').forEach(a=>a.classList.remove('is-target'))}
function targetAt(x,y,fromId){
  const el=document.elementFromPoint(x,y);if(!el)return null;const anchor=el.closest?.('.solarePageAnchor');if(anchor&&anchor.dataset.pageId!==fromId)return{pageId:anchor.dataset.pageId,side:anchor.dataset.side,anchor};
  const title=el.closest?.('#board .window .titlebar');if(!title)return null;const win=title.closest('.window');if(!win||win.dataset.id===fromId)return null;const side=nearestSide(title.getBoundingClientRect(),x,y);const a=win.querySelector(`.solarePageAnchor[data-side="${side}"]`);return{pageId:win.dataset.id,side,anchor:a};
}
function startCreate(e){
  if(!connectMode()||e.button!==0)return;const a=e.currentTarget;const from=a.dataset.pageId,side=a.dataset.side,start=headerPoint(from,side);if(!start)return;
  createDrag={fromPageId:from,fromSide:side,pointerId:e.pointerId,previewPoints:[start,start],target:null};a.setPointerCapture?.(e.pointerId);clearSelection();
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();scheduleRender();
}
function moveCreate(e){
  if(!createDrag||e.pointerId!==createDrag.pointerId)return;clearTargetAnchors();const start=headerPoint(createDrag.fromPageId,createDrag.fromSide);if(!start)return;
  const t=targetAt(e.clientX,e.clientY,createDrag.fromPageId);let end,side;
  if(t){side=t.side;end=headerPoint(t.pageId,side);t.anchor?.classList.add('is-target');createDrag.target=t}else{end=screenToSvg(e.clientX,e.clientY);side=nearestFreeSide(end,start);createDrag.target=null}
  createDrag.previewPoints=cleanPoints([start,...autoInterior(start,end,createDrag.fromSide,side),end]);scheduleRender();e.preventDefault();e.stopPropagation();
}
function nearestFreeSide(end,start){const dx=end.x-start.x,dy=end.y-start.y;if(Math.abs(dx)>Math.abs(dy))return dx>0?'left':'right';return dy>0?'top':'bottom'}
async function finishCreate(e){
  if(!createDrag||e.pointerId!==createDrag.pointerId)return;const state=createDrag;createDrag=null;clearTargetAnchors();scheduleRender();e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  if(!state.target)return;await ensureBoardContext();if(!boardId){toast('No se pudo identificar el proyecto');return}
  const target=state.target;if(connections.some(c=>(c.from_page_id===state.fromPageId&&c.to_page_id===target.pageId)||(c.from_page_id===target.pageId&&c.to_page_id===state.fromPageId))){toast('Esas ventanas ya están conectadas');return}
  setSync('Guardando…');
  try{
    const rows=await rest('page_connections',{method:'POST',body:{board_id:boardId,from_page_id:state.fromPageId,to_page_id:target.pageId,from_side:state.fromSide,to_side:target.side,route:{},arrow_end:true},prefer:'return=representation'});
    if(Array.isArray(rows)&&rows[0])connections.push(rows[0]);setSync('Guardado');toast('Conexión creada');selectedId=rows?.[0]?.id||null;scheduleRender();
  }catch(err){setSync('Error al guardar');toast('No se pudo crear la conexión');console.warn('manual connector create',err)}
}

async function removeSelected(){
  if(!selectedId)return;const id=selectedId,c=connections.find(x=>x.id===id);if(!c)return;setSync('Guardando…');
  try{await rest(`page_connections?id=eq.${encodeURIComponent(id)}`,{method:'DELETE',prefer:'return=minimal'});connections=connections.filter(x=>x.id!==id);selectedId=null;deleteButton().style.display='none';setSync('Guardado');toast('Conexión eliminada');scheduleRender()}
  catch(err){setSync('Error al guardar');toast('No se pudo eliminar la conexión');console.warn('manual connector delete',err)}
}

async function boardFromPage(pageId){const rows=await rest(`pages?id=eq.${encodeURIComponent(pageId)}&select=board_id`);return Array.isArray(rows)?rows[0]?.board_id:null}
async function loadForBoard(id){
  const seq=++loadSeq;
  try{const rows=await rest(`page_connections?board_id=eq.${encodeURIComponent(id)}&select=id,board_id,from_page_id,to_page_id,from_side,to_side,route,arrow_end,updated_at&order=created_at.asc`);if(seq!==loadSeq)return;connections=Array.isArray(rows)?rows:[];loadedOnce=true;scheduleRender()}
  catch(err){if(seq!==loadSeq)return;console.warn('manual connector load',err);scheduleRender()}
}
async function ensureBoardContext(){
  if(!boardOpen())return;const first=$('#board .window[data-id]');if(!first)return;const pid=first.dataset.id;if(!pid)return;
  if(boardProbePage===pid&&boardId)return;boardProbePage=pid;
  try{const id=await boardFromPage(pid);if(!id)return;if(id!==boardId){boardId=id;selectedId=null;connections=[];await loadForBoard(id)}else if(!loadedOnce)await loadForBoard(id)}catch(_e){}
}

function suppressOldSectionConnector(e){
  if(!connectMode())return;const row=e.target.closest?.('#board .row');if(!row)return;e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
}
function clickOutside(e){
  if(e.target.closest?.('.solarePageAnchor,.spc-hit,.spc-segment-handle,.solarePageConnectorDelete'))return;if(selectedId&&!e.target.closest?.('.tool[data-tool="connect"]'))clearSelection();
}
function modeTick(){
  prepareAnchors();if(boardOpen())ensureBoardContext();else{boardId=null;boardProbePage=null;connections=[];selectedId=null;loadedOnce=false;deleteButton().style.display='none'}scheduleRender();
}

function bind(){
  ensureStyle();layer();deleteButton();prepareAnchors();ensureBoardContext();
  document.addEventListener('pointerdown',suppressOldSectionConnector,true);
  document.addEventListener('click',suppressOldSectionConnector,true);
  window.addEventListener('pointermove',e=>{moveCreate(e);moveEdit(e)},true);
  window.addEventListener('pointerup',e=>{finishCreate(e);finishEdit(e)},true);
  window.addEventListener('pointercancel',()=>{createDrag=null;editDrag=null;clearTargetAnchors();scheduleRender()},true);
  document.addEventListener('pointerdown',clickOutside,true);
  document.addEventListener('keydown',e=>{
    if((e.key==='Delete'||e.key==='Backspace')&&selectedId&&boardOpen()&&!modalOpen()&&!typingTarget(e.target)){const sel=window.getSelection?.();if(sel&&!sel.isCollapsed)return;e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();removeSelected();return}
    if(e.key==='Escape'){createDrag=null;editDrag=null;clearTargetAnchors();clearSelection()}
  },true);
  const board=$('#board');if(board)new MutationObserver(()=>{prepareAnchors();ensureBoardContext();scheduleRender()}).observe(board,{childList:true,subtree:true,attributes:true,attributeFilter:['style']});
  const tools=$('.tools');if(tools)new MutationObserver(()=>setTimeout(modeTick,0)).observe(tools,{attributes:true,subtree:true,attributeFilter:['class']});
  window.addEventListener('resize',scheduleRender);document.addEventListener('wheel',scheduleRender,{passive:true});document.addEventListener('pointermove',e=>{if(!createDrag&&!editDrag&&boardOpen())scheduleRender()},{passive:true});
  window.addEventListener('solare:sync-connectors',e=>{
    const id=e.detail?.id;
    if(id&&boardOpen()&&boardId===id&&!createDrag&&!editDrag)loadForBoard(id);
  });
  setInterval(modeTick,700);
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
