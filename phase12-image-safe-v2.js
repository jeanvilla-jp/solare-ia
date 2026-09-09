(function(){
'use strict';

const SUPABASE_URL='https://oixqitkoxwoglqfugorb.supabase.co';
const SUPABASE_KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
const BUCKET='section-images';
const DEFAULT_WIDTH=520;
const MIN_WIDTH=120;
const MAX_FILE=10*1024*1024;
const TYPES=new Set(['image/jpeg','image/png','image/webp','image/gif']);
const $=q=>document.querySelector(q);

let activeSectionId=null;
let selected=null;
let overlay=null;
let badge=null;
let drag=null;
let raf=0;
let converting=new WeakSet();

function modalOpen(){const b=$('#backdrop');return !!b&&!b.classList.contains('hidden')}
function desc(){return $('#desc')}
function setSync(text){const el=$('#syncState');if(el)el.textContent=text}
function toast(text){const el=$('#toast');if(!el)return;el.textContent=text;el.classList.remove('hidden');clearTimeout(el._imgSafeV2);el._imgSafeV2=setTimeout(()=>el.classList.add('hidden'),2400)}
function dispatchSave(){const d=desc();if(d)d.dispatchEvent(new Event('input',{bubbles:true}))}

function token(){
  try{
    const exact=localStorage.getItem('sb-oixqitkoxwoglqfugorb-auth-token');
    if(exact){const v=JSON.parse(exact);const t=v?.access_token||v?.currentSession?.access_token||v?.session?.access_token;if(t)return t}
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i)||'';if(!/^sb-.*-auth-token$/.test(key))continue;
      const raw=localStorage.getItem(key);if(!raw)continue;
      const v=JSON.parse(raw),t=v?.access_token||v?.currentSession?.access_token||v?.session?.access_token;if(t)return t;
    }
  }catch(_e){}
  return null;
}
function userId(){
  const t=token();if(!t)return null;
  try{
    const p=t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
    const json=decodeURIComponent(atob(p.padEnd(Math.ceil(p.length/4)*4,'=')).split('').map(c=>'%'+c.charCodeAt(0).toString(16).padStart(2,'0')).join(''));
    return JSON.parse(json)?.sub||null;
  }catch(_e){return null}
}
function contentMax(){
  const d=desc();if(!d)return DEFAULT_WIDTH;
  const cs=getComputedStyle(d);const pad=(parseFloat(cs.paddingLeft)||0)+(parseFloat(cs.paddingRight)||0);
  return Math.max(MIN_WIDTH,d.clientWidth-pad-6);
}
function naturalMax(img){return img?.naturalWidth>0?img.naturalWidth:Infinity}
function clampWidth(v,img=selected){return Math.round(Math.max(MIN_WIDTH,Math.min(Number(v)||DEFAULT_WIDTH,contentMax(),naturalMax(img))))}
function storedWidth(img){
  const raw=img?.dataset?.solareWidth;
  const n=raw?Number(raw):0;
  return Number.isFinite(n)&&n>=MIN_WIDTH?n:0;
}
function applyWidth(img,width,{save=false}={}){
  if(!img||img.tagName!=='IMG')return false;
  const next=clampWidth(width,img);
  img.removeAttribute('width');img.removeAttribute('height');
  img.style.width=next+'px';img.style.height='auto';img.style.maxWidth='100%';img.draggable=false;
  img.dataset.solareWidth=String(next);
  if(save)dispatchSave();
  return true;
}
function normalizeImage(img,{save=false,forceDefault=false}={}){
  const d=desc();if(!d||!img||img.tagName!=='IMG'||!d.contains(img))return false;
  const saved=storedWidth(img);
  const target=(!forceDefault&&saved)?saved:DEFAULT_WIDTH;
  const before=`${img.style.width}|${img.style.height}|${img.style.maxWidth}|${img.dataset.solareWidth||''}|${img.getAttribute('width')||''}`;
  applyWidth(img,target,{save:false});
  const after=`${img.style.width}|${img.style.height}|${img.style.maxWidth}|${img.dataset.solareWidth||''}|${img.getAttribute('width')||''}`;
  const changed=before!==after;
  if(changed&&save)dispatchSave();
  return changed;
}
function normalizeAll({save=false}={}){
  const d=desc();if(!d)return;
  let changed=false;
  d.querySelectorAll('img').forEach(img=>{if(normalizeImage(img))changed=true;maybePersistTemporaryImage(img)});
  if(changed&&save)dispatchSave();
  scheduleOverlay();
}

