(function(){
'use strict';

const SUPABASE_URL='https://oixqitkoxwoglqfugorb.supabase.co';
const SUPABASE_KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
const SVG_NS='http://www.w3.org/2000/svg';
const deletedPairs=new Set();
let selected=null;
let raf=0;

function $(q){return document.querySelector(q)}
function boardOpen(){const v=$('#boardView');return !!v&&!v.classList.contains('hidden')}
function modalOpen(){const b=$('#backdrop');return !!b&&!b.classList.contains('hidden')}
function setSync(text){const el=$('#syncState');if(el)el.textContent=text}
function toast(text){const el=$('#toast');if(!el)return;el.textContent=text;el.classList.remove('hidden');clearTimeout(el._connectionDeleteTimer);el._connectionDeleteTimer=setTimeout(()=>el.classList.add('hidden'),2400)}
function pairKey(from,to){return `${from}|${to}`}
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

function screenPoint(path,length){
  try{
    const p=path.getPointAtLength(length);
    const m=path.getScreenCTM();
    if(!m)return null;
    if(typeof DOMPoint==='function')return new DOMPoint(p.x,p.y).matrixTransform(m);
    const pt=path.ownerSVGElement.createSVGPoint();pt.x=p.x;pt.y=p.y;return pt.matrixTransform(m);
  }catch(_e){return null}
}

function nearestSection(point){
  if(!point)return null;
  let best=null,bestDistance=Infinity;
  document.querySelectorAll('#board .row[data-sid]').forEach(row=>{
    const r=row.getBoundingClientRect();
    const cy=r.top+r.height/2;
    const points=[[r.left,cy],[r.right,cy]];
    for(const [x,y] of points){
      const d=Math.hypot(point.x-x,point.y-y);
      if(d<bestDistance){bestDistance=d;best=row.dataset.sid}
    }
  });
  return bestDistance<=48?best:null;
}

function pairFor(path){
  const total=path.getTotalLength?.()||0;
  if(!total)return null;
  const from=nearestSection(screenPoint(path,0));
  const to=nearestSection(screenPoint(path,total));
  return from&&to&&from!==to?{from,to}:null;
}

function deleteButton(){
  let btn=$('.solareConnectionDeleteBtn');
  if(btn)return btn;
  btn=document.createElement('button');
  btn.type='button';
  btn.className='solareConnectionDeleteBtn';
  btn.title='Eliminar conexión';
  btn.setAttribute('aria-label','Eliminar conexión');
  btn.textContent='×';
  btn.style.cssText='position:fixed;z-index:120;width:30px;height:30px;border:1px solid #d8dee6;background:#fff;color:#b42318;font:700 20px/26px system-ui,sans-serif;border-radius:6px;box-shadow:0 5px 16px rgba(17,24,39,.18);cursor:pointer;display:none;';
  btn.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation()});
  btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();removeSelected()});
  document.body.appendChild(btn);
  return btn;
}

function styleSelected(path,on){
  if(!path||!path.isConnected)return;
  if(on){
    path.style.strokeWidth='4';
    path.style.opacity='1';
    path.style.filter='drop-shadow(0 0 2px rgba(0,103,255,.35))';
  }else{
    path.style.strokeWidth='';
    path.style.opacity='';
    path.style.filter='';
  }
}

function positionButton(){
  const btn=deleteButton();
  const path=selected?.path;
  if(!path||!path.isConnected){btn.style.display='none';return}
  const total=path.getTotalLength?.()||0;
  const p=screenPoint(path,total/2);
  if(!p){btn.style.display='none';return}
  btn.style.left=`${Math.round(p.x-15)}px`;
  btn.style.top=`${Math.round(p.y-38)}px`;
  btn.style.display='block';
}

function clearSelection(){
  if(selected?.path)styleSelected(selected.path,false);
  selected=null;
  const btn=$('.solareConnectionDeleteBtn');if(btn)btn.style.display='none';
}

function selectConnection(path,pair){
  if(!boardOpen()||modalOpen())return;
  if(selected?.path&&selected.path!==path)styleSelected(selected.path,false);
  selected={...pair,path};
  styleSelected(path,true);
  positionButton();
  toast('Conexión seleccionada. Suprimir elimina solo esta línea.');
}

function removeVisual(path){
  if(!path)return;
  const hit=path.previousElementSibling?.classList?.contains('solareConnectionHit')?path.previousElementSibling:null;
  const dot=path.nextElementSibling?.classList?.contains('connection-end')?path.nextElementSibling:null;
  hit?.remove();dot?.remove();path.remove();
}

