(function(){
'use strict';

const PREFIX_V1='__SOLARE_TEXT_V1__:';
const PREFIX_V2='__SOLARE_TEXT_V2__:';
const REGISTRY_KEY='solare:text-note-ids:v1';
const DEFAULT_SIZE=18;
const DEFAULT_FONT='inter';
const FONT_MAP={
  inter:'Inter,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
  arial:'Arial,Helvetica,sans-serif',
  georgia:'Georgia,"Times New Roman",serif',
  times:'"Times New Roman",Times,serif',
  courier:'"Courier New",Courier,monospace'
};
let textMode=false;
let pending=null;
let activeCard=null;
let formatBar=null;

const $=(q,r=document)=>r.querySelector(q);
const $$=(q,r=document)=>[...r.querySelectorAll(q)];

function boardOpen(){const v=$('#boardView');return !!v&&!v.classList.contains('hidden')}
function toast(msg){const t=$('#toast');if(!t)return;t.textContent=msg;t.classList.remove('hidden');clearTimeout(t._textToolTimer);t._textToolTimer=setTimeout(()=>t.classList.add('hidden'),1800)}
function registry(){try{return new Set(JSON.parse(localStorage.getItem(REGISTRY_KEY)||'[]'))}catch(_){return new Set()}}
function saveRegistry(set){try{localStorage.setItem(REGISTRY_KEY,JSON.stringify([...set]))}catch(_){}}
function remember(id){if(!id)return;const r=registry();if(!r.has(id)){r.add(id);saveRegistry(r)}}
function forget(id){if(!id)return;const r=registry();if(r.delete(id))saveRegistry(r)}
function isRemembered(id){return !!id&&registry().has(id)}
function clampSize(v){const n=parseInt(v,10);return Number.isFinite(n)?Math.max(10,Math.min(72,n)):DEFAULT_SIZE}
function safeFont(v){return FONT_MAP[v]?v:DEFAULT_FONT}

function parseStorage(storage){
  const raw=storage?.value||'';
  if(raw.startsWith(PREFIX_V2)){
    try{
      const data=JSON.parse(raw.slice(PREFIX_V2.length));
      return{text:String(data?.text??''),size:clampSize(data?.size),font:safeFont(data?.font),version:2,width:data.width?Math.max(90,Math.min(1600,Number(data.width))):0 ,height:Number(data.height)||0,bg:/^#[0-9a-f]{6}$/i.test(data.bg||'')?data.bg:'transparent'};
    }catch(_){ }
  }
  if(raw.startsWith(PREFIX_V1))return{text:raw.slice(PREFIX_V1.length),size:DEFAULT_SIZE,font:DEFAULT_FONT,version:1};
  return{text:raw,size:DEFAULT_SIZE,font:DEFAULT_FONT,version:0};
}
function encodeStorage(text,size,font,extra={}){return PREFIX_V2+JSON.stringify({text,size:clampSize(size),font:safeFont(font),...extra})}

function ensureStyle(){
  if($('#solareTextToolStyle'))return;
  const st=document.createElement('style');
  st.id='solareTextToolStyle';
  st.textContent=`
    .tool[data-solare-text-tool="1"] b{font:700 16px/1.1 Georgia,serif!important}
    #board .note-card.solare-text-item{background:transparent!important;background-color:transparent!important;border:1px dashed transparent!important;box-shadow:none!important;border-radius:5px!important;padding:4px 24px 4px 17px!important;width:auto!important;min-width:90px!important;max-width:700px!important;height:auto!important;min-height:32px!important;overflow:visible!important}
    #board .note-card.solare-text-item:hover,#board .note-card.solare-text-item:focus-within{background:rgba(255,255,255,.78)!important;border-color:#cbd5e1!important}
    #board .note-card.solare-text-item>textarea{display:none!important;visibility:hidden!important;position:absolute!important;pointer-events:none!important;width:1px!important;height:1px!important;opacity:0!important}
    #board .solare-text-editor{display:block;min-width:70px;max-width:660px;min-height:24px;outline:0;background:transparent;color:#172033;font-weight:600;line-height:1.35;letter-spacing:-.01em;white-space:pre-wrap;overflow-wrap:anywhere;cursor:text}
    #board .solare-text-editor:empty:before{content:'Escribe texto…';color:#94a3b8;font-weight:500}
    #board .note-card.solare-text-item > .note-delete{display:none!important;pointer-events:none!important}
    #board .note-card.solare-text-item .note-delete{right:1px!important;top:2px!important;width:20px!important;height:20px!important;border-radius:4px!important;background:#fff!important;border:1px solid #dbe3ec!important;color:#64748b!important;opacity:0!important;transition:opacity .14s ease!important}
    #board .note-card.solare-text-item:hover .note-delete,#board .note-card.solare-text-item:focus-within .note-delete,#board .note-card.solare-text-item.solareMultiSelected .note-delete{opacity:1!important}
    .solare-text-handle{position:absolute;left:1px;top:8px;width:12px;height:18px;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:12px;line-height:1;cursor:grab;opacity:0;user-select:none;touch-action:none}
    .solare-text-item:hover .solare-text-handle,.solare-text-item:focus-within .solare-text-handle,.solare-text-item.solareMultiSelected .solare-text-handle{opacity:1}
    .solare-text-handle:active{cursor:grabbing}
    #work.solare-text-cursor,#work.solare-text-cursor *{cursor:text!important}
    #work.solare-text-cursor .solare-text-item .solare-text-handle{cursor:grab!important}
    .solare-text-formatbar{position:fixed;z-index:120;display:none;align-items:center;gap:6px;padding:6px;background:#fff;border:1px solid #dbe3ec;border-radius:7px;box-shadow:0 8px 24px rgba(15,23,42,.14);font:12px/1.2 Inter,system-ui,sans-serif}
    .solare-text-formatbar.show{display:flex}
    .solare-text-formatbar select,.solare-text-formatbar input{height:30px;border:1px solid #dbe3ec;background:#fff;border-radius:5px;color:#172033;font:600 12px/1 Inter,system-ui,sans-serif;outline:none}
    .solare-text-formatbar select{padding:0 24px 0 8px}
    .solare-text-formatbar input{width:48px;padding:0 6px;text-align:center}
    .solare-text-formatbar .unit{color:#64748b;margin-left:-3px;margin-right:2px;font-weight:600}
    .solare-text-formatbar button{height:30px;min-width:30px;border:1px solid #dbe3ec;background:#fff;border-radius:5px;color:#334155;cursor:pointer;font:700 15px/1 Inter,system-ui,sans-serif}
    .solare-text-formatbar button:hover{background:#f8fafc}
    .solare-note-move{position:absolute;left:4px;top:3px;width:24px;height:22px;z-index:5;display:grid;place-items:center;cursor:grab;touch-action:none;user-select:none;background:rgba(255,255,255,.85);border-radius:4px;color:#475569}
    .solare-text-resize{position:absolute;z-index:6;right:-4px;width:9px;height:9px;border:1px solid #0067ff;background:white;display:none;touch-action:none}
    .solare-resize-x{top:50%;cursor:ew-resize}.solare-resize-xy{bottom:-4px;cursor:nwse-resize}
    .solare-text-item.solareTextActive .solare-text-resize,.solare-text-item.solareMultiSelected .solare-text-resize{display:block}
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

function ensureFormatBar(){
  if(formatBar?.isConnected)return formatBar;
  const bar=document.createElement('div');bar.className='solare-text-formatbar';bar.dataset.solareTextFormat='1';
  bar.innerHTML=`<select class="solare-font" aria-label="Tipografía"><option value="inter">Inter</option><option value="arial">Arial</option><option value="georgia">Georgia</option><option value="times">Times New Roman</option><option value="courier">Courier New</option></select><button type="button" class="solare-size-down" title="Reducir tamaño">−</button><input class="solare-size" type="number" min="10" max="72" step="1" aria-label="Tamaño de texto"><span class="unit">px</span><button type="button" class="solare-size-up" title="Aumentar tamaño">＋</button>`;
  bar.insertAdjacentHTML('beforeend','<input type="color" class="solare-bg" title="Color de fondo" aria-label="Color de fondo"><button type="button" class="solare-clear-bg" title="Sin fondo">∅</button>');document.body.appendChild(bar);formatBar=bar;$('.solare-bg',bar).addEventListener('input',e=>{if(activeCard){activeCard.dataset.solareBg=e.target.value;applyBox(activeCard);syncStorage(activeCard,$('.solare-text-editor',activeCard))}});$('.solare-clear-bg',bar).onclick=()=>{if(activeCard){activeCard.dataset.solareBg='transparent';applyBox(activeCard);syncStorage(activeCard,$('.solare-text-editor',activeCard))}};
  const font=$('.solare-font',bar),size=$('.solare-size',bar);
  bar.addEventListener('pointerdown',e=>e.stopPropagation());
  font.addEventListener('change',()=>{if(!activeCard)return;setFormat(activeCard,{font:font.value})});
  size.addEventListener('change',()=>{if(!activeCard)return;setFormat(activeCard,{size:size.value})});
  size.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();size.blur()}});
  $('.solare-size-down',bar).onclick=()=>{if(!activeCard)return;setFormat(activeCard,{size:(parseInt(activeCard.dataset.solareTextSize||DEFAULT_SIZE,10)-2)})};
  $('.solare-size-up',bar).onclick=()=>{if(!activeCard)return;setFormat(activeCard,{size:(parseInt(activeCard.dataset.solareTextSize||DEFAULT_SIZE,10)+2)})};
  return bar;
}
function positionFormatBar(){
  const bar=ensureFormatBar();
  if(!activeCard?.isConnected||!boardOpen()){bar.classList.remove('show');return}
  const r=activeCard.getBoundingClientRect();
  const w=bar.offsetWidth||300,h=bar.offsetHeight||42;
  let left=r.left;let top=r.top-h-8;
  if(top<64)top=r.bottom+8;
  left=Math.max(8,Math.min(innerWidth-w-8,left));
  bar.style.left=Math.round(left)+'px';bar.style.top=Math.round(top)+'px';bar.classList.add('show');
}
function showFormatBar(card){
  if(!card?.classList.contains('solare-text-item'))return;
  if(activeCard!==card)activeCard?.classList.remove('solareTextActive');activeCard=card;card.classList.add('solareTextActive');
  const bar=ensureFormatBar();
  $('.solare-font',bar).value=safeFont(card.dataset.solareTextFont||DEFAULT_FONT);
  $('.solare-size',bar).value=clampSize(card.dataset.solareTextSize||DEFAULT_SIZE);
  $('.solare-bg',bar).value=card.dataset.solareBg==='transparent'?'#ffffff':card.dataset.solareBg||'#ffffff';requestAnimationFrame(positionFormatBar);
}
function hideFormatBar(){const card=activeCard;activeCard=null;card?.classList.remove('solareTextActive');formatBar?.classList.remove('show')}

function setVisualMode(on){const btn=ensureButton();textMode=!!on;if(btn)btn.classList.toggle('active',textMode);$('#work')?.classList.toggle('solare-text-cursor',textMode)}
function activateText(){const select=$('.tool[data-tool="select"]');if(select)select.click();$$('.tools .tool').forEach(b=>b.classList.remove('active'));hideFormatBar();setVisualMode(true);toast('Haz clic donde quieras colocar el texto')}
function deactivateText(){setVisualMode(false)}
function setCaretAll(el){try{const r=document.createRange();r.selectNodeContents(el);const s=getSelection();s.removeAllRanges();s.addRange(r)}catch(_){}}
function applyFormat(card,editor){
  const size=clampSize(card.dataset.solareTextSize||DEFAULT_SIZE),font=safeFont(card.dataset.solareTextFont||DEFAULT_FONT);
  card.dataset.solareTextSize=String(size);card.dataset.solareTextFont=font;
  editor.style.fontSize=size+'px';editor.style.fontFamily=FONT_MAP[font];
}
function syncStorage(card,editor){
  const storage=$('textarea',card);if(!storage)return;
  const plain=(editor.innerText||'').replace(/\r/g,'');
  const size=clampSize(card.dataset.solareTextSize||DEFAULT_SIZE),font=safeFont(card.dataset.solareTextFont||DEFAULT_FONT);
  const encoded=encodeStorage(plain,size,font,{width:Number(card.dataset.solareWidth)||0,height:Number(card.dataset.solareHeight)||0,bg:card.dataset.solareBg||'transparent'});
  if(storage.value!==encoded){storage.value=encoded;storage.dispatchEvent(new Event('input',{bubbles:true}))}
  remember(card.dataset.nid||'');
}
function setFormat(card,patch){
  const editor=$('.solare-text-editor',card);if(!editor)return;
  if(patch.size!==undefined)card.dataset.solareTextSize=String(clampSize(patch.size));
  if(patch.font!==undefined)card.dataset.solareTextFont=safeFont(patch.font);
  applyFormat(card,editor);syncStorage(card,editor);showFormatBar(card);
}

function applyBox(card){
 const w=Number(card.dataset.solareWidth)||0,h=Number(card.dataset.solareHeight)||0;
 card.style.setProperty('width',w?w+'px':'auto','important');
 card.style.setProperty('height',h?h+'px':'auto','important');
 card.style.setProperty('max-width','1600px','important');
 card.style.setProperty('background',card.dataset.solareBg||'transparent','important');
 card.style.setProperty('box-sizing','border-box','important');
 const ed=$('.solare-text-editor',card);if(ed){ed.style.maxWidth='none';ed.style.minWidth='0';}
}
function ensureResize(card){
 if($('.solare-text-resize',card))return;
 for(const axis of ['x','xy']){
 const h=document.createElement('span');h.className='solare-text-resize solare-resize-'+axis;h.title='Redimensionar texto';card.appendChild(h);
 h.addEventListener('pointerdown',e=>{
 if(e.button!==0||!$('.tool[data-tool="select"].active'))return;
 e.preventDefault();e.stopPropagation();h.setPointerCapture(e.pointerId);
 const startX=e.clientX,startY=e.clientY,w=card.offsetWidth,ht=card.offsetHeight,scale=card.getBoundingClientRect().width/w||1;
 const move=v=>{card.dataset.solareWidth=String(Math.round(Math.max(90,Math.min(1600,w+(v.clientX-startX)/scale))));if(axis==='xy')card.dataset.solareHeight=String(Math.round(Math.max(32,Math.min(1600,ht+(v.clientY-startY)/scale))));applyBox(card);positionFormatBar()};
 const end=()=>{h.removeEventListener('pointermove',move);h.removeEventListener('pointerup',end);h.removeEventListener('pointercancel',end);syncStorage(card,$('.solare-text-editor',card));showFormatBar(card)};
 h.addEventListener('pointermove',move);h.addEventListener('pointerup',end);h.addEventListener('pointercancel',end);
 });
 }
}
function ensureEditor(card,meta){
  let editor=$('.solare-text-editor',card);
  if(!editor){
    editor=document.createElement('div');editor.className='solare-text-editor';editor.contentEditable='true';editor.spellcheck=true;editor.setAttribute('role','textbox');editor.setAttribute('aria-multiline','true');
    const del=$('.note-delete',card);if(del)card.insertBefore(editor,del);else card.appendChild(editor);
    editor.addEventListener('pointerdown',e=>{e.stopPropagation();showFormatBar(card)});
    editor.addEventListener('focus',()=>showFormatBar(card));
    editor.addEventListener('input',()=>syncStorage(card,editor));
    editor.addEventListener('blur',()=>syncStorage(card,editor));
    editor.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();editor.blur();hideFormatBar()}});
  }
  card.dataset.solareTextSize=String(meta.size);card.dataset.solareTextFont=meta.font;
  if(editor.dataset.loaded!=='1'){editor.textContent=meta.text||'';editor.dataset.loaded='1'}
  card.dataset.solareWidth=String(meta.width||0);card.dataset.solareHeight=String(meta.height||0);card.dataset.solareBg=meta.bg||'transparent';applyBox(card);applyFormat(card,editor);
  return editor;
}

function decorate(card,force=false){
  if(!card)return false;
  const storage=$('textarea',card);if(!storage)return false;
  const id=card.dataset.nid||'';const raw=storage.value||'';
  const known=raw.startsWith(PREFIX_V1)||raw.startsWith(PREFIX_V2)||isRemembered(id)||force;
  if(!known)return false;
  remember(id);card.classList.add('solare-text-item');card.dataset.solareTextReady='1';
  const meta=parseStorage(storage);const editor=ensureEditor(card,meta);
  if(!raw.startsWith(PREFIX_V1)&&!raw.startsWith(PREFIX_V2))syncStorage(card,editor);
  if(!$('.solare-text-handle',card)){
    const h=document.createElement('span');h.className='solare-text-handle';h.textContent='⠿';h.title='Arrastra para mover';card.appendChild(h);
  }
  ensureResize(card);
  const del=$('.note-delete',card);
  if(del&&!del.dataset.solareTextDeleteBound){
    del.dataset.solareTextDeleteBound='1';
    del.addEventListener('click',()=>{if(activeCard===card)hideFormatBar();forget(id)},true);
  }
  return true;
}

function initializeNewText(card){
  const storage=$('textarea',card);if(!storage)return false;
  remember(card.dataset.nid||'');
  storage.value=encodeStorage('Texto',DEFAULT_SIZE,DEFAULT_FONT);storage.dispatchEvent(new Event('input',{bubbles:true}));
  if(!decorate(card,true))return false;
  const editor=$('.solare-text-editor',card);
  if(editor){editor.textContent='Texto';editor.dataset.loaded='1';applyFormat(card,editor);editor.focus();setCaretAll(editor);showFormatBar(card)}
  return true;
}

function scan(){
  const cards=$$('#board .note-card');cards.forEach(c=>{if(!decorate(c)&&!$('.solare-note-move',c)){const h=document.createElement('span');h.className='solare-note-move';h.textContent='⠿';h.title='Arrastra para mover la nota';c.appendChild(h)}});
  if(!pending)return;
  const fresh=cards.find(c=>!pending.before.has(c.dataset.nid||'')&&($('textarea',c)?.value||'')==='');
  if(fresh&&initializeNewText(fresh)){pending=null;toast('Texto creado')}
}

function requestTextAt(e){
  const work=$('#work'),note=$('.tool[data-tool="note"]');if(!work||!note)return;
  const before=new Set($$('#board .note-card').map(c=>c.dataset.nid||''));pending={before,createdAt:Date.now()};
  deactivateText();note.click();
  const ev=new PointerEvent('pointerdown',{bubbles:true,cancelable:true,clientX:e.clientX,clientY:e.clientY,button:0,pointerId:997,pointerType:'mouse',isPrimary:true});work.dispatchEvent(ev);deactivateText();
  setTimeout(()=>{if(pending&&Date.now()-pending.createdAt>3500){pending=null;toast('No se pudo crear el texto')}},3600);
}

function bind(){
  ensureStyle();ensureButton();ensureFormatBar();scan();
  const board=$('#board');if(board)new MutationObserver(()=>{scan();if(activeCard)positionFormatBar()}).observe(board,{childList:true,subtree:true});
  const work=$('#work');
  if(work)work.addEventListener('pointerdown',e=>{
    if(!textMode||!boardOpen()||e.button!==0)return;
    if(e.target.closest?.('.solare-text-item'))return;
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();requestTextAt(e);
  },true);
  document.addEventListener('focusin',e=>{const card=e.target?.closest?.('#board .note-card');if(card&&decorate(card)&&e.target.closest('.solare-text-editor'))showFormatBar(card)},true);
  window.addEventListener('pointerdown',e=>{if(!boardOpen()||!activeCard||e.target.closest?.('.solare-text-formatbar')||activeCard.contains(e.target))return;const editor=$('.solare-text-editor',activeCard);if(editor===document.activeElement)editor.blur();hideFormatBar();},true);
  document.addEventListener('pointerup',e=>{
    requestAnimationFrame(scan);
    const card=e.target?.closest?.('#board .solare-text-item');
    if(card&&(card.classList.contains('solareMultiSelected')||card.contains(document.activeElement)||card===activeCard))showFormatBar(card);else if(!e.target?.closest?.('.solare-text-formatbar'))hideFormatBar();
  },true);
  document.addEventListener('click',e=>{const tool=e.target.closest?.('.tools .tool');if(tool&&tool.dataset.solareTextTool!=='1'&&textMode)deactivateText()},true);
  document.addEventListener('keydown',e=>{
    if(!boardOpen())return;
    if(e.key==='Escape'){if(activeCard){const ed=$('.solare-text-editor',activeCard);if(document.activeElement===ed)ed.blur();}if(textMode)deactivateText();hideFormatBar();return}
    const typing=['INPUT','TEXTAREA'].includes(e.target?.tagName)||e.target?.isContentEditable;
    if(typing)return;
    if(e.key.toLowerCase()==='t'){e.preventDefault();e.stopPropagation();activateText();return}
    if(e.key==='Escape'){if(textMode)deactivateText();hideFormatBar()}
  },true);
  window.addEventListener('resize',()=>{if(activeCard)positionFormatBar()});
  document.addEventListener('wheel',()=>{if(activeCard)requestAnimationFrame(positionFormatBar)},{passive:true});
  document.addEventListener('pointermove',()=>{if(activeCard)requestAnimationFrame(positionFormatBar)},{passive:true});
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
