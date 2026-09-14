(function(){
'use strict';

const PREFIX='__SOLARE_TEXT_V1__:';
let textMode=false;
let pending=null;

const $=(q,r=document)=>r.querySelector(q);
const $$=(q,r=document)=>[...r.querySelectorAll(q)];

function boardOpen(){const v=$('#boardView');return !!v&&!v.classList.contains('hidden')}
function toast(msg){const t=$('#toast');if(!t)return;t.textContent=msg;t.classList.remove('hidden');clearTimeout(t._textToolTimer);t._textToolTimer=setTimeout(()=>t.classList.add('hidden'),1800)}

function ensureStyle(){
  if($('#solareTextToolStyle'))return;
  const st=document.createElement('style');
  st.id='solareTextToolStyle';
  st.textContent=`
    .tool[data-solare-text-tool="1"] b{font:700 16px/1.1 Georgia,serif!important}
    #board .note-card.solare-text-item{background:transparent!important;border:1px dashed transparent!important;box-shadow:none!important;border-radius:6px!important;padding:5px 24px 5px 18px!important;width:260px!important;min-height:36px!important;height:auto!important;overflow:visible!important}
    #board .note-card.solare-text-item:hover,#board .note-card.solare-text-item:focus-within{border-color:#cbd5e1!important;background:rgba(255,255,255,.72)!important}
    #board .note-card.solare-text-item textarea{display:block!important;width:100%!important;min-height:28px!important;height:28px;box-sizing:border-box!important;border:0!important;outline:0!important;background:transparent!important;resize:none!important;overflow:hidden!important;padding:0!important;margin:0!important;color:#172033!important;font:600 18px/1.35 Inter,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif!important;letter-spacing:-.01em!important}
    #board .note-card.solare-text-item textarea::placeholder{color:#94a3b8!important}
    #board .note-card.solare-text-item .note-delete{right:2px!important;top:3px!important;width:20px!important;height:20px!important;border-radius:4px!important;background:#fff!important;border:1px solid #dbe3ec!important;color:#64748b!important;opacity:0!important;transition:opacity .14s ease!important}
    #board .note-card.solare-text-item:hover .note-delete,#board .note-card.solare-text-item:focus-within .note-delete{opacity:1!important}
    .solare-text-handle{position:absolute;left:2px;top:10px;width:12px;height:18px;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:12px;line-height:1;cursor:grab;opacity:0;user-select:none;touch-action:none}
    .solare-text-item:hover .solare-text-handle,.solare-text-item:focus-within .solare-text-handle{opacity:1}
    .solare-text-handle:active{cursor:grabbing}
    #work.solare-text-cursor,#work.solare-text-cursor *{cursor:text!important}
    #work.solare-text-cursor .solare-text-item textarea{cursor:text!important}
    #work.solare-text-cursor .solare-text-item .solare-text-handle{cursor:grab!important}
  `;
  document.head.appendChild(st);
}

function ensureButton(){
  const tools=$('.tools');if(!tools)return null;
  let btn=$('.tool[data-solare-text-tool="1"]',tools);
  if(btn)return btn;
  btn=document.createElement('button');
  btn.className='tool';
  btn.type='button';
  btn.dataset.solareTextTool='1';
  btn.title='Texto libre (T)';
  btn.innerHTML='<b>T</b>Texto';
  const note=$('.tool[data-tool="note"]',tools);
  if(note)note.after(btn);else tools.appendChild(btn);
  btn.addEventListener('click',e=>{
    e.preventDefault();e.stopPropagation();
    activateText();
  });
  return btn;
}

function setVisualMode(on){
  const btn=ensureButton();
  textMode=!!on;
  if(btn)btn.classList.toggle('active',textMode);
  $('#work')?.classList.toggle('solare-text-cursor',textMode);
}

function activateText(){
  const select=$('.tool[data-tool="select"]');
  if(select)select.click();
  $$('.tools .tool').forEach(b=>b.classList.remove('active'));
  setVisualMode(true);
  toast('Haz clic donde quieras colocar el texto');
}

function deactivateText(){setVisualMode(false)}

function autoSize(ta){
  if(!ta)return;
  ta.style.height='28px';
  ta.style.height=Math.max(28,ta.scrollHeight)+'px';
}

function decorate(card){
  if(!card||card.dataset.solareTextReady==='1')return;
  const ta=$('textarea',card);if(!ta)return;
  const raw=ta.value||'';
  if(!raw.startsWith(PREFIX))return;
  card.dataset.solareTextReady='1';
  card.classList.add('solare-text-item');
  ta.dataset.solareTextEditor='1';
  ta.value=raw.slice(PREFIX.length);
  ta.placeholder='Escribe texto…';
  if(!$('.solare-text-handle',card)){
    const h=document.createElement('span');
    h.className='solare-text-handle';
    h.textContent='⠿';
    h.title='Arrastra para mover';
    card.appendChild(h);
  }
  autoSize(ta);
}

function initializeNewText(card){
  const ta=$('textarea',card);if(!ta)return false;
  card.classList.add('solare-text-item');
  card.dataset.solareTextReady='1';
  ta.dataset.solareTextEditor='1';
  ta.value=PREFIX+'Texto';
  ta.dispatchEvent(new Event('input',{bubbles:true}));
  queueMicrotask(()=>{
    if(!ta.isConnected)return;
    if(ta.value.startsWith(PREFIX))ta.value=ta.value.slice(PREFIX.length);
    autoSize(ta);
    ta.focus();ta.select();
  });
  if(!$('.solare-text-handle',card)){
    const h=document.createElement('span');h.className='solare-text-handle';h.textContent='⠿';h.title='Arrastra para mover';card.appendChild(h);
  }
  return true;
}

function scan(){
  const cards=$$('#board .note-card');
  cards.forEach(decorate);
  if(!pending)return;
  const fresh=cards.find(c=>!pending.before.has(c.dataset.nid||'')&&$('textarea',c)?.value==='');
  if(fresh&&initializeNewText(fresh)){
    pending=null;
    toast('Texto creado');
  }
}

function requestTextAt(e){
  const work=$('#work');
  const note=$('.tool[data-tool="note"]');
  if(!work||!note)return;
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
  if(board)new MutationObserver(scan).observe(board,{childList:true,subtree:true});

  const work=$('#work');
  if(work)work.addEventListener('pointerdown',e=>{
    if(!textMode||!boardOpen())return;
    if(e.button!==0)return;
    if(e.target.closest?.('.solare-text-item'))return;
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
    requestTextAt(e);
  },true);

  document.addEventListener('input',e=>{
    const ta=e.target?.closest?.('textarea[data-solare-text-editor="1"]');
    if(!ta)return;
    const plain=ta.value.startsWith(PREFIX)?ta.value.slice(PREFIX.length):ta.value;
    const start=ta.selectionStart??plain.length,end=ta.selectionEnd??plain.length;
    if(!ta.value.startsWith(PREFIX))ta.value=PREFIX+plain;
    queueMicrotask(()=>{
      if(!ta.isConnected)return;
      if(ta.value.startsWith(PREFIX))ta.value=ta.value.slice(PREFIX.length);
      try{ta.setSelectionRange(Math.min(start,ta.value.length),Math.min(end,ta.value.length))}catch(_){ }
      autoSize(ta);
    });
  },true);

  document.addEventListener('click',e=>{
    const tool=e.target.closest?.('.tools .tool');
    if(tool&&tool.dataset.solareTextTool!=='1'&&textMode)deactivateText();
  },true);

  document.addEventListener('keydown',e=>{
    if(!boardOpen())return;
    const typing=['INPUT','TEXTAREA'].includes(e.target?.tagName)||e.target?.isContentEditable;
    if(typing)return;
    if(e.key.toLowerCase()==='t'){
      e.preventDefault();e.stopPropagation();activateText();return;
    }
    if(e.key==='Escape'&&textMode)deactivateText();
  },true);
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