async function deleteDbPair(from,to,accessToken){
  const url=new URL(`${SUPABASE_URL}/rest/v1/connections`);
  url.searchParams.set('from_section_id',`eq.${from}`);
  url.searchParams.set('to_section_id',`eq.${to}`);
  const response=await fetch(url,{method:'DELETE',headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${accessToken}`,Prefer:'return=representation'}});
  if(!response.ok)throw new Error(`HTTP ${response.status}`);
  try{return await response.json()}catch(_e){return []}
}

async function removeSelected(){
  if(!selected)return;
  const current={...selected};
  const accessToken=token();
  if(!accessToken){toast('No se pudo validar tu sesión. No se eliminó la conexión.');return}
  setSync('Guardando…');
  try{
    let rows=await deleteDbPair(current.from,current.to,accessToken);
    if(!rows.length)rows=await deleteDbPair(current.to,current.from,accessToken);
    if(!rows.length)throw new Error('La conexión no fue encontrada');
    deletedPairs.add(pairKey(current.from,current.to));
    deletedPairs.add(pairKey(current.to,current.from));
    removeVisual(current.path);
    selected=null;
    const btn=$('.solareConnectionDeleteBtn');if(btn)btn.style.display='none';
    setSync('Guardado');
    toast('Conexión eliminada. No se modificó ninguna sección.');
    scheduleEnhance();
  }catch(err){
    setSync('Error al guardar');
    toast('No se pudo eliminar la conexión. Intenta nuevamente.');
    console.warn('SOLARE connection delete:',err?.message||err);
  }
}

function attachPath(path){
  if(path.dataset.solareConnectionSelectable==='1'){
    const pair={from:path.dataset.solareFrom,to:path.dataset.solareTo};
    if(pair.from&&pair.to&&deletedPairs.has(pairKey(pair.from,pair.to)))removeVisual(path);
    else if(selected&&pair.from===selected.from&&pair.to===selected.to){selected.path=path;styleSelected(path,true);positionButton()}
    return;
  }
  const pair=pairFor(path);if(!pair)return;
  path.dataset.solareConnectionSelectable='1';
  path.dataset.solareFrom=pair.from;
  path.dataset.solareTo=pair.to;
  if(deletedPairs.has(pairKey(pair.from,pair.to))){removeVisual(path);return}

  const hit=document.createElementNS(SVG_NS,'path');
  hit.setAttribute('class','solareConnectionHit');
  hit.setAttribute('d',path.getAttribute('d')||'');
  hit.setAttribute('fill','none');
  hit.setAttribute('stroke','transparent');
  hit.setAttribute('stroke-width','16');
  hit.setAttribute('pointer-events','stroke');
  hit.style.cursor='pointer';
  hit.dataset.solareFrom=pair.from;
  hit.dataset.solareTo=pair.to;
  hit.addEventListener('pointerdown',e=>{e.stopPropagation()});
  hit.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();selectConnection(path,pair)});
  path.parentNode?.insertBefore(hit,path);

  path.style.pointerEvents='stroke';
  path.style.cursor='pointer';
  path.addEventListener('pointerdown',e=>e.stopPropagation());
  path.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();selectConnection(path,pair)});
  if(selected&&pair.from===selected.from&&pair.to===selected.to){selected.path=path;styleSelected(path,true);positionButton()}
}

function enhance(){
  raf=0;
  if(!boardOpen())return;
  const svg=$('#connections');if(!svg)return;
  svg.querySelectorAll('path.connection-path').forEach(attachPath);
}
function scheduleEnhance(){if(raf)return;raf=requestAnimationFrame(enhance)}

function bind(){
  deleteButton();
  const svg=$('#connections');
  if(svg){
    new MutationObserver(scheduleEnhance).observe(svg,{childList:true,subtree:false,attributes:true});
  }
  document.addEventListener('pointerdown',e=>{
    if(e.target.closest?.('.solareConnectionHit,.connection-path,.solareConnectionDeleteBtn'))return;
    clearSelection();
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key!=='Delete'&&e.key!=='Backspace')return;
    if(!selected||!boardOpen()||modalOpen())return;
    const target=e.target;
    const typing=['INPUT','TEXTAREA','SELECT'].includes(target?.tagName)||target?.isContentEditable;
    const sel=window.getSelection?.();
    if(typing||(sel&&!sel.isCollapsed))return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    removeSelected();
  },true);
  window.addEventListener('resize',()=>{scheduleEnhance();positionButton()});
  document.addEventListener('wheel',()=>{if(selected)requestAnimationFrame(positionButton)},{passive:true});
  document.addEventListener('pointerup',()=>{if(selected)requestAnimationFrame(positionButton)},true);
  scheduleEnhance();
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
