(function(){
'use strict';

const PREFIX='__SOLARE_TEXT_V1__:';
const REGISTRY_KEY='solare:text-note-ids:v1';
let textMode=false;
let pending=null;

const $=(q,r=document)=>r.querySelector(q);
const $$=(q,r=document)=>[...r.querySelectorAll(q)];

function boardOpen(){const v=$('#boardView');return !!v&&!v.classList.contains('hidden')}
function toast(msg){const t=$('#toast');if(!t)return;t.textContent=msg;t.classList.remove('hidden');clearTimeout(t._textToolTimer);t._textToolTimer=setTimeout(()=>t.classList.add('hidden'),1800)}
function registry(){try{return new Set(JSON.parse(localStorage.getItem(REGISTRY_KEY)||'[]'))}catch(_){return new Set()}}
function saveRegistry(set){try{localStorage.setItem(REGISTRY_KEY,JSON.stringify([...set]))}catch(_){}}
function remember(id){if(!id)return;const r=registry();if(!r.has(id)){r.add(id);saveRegistry(r)}}
function forget(id){if(!id)return;const r=registry();if(r.delete(id))saveRegistry(r)}
function isRemembered(id){return !!id&&registry().has(id)}

function ensureStyle(){
  if($('#solareTextToolStyle'))return;
  const st=document.createElement('style');
  st.id='solareTextToolStyle';
  st.textContent=`
    .tool[data-solare-text-tool="1"] b{font:700 16px/1.1 Georgia,serif!important}
    #board .note-card.solare-text-item{background:transparent!important;background-color:transparent!important;border:1px dashed transparent!important;box-shadow:none!important;border-radius:5px!important;padding:4px 24px 4px 17px!important;width:auto!important;min-width:90px!important;max-width:560px!important;height:auto!important;min-height:32px!important;overflow:visible!important}
    #board .note-card.solare-text-item:hover,#board .note-card.solare-text-item:focus-within{background:rgba(255,255,255,.78)!important;border-color:#cbd5e1!important}
    #board .note-card.solare-text-item>textarea{display:none!important;visibility:hidden!important;position:absolute!important;pointer-events:none!important;width:1px!important;height:1px!important;opacity:0!important}
    #board .solare-text-editor{display:block;min-width:70px;max-width:520px;min-height:24px;outline:0;background:transparent;color:#172033;font:600 18px/1.35 Inter,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:-.01em;white-space:pre-wrap;overflow-wrap:anywhere;cursor:text}
    #board .solare-text-editor:empty:before{content:'Escribe texto…';color:#94a3b8;font-weight:500}
    #board .note-card.solare-text-item .note-delete{right:1px!important;top:2px!important;width:20px!important;height:20px!important;border-radius:4px!important;background:#fff!important;border:1px solid #dbe3ec!important;color:#64748b!important;opacity:0!important;transition:opacity .14s ease!important}
    #board .note-card.solare-text-item:hover .note-delete,#board .note-card.solare-text-item:focus-within .note-delete,#board .note-card.solare-text-item.solareMultiSelected .note-delete{opacity:1!important}
    .solare-text-handle{position:absolute;left:1px;top:8px;width:12px;height:18px;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:12px;line-height:1;cursor:grab;opacity:0;user-select:none;touch-action:none}
    .solare-text-item:hover .solare-text-handle,.solare-text-item:focus-within .solare-text-handle,.solare-text-item.solareMultiSelected .solare-text-handle{opacity:1}
    .solare-text-handle:active{cursor:grabbing}
    #work.solare-text-cursor,#work.solare-text-cursor *{cursor:text!important}
    #work.solare-text-cursor .solare-text-item .solare-text-handle{cursor:grab!important}
  `;
  document.head.appendChild(st);
}

function ensureButton(){
  const tools=$('.tools');if(!tools)return null;
  let btn=$('.tool[data-solare-text-tool="1"]',tools);
  if(btn)return btn;
  btn=document.createElement('button');
  btn.className='tool';btn.type='button';btn.dataset.solareTextTool='1';btn.title='Texto libre (T)';btn.innerHTML='<b>T</b>Texto';
  const note=$('.tool[data-tool="note"]',tools);
  if(note)note.after(btn);else tools.appendChild(btn);
  btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();activateText()});
  return btn;
}

function setVisualMode(on){const btn=ensureButton();textMode=!!on;if(btn)btn.classList.toggle('active',textMode);$('#work')?.classList.toggle('solare-text-cursor',textMode)}
function activateText(){const select=$('.tool[data-tool="select"]');if(select)select.click();$$('.tools .tool').forEach(b=>b.classList.remove('active'));setVisualMode(true);toast('Haz clic donde quieras colocar el texto')}
function deactivateText(){setVisualMode(false)}

