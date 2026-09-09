(function(){
'use strict';
const $=q=>document.querySelector(q);
let selected=null;

function desc(){return $('#desc')}
function overlay(){return document.querySelector('.solareSafeImageOverlayV2')}
function setSync(text){const el=$('#syncState');if(el)el.textContent=text}
function toast(text){const el=$('#toast');if(!el)return;el.textContent=text;el.classList.remove('hidden');clearTimeout(el._imgDeleteTimer);el._imgDeleteTimer=setTimeout(()=>el.classList.add('hidden'),2200)}
function save(){const d=desc();if(!d)return;d.dispatchEvent(new Event('input',{bubbles:true}));setSync('Guardando…')}
function isImageSelected(){return !!selected&&selected.isConnected&&desc()?.contains(selected)}
function clear({hideOverlay=true}={}){selected=null;if(hideOverlay)overlay()?.classList.add('hidden')}

function nodeInsideDesc(node){
  const d=desc();if(!d||!node)return false;
  const el=node.nodeType===1?node:node.parentElement;
  return !!el&&d.contains(el);
}
function hasTextSelection(){
  const sel=window.getSelection();
  if(!sel||!sel.rangeCount||sel.isCollapsed)return false;
  const r=sel.getRangeAt(0);
  return nodeInsideDesc(r.startContainer)&&nodeInsideDesc(r.endContainer);
}

function removeSelected(){
  if(!isImageSelected())return false;
  const img=selected;
  const parent=img.parentNode;
  const next=img.nextSibling;
  img.remove();
  // Limpia únicamente el salto vacío asociado a la imagen.
  if(next&&next.nodeName==='BR'&&parent&&parent.contains(next))next.remove();
  clear();
  save();
  toast('Imagen eliminada. El resto de la sección se mantiene.');
  return true;
}

function ensureDeleteButton(){
  const ov=overlay();
  if(!ov||ov.querySelector('.solareImageDeleteBtn'))return;
  const btn=document.createElement('button');
  btn.type='button';
  btn.className='solareImageDeleteBtn';
  btn.title='Eliminar imagen';
  btn.setAttribute('aria-label','Eliminar imagen');
  btn.textContent='×';
  btn.style.cssText='position:absolute;right:-14px;top:-38px;width:28px;height:28px;border:1px solid #d1d5db;background:#fff;color:#b91c1c;font-size:20px;font-weight:700;line-height:24px;border-radius:4px;pointer-events:auto;box-shadow:0 2px 8px rgba(0,0,0,.12);cursor:pointer;';
  btn.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation()});
  btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();removeSelected()});
  ov.appendChild(btn);
}

function syncSelectedFromOverlay(){
  const ov=overlay();
  if(!ov||ov.classList.contains('hidden'))return;
  const d=desc();if(!d)return;
  const r=ov.getBoundingClientRect();
  const x=Math.max(0,Math.min(innerWidth-1,r.left+r.width/2));
  const y=Math.max(0,Math.min(innerHeight-1,r.top+r.height/2));
  ov.style.visibility='hidden';
  const el=document.elementFromPoint(x,y);
  ov.style.visibility='';
  const img=el?.closest?.('#desc img');
  if(img)selected=img;
}

function bind(){
  const d=desc();if(!d)return;

  // Una interacción con texto cancela inmediatamente la selección de imagen.
  d.addEventListener('pointerdown',e=>{
    if(e.target?.tagName==='IMG')return;
    clear();
  },true);

  d.addEventListener('click',e=>{
    if(e.target?.tagName==='IMG'){
      selected=e.target;
      setTimeout(ensureDeleteButton,0);
      return;
    }
    clear();
  },true);

  document.addEventListener('selectionchange',()=>{
    if(hasTextSelection())clear();
  });

  document.addEventListener('click',e=>{
    if(e.target?.tagName==='IMG'&&d.contains(e.target)){
      selected=e.target;
      setTimeout(ensureDeleteButton,0);
      return;
    }
    if(e.target.closest?.('#desc')){
      if(e.target?.tagName!=='IMG')clear();
      return;
    }
    if(!e.target.closest?.('.solareSafeImageOverlayV2'))clear();
  },true);

  document.addEventListener('keydown',e=>{
    if(e.key!=='Delete'&&e.key!=='Backspace')return;

    // Si el usuario seleccionó texto, nunca interceptamos el borrado.
    // El navegador/editor debe borrar exclusivamente ese texto.
    if(hasTextSelection()){
      clear();
      return;
    }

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
