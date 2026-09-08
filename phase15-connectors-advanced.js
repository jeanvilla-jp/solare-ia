(function(){
'use strict';
const NS='http://www.w3.org/2000/svg';
const $=q=>document.querySelector(q);
let API_URL='',API_KEY='',PROJECT_REF='';
let svg=null,hint=null,boardId=null,connections=[],selectedId=null,editable=false,drag=null,raf=0,reloadTimer=null,activation=0;

async function loadCredentials(){
  if(API_URL&&API_KEY)return true;
  try{
    const src=await fetch('./app.js',{cache:'force-cache'}).then(r=>r.text());
    API_URL=src.match(/const SUPABASE_URL='([^']+)'/)?.[1]||'';
    API_KEY=src.match(/const SUPABASE_KEY='([^']+)'/)?.[1]||'';
    PROJECT_REF=API_URL?new URL(API_URL).hostname.split('.')[0]:'';
    return !!(API_URL&&API_KEY&&PROJECT_REF);
  }catch{return false}
}
function token(){
  if(!PROJECT_REF)return null;
  try{
    const raw=localStorage.getItem(`sb-${PROJECT_REF}-auth-token`);
    if(!raw)return null;
    const v=JSON.parse(raw);
    return v?.access_token||v?.currentSession?.access_token||v?.session?.access_token||null;
  }catch{return null}
}
function userId(){
  const t=token();if(!t)return null;
  try{return JSON.parse(atob(t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')))?.sub||null}catch{return null}
}
function headers(extra={}){const t=token();return{apikey:API_KEY,...(t?{Authorization:`Bearer ${t}`}:{}) ,...extra}}
async function rest(table,params={},opts={}){
  if(!await loadCredentials())throw new Error('Sin conexión API');
  const u=new URL(`${API_URL}/rest/v1/${table}`);
  Object.entries(params).forEach(([k,v])=>u.searchParams.set(k,v));
  const method=opts.method||'GET';
  const h=headers(method==='GET'?{}:{'Content-Type':'application/json',Prefer:'return=representation'});
  const r=await fetch(u,{method,headers:h,body:opts.body?JSON.stringify(opts.body):undefined});
  if(!r.ok)throw new Error(`${method} ${table}: ${r.status}`);
  if(r.status===204)return null;
  const txt=await r.text();
  return txt?JSON.parse(txt):null;
}
function toast(msg){const t=$('#toast');if(!t)return;t.textContent=msg;t.classList.remove('hidden');clearTimeout(t._p15);t._p15=setTimeout(()=>t.classList.add('hidden'),2300)}
function setSync(v){const s=$('#syncState');if(s)s.textContent=v}
function visible(){const b=$('#boardView');return !!b&&!b.classList.contains('hidden')}
function ensure(){
  if(svg?.isConnected)return true;
  const original=$('#connections'),view=$('#view');
  if(!original||!view)return false;
  svg=document.createElementNS(NS,'svg');
  svg.classList.add('phase15SmartConnections');
  svg.setAttribute('width','8000');svg.setAttribute('height','6000');svg.setAttribute('viewBox','0 0 8000 6000');
  original.insertAdjacentElement('afterend',svg);
  hint=document.createElement('div');
  hint.className='phase15ConnectorHint hidden';
  hint.textContent='Arrastra la línea o sus controles para ajustar el recorrido';
  document.body.appendChild(hint);
  return true;
}
function zoom(){const n=parseFloat($('#ztext')?.textContent)||100;return Math.max(.05,n/100)}
function rect(el){const vr=$('#view').getBoundingClientRect(),r=el.getBoundingClientRect(),z=zoom();return{x:(r.left-vr.left)/z,y:(r.top-vr.top)/z,w:r.width/z,h:r.height/z}}
function endpoint(r,side){if(side==='left')return{x:r.x,y:r.y+r.h/2};if(side==='right')return{x:r.x+r.w,y:r.y+r.h/2};if(side==='top')return{x:r.x+r.w/2,y:r.y};return{x:r.x+r.w/2,y:r.y+r.h}}
function num(v,d=0){const n=Number(v);return Number.isFinite(n)?n:d}
function advancedValues(route){
  const a=route?.advanced;
  if(!a||typeof a!=='object')return null;
  return{lead:num(a.lead),center:num(a.center),tail:num(a.tail)};
}
function geometry(c){
  const a=document.querySelector(`[data-sid="${CSS.escape(c.from_section_id)}"]`),b=document.querySelector(`[data-sid="${CSS.escape(c.to_section_id)}"]`);
  if(!a||!b)return null;
  const ar=rect(a),br=rect(b),ac={x:ar.x+ar.w/2,y:ar.y+ar.h/2},bc={x:br.x+br.w/2,y:br.y+br.h/2};
  const dx=bc.x-ac.x,dy=bc.y-ac.y;
  const route=c.route&&typeof c.route==='object'?c.route:{};
  const axis=route.axis==='h'||route.axis==='v'?route.axis:(Math.abs(dx)>=Math.abs(dy)?'h':'v');
  const offset=num(route.offset);
  const advanced=advancedValues(route);
  let s,e,mid,points,baseCenter;
  if(axis==='h'){
    s=endpoint(ar,dx>=0?'right':'left');e=endpoint(br,dx>=0?'left':'right');
    mid=(s.x+e.x)/2+offset;
    baseCenter={x:mid,y:(s.y+e.y)/2};
    if(advanced){
      const leadX=mid+advanced.lead,tailX=mid+advanced.tail,centerY=baseCenter.y+advanced.center;
      points=[s,{x:leadX,y:s.y},{x:leadX,y:centerY},{x:tailX,y:centerY},{x:tailX,y:e.y},e];
    }else points=[s,{x:mid,y:s.y},{x:mid,y:e.y},e];
  }else{
    s=endpoint(ar,dy>=0?'bottom':'top');e=endpoint(br,dy>=0?'top':'bottom');
    mid=(s.y+e.y)/2+offset;
    baseCenter={x:(s.x+e.x)/2,y:mid};
    if(advanced){
      const leadY=mid+advanced.lead,tailY=mid+advanced.tail,centerX=baseCenter.x+advanced.center;
      points=[s,{x:s.x,y:leadY},{x:centerX,y:leadY},{x:centerX,y:tailY},{x:e.x,y:tailY},e];
    }else points=[s,{x:s.x,y:mid},{x:e.x,y:mid},e];
  }
  return{axis,s,e,mid,points,advanced,baseCenter};
}
function compact(points){
  const out=[];
  (points||[]).forEach(p=>{const last=out[out.length-1];if(!last||Math.abs(last.x-p.x)>.01||Math.abs(last.y-p.y)>.01)out.push(p)});
  return out;
}
function rounded(points,r=10){
  points=compact(points);
  if(!points.length)return'';
  if(points.length===1)return`M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  let d=`M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1],p=points[i],b=points[i+1],v1={x:p.x-a.x,y:p.y-a.y},v2={x:b.x-p.x,y:b.y-p.y};
    const l1=Math.hypot(v1.x,v1.y)||1,l2=Math.hypot(v2.x,v2.y)||1,rr=Math.min(r,l1/2,l2/2);
    const en={x:p.x-v1.x/l1*rr,y:p.y-v1.y/l1*rr},ex={x:p.x+v2.x/l2*rr,y:p.y+v2.y/l2*rr};
    d+=` L ${en.x.toFixed(1)} ${en.y.toFixed(1)} Q ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${ex.x.toFixed(1)} ${ex.y.toFixed(1)}`;
  }
  const q=points[points.length-1];
  return d+` L ${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
}
function el(name,attrs={}){const n=document.createElementNS(NS,name);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,String(v)));return n}
function scheduleDraw(){cancelAnimationFrame(raf);raf=requestAnimationFrame(draw)}
function midpoint(a,b){return{x:(a.x+b.x)/2,y:(a.y+b.y)/2}}
function distance(a,b){return Math.hypot(b.x-a.x,b.y-a.y)}
function showHint(geom){
  if(!hint||!selectedId||!editable){hint?.classList.add('hidden');return}
  const z=zoom(),vr=$('#view').getBoundingClientRect(),p=geom.baseCenter;
  hint.textContent=geom.advanced?'Arrastra cada tramo o codo de forma independiente':'Arrastra la línea para moverla · usa los codos para separar tramos';
  hint.style.left=(vr.left+p.x*z)+'px';hint.style.top=(vr.top+p.y*z-14)+'px';hint.classList.remove('hidden');
}
function addMasterHandle(group,c,g){
  const center=g.baseCenter,handle=el('rect',{x:center.x-6,y:center.y-6,width:12,height:12,rx:3,ry:3});
  handle.classList.add('phase15ConnectorHandle','master',g.axis==='h'?'axis-h':'axis-v');
  handle.addEventListener('pointerdown',e=>beginDrag(e,c,g,{kind:'master'}));
  group.appendChild(handle);
}
function addSegmentHandle(group,c,g,key,a,b){
  if(distance(a,b)<18)return;
  const p=midpoint(a,b),vertical=Math.abs(b.y-a.y)>=Math.abs(b.x-a.x),w=vertical?10:18,h=vertical?18:10;
  const handle=el('rect',{x:p.x-w/2,y:p.y-h/2,width:w,height:h,rx:3,ry:3});
  handle.classList.add('phase15SegmentHandle',vertical?'vertical':'horizontal');
  handle.addEventListener('pointerdown',e=>beginDrag(e,c,g,{kind:'segment',key}));
  group.appendChild(handle);
}
function addCorner(group,c,g,p,cornerIndex,legacyKey=null){
  const circle=el('circle',{cx:p.x,cy:p.y,r:4.5});
  circle.classList.add('phase15ConnectorElbow');
  if(legacyKey)circle.classList.add(g.axis==='h'?'axis-h':'axis-v');else circle.classList.add('free');
  circle.addEventListener('pointerdown',e=>beginDrag(e,c,g,{kind:'corner',cornerIndex,legacyKey}));
  group.appendChild(circle);
}
function draw(){
  if(!ensure()||!visible())return;
  svg.innerHTML='';let selectedGeom=null;
  connections.forEach(c=>{
    const g=geometry(c);if(!g)return;
    const group=el('g');group.classList.add('phase15ConnectorGroup');
    if(c.id===selectedId)group.classList.add('is-selected');
    if(editable)group.classList.add('can-edit');
    const d=rounded(g.points,10),path=el('path',{d});path.classList.add('phase15ConnectorPath');
    const hit=el('path',{d});hit.classList.add('phase15ConnectorHit');hit.addEventListener('pointerdown',e=>beginDrag(e,c,g,{kind:'master'}));
    group.append(path,hit);
    if(c.id===selectedId){
      selectedGeom=g;
      if(editable){
        addMasterHandle(group,c,g);
        if(g.advanced){
          addSegmentHandle(group,c,g,'lead',g.points[1],g.points[2]);
          addSegmentHandle(group,c,g,'center',g.points[2],g.points[3]);
          addSegmentHandle(group,c,g,'tail',g.points[3],g.points[4]);
          [g.points[1],g.points[2],g.points[3],g.points[4]].forEach((p,i)=>addCorner(group,c,g,p,i));
        }else{
          addCorner(group,c,g,g.points[1],0,'lead');
          addCorner(group,c,g,g.points[2],1,'tail');
        }
      }
    }
    svg.appendChild(group);
  });
  $('#boardView')?.classList.add('phase15SmartReady');
  if(selectedGeom)showHint(selectedGeom);else hint?.classList.add('hidden');
}
function routeSnapshot(c,g){
  const base=c.route&&typeof c.route==='object'?{...c.route}:{};
  base.axis=g.axis;
  return{baseRoute:base,baseOffset:num(base.offset),baseAdvanced:advancedValues(base)||{lead:0,center:0,tail:0},hadAdvanced:!!advancedValues(base)};
}
function beginDrag(e,c,g,mode){
  e.preventDefault();e.stopPropagation();selectedId=c.id;scheduleDraw();
  if(!editable)return;
  const snap=routeSnapshot(c,g);
  drag={id:c.id,pointerId:e.pointerId,x:e.clientX,y:e.clientY,axis:g.axis,moved:false,...mode,...snap};
  window.addEventListener('pointermove',moveDrag,true);window.addEventListener('pointerup',endDrag,true);window.addEventListener('pointercancel',endDrag,true);
}
function applyAdvanced(baseRoute,adv){return{...baseRoute,version:2,advanced:{lead:Math.round(adv.lead),center:Math.round(adv.center),tail:Math.round(adv.tail)}}}
function moveDrag(e){
  if(!drag||e.pointerId!==drag.pointerId)return;
  e.preventDefault();
  const c=connections.find(x=>x.id===drag.id);if(!c)return;
  const z=zoom(),dx=(e.clientX-drag.x)/z,dy=(e.clientY-drag.y)/z;
  if(Math.hypot(dx,dy)>2)drag.moved=true;
  if(!drag.moved)return;
  if(drag.kind==='master'){
    const delta=drag.axis==='h'?dx:dy;
    c.route={...drag.baseRoute,axis:drag.axis,offset:Math.round(drag.baseOffset+delta)};
  }else{
    const adv={...drag.baseAdvanced};
    if(drag.kind==='segment'){
      if(drag.key==='center')adv.center+=drag.axis==='h'?dy:dx;
      else adv[drag.key]+=drag.axis==='h'?dx:dy;
    }else if(drag.kind==='corner'){
      if(drag.legacyKey){
        adv[drag.legacyKey]+=drag.axis==='h'?dx:dy;
      }else if(drag.axis==='h'){
        if(drag.cornerIndex===0)adv.lead+=dx;
        if(drag.cornerIndex===1){adv.lead+=dx;adv.center+=dy}
        if(drag.cornerIndex===2){adv.tail+=dx;adv.center+=dy}
        if(drag.cornerIndex===3)adv.tail+=dx;
      }else{
        if(drag.cornerIndex===0)adv.lead+=dy;
        if(drag.cornerIndex===1){adv.lead+=dy;adv.center+=dx}
        if(drag.cornerIndex===2){adv.tail+=dy;adv.center+=dx}
        if(drag.cornerIndex===3)adv.tail+=dy;
      }
    }
    c.route=applyAdvanced(drag.baseRoute,adv);
  }
  scheduleDraw();
}
function simplifyRoute(route){
  if(!route?.advanced||typeof route.advanced!=='object')return route;
  const a=advancedValues(route)||{lead:0,center:0,tail:0};
  if(Math.abs(a.lead)<1&&Math.abs(a.center)<1&&Math.abs(a.tail)<1){const r={...route};delete r.advanced;delete r.version;return r}
  return route;
}
async function endDrag(e){
  if(!drag||e.pointerId!==drag.pointerId)return;
  window.removeEventListener('pointermove',moveDrag,true);window.removeEventListener('pointerup',endDrag,true);window.removeEventListener('pointercancel',endDrag,true);
  const d=drag;drag=null;
  if(!d.moved)return;
  const c=connections.find(x=>x.id===d.id);if(!c)return;
  c.route=simplifyRoute(c.route);
  setSync('Guardando…');
  try{await rest('connections',{id:`eq.${c.id}`},{method:'PATCH',body:{route:c.route}});setSync('Guardado')}
  catch{toast('No se pudo guardar el recorrido de la conexión');setSync('Guardado');await loadConnections()}
}
async function resolveBoard(){
  const sid=document.querySelector('#board .row[data-sid]')?.dataset.sid;
  if(sid){
    const sec=await rest('sections',{select:'page_id',id:`eq.${sid}`,limit:'1'}),pid=sec?.[0]?.page_id;
    if(pid){const pg=await rest('pages',{select:'board_id',id:`eq.${pid}`,limit:'1'});if(pg?.[0]?.board_id)return pg[0].board_id}
  }
  const title=$('#boardName')?.value?.trim();if(!title)return null;
  const rows=await rest('boards',{select:'id,title,updated_at',title:`eq.${title}`,order:'updated_at.desc',limit:'1'});
  return rows?.[0]?.id||null;
}
async function loadPermission(){
  editable=false;if(!boardId)return;
  const uid=userId();if(!uid)return;
  try{
    const b=await rest('boards',{select:'owner_id',id:`eq.${boardId}`,limit:'1'});
    if(b?.[0]?.owner_id===uid){editable=true;return}
    const m=await rest('board_members',{select:'role',board_id:`eq.${boardId}`,user_id:`eq.${uid}`,limit:'1'});
    editable=m?.[0]?.role==='editor';
  }catch{editable=false}
}
async function loadConnections(){
  if(!boardId)return;
  try{
    const rows=await rest('connections',{select:'id,board_id,from_section_id,to_section_id,route',board_id:`eq.${boardId}`,order:'created_at.asc'});
    connections=Array.isArray(rows)?rows:[];
    if(selectedId&&!connections.some(c=>c.id===selectedId))selectedId=null;
    scheduleDraw();
  }catch{connections=[];$('#boardView')?.classList.remove('phase15SmartReady')}
}
async function activate(){
  if(!visible())return;
  const n=++activation;
  try{
    const id=await resolveBoard();if(n!==activation||!id)return;
    if(boardId!==id){boardId=id;selectedId=null}
    await Promise.all([loadPermission(),loadConnections()]);if(n!==activation)return;
    ensure();scheduleDraw();
  }catch{}
}
function deactivate(){
  activation++;boardId=null;connections=[];selectedId=null;editable=false;drag=null;
  svg?.replaceChildren();hint?.classList.add('hidden');$('#boardView')?.classList.remove('phase15SmartReady');
}
function scheduleReload(){clearTimeout(reloadTimer);reloadTimer=setTimeout(()=>{if(boardId)loadConnections();else activate()},260)}
function bind(){
  ensure();
  const bv=$('#boardView'),board=$('#board'),orig=$('#connections'),z=$('#ztext');
  if(bv)new MutationObserver(()=>{if(visible())setTimeout(activate,80);else deactivate()}).observe(bv,{attributes:true,attributeFilter:['class']});
  if(board)new MutationObserver(muts=>{
    if(!visible())return;
    scheduleDraw();
    if(muts.some(m=>m.type==='childList')&&!boardId)scheduleReload();
  }).observe(board,{childList:true,subtree:true,attributes:true,attributeFilter:['style','class']});
  if(orig)new MutationObserver(()=>{if(!visible())return;scheduleDraw();const count=orig.querySelectorAll('.connection-path').length;if(count!==connections.length)scheduleReload()}).observe(orig,{childList:true});
  if(z)new MutationObserver(scheduleDraw).observe(z,{childList:true,subtree:true,characterData:true});
  window.addEventListener('resize',scheduleDraw,{passive:true});
  document.addEventListener('pointerdown',e=>{if(e.target.closest?.('.phase15ConnectorHit,.phase15ConnectorHandle,.phase15SegmentHandle,.phase15ConnectorElbow'))return;if(selectedId){selectedId=null;scheduleDraw()}},true);
  document.querySelector('#backDash')?.addEventListener('click',deactivate,true);
  if(visible())setTimeout(activate,120);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
