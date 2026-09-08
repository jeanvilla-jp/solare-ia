(function(){
'use strict';

const HTML2CANVAS_URLS=[
  'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js',
  'https://unpkg.com/html2canvas@1.4.1/dist/html2canvas.min.js'
];
let exportBtn=null,popover=null,busy=false,html2canvasPromise=null;

function toast(message){
  const el=document.getElementById('toast');
  if(!el)return;
  el.textContent=message;
  el.classList.remove('hidden');
  clearTimeout(el._phase6Timer);
  el._phase6Timer=setTimeout(()=>el.classList.add('hidden'),3000);
}

function injectStyles(){
  if(document.getElementById('phase6Styles'))return;
  const s=document.createElement('style');
  s.id='phase6Styles';
  s.textContent=`
    .phase6ExportBtn{height:34px;border:1px solid #dfe5ec;border-radius:7px;background:#fff;color:#4f5e6e;padding:0 10px;font-size:10px;font-weight:800;display:flex;align-items:center;gap:6px;white-space:nowrap}
    .phase6ExportBtn:hover,.phase6ExportBtn.active{background:#f3f7ff;border-color:#b8cff7;color:#0067ff}.phase6ExportBtn:disabled{opacity:.55;cursor:wait}
    .phase6ExportPopover{position:fixed;z-index:48;width:272px;background:#fff;border:1px solid #dfe5ec;border-radius:11px;box-shadow:0 18px 45px rgba(17,24,39,.18);padding:8px;color:#172434}
    .phase6ExportPopover.hidden{display:none!important}.phase6ExportHead{padding:8px 9px 10px;border-bottom:1px solid #edf0f3}.phase6ExportHead strong{display:block;font-size:12px}.phase6ExportHead small{display:block;font-size:9px;color:#8b97a4;margin-top:3px;line-height:1.45}
    .phase6ExportOption{width:100%;border:0;background:#fff;border-radius:8px;padding:10px 9px;display:flex;align-items:center;gap:10px;text-align:left;color:#253345}.phase6ExportOption:hover{background:#f4f7fb}.phase6ExportOption:disabled{opacity:.5;cursor:wait}
    .phase6ExportIcon{width:34px;height:34px;border-radius:8px;background:#edf4ff;color:#0067ff;display:grid;place-items:center;font-size:11px;font-weight:900;flex:0 0 auto}.phase6ExportText{min-width:0}.phase6ExportText strong{display:block;font-size:10px}.phase6ExportText small{display:block;font-size:9px;color:#8b97a4;margin-top:3px;line-height:1.35}
    .phase6ExportFoot{border-top:1px solid #edf0f3;margin-top:2px;padding:8px 9px 4px;color:#94a0ac;font-size:8px;line-height:1.45}
    .phase6Stage{position:fixed;left:0;top:0;z-index:-2147483000;overflow:hidden;pointer-events:none}.phase6Scene{position:absolute!important;transform:none!important;transform-origin:0 0!important}
    .phase6Scene .more,.phase6Scene .addsec,.phase6Scene .reorder,.phase6Scene .dots,.phase6Scene .note-delete{display:none!important}
    .phase6Scene .window:hover .more,.phase6Scene .row:hover .reorder{display:none!important}.phase6Scene .row{cursor:default!important}.phase6Scene textarea{resize:none!important;overflow:hidden!important}
    @media(max-width:720px){.phase6ExportBtn{padding:0 9px;font-size:0}.phase6ExportBtn .phase6ExportIconBtn{font-size:15px}.phase6ExportPopover{width:min(272px,calc(100vw - 20px))}}
  `;
  document.head.appendChild(s);
}

function closePopover(){
  if(popover)popover.classList.add('hidden');
  if(exportBtn)exportBtn.classList.remove('active');
}

function positionPopover(){
  if(!popover||!exportBtn)return;
  const r=exportBtn.getBoundingClientRect();
  const width=272;
  let left=Math.min(window.innerWidth-width-10,Math.max(10,r.right-width));
  let top=r.bottom+7;
  if(top+210>window.innerHeight)top=Math.max(66,r.top-214);
  popover.style.left=`${left}px`;
  popover.style.top=`${top}px`;
}

function openPopover(){
  if(!popover||busy)return;
  positionPopover();
  popover.classList.remove('hidden');
  exportBtn.classList.add('active');
}

function loadHtml2Canvas(){
  if(window.html2canvas)return Promise.resolve(window.html2canvas);
  if(html2canvasPromise)return html2canvasPromise;
  html2canvasPromise=new Promise((resolve,reject)=>{
    let i=0;
    const next=()=>{
      if(i>=HTML2CANVAS_URLS.length){reject(new Error('No pudimos cargar el motor de exportación.'));return}
      const script=document.createElement('script');
      script.src=HTML2CANVAS_URLS[i++];
      script.async=true;
      script.onload=()=>window.html2canvas?resolve(window.html2canvas):next();
      script.onerror=()=>{script.remove();next()};
      document.head.appendChild(script);
    };
    next();
  }).catch(err=>{html2canvasPromise=null;throw err});
  return html2canvasPromise;
}

function cleanFilename(value){
  const s=(value||'SOLARE sitemap').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80);
  return s||'SOLARE-sitemap';
}

function syncFormValues(source,clone){
  const sourceTextareas=[...source.querySelectorAll('textarea')];
  const cloneTextareas=[...clone.querySelectorAll('textarea')];
  sourceTextareas.forEach((el,i)=>{if(cloneTextareas[i])cloneTextareas[i].value=el.value});
  const sourceInputs=[...source.querySelectorAll('input')];
  const cloneInputs=[...clone.querySelectorAll('input')];
  sourceInputs.forEach((el,i)=>{if(cloneInputs[i])cloneInputs[i].value=el.value});
}

function buildStage(){
  const source=document.getElementById('view');
  const work=document.getElementById('work');
  if(!source||!work)throw new Error('Abre un proyecto antes de exportar.');

  const clone=source.cloneNode(true);
  syncFormValues(source,clone);
  clone.removeAttribute('id');
  clone.classList.add('phase6Scene');
  clone.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
  clone.querySelectorAll('[contenteditable]').forEach(el=>el.removeAttribute('contenteditable'));
  clone.querySelectorAll('.edit').forEach(el=>el.classList.remove('edit'));
  const svg=clone.querySelector('svg.connections,svg');
  if(svg){svg.style.position='absolute';svg.style.left='0';svg.style.top='0';svg.style.overflow='visible'}

  const stage=document.createElement('div');
  stage.className='phase6Stage';
  stage.style.width='8000px';
  stage.style.height='6000px';
  const bg=getComputedStyle(work).backgroundColor||'#ffffff';
  stage.style.backgroundColor=bg==='rgba(0, 0, 0, 0)'?'#ffffff':bg;
  stage.appendChild(clone);
  document.body.appendChild(stage);

  const nodes=[...clone.querySelectorAll('.window,.note-card')].filter(el=>{
    const cs=getComputedStyle(el);return cs.display!=='none'&&cs.visibility!=='hidden'&&el.offsetWidth>0&&el.offsetHeight>0;
  });
  if(!nodes.length){stage.remove();throw new Error('Este sitemap todavía no tiene elementos para exportar.');}

  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  nodes.forEach(el=>{
    const x=el.offsetLeft,y=el.offsetTop,w=el.offsetWidth,h=el.offsetHeight;
    minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x+w);maxY=Math.max(maxY,y+h);
  });

  const padding=96;
  minX-=padding;minY-=padding;maxX+=padding;maxY+=padding;
  const width=Math.max(320,Math.ceil(maxX-minX));
  const height=Math.max(220,Math.ceil(maxY-minY));
  stage.style.width=`${width}px`;
  stage.style.height=`${height}px`;
  clone.style.left=`${-minX}px`;
  clone.style.top=`${-minY}px`;

  return{stage,width,height,background:stage.style.backgroundColor};
}

