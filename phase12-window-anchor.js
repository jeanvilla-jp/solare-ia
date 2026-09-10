(function(){
'use strict';

let raf=0;

function $(q,root=document){return root.querySelector(q)}
function boardOpen(){const v=$('#boardView');return !!v&&!v.classList.contains('hidden')}
function svgPointFromScreen(svg,x,y){
  try{
    const ctm=svg.getScreenCTM();
    if(!ctm)return null;
    const inv=ctm.inverse();
    if(typeof DOMPoint==='function'){
      const p=new DOMPoint(x,y).matrixTransform(inv);
      return{x:p.x,y:p.y};
    }
    const p=svg.createSVGPoint();p.x=x;p.y=y;const r=p.matrixTransform(inv);return{x:r.x,y:r.y};
  }catch(_e){return null}
}
function center(rect){return{x:rect.left+rect.width/2,y:rect.top+rect.height/2}}
function anchorFor(rect,toward){
  const c=center(rect),dx=toward.x-c.x,dy=toward.y-c.y;
  if(Math.abs(dx)>=Math.abs(dy))return{x:dx>=0?rect.right:rect.left,y:c.y,axis:'x',dir:dx>=0?1:-1};
  return{x:c.x,y:dy>=0?rect.bottom:rect.top,axis:'y',dir:dy>=0?1:-1};
}
function curve(a,b){
  const dist=Math.hypot(b.x-a.x,b.y-a.y);
  const bend=Math.max(52,Math.min(220,dist*.42));
  let c1x=a.x,c1y=a.y,c2x=b.x,c2y=b.y;
  if(a.axis==='x')c1x+=a.dir*bend;else c1y+=a.dir*bend;
  if(b.axis==='x')c2x+=b.dir*bend;else c2y+=b.dir*bend;
  return`M ${a.x} ${a.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${b.x} ${b.y}`;
}
function pairedHit(path){
  const prev=path.previousElementSibling;
  return prev?.classList?.contains('solareConnectionHit')?prev:null;
}
function pairedDot(path){
  const next=path.nextElementSibling;
  return next?.classList?.contains('connection-end')?next:null;
}
function adjustPath(path){
  const svg=path.ownerSVGElement;if(!svg)return false;
  const hit=pairedHit(path);
  const from=path.dataset.solareFrom||hit?.dataset.solareFrom;
  const to=path.dataset.solareTo||hit?.dataset.solareTo;
  if(!from||!to)return false;
  const fromRow=document.querySelector(`#board .row[data-sid="${CSS.escape(from)}"]`);
  const toRow=document.querySelector(`#board .row[data-sid="${CSS.escape(to)}"]`);
  if(!fromRow||!toRow)return false;
  const fromWindow=fromRow.closest('.window'),toWindow=toRow.closest('.window');
  if(!fromWindow||!toWindow||fromWindow===toWindow)return false;
  const fromHead=$('.titlebar',fromWindow),toHead=$('.titlebar',toWindow);
  if(!fromHead||!toHead)return false;

  const fr=fromHead.getBoundingClientRect(),tr=toHead.getBoundingClientRect();
  const fc=center(fr),tc=center(tr);
  const fa=anchorFor(fr,tc),ta=anchorFor(tr,fc);
  const fp=svgPointFromScreen(svg,fa.x,fa.y),tp=svgPointFromScreen(svg,ta.x,ta.y);
  if(!fp||!tp)return false;
  const a={...fa,...fp},b={...ta,...tp};
  const d=curve(a,b);
  path.setAttribute('d',d);
  path.dataset.solareWindowAnchored='1';
  if(hit)hit.setAttribute('d',d);
  const dot=pairedDot(path);
  if(dot){dot.setAttribute('cx',String(b.x));dot.setAttribute('cy',String(b.y));}
  return true;
}
function sync(){
  raf=0;if(!boardOpen())return;
  const svg=$('#connections');if(!svg)return;
  let pending=false;
  svg.querySelectorAll('path.connection-path').forEach(path=>{if(!adjustPath(path))pending=true;});
  if(pending)setTimeout(schedule,40);
}
function schedule(){if(raf)return;raf=requestAnimationFrame(sync)}
function bind(){
  const svg=$('#connections');
  if(svg)new MutationObserver(schedule).observe(svg,{childList:true,subtree:false,attributes:true,attributeFilter:['d','data-solare-from','data-solare-to']});
  const board=$('#board');
  if(board)new MutationObserver(schedule).observe(board,{childList:true,subtree:true,attributes:true,attributeFilter:['style']});
  window.addEventListener('resize',schedule);
  document.addEventListener('pointermove',schedule,true);
  document.addEventListener('pointerup',schedule,true);
  document.addEventListener('wheel',schedule,{passive:true});
  schedule();
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();

(function(){
  if(document.querySelector('script[data-solare-manual-page-connectors]'))return;
  const s=document.createElement('script');
  s.src='./phase12-manual-page-connectors.js?v=20260910a';
  s.dataset.solareManualPageConnectors='1';
  document.head.appendChild(s);
})();

(function(){
  if(document.querySelector('script[data-solare-whimsical-native-v2]'))return;
  const s=document.createElement('script');
  s.src='./phase12-whimsical-native-v2.js?v=20260910b';
  s.dataset.solareWhimsicalNativeV2='1';
  document.head.appendChild(s);
})();

(function(){
  if(document.querySelector('script[data-solare-whimsical-bridge]'))return;
  const s=document.createElement('script');
  s.src='./phase12-whimsical-bridge.js?v=20260910a';
  s.dataset.solareWhimsicalBridge='1';
  document.head.appendChild(s);
})();

(function(){
  if(document.querySelector('script[data-solare-connector-layering]'))return;
  const s=document.createElement('script');
  s.src='./phase12-connector-layering.js?v=20260910a';
  s.dataset.solareConnectorLayering='1';
  document.head.appendChild(s);
})();