function ensureOverlay(){
  if(overlay?.isConnected)return;
  const old=document.getElementById('solareSafeImageStyles');if(old)old.remove();
  const style=document.createElement('style');style.id='solareSafeImageStylesV2';style.textContent=`
    #desc img{cursor:pointer;vertical-align:middle;display:inline-block}
    .solareSafeImageOverlayV2{position:fixed;z-index:1000;border:2px solid #0067ff;pointer-events:none;box-sizing:border-box}
    .solareSafeImageOverlayV2.hidden{display:none!important}
    .solareSafeImageHandleV2{position:absolute;width:14px;height:14px;background:#fff;border:2px solid #0067ff;border-radius:3px;pointer-events:auto;box-sizing:border-box;box-shadow:0 1px 3px rgba(0,0,0,.12)}
    .solareSafeImageHandleV2[data-dir="nw"]{left:-8px;top:-8px;cursor:nwse-resize}
    .solareSafeImageHandleV2[data-dir="ne"]{right:-8px;top:-8px;cursor:nesw-resize}
    .solareSafeImageHandleV2[data-dir="se"]{right:-8px;bottom:-8px;cursor:nwse-resize}
    .solareSafeImageHandleV2[data-dir="sw"]{left:-8px;bottom:-8px;cursor:nesw-resize}
    .solareSafeImageBadgeV2{position:absolute;left:50%;bottom:-31px;transform:translateX(-50%);background:#111827;color:#fff;font-size:11px;font-weight:700;padding:4px 7px;border-radius:4px;white-space:nowrap;pointer-events:none}
  `;document.head.appendChild(style);
  overlay=document.createElement('div');overlay.className='solareSafeImageOverlayV2 hidden';
  ['nw','ne','se','sw'].forEach(dir=>{const h=document.createElement('span');h.className='solareSafeImageHandleV2';h.dataset.dir=dir;h.addEventListener('pointerdown',startResize);overlay.appendChild(h)});
  badge=document.createElement('span');badge.className='solareSafeImageBadgeV2';overlay.appendChild(badge);document.body.appendChild(overlay);
}
function selectImage(img){
  if(!modalOpen()||!desc()?.contains(img))return;
  selected=img;normalizeImage(img);ensureOverlay();overlay.classList.remove('hidden');updateOverlay();
}
function deselect(){selected=null;drag=null;if(overlay)overlay.classList.add('hidden')}
function updateOverlay(){
  if(!selected||!selected.isConnected||!modalOpen()){deselect();return}
  const r=selected.getBoundingClientRect();if(!r.width||!r.height){deselect();return}
  overlay.style.left=r.left+'px';overlay.style.top=r.top+'px';overlay.style.width=r.width+'px';overlay.style.height=r.height+'px';
  if(badge)badge.textContent=`${Math.round(r.width)} × ${Math.round(r.height)} px`;
}
function scheduleOverlay(){cancelAnimationFrame(raf);raf=requestAnimationFrame(updateOverlay)}
function startResize(e){
  if(!selected)return;e.preventDefault();e.stopPropagation();
  const r=selected.getBoundingClientRect();
  drag={pointerId:e.pointerId,dir:e.currentTarget.dataset.dir,x:e.clientX,y:e.clientY,w:r.width,ratio:r.width/Math.max(r.height,1)};
  e.currentTarget.setPointerCapture?.(e.pointerId);
  window.addEventListener('pointermove',moveResize,true);window.addEventListener('pointerup',endResize,true);window.addEventListener('pointercancel',endResize,true);
}
function moveResize(e){
  if(!drag||e.pointerId!==drag.pointerId||!selected)return;e.preventDefault();
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y,d=drag.dir;
  const sx=d.includes('e')?dx:-dx,sy=(d.includes('s')?dy:-dy)*drag.ratio;
  const delta=Math.abs(sx)>=Math.abs(sy)?sx:sy;
  const next=clampWidth(drag.w+delta,selected);
  selected.style.width=next+'px';selected.style.height='auto';selected.style.maxWidth='100%';selected.dataset.solareWidth=String(next);
  scheduleOverlay();
}
function endResize(e){
  if(!drag||e.pointerId!==drag.pointerId)return;
  window.removeEventListener('pointermove',moveResize,true);window.removeEventListener('pointerup',endResize,true);window.removeEventListener('pointercancel',endResize,true);
  drag=null;dispatchSave();setSync('Guardando…');scheduleOverlay();
}

