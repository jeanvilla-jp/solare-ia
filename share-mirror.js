(function(){
'use strict';

const URL='https://oixqitkoxwoglqfugorb.supabase.co';
const KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
const NS='http://www.w3.org/2000/svg';
const REFRESH_MS=1800;
const PREFIX_V1='__SOLARE_TEXT_V1__:';
const PREFIX_V2='__SOLARE_TEXT_V2__:';
const FONT_MAP={
  inter:'Inter,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
  arial:'Arial,Helvetica,sans-serif',
  georgia:'Georgia,"Times New Roman",serif',
  times:'"Times New Roman",Times,serif',
  courier:'"Courier New",Courier,monospace'
};

let pageConnections=[];
let timer=null;
let inflight=false;
let lastSignature='';
let raf=0;

const $=(q,r=document)=>r.querySelector(q);
const $$=(q,r=document)=>[...r.querySelectorAll(q)];

function token(){
  let raw=(location.hash||'').replace(/^#/,'').trim();
  if(raw.startsWith('token='))raw=raw.slice(6);
  try{raw=decodeURIComponent(raw)}catch(_e){}
  return /^[0-9a-f]{64}$/i.test(raw)?raw.toLowerCase():null;
}

async function requestPageConnections(){
  const t=token();
  if(!t)return [];
  const res=await fetch(`${URL}/rest/v1/rpc/get_public_page_connections`,{
    method:'POST',
    headers:{apikey:KEY,'Content-Type':'application/json',Accept:'application/json'},
    body:JSON.stringify({p_token:t}),
    cache:'no-store',
    referrerPolicy:'no-referrer'
  });
  if(!res.ok)throw new Error(`page_connections_${res.status}`);
  let data=await res.json();
  if(data&&typeof data==='object'&&!Array.isArray(data)&&Array.isArray(data.get_public_page_connections))data=data.get_public_page_connections;
  return Array.isArray(data)?data:[];
}

function layer(){
  let svg=$('#sharePageConnections');
  if(svg)return svg;
  const view=$('#shareView'),board=$('#shareBoard');
  if(!view||!board)return null;
  svg=document.createElementNS(NS,'svg');
  svg.id='sharePageConnections';
  svg.setAttribute('width','8000');
  svg.setAttribute('height','6000');
  svg.setAttribute('aria-hidden','true');
  view.insertBefore(svg,board);
  return svg;
}

function svgPointFromScreen(svg,x,y){
  try{
    const m=svg.getScreenCTM();
    if(!m)return{x,y};
    const p=svg.createSVGPoint();
    p.x=x;p.y=y;
    const r=p.matrixTransform(m.inverse());
    return{x:r.x,y:r.y};
  }catch(_e){return{x,y}}
}

function headerPoint(pageId,side){
  const svg=layer();
  if(!svg)return null;
  const page=$(`#shareBoard .shareWindow[data-page-id="${CSS.escape(pageId)}"]`);
  if(!page)return null;const head=$('.shareWindowTitle',page);if(!head)return null;
  const p=window.solareConnectorGeometry.anchorPoint(page.getBoundingClientRect(),head.getBoundingClientRect(),side);
  return svgPointFromScreen(svg,p.x,p.y);
}

function offset(p,side,d=34){
  if(side==='top')return{x:p.x,y:p.y-d};
  if(side==='bottom')return{x:p.x,y:p.y+d};
  if(side==='left')return{x:p.x-d,y:p.y};
  return{x:p.x+d,y:p.y};
}

function cleanPoints(points){
  const out=[];
  for(const p of points||[]){
    if(!p||!Number.isFinite(+p.x)||!Number.isFinite(+p.y))continue;
    const q={x:Math.round((+p.x)*100)/100,y:Math.round((+p.y)*100)/100};
    const last=out[out.length-1];
    if(last&&Math.abs(last.x-q.x)<.1&&Math.abs(last.y-q.y)<.1)continue;
    out.push(q);
  }
  let changed=true;
  while(changed&&out.length>2){
    changed=false;
    for(let i=1;i<out.length-1;i++){
      const a=out[i-1],b=out[i],c=out[i+1];
      if((Math.abs(a.x-b.x)<.1&&Math.abs(b.x-c.x)<.1)||(Math.abs(a.y-b.y)<.1&&Math.abs(b.y-c.y)<.1)){
        out.splice(i,1);changed=true;break;
      }
    }
  }
  return out;
}

function autoInterior(start,end,fromSide,toSide){
  if(fromSide==='bottom'&&toSide==='top'){const route=window.solareConnectorGeometry.downward(start,end);if(route)return route.slice(1,-1)}
  const a=offset(start,fromSide),b=offset(end,toSide);
  let pts=[a];
  const fh=fromSide==='left'||fromSide==='right';
  const th=toSide==='left'||toSide==='right';
  if(fh&&th){const mx=(a.x+b.x)/2;pts.push({x:mx,y:a.y},{x:mx,y:b.y})}
  else if(!fh&&!th){const my=(a.y+b.y)/2;pts.push({x:a.x,y:my},{x:b.x,y:my})}
  else if(fh)pts.push({x:b.x,y:a.y});
  else pts.push({x:a.x,y:b.y});
  pts.push(b);
  return cleanPoints(pts);
}

function fullPoints(c){
  const start=headerPoint(c.from_page_id,c.from_side);
  const end=headerPoint(c.to_page_id,c.to_side);
  if(!start||!end)return null;
  const wp=window.solareConnectorGeometry.validWaypoints(c.route?.waypoints,start,end,c.from_side,c.to_side)||autoInterior(start,end,c.from_side,c.to_side);
  return cleanPoints([start,...wp,end]);
}

function roundedPath(points,radius=10){
  if(!points?.length)return'';
  if(points.length===1)return`M ${points[0].x} ${points[0].y}`;
  let d=`M ${points[0].x} ${points[0].y}`;
  for(let i=1;i<points.length;i++){
    const cur=points[i];
    if(i===points.length-1){d+=` L ${cur.x} ${cur.y}`;continue}
    const prev=points[i-1],next=points[i+1];
    const l1=Math.hypot(cur.x-prev.x,cur.y-prev.y),l2=Math.hypot(next.x-cur.x,next.y-cur.y);
    const rr=Math.min(radius,l1/2,l2/2);
    if(rr<.5){d+=` L ${cur.x} ${cur.y}`;continue}
    const before={x:cur.x+(prev.x-cur.x)*(rr/l1),y:cur.y+(prev.y-cur.y)*(rr/l1)};
    const after={x:cur.x+(next.x-cur.x)*(rr/l2),y:cur.y+(next.y-cur.y)*(rr/l2)};
    d+=` L ${before.x} ${before.y} Q ${cur.x} ${cur.y} ${after.x} ${after.y}`;
  }
  return d;
}

function ensureMarker(svg){
  const defs=document.createElementNS(NS,'defs');
  const marker=document.createElementNS(NS,'marker');
  marker.id='sharePageArrow';
  marker.setAttribute('viewBox','0 0 10 10');
  marker.setAttribute('refX','9');
  marker.setAttribute('refY','5');
  marker.setAttribute('markerWidth','6');
  marker.setAttribute('markerHeight','6');
  marker.setAttribute('orient','auto-start-reverse');
  const p=document.createElementNS(NS,'path');
  p.setAttribute('d','M 0 0 L 10 5 L 0 10 z');
  p.setAttribute('fill','var(--accent,#8b5cf6)');
  marker.appendChild(p);defs.appendChild(marker);svg.appendChild(defs);
}

function renderPageConnections(){
  raf=0;
  const svg=layer();
  if(!svg)return;
  svg.innerHTML='';
  ensureMarker(svg);
  for(const c of pageConnections){
    const points=fullPoints(c);
    if(!points?.length)continue;
    const path=document.createElementNS(NS,'path');
    path.setAttribute('class','sharePageConnection');
    path.setAttribute('d',roundedPath(points));
    if(c.arrow_end!==false)path.setAttribute('marker-end','url(#sharePageArrow)');
    svg.appendChild(path);
  }
}

function scheduleRender(){
  if(raf)return;
  raf=requestAnimationFrame(()=>requestAnimationFrame(renderPageConnections));
}

function parseFreeText(raw){
  if(raw.startsWith(PREFIX_V2)){
    try{
      const d=JSON.parse(raw.slice(PREFIX_V2.length));
      const size=Math.max(10,Math.min(72,parseInt(d?.size,10)||18));
      const font=FONT_MAP[d?.font]||FONT_MAP.inter;
      return{text:String(d?.text??''),size,font};
    }catch(_e){return null}
  }
  if(raw.startsWith(PREFIX_V1))return{text:raw.slice(PREFIX_V1.length),size:18,font:FONT_MAP.inter};
  return null;
}

function decorateNotes(){
  $$('#shareBoard .shareNote').forEach(el=>{
    if(el.dataset.solareMirrorText==='1')return;
    const parsed=parseFreeText(el.textContent||'');
    if(!parsed)return;
    el.dataset.solareMirrorText='1';
    el.classList.add('shareFreeText');
    el.textContent=parsed.text;
    el.style.fontSize=`${parsed.size}px`;
    el.style.fontFamily=parsed.font;
  });
}

function syncDom(){
  decorateNotes();
  scheduleRender();
}

async function refreshConnections(){
  clearTimeout(timer);timer=null;
  if(inflight){timer=setTimeout(refreshConnections,REFRESH_MS);return}
  if(document.hidden){timer=setTimeout(refreshConnections,4500);return}
  inflight=true;
  try{
    const data=await requestPageConnections();
    let sig='';
    try{sig=JSON.stringify(data)}catch(_e){}
    pageConnections=data;
    if(sig!==lastSignature){lastSignature=sig;scheduleRender()}
    decorateNotes();
  }catch(err){
    console.warn('SOLARE shared page connections:',err?.message||err);
  }finally{
    inflight=false;
    timer=setTimeout(refreshConnections,REFRESH_MS);
  }
}

function boot(){
  layer();
  const board=$('#shareBoard');
  if(board)new MutationObserver(syncDom).observe(board,{childList:true,subtree:true});
  const view=$('#shareView');
  if(view)new MutationObserver(scheduleRender).observe(view,{attributes:true,attributeFilter:['style']});
  window.addEventListener('resize',scheduleRender);
  window.addEventListener('focus',()=>{clearTimeout(timer);timer=setTimeout(refreshConnections,60)});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){clearTimeout(timer);timer=setTimeout(refreshConnections,60)}});
  window.addEventListener('hashchange',()=>{
    pageConnections=[];
    lastSignature='';
    clearTimeout(timer);
    timer=setTimeout(refreshConnections,60);
  });
  refreshConnections();
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
else boot();
})();