function qualityScale(width,height){
  const coarse=window.matchMedia&&window.matchMedia('(pointer:coarse)').matches;
  const maxSide=coarse?4096:8192;
  const maxPixels=coarse?14000000:32000000;
  const desired=2;
  const scale=Math.min(desired,maxSide/width,maxSide/height,Math.sqrt(maxPixels/(width*height)));
  return Math.max(.12,scale);
}

function canvasBlob(canvas,type){
  return new Promise((resolve,reject)=>{
    canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('No se pudo generar la imagen.')),type,type==='image/jpeg'?.92:1);
  });
}

function downloadBlob(blob,extension){
  const input=document.getElementById('boardName');
  const base=cleanFilename(input?.value||'SOLARE-sitemap');
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download=`${base}.${extension}`;a.rel='noopener';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}

async function exportSitemap(format){
  if(busy)return;
  busy=true;closePopover();
  exportBtn.disabled=true;
  exportBtn.innerHTML='<span class="phase6ExportIconBtn">⟳</span><span>Exportando…</span>';
  let stage=null;
  try{
    document.activeElement?.blur?.();
    const renderer=await loadHtml2Canvas();
    const built=buildStage();stage=built.stage;
    const scale=qualityScale(built.width,built.height);
    if(scale<1)toast('Sitemap grande: SOLARE ajustará la resolución para exportarlo completo.');
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const canvas=await renderer(stage,{
      backgroundColor:built.background,
      scale,
      width:built.width,
      height:built.height,
      useCORS:true,
      allowTaint:false,
      logging:false,
      removeContainer:true,
      scrollX:0,
      scrollY:0,
      windowWidth:Math.max(window.innerWidth,built.width),
      windowHeight:Math.max(window.innerHeight,built.height)
    });
    const jpeg=format==='jpg';
    const blob=await canvasBlob(canvas,jpeg?'image/jpeg':'image/png');
    downloadBlob(blob,jpeg?'jpg':'png');
    toast(`Sitemap completo exportado en ${jpeg?'JPG':'PNG'}.`);
  }catch(err){
    console.error('SOLARE export:',err);
    toast(err?.message||'No se pudo exportar el sitemap.');
  }finally{
    if(stage?.isConnected)stage.remove();
    busy=false;exportBtn.disabled=false;
    exportBtn.innerHTML='<span class="phase6ExportIconBtn">⇩</span><span>Exportar</span><b>⌄</b>';
  }
}

