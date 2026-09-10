(function(){
'use strict';

const NS='http://www.w3.org/2000/svg';
let observedSvg=null;
let observer=null;
let rootObserver=null;
let applying=false;

function $(q,r=document){return r.querySelector(q)}
function boardOpen(){const v=$('#boardView');return !!v&&!v.classList.contains('hidden')}
function canvasColor(){
  const candidates=[$('#work'),$('#view'),document.body];
  for(const el of candidates){
    if(!el)continue;
    const c=getComputedStyle(el).backgroundColor;
    if(c&&c!=='transparent'&&!/^rgba\([^)]*,\s*0\s*\)$/.test(c))return c;
  }
  return '#ffffff';
}
function originalPaths(svg){
  return [...svg.querySelectorAll(':scope > path.spc-path')]
    .filter(p=>!p.classList.contains('spc-priority-underlay'));
}
function sourceIsVertical(path){
  try{
    const len=path.getTotalLength();
    if(!len)return false;
    const a=path.getPointAtLength(0);
    const b=path.getPointAtLength(Math.min(30,Math.max(10,len*.08)));
    return Math.abs(b.y-a.y)>=Math.abs(b.x-a.x);
  }catch(_e){return false}
}
function underlayFor(path,bg){
  const clone=path.cloneNode(false);
  clone.removeAttribute('data-id');
  clone.removeAttribute('marker-end');
  clone.classList.remove('spc-path','selected');
  clone.classList.add('spc-priority-underlay');
  const sw=parseFloat(getComputedStyle(path).strokeWidth)||2.4;
  clone.style.pointerEvents='none';
  clone.style.fill='none';
  clone.style.stroke=bg;
  clone.style.strokeWidth=`${sw+3.4}px`;
  clone.style.strokeLinecap='round';
  clone.style.strokeLinejoin='round';
  clone.style.filter='none';
  return clone;
}
function reconnectObserver(svg){
  if(!observer)return;
  observer.observe(svg,{childList:true,subtree:false});
}
function applyPriority(){
  const svg=$('#solarePageConnections');
  if(!svg||!boardOpen()||applying)return;
  const paths=originalPaths(svg);
  if(!paths.length)return;

  applying=true;
  observer?.disconnect();
  try{
    // Remove the previous experimental layer and any stale helper paths.
    $('#solareConnectorPriorityLayer',svg)?.remove();
    svg.querySelectorAll(':scope > .spc-layer-clone,:scope > .spc-priority-underlay').forEach(el=>el.remove());

    const horizontal=[];
    const vertical=[];
    for(const path of paths)(sourceIsVertical(path)?vertical:horizontal).push(path);

    // SVG paint order follows DOM order. Draw horizontal connectors first.
    horizontal.forEach(path=>svg.appendChild(path));

    // Then draw vertical source branches with a small canvas-colored underlay.
    // This makes the branch coming from the parent window visually cross OVER
    // horizontal lines instead of being cut by them.
    const bg=canvasColor();
    vertical.forEach(path=>{
      svg.appendChild(underlayFor(path,bg));
      svg.appendChild(path);
    });

    // Editing UI must always stay above connector strokes.
    svg.querySelectorAll(':scope > .spc-preview,:scope > .spc-segment-handle').forEach(el=>svg.appendChild(el));
  }finally{
    reconnectObserver(svg);
    applying=false;
  }
}
function attach(){
  const svg=$('#solarePageConnections');
  if(!svg)return;
  if(svg!==observedSvg){
    observer?.disconnect();
    observedSvg=svg;
    observer=new MutationObserver(()=>{
      // MutationObserver runs before paint, so the priority order is applied
      // in the same render cycle and does not visibly flash between states.
      applyPriority();
    });
    reconnectObserver(svg);
  }
  applyPriority();
}
function bind(){
  const root=$('#view')||document.body;
  rootObserver=new MutationObserver(()=>attach());
  rootObserver.observe(root,{childList:true,subtree:true});
  attach();
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