function plainFromStorage(storage){const raw=storage?.value||'';return raw.startsWith(PREFIX)?raw.slice(PREFIX.length):raw}
function setCaretAll(el){try{const r=document.createRange();r.selectNodeContents(el);const s=getSelection();s.removeAllRanges();s.addRange(r)}catch(_){}}
function syncStorage(card,editor){
  const storage=$('textarea',card);if(!storage)return;
  const plain=(editor.innerText||'').replace(/\r/g,'');
  const encoded=PREFIX+plain;
  if(storage.value!==encoded){storage.value=encoded;storage.dispatchEvent(new Event('input',{bubbles:true}))}
  remember(card.dataset.nid||'');
}

function ensureEditor(card,visibleText){
  let editor=$('.solare-text-editor',card);
  if(!editor){
    editor=document.createElement('div');editor.className='solare-text-editor';editor.contentEditable='true';editor.spellcheck=true;editor.setAttribute('role','textbox');editor.setAttribute('aria-multiline','true');
    const del=$('.note-delete',card);if(del)card.insertBefore(editor,del);else card.appendChild(editor);
    editor.addEventListener('pointerdown',e=>e.stopPropagation());
    editor.addEventListener('input',()=>syncStorage(card,editor));
    editor.addEventListener('blur',()=>syncStorage(card,editor));
    editor.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();editor.blur()}});
  }
  if(editor.dataset.loaded!=='1'){
    editor.textContent=visibleText||'';editor.dataset.loaded='1';
  }
  return editor;
}

function decorate(card,force=false){
  if(!card)return false;
  const storage=$('textarea',card);if(!storage)return false;
  const id=card.dataset.nid||'';
  const raw=storage.value||'';
  const known=raw.startsWith(PREFIX)||isRemembered(id)||force;
  if(!known)return false;
  remember(id);
  card.classList.add('solare-text-item');card.dataset.solareTextReady='1';
  const editor=ensureEditor(card,plainFromStorage(storage));
  if(!raw.startsWith(PREFIX))syncStorage(card,editor);
  if(!$('.solare-text-handle',card)){
    const h=document.createElement('span');h.className='solare-text-handle';h.textContent='⠿';h.title='Arrastra para mover';card.appendChild(h);
  }
  const del=$('.note-delete',card);
  if(del&&!del.dataset.solareTextDeleteBound){
    del.dataset.solareTextDeleteBound='1';
    del.addEventListener('click',()=>forget(id),true);
  }
  return true;
}

function initializeNewText(card){
  const storage=$('textarea',card);if(!storage)return false;
  remember(card.dataset.nid||'');
  storage.value=PREFIX+'Texto';
  storage.dispatchEvent(new Event('input',{bubbles:true}));
  if(!decorate(card,true))return false;
  const editor=$('.solare-text-editor',card);
  if(editor){editor.textContent='Texto';editor.dataset.loaded='1';editor.focus();setCaretAll(editor)}
  return true;
}

function scan(){
  const cards=$$('#board .note-card');
  cards.forEach(c=>decorate(c));
  if(!pending)return;
  const fresh=cards.find(c=>!pending.before.has(c.dataset.nid||'')&&($('textarea',c)?.value||'')==='');
  if(fresh&&initializeNewText(fresh)){pending=null;toast('Texto creado')}
}

function requestTextAt(e){
  const work=$('#work'),note=$('.tool[data-tool="note"]');if(!work||!note)return;
  const before=new Set($$('#board .note-card').map(c=>c.dataset.nid||''));
  pending={before,createdAt:Date.now()};
  note.click();
  const ev=new PointerEvent('pointerdown',{bubbles:true,cancelable:true,clientX:e.clientX,clientY:e.clientY,button:0,pointerId:997,pointerType:'mouse',isPrimary:true});
  work.dispatchEvent(ev);
  deactivateText();
  setTimeout(()=>{if(pending&&Date.now()-pending.createdAt>3500){pending=null;toast('No se pudo crear el texto')}},3600);
}

function bind(){
  ensureStyle();ensureButton();scan();
  const board=$('#board');
  if(board)new MutationObserver(()=>scan()).observe(board,{childList:true,subtree:true});

  const work=$('#work');
  if(work)work.addEventListener('pointerdown',e=>{
    if(!textMode||!boardOpen()||e.button!==0)return;
    if(e.target.closest?.('.solare-text-item'))return;
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();requestTextAt(e);
  },true);

  document.addEventListener('focusin',e=>{const card=e.target?.closest?.('#board .note-card');if(card)decorate(card)},true);
  document.addEventListener('pointerup',()=>requestAnimationFrame(scan),true);

  document.addEventListener('click',e=>{
    const tool=e.target.closest?.('.tools .tool');
    if(tool&&tool.dataset.solareTextTool!=='1'&&textMode)deactivateText();
  },true);

  document.addEventListener('keydown',e=>{
    if(!boardOpen())return;
    const typing=['INPUT','TEXTAREA'].includes(e.target?.tagName)||e.target?.isContentEditable;
    if(typing)return;
    if(e.key.toLowerCase()==='t'){e.preventDefault();e.stopPropagation();activateText();return}
    if(e.key==='Escape'&&textMode)deactivateText();
  },true);
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