function setup(){
  injectStyles();
  const actions=document.querySelector('.boardTopActions');
  if(!actions||document.getElementById('phase6ExportBtn'))return;
  exportBtn=document.createElement('button');
  exportBtn.id='phase6ExportBtn';
  exportBtn.className='phase6ExportBtn';
  exportBtn.type='button';
  exportBtn.innerHTML='<span class="phase6ExportIconBtn">⇩</span><span>Exportar</span><b>⌄</b>';
  const newPage=document.getElementById('newPage');
  actions.insertBefore(exportBtn,newPage||actions.lastElementChild);

  popover=document.createElement('section');
  popover.id='phase6ExportPopover';
  popover.className='phase6ExportPopover hidden';
  popover.innerHTML=`
    <div class="phase6ExportHead"><strong>Exportar sitemap</strong><small>Incluye todo el mapa, aunque haya elementos fuera de la pantalla.</small></div>
    <button class="phase6ExportOption" data-format="png" type="button"><span class="phase6ExportIcon">PNG</span><span class="phase6ExportText"><strong>PNG · Alta calidad</strong><small>Ideal para presentar, revisar o insertar en documentos.</small></span></button>
    <button class="phase6ExportOption" data-format="jpg" type="button"><span class="phase6ExportIcon">JPG</span><span class="phase6ExportText"><strong>JPG · Archivo ligero</strong><small>Menor peso para compartir rápidamente.</small></span></button>
    <div class="phase6ExportFoot">SOLARE calcula automáticamente los límites del canvas y adapta la resolución en mapas muy grandes.</div>`;
  document.body.appendChild(popover);

  exportBtn.onclick=e=>{e.stopPropagation();popover.classList.contains('hidden')?openPopover():closePopover()};
  popover.onclick=e=>e.stopPropagation();
  popover.querySelectorAll('[data-format]').forEach(btn=>btn.onclick=()=>exportSitemap(btn.dataset.format));
  document.addEventListener('click',closePopover);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closePopover()});
  window.addEventListener('resize',()=>{if(!popover.classList.contains('hidden'))positionPopover()});
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});
else setup();
})();