function savedRangeFromSelection(){
  const d=desc(),sel=window.getSelection();if(!d||!sel||!sel.rangeCount)return null;
  const r=sel.getRangeAt(0),node=r.commonAncestorContainer.nodeType===1?r.commonAncestorContainer:r.commonAncestorContainer.parentElement;
  return node&&d.contains(node)?r.cloneRange():null;
}
function rangeFromPoint(x,y){
  const d=desc();if(!d)return null;let r=null;
  if(document.caretRangeFromPoint)r=document.caretRangeFromPoint(x,y);
  else if(document.caretPositionFromPoint){const p=document.caretPositionFromPoint(x,y);if(p){r=document.createRange();r.setStart(p.offsetNode,p.offset);r.collapse(true)}}
  if(!r)return null;const node=r.commonAncestorContainer.nodeType===1?r.commonAncestorContainer:r.commonAncestorContainer.parentElement;return node&&d.contains(node)?r:null;
}
function insertImage(url,range){
  const d=desc();if(!d||!modalOpen())return false;
  const img=document.createElement('img');img.src=url;img.alt='';applyWidth(img,DEFAULT_WIDTH);
  const br=document.createElement('br');
  if(range){try{range.deleteContents();range.insertNode(br);range.insertNode(img)}catch(_e){d.append(img,br)}}else d.append(img,br);
  img.addEventListener('load',()=>{applyWidth(img,DEFAULT_WIDTH,{save:true});selectImage(img)},{once:true});
  dispatchSave();selectImage(img);return true;
}
function extFor(type){return type==='image/png'?'png':type==='image/webp'?'webp':type==='image/gif'?'gif':'jpg'}
async function uploadImage(file,sectionId){
  if(!file||!TYPES.has(file.type))throw new Error('Usa PNG, JPG, WEBP o GIF.');
  if(file.size>MAX_FILE)throw new Error('La imagen debe pesar menos de 10 MB.');
  const accessToken=token(),uid=userId();if(!accessToken||!uid)throw new Error('Tu sesión no está disponible para subir imágenes.');
  const safeSection=(sectionId||'section').replace(/[^a-zA-Z0-9_-]/g,'');
  const id=crypto.randomUUID?.()||`${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const path=`${uid}/${safeSection}/${Date.now()}-${id}.${extFor(file.type)}`;
  const encoded=path.split('/').map(encodeURIComponent).join('/');
  const response=await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${encoded}`,{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${accessToken}`,'Content-Type':file.type,'x-upsert':'false','cache-control':'3600'},body:file});
  if(!response.ok){let detail='';try{detail=(await response.json())?.message||''}catch(_e){}throw new Error(detail||`No se pudo subir la imagen (${response.status}).`)}
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${encoded}`;
}
async function handleFiles(files,range){
  const images=[...(files||[])].filter(f=>TYPES.has(f.type));if(!images.length)return;
  const sectionId=activeSectionId;setSync('Subiendo imagen…');
  try{
    for(const file of images){
      const url=await uploadImage(file,sectionId);
      if(!modalOpen()||activeSectionId!==sectionId)throw new Error('La sección cambió antes de terminar la subida.');
      insertImage(url,range);range=null;
    }
    setSync('Guardando…');toast(images.length===1?'Imagen añadida.':'Imágenes añadidas.');
  }catch(err){setSync('Guardado');toast(err?.message||'No se pudo añadir la imagen.');console.warn('SOLARE safe image v2:',err)}
}
async function maybePersistTemporaryImage(img){
  if(!img||converting.has(img))return;
  const src=img.getAttribute('src')||'';
  if(!/^blob:|^data:image\//i.test(src))return;
  converting.add(img);
  try{
    const response=await fetch(src);const blob=await response.blob();
    if(!TYPES.has(blob.type)||blob.size>MAX_FILE)return;
    const file=new File([blob],`clipboard.${extFor(blob.type)}`,{type:blob.type});
    setSync('Subiendo imagen…');
    const url=await uploadImage(file,activeSectionId);
    img.src=url;normalizeImage(img);dispatchSave();setSync('Guardando…');
  }catch(err){console.warn('SOLARE temporary image persistence:',err)}finally{converting.delete(img)}
}

function bind(){
  ensureOverlay();const d=desc();if(!d)return;
  d.addEventListener('click',e=>{if(e.target?.tagName==='IMG'){e.preventDefault();e.stopPropagation();selectImage(e.target)}});
  d.addEventListener('paste',e=>{
    const files=[...(e.clipboardData?.files||[])].filter(f=>TYPES.has(f.type));
    if(!files.length){setTimeout(()=>normalizeAll({save:true}),0);setTimeout(()=>normalizeAll({save:true}),120);return}
    const r=savedRangeFromSelection();e.preventDefault();handleFiles(files,r);
  });
  d.addEventListener('dragover',e=>{if([...(e.dataTransfer?.items||[])].some(i=>i.kind==='file'&&TYPES.has(i.type)))e.preventDefault()});
  d.addEventListener('drop',e=>{
    const files=[...(e.dataTransfer?.files||[])].filter(f=>TYPES.has(f.type));if(!files.length)return;
    const r=rangeFromPoint(e.clientX,e.clientY)||savedRangeFromSelection();e.preventDefault();handleFiles(files,r);
  });
  new MutationObserver(muts=>{
    if(!modalOpen())return;
    let added=false;
    muts.forEach(m=>m.addedNodes.forEach(n=>{
      if(n.nodeType!==1)return;
      if(n.tagName==='IMG'){normalizeImage(n);maybePersistTemporaryImage(n);added=true}
      n.querySelectorAll?.('img').forEach(img=>{normalizeImage(img);maybePersistTemporaryImage(img);added=true});
    }));
    if(added){dispatchSave();scheduleOverlay()}
  }).observe(d,{childList:true,subtree:true});

  document.addEventListener('click',e=>{
    const row=e.target.closest?.('.row[data-sid]');
    if(row){activeSectionId=row.dataset.sid;setTimeout(()=>normalizeAll({save:true}),100);return}
    if(e.target.closest?.('#modalClose')||e.target===$('#backdrop')){deselect();return}
    if(selected&&!e.target.closest?.('.solareSafeImageOverlayV2')&&e.target!==selected&&!e.target.closest?.('#desc'))deselect();
  },true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')deselect()},true);
  $('.modalMain')?.addEventListener('scroll',scheduleOverlay,{passive:true});
  window.addEventListener('resize',()=>{normalizeAll();scheduleOverlay()},{passive:true});
  const backdrop=$('#backdrop');
  if(backdrop)new MutationObserver(()=>{
    if(backdrop.classList.contains('hidden'))deselect();
    else setTimeout(()=>normalizeAll({save:true}),110);
  }).observe(backdrop,{attributes:true,attributeFilter:['class']});
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
