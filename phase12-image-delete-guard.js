(function(){
'use strict';
const $=q=>document.querySelector(q);
let selected=null;

function desc(){return $('#desc')}
function setSync(text){const el=$('#syncState');if(el)el.textContent=text}
function toast(text){const el=$('#toast');if(!el)return;el.textContent=text;el.classList.remove('hidden');clearTimeout(el._imgDeleteTimer);el._imgDeleteTimer=setTimeout(()=>el.classList.add('hidden'),2200)}
function save(){const d=desc();if(!d)return;d.dispatchEvent(new Event('input',{bubbles:true}));setSync('Guardando…')}
function isImageSelected(){return !!selected&&selected.isConnected&&desc()?.contains(selected)}
function clear(){selected=null}
function removeSelected(){
  if(!isImageSelected())return false;
  const img=selected;
  const parent=img.parentNode;
  const next=img.nextSibling;
  img.remove();
  // Limpia un salto vacío creado junto a la imagen, sin tocar el resto del contenido.
  if(next&&next.nodeName==='BR'&&parent&&parent.contains(next)) next.remove();
  clear();
  save();
  toast('Imagen eliminada. El resto de la sección se mantiene.');
  return true;
}

function ensureDeleteButton(){
  const overlay=document.querySelector('.solareSafeImageOverlayV2');
  if(!overlay||overlay.querySelector('.solareImageDeleteBtn'))return;
  const btn=document.createElement('button');
  btn.type='button';
  btn.className='solareImageDeleteBtn';
  btn.title='Eliminar imagen';
  btn.setAttribute('aria-label','Eliminar imagen');
  btn.textContent='×';
  btn.style.cssText='position:absolute;right:-14px;top:-38px;width:28px;height:28px;border:1px solid #d1d5db;background:#fff;color:#b91c1c;font-size:20px;font-weight:700;line-height:24px;border-radius:4px;pointer-events:auto;box-shadow:0 2px 8px rgba(0,0,0,.12);cursor:pointer;';
  btn.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation()});
  btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();removeSelected()});
  overlay.appendChild(btn);
}

function syncSelectedFromOverlay(){
  const overlay=document.querySelector('.solareSafeImageOverlayV2');
  if(!overlay||overlay.classList.contains('hidden'))return;
  const d=desc();if(!d)return;
  // V2 dibuja el overlay exactamente sobre la imagen seleccionada; obtenemos la imagen bajo el centro.
  const r=overlay.getBoundingClientRect();
  const x=Math.max(0,Math.min(innerWidth-1,r.left+r.width/2));
  const y=Math.max(0,Math.min(innerHeight-1,r.top+r.height/2));
  overlay.style.visibility='hidden';
  const el=document.elementFromPoint(x,y);
  overlay.style.visibility='';
  const img=el?.closest?.('#desc img');
  if(img)selected=img;
}

function bind(){
  const d=desc();if(!d)return;
  d.addEventListener('click',e=>{if(e.target?.tagName==='IMG'){selected=e.target;setTimeout(ensureDeleteButton,0)}} ,true);
  document.addEventListener('click',e=>{
    if(e.target?.tagName==='IMG'&&d.contains(e.target)){selected=e.target;setTimeout(ensureDeleteButton,0);return}
    if(!e.target.closest?.('.solareSafeImageOverlayV2')&&!e.target.closest?.('#desc'))clear();
  },true);

  document.addEventListener('keydown',e=>{
    if(e.key!=='Delete'&&e.key!=='Backspace')return;
    syncSelectedFromOverlay();
    if(!isImageSelected())return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    removeSelected();
  },true);

  const bodyObserver=new MutationObserver(()=>ensureDeleteButton());
  bodyObserver.observe(document.body,{childList:true,subtree:true});
  ensureDeleteButton();
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
