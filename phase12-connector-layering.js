(function(){
'use strict';

const NS='http://www.w3.org/2000/svg';
let observedSvg=null;
let observer=null;
let raf=0;
let lastSignature='';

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
function originalPaths(svg){return [...svg.querySelectorAll(':scope > path.spc-path')].filter(p=>!p.classList.contains('spc-layer-clone'))}
function sourceIsVertical(path){
  try{
    const len=path.getTotalLength();
    if(!len)return false;
    const a=path.getPointAtLength(0);
    const b=path.getPointAtLength(Math.min(28,Math.max(8,len*.08)));
    return Math.abs(b.y-a.y)>=Math.abs(b.x-a.x);
  }catch(_e){return false}
}
function signature(svg,paths,bg){
  return bg+'|'+paths.map(p=>[
    p.getAttribute('data-id')||'',
    p.getAttribute('d')||'',
    p.getAttribute('class')||'',
    p.getAttribute('marker-end')||''
  ].join('~')).join('||');
}
function makeClone(path,kind,bg){
  const clone=path.cloneNode(false);
  clone.classList.add('spc-layer-clone');
  clone.removeAttribute('data-id');
  clone.style.pointerEvents='none';
  if(kind==='under'){
    clone.removeAttribute('marker-end');
    clone.classList.remove('selected');
    clone.setAttribute('stroke',bg);
    const sw=parseFloat(getComputedStyle(path).strokeWidth)||2.4;
    clone.setAttribute('stroke-width',String(sw+4));
    clone.setAttribute('stroke-linecap','round');
    clone.setAttribute('stroke-linejoin','round');
    clone.setAttribute('fill','none');
    clone.style.filter='none';
  }
  return clone;
}
function rebuild(){
  raf=0;
  if(!boardOpen())return;
  const svg=$('#solarePageConnections');
  if(!svg)return;
  const paths=originalPaths(svg);
  const bg=canvasColor();
  const sig=signature(svg,paths,bg);
  const existing=$('#solareConnectorPriorityLayer',svg);
  if(sig===lastSignature&&existing)return;
  lastSignature=sig;
  existing?.remove();
  if(!paths.length)return;

  const layer=document.createElementNS(NS,'g');
  layer.id='solareConnectorPriorityLayer';
  layer.setAttribute('pointer-events','none');

  const horizontal=[];
  const vertical=[];
  for(const path of paths)(sourceIsVertical(path)?vertical:horizontal).push(path);

  // Paint horizontal source connectors first, then vertical source connectors.
  // Each clone gets a slim canvas-colored underlay so the top connector reads
  // clearly at crossings without changing the saved route or hit area.
  for(const path of [...horizontal,...vertical]){
    layer.appendChild(makeClone(path,'under',bg));
    layer.appendChild(makeClone(path,'over',bg));
  }
  svg.appendChild(layer);
}
function schedule(){if(raf)return;raf=requestAnimationFrame(rebuild)}
function attach(){
  const svg=$('#solarePageConnections');
  if(!svg||svg===observedSvg)return;
  observer?.disconnect();
  observedSvg=svg;
  observer=new MutationObserver(schedule);
  observer.observe(svg,{childList:true,subtree:false,attributes:true,attributeFilter:['d','class','marker-end']});
  lastSignature='';
  schedule();
}
function bind(){
  const root=$('#view')||document.body;
  new MutationObserver(()=>{attach();schedule()}).observe(root,{childList:true,subtree:true});
  window.addEventListener('resize',schedule);
  document.addEventListener('pointermove',schedule,{passive:true});
  document.addEventListener('pointerup',schedule,true);
  document.addEventListener('wheel',schedule,{passive:true});
  setInterval(()=>{attach();schedule()},900);
  attach();schedule();
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
