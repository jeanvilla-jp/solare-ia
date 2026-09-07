(() => {
  const STORAGE_KEY = 'ia-board-local-v1';
  const SECTION_COLORS = ['#0f9f84','#1677d2','#6d5dfc','#a73bd6','#d14343','#f28a35','#f3b51b','#1fb7b0','#7a8b9b','#a88d61','#2b7a68','#3c5d7d','#df5966','#845ec2'];
  const PRESETS = {
    emerald:{primary:'#0f9f84',secondary:'#1677d2',accent:'#6d5dfc',canvas:'#fbfcfd'},
    ocean:{primary:'#1769aa',secondary:'#1f8fd4',accent:'#18a999',canvas:'#fbfdff'},
    violet:{primary:'#7057d9',secondary:'#3676d8',accent:'#be4dd8',canvas:'#fcfbff'},
    sunset:{primary:'#d65a3a',secondary:'#e88b30',accent:'#8f5bd2',canvas:'#fffdfb'}
  };

  const defaultState = () => ({
    boardTitle:'Arquitectura de información',
    theme:{...PRESETS.emerald},
    camera:{x:85,y:70,zoom:1},
    pages:[
      {id:'p_inicio',title:'INICIO',x:150,y:80,color:'#0f9f84',sections:[
        makeSection('Hero principal','#0f9f84'),
        makeSection('Quiénes somos','#1677d2','<p>Describe aquí el propósito de esta sección, el contenido que debe incluir y cualquier criterio UX relevante.</p><ul><li>Objetivo de la sección</li><li>Contenido principal</li><li>CTA o interacción esperada</li></ul>'),
        makeSection('PA Perú en cifras','#6d5dfc'),
        makeSection('Servicios destacados','#0f9f84'),
        makeSection('Proyectos destacados','#1677d2'),
        makeSection('Noticias destacadas','#a73bd6'),
        makeSection('CTA comercial','#f28a35')
      ]},
      {id:'p_servicios',title:'SERVICIOS',x:520,y:80,color:'#0f9f84',sections:[
        makeSection('Hero','#0f9f84'),
        makeSection('Introducción','#1677d2'),
        makeSection('Listado de servicios','#6d5dfc'),
        makeSection('Proyectos relacionados','#0f9f84'),
        makeSection('CTA contacto','#f28a35')
      ]},
      {id:'p_grupo',title:'GRUPO PA',x:890,y:80,color:'#1677d2',sections:[
        makeSection('Hero','#1677d2'),
        makeSection('Quiénes somos','#0f9f84'),
        makeSection('Empresas del grupo','#6d5dfc'),
        makeSection('Gestión y certificaciones','#1677d2'),
        makeSection('Trabaja con nosotros','#f28a35')
      ]}
    ],
    notes:[],
    connections:[]
  });

  function makeSection(title,color='#1677d2',description=''){
    return {id:'s_'+crypto.randomUUID(),title,color,description,assignee:'Jean',tags:[],externalLink:'',starred:false,watching:false,comments:[],activity:[activity('Creó la sección')],createdAt:Date.now()};
  }
  function activity(text){return {id:'a_'+crypto.randomUUID(),text,time:Date.now()}}
  function load(){try{const raw=localStorage.getItem(STORAGE_KEY);return raw?JSON.parse(raw):defaultState()}catch{return defaultState()}}

  let state=load();
  let history=[]; let future=[];
  let currentTool='select';
  let currentSectionId=null;
  let linkSource=null;
  let pageDrag=null;
  let noteDrag=null;
  let panDrag=null;
  let saveTimer=null;

  const $ = sel => document.querySelector(sel);
  const $$ = sel => [...document.querySelectorAll(sel)];
  const workspace=$('#workspace'), viewport=$('#viewport'), board=$('#board'), connections=$('#connections');

  function snapshot(){return JSON.parse(JSON.stringify(state))}
  function commit(mutator, record=true){
    if(record){history.push(snapshot()); if(history.length>70)history.shift(); future=[]}
    mutator(); save(); render();
  }
  function save(){
    $('#saveState').textContent='Guardando…';
    clearTimeout(saveTimer);
    saveTimer=setTimeout(()=>{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));$('#saveState').textContent='Guardado local'},180);
  }
  function undo(){if(!history.length)return;future.push(snapshot());state=history.pop();save();render()}
  function redo(){if(!future.length)return;history.push(snapshot());state=future.pop();save();render()}

  function render(){
    applyTheme();
    $('#boardTitle').value=state.boardTitle;
    viewport.style.transform=`translate(${state.camera.x}px,${state.camera.y}px) scale(${state.camera.zoom})`;
    $('#zoomText').textContent=Math.round(state.camera.zoom*100)+'%';
    board.innerHTML='';
    state.pages.forEach(page=>board.appendChild(renderPage(page)));
    state.notes.forEach(note=>board.appendChild(renderNote(note)));
    requestAnimationFrame(renderConnections);
    updateToolbar();
    if(currentSectionId && !$('#sectionModal').classList.contains('hidden')) populateModal();
  }

  function applyTheme(){
    const r=document.documentElement.style;
    r.setProperty('--primary',state.theme.primary); r.setProperty('--secondary',state.theme.secondary); r.setProperty('--accent',state.theme.accent); r.setProperty('--canvas',state.theme.canvas);
    $('#primaryColor').value=state.theme.primary; $('#secondaryColor').value=state.theme.secondary; $('#accentColor').value=state.theme.accent; $('#canvasColor').value=state.theme.canvas;
  }

  function renderPage(page){
    const el=document.createElement('div'); el.className='page-card'; el.dataset.pageId=page.id; el.style.left=page.x+'px'; el.style.top=page.y+'px';
    const title=document.createElement('div'); title.className='page-titlebar'; title.style.background=page.color||state.theme.primary;
    title.innerHTML=`<span class="page-title"></span><button class="page-more" title="Opciones">•••</button>`; title.querySelector('.page-title').textContent=page.title;
    title.addEventListener('pointerdown',e=>startPageDrag(e,page.id));
    title.querySelector('.page-more').addEventListener('pointerdown',e=>e.stopPropagation());
    title.querySelector('.page-more').addEventListener('click',e=>openPageMenu(e,page.id));
    const mod=document.createElement('div'); mod.className='module-card';
    const mh=document.createElement('div');mh.className='module-header';mh.innerHTML=`<button class="module-add" title="Agregar sección">＋</button><span class="module-name">Módulo</span><button class="module-menu" title="Opciones">•••</button>`;
    mh.querySelector('.module-add').addEventListener('click',()=>addSection(page.id));
    mh.querySelector('.module-menu').addEventListener('click',e=>openPageMenu(e,page.id));
    const list=document.createElement('div');list.className='section-list';
    page.sections.forEach(sec=>list.appendChild(renderSection(page,sec)));
    mod.append(mh,list); el.append(title,mod); return el;
  }

  function renderSection(page,sec){
    const row=document.createElement('div'); row.className='section-row'; row.dataset.sectionId=sec.id; row.dataset.pageId=page.id;
    if(linkSource===sec.id)row.classList.add('link-source');
    row.innerHTML=`<span class="drag-dots">⠿</span><span class="section-color-dot"></span><span class="section-title"></span><span class="section-meta">○</span>`;
    row.querySelector('.section-color-dot').style.background=sec.color||state.theme.secondary; row.querySelector('.section-title').textContent=sec.title;
    row.addEventListener('click',e=>{e.stopPropagation(); if(currentTool==='link')handleLinkClick(sec.id); else openSection(sec.id)});
    row.draggable=true;
    row.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/section',JSON.stringify({sectionId:sec.id,pageId:page.id}));e.dataTransfer.effectAllowed='move'});
    row.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='move'});
    row.addEventListener('drop',e=>{e.preventDefault();const raw=e.dataTransfer.getData('text/section');if(!raw)return;const data=JSON.parse(raw);moveSection(data.sectionId,data.pageId,page.id,sec.id)});
    return row;
  }

  function renderNote(note){
    const el=document.createElement('div');el.className='note-card';el.dataset.noteId=note.id;el.style.left=note.x+'px';el.style.top=note.y+'px';
    el.innerHTML=`<button class="note-delete">×</button><textarea placeholder="Escribe una nota..."></textarea>`;
    const ta=el.querySelector('textarea');ta.value=note.text||'';ta.addEventListener('input',()=>{note.text=ta.value;save()});
    el.querySelector('.note-delete').addEventListener('click',()=>commit(()=>state.notes=state.notes.filter(n=>n.id!==note.id)));
    el.addEventListener('pointerdown',e=>{if(e.target===ta||e.target.closest('button'))return;noteDrag={id:note.id,startX:e.clientX,startY:e.clientY,origX:note.x,origY:note.y};el.setPointerCapture(e.pointerId)});
    el.addEventListener('pointermove',e=>{if(!noteDrag||noteDrag.id!==note.id)return;const dx=(e.clientX-noteDrag.startX)/state.camera.zoom,dy=(e.clientY-noteDrag.startY)/state.camera.zoom;note.x=noteDrag.origX+dx;note.y=noteDrag.origY+dy;el.style.left=note.x+'px';el.style.top=note.y+'px'});
    el.addEventListener('pointerup',()=>{if(noteDrag){noteDrag=null;save();renderConnections()}});
    return el;
  }

  function startPageDrag(e,id){
    if(currentTool!=='select')return; const page=findPage(id); if(!page)return; e.preventDefault();
    pageDrag={id,startX:e.clientX,startY:e.clientY,origX:page.x,origY:page.y}; const card=e.currentTarget.closest('.page-card'); card.setPointerCapture(e.pointerId);
    const move=ev=>{if(!pageDrag)return;const dx=(ev.clientX-pageDrag.startX)/state.camera.zoom,dy=(ev.clientY-pageDrag.startY)/state.camera.zoom;page.x=pageDrag.origX+dx;page.y=pageDrag.origY+dy;card.style.left=page.x+'px';card.style.top=page.y+'px';renderConnections()};
    const up=()=>{card.removeEventListener('pointermove',move);card.removeEventListener('pointerup',up);pageDrag=null;save()}; card.addEventListener('pointermove',move);card.addEventListener('pointerup',up);
  }

  function findPage(id){return state.pages.find(p=>p.id===id)}
  function findSection(id){for(const p of state.pages){const s=p.sections.find(s=>s.id===id);if(s)return {page:p,section:s}}return null}

  function addPageAt(x=350,y=250,title='NUEVA VENTANA'){
    const id='p_'+crypto.randomUUID(); commit(()=>state.pages.push({id,title,x,y,color:state.theme.primary,sections:[]})); setTimeout(()=>renamePage(id),20);
  }
  function addSection(pageId){
    const page=findPage(pageId); if(!page)return; const title=prompt('Nombre de la sección:','Nueva sección'); if(!title)return;
    commit(()=>page.sections.push(makeSection(title,state.theme.secondary)));
  }
  function moveSection(sectionId,fromPageId,toPageId,beforeSectionId){
    if(fromPageId!==toPageId){toast('Cada ventana tiene su propio módulo. Puedes mover la sección entre ventanas.')}
    commit(()=>{
      const from=findPage(fromPageId),to=findPage(toPageId); if(!from||!to)return; const idx=from.sections.findIndex(s=>s.id===sectionId); if(idx<0)return; const [sec]=from.sections.splice(idx,1); const before=to.sections.findIndex(s=>s.id===beforeSectionId); if(before<0)to.sections.push(sec); else to.sections.splice(before,0,sec);
    });
  }

  function openPageMenu(e,pageId){
    e.stopPropagation(); const menu=$('#pageMenu'); menu.innerHTML=''; const page=findPage(pageId); if(!page)return;
    const add=(label,fn,cls='')=>{const b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=()=>{menu.classList.add('hidden');fn()};menu.appendChild(b)};
    add('Renombrar',()=>renamePage(pageId)); add('Agregar sección',()=>addSection(pageId)); add('Duplicar ventana',()=>duplicatePage(pageId));
    const colors=document.createElement('div');colors.className='menu-colors';[state.theme.primary,state.theme.secondary,state.theme.accent,'#142033','#f28a35'].forEach(c=>{const b=document.createElement('button');b.className='mini-color';b.style.background=c;b.onclick=()=>commit(()=>page.color=c);colors.appendChild(b)});menu.appendChild(colors);
    add('Eliminar ventana',()=>{if(confirm(`¿Eliminar ${page.title}?`))commit(()=>{state.pages=state.pages.filter(p=>p.id!==pageId);const secIds=new Set(page.sections.map(s=>s.id));state.connections=state.connections.filter(c=>!secIds.has(c.from)&&!secIds.has(c.to))})},'danger');
    menu.style.left=Math.min(e.clientX,window.innerWidth-190)+'px';menu.style.top=Math.min(e.clientY,window.innerHeight-240)+'px';menu.classList.remove('hidden');
  }
  function renamePage(id){const p=findPage(id);if(!p)return;const name=prompt('Nombre de la ventana:',p.title);if(name)commit(()=>p.title=name.trim()||p.title)}
  function duplicatePage(id){const p=findPage(id);if(!p)return;const copy=JSON.parse(JSON.stringify(p));copy.id='p_'+crypto.randomUUID();copy.title=p.title+' (copy)';copy.x+=320;copy.y+=40;copy.sections=copy.sections.map(s=>({...s,id:'s_'+crypto.randomUUID(),activity:[activity('Duplicó la sección')]}));commit(()=>state.pages.push(copy))}

  function openSection(id){currentSectionId=id;$('#sectionModal').classList.remove('hidden');populateModal();setTimeout(()=>$('#modalTitle').focus(),0)}
  function closeSection(){persistModalFields();currentSectionId=null;$('#sectionModal').classList.add('hidden');render()}
  function populateModal(){
    const found=findSection(currentSectionId);if(!found){closeSection();return} const {page,section:s}=found;
    $('#modalTitle').value=s.title; $('#descriptionEditor').innerHTML=s.description||''; $('#assigneeInput').value=s.assignee||''; $('#externalLink').value=s.externalLink||'';
    $('#toggleStar').textContent=s.starred?'★':'☆'; $('#toggleWatch').style.background=s.watching?'#eef9f6':'#fff';
    renderTags(s); renderSectionColors(s); renderComments(s); renderActivity(s); renderBacklinks(s,page);
  }
  function persistModalFields(){
    if(!currentSectionId)return;const f=findSection(currentSectionId);if(!f)return;const s=f.section;
    s.title=$('#modalTitle').value.trim()||'Sin título';s.description=$('#descriptionEditor').innerHTML;s.assignee=$('#assigneeInput').value.trim();s.externalLink=$('#externalLink').value.trim();save();
  }
  function renderTags(s){const wrap=$('#tagsWrap');wrap.innerHTML='';(s.tags||[]).forEach((tag,i)=>{const ch=document.createElement('span');ch.className='tag-chip';ch.innerHTML=`<span></span><button>×</button>`;ch.querySelector('span').textContent=tag;ch.querySelector('button').onclick=()=>{s.tags.splice(i,1);s.activity.unshift(activity(`Quitó la etiqueta “${tag}”`));save();renderTags(s);renderActivity(s)};wrap.appendChild(ch)})}
  function renderSectionColors(s){const w=$('#sectionColors');w.innerHTML='';SECTION_COLORS.forEach(c=>{const b=document.createElement('button');b.className='color-swatch'+(s.color===c?' selected':'');b.style.background=c;b.onclick=()=>{s.color=c;s.activity.unshift(activity('Cambió el color de la sección'));save();renderSectionColors(s);render();setTimeout(()=>openSection(s.id),0)};w.appendChild(b)})}
  function renderComments(s){const w=$('#commentsList');w.innerHTML='';(s.comments||[]).slice().reverse().forEach(c=>{const d=document.createElement('div');d.className='comment-item';d.innerHTML=`<span class="comment-author"></span><span class="comment-time"></span><div class="comment-text"></div>`;d.querySelector('.comment-author').textContent=c.author||'Jean';d.querySelector('.comment-time').textContent=timeAgo(c.time);d.querySelector('.comment-text').textContent=c.text;w.appendChild(d)})}
  function renderActivity(s){const w=$('#activityList');w.innerHTML='';(s.activity||[]).slice(0,7).forEach(a=>{const d=document.createElement('div');d.className='activity-item';d.innerHTML=`<div class="activity-dot">JL</div><div><strong>Jean</strong><span></span><small></small></div>`;d.querySelector('span').textContent=a.text;d.querySelector('small').textContent=' · '+timeAgo(a.time);w.appendChild(d)})}
  function renderBacklinks(s,page){
    const related=state.connections.filter(c=>c.to===s.id||c.from===s.id);$('#backlinkCount').textContent=related.length;const w=$('#backlinkList');w.innerHTML=''; if(!related.length){w.innerHTML='<div class="empty-inline">Aún no hay conexiones hacia esta sección.</div>';return}
    related.forEach(c=>{const otherId=c.from===s.id?c.to:c.from;const other=findSection(otherId);if(!other)return;const d=document.createElement('div');d.className='backlink-item';d.innerHTML='<span class="from-page"></span><span class="arrow">›</span><span class="to-section"></span>';d.querySelector('.from-page').textContent=other.page.title;d.querySelector('.to-section').textContent=other.section.title;d.onclick=()=>{persistModalFields();currentSectionId=otherId;populateModal()};w.appendChild(d)})
  }

  function handleLinkClick(id){
    if(!linkSource){linkSource=id;$('#linkHint').textContent='Ahora selecciona la sección de destino';render();return}
    if(linkSource===id){linkSource=null;$('#linkHint').textContent='Selecciona una sección de origen';render();return}
    const exists=state.connections.some(c=>(c.from===linkSource&&c.to===id)||(c.from===id&&c.to===linkSource));
    if(!exists)commit(()=>state.connections.push({id:'c_'+crypto.randomUUID(),from:linkSource,to:id})); linkSource=null;$('#linkHint').textContent='Selecciona una sección de origen';render();
  }
  function renderConnections(){
    connections.innerHTML=''; state.connections.forEach(c=>{const a=document.querySelector(`[data-section-id="${CSS.escape(c.from)}"]`),b=document.querySelector(`[data-section-id="${CSS.escape(c.to)}"]`);if(!a||!b)return;const ar=elementBoardRect(a),br=elementBoardRect(b);const x1=ar.x+ar.w,y1=ar.y+ar.h/2,x2=br.x,y2=br.y+br.h/2;const dir=x2>=x1?1:-1;const sx=dir===1?x1:ar.x, ex=dir===1?x2:br.x+br.w;const bend=Math.max(60,Math.abs(ex-sx)*.45);const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('class','connection-path');path.setAttribute('d',`M ${sx} ${y1} C ${sx+dir*bend} ${y1}, ${ex-dir*bend} ${y2}, ${ex} ${y2}`);connections.appendChild(path);const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');dot.setAttribute('class','connection-end');dot.setAttribute('cx',ex);dot.setAttribute('cy',y2);dot.setAttribute('r','3.5');connections.appendChild(dot)})
  }
  function elementBoardRect(el){const r=el.getBoundingClientRect(),wr=workspace.getBoundingClientRect(),z=state.camera.zoom;return{x:(r.left-wr.left-state.camera.x)/z,y:(r.top-wr.top-state.camera.y)/z,w:r.width/z,h:r.height/z}}

  function setTool(tool){currentTool=tool;linkSource=null;workspace.classList.toggle('hand',tool==='hand');workspace.classList.toggle('link-mode',tool==='link');$('#linkHint').classList.toggle('hidden',tool!=='link');if(tool==='link')$('#linkHint').textContent='Selecciona una sección de origen';updateToolbar()}
  function updateToolbar(){$$('.tool[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===currentTool))}

  function zoomAt(factor,cx=workspace.clientWidth/2,cy=workspace.clientHeight/2){
    const old=state.camera.zoom,n=Math.min(2,Math.max(.35,old*factor));const wx=(cx-state.camera.x)/old,wy=(cy-state.camera.y)/old;state.camera.x=cx-wx*n;state.camera.y=cy-wy*n;state.camera.zoom=n;save();render()
  }
  function fitAll(){
    if(!state.pages.length&&!state.notes.length)return;let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;state.pages.forEach(p=>{minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);maxX=Math.max(maxX,p.x+280);maxY=Math.max(maxY,p.y+520)});state.notes.forEach(n=>{minX=Math.min(minX,n.x);minY=Math.min(minY,n.y);maxX=Math.max(maxX,n.x+220);maxY=Math.max(maxY,n.y+130)});const pad=120,w=maxX-minX,h=maxY-minY,z=Math.max(.35,Math.min(1.2,(workspace.clientWidth-pad)/w,(workspace.clientHeight-pad)/h));state.camera.zoom=z;state.camera.x=(workspace.clientWidth-w*z)/2-minX*z;state.camera.y=(workspace.clientHeight-h*z)/2-minY*z;save();render()
  }

  function boardPointFromEvent(e){const r=workspace.getBoundingClientRect();return{x:(e.clientX-r.left-state.camera.x)/state.camera.zoom,y:(e.clientY-r.top-state.camera.y)/state.camera.zoom}}
  function timeAgo(t){const s=Math.max(1,Math.floor((Date.now()-t)/1000));if(s<60)return'hace unos segundos';if(s<3600)return`hace ${Math.floor(s/60)} min`;if(s<86400)return`hace ${Math.floor(s/3600)} h`;return`hace ${Math.floor(s/86400)} días`}
  function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.remove('hidden');clearTimeout(t._timer);t._timer=setTimeout(()=>t.classList.add('hidden'),1800)}

  // Event wiring
  $$('.tool[data-tool]').forEach(b=>b.addEventListener('click',()=>setTool(b.dataset.tool)));
  $('#newPageTopBtn').onclick=()=>{const p=boardPointFromEvent({clientX:workspace.clientWidth/2,clientY:workspace.clientHeight/2+58});addPageAt(p.x,p.y)};
  $('#boardTitle').addEventListener('change',e=>commit(()=>state.boardTitle=e.target.value.trim()||'Arquitectura de información'));
  $('#undoBtn').onclick=undo;$('#redoBtn').onclick=redo;$('#zoomIn').onclick=()=>zoomAt(1.15);$('#zoomOut').onclick=()=>zoomAt(1/1.15);$('#fitBtn').onclick=fitAll;
  workspace.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();const r=workspace.getBoundingClientRect();zoomAt(e.deltaY<0?1.1:1/1.1,e.clientX-r.left,e.clientY-r.top)}else if(currentTool==='hand'){e.preventDefault();state.camera.x-=e.deltaX;state.camera.y-=e.deltaY;save();render()}},{passive:false});
  workspace.addEventListener('pointerdown',e=>{
    if(e.target!==workspace&&e.target!==viewport&&e.target!==board&&e.target!==connections)return;
    $('#pageMenu').classList.add('hidden');
    if(currentTool==='page'){const p=boardPointFromEvent(e);addPageAt(p.x,p.y);setTool('select');return}
    if(currentTool==='note'){const p=boardPointFromEvent(e);commit(()=>state.notes.push({id:'n_'+crypto.randomUUID(),x:p.x,y:p.y,text:''}));setTool('select');return}
    if(currentTool==='hand'||e.button===1){panDrag={x:e.clientX,y:e.clientY,ox:state.camera.x,oy:state.camera.y};workspace.classList.add('panning');workspace.setPointerCapture(e.pointerId)}
  });
  workspace.addEventListener('pointermove',e=>{if(!panDrag)return;state.camera.x=panDrag.ox+(e.clientX-panDrag.x);state.camera.y=panDrag.oy+(e.clientY-panDrag.y);viewport.style.transform=`translate(${state.camera.x}px,${state.camera.y}px) scale(${state.camera.zoom})`});
  workspace.addEventListener('pointerup',()=>{if(panDrag){panDrag=null;workspace.classList.remove('panning');save()}});
  workspace.addEventListener('dblclick',e=>{if(e.target!==workspace&&e.target!==viewport&&e.target!==board)return;const p=boardPointFromEvent(e);addPageAt(p.x,p.y)});

  $('#modalClose').onclick=closeSection;
  $('#sectionModal').addEventListener('click',e=>{if(e.target===$('#sectionModal'))closeSection()});
  $('#modalTitle').addEventListener('input',()=>{$('#saveState').textContent='Sin guardar'});
  $('#descriptionEditor').addEventListener('input',()=>{$('#saveState').textContent='Sin guardar'});
  $('#editorToolbar').addEventListener('click',e=>{const b=e.target.closest('button[data-command]');if(!b)return;const cmd=b.dataset.command;if(cmd==='createLink'){const url=prompt('URL del enlace:','https://');if(url)document.execCommand('createLink',false,url)}else document.execCommand(cmd,false,null);$('#descriptionEditor').focus()});
  $('#blockFormat').onchange=e=>{document.execCommand('formatBlock',false,e.target.value);$('#descriptionEditor').focus()};
  $('#commentSend').onclick=()=>{const f=findSection(currentSectionId),inp=$('#commentInput');if(!f||!inp.value.trim())return;f.section.comments.push({id:'cm_'+crypto.randomUUID(),author:f.section.assignee||'Jean',text:inp.value.trim(),time:Date.now()});f.section.activity.unshift(activity('Añadió un comentario'));inp.value='';save();renderComments(f.section);renderActivity(f.section)};
  $('#tagAddBtn').onclick=()=>{const f=findSection(currentSectionId),inp=$('#tagInput');if(!f||!inp.value.trim())return;f.section.tags=f.section.tags||[];f.section.tags.push(inp.value.trim());f.section.activity.unshift(activity(`Añadió la etiqueta “${inp.value.trim()}”`));inp.value='';save();renderTags(f.section);renderActivity(f.section)};
  $('#tagInput').addEventListener('keydown',e=>{if(e.key==='Enter')$('#tagAddBtn').click()});
  $('#deleteSection').onclick=()=>{const f=findSection(currentSectionId);if(!f)return;if(confirm(`¿Eliminar la sección “${f.section.title}”?`)){const id=currentSectionId;commit(()=>{f.page.sections=f.page.sections.filter(s=>s.id!==id);state.connections=state.connections.filter(c=>c.from!==id&&c.to!==id)});closeSection()}};
  $('#toggleStar').onclick=()=>{const f=findSection(currentSectionId);if(!f)return;f.section.starred=!f.section.starred;f.section.activity.unshift(activity(f.section.starred?'Marcó como favorito':'Quitó de favoritos'));save();populateModal()};
  $('#toggleWatch').onclick=()=>{const f=findSection(currentSectionId);if(!f)return;f.section.watching=!f.section.watching;f.section.activity.unshift(activity(f.section.watching?'Activó seguimiento':'Desactivó seguimiento'));save();populateModal()};
  $('#copySectionLink').onclick=async()=>{const f=findSection(currentSectionId);if(!f)return;const txt=`IA Board / ${f.page.title} / ${f.section.title}`;try{await navigator.clipboard.writeText(txt);toast('Referencia copiada')}catch{toast(txt)}};
  $('#openExternal').onclick=()=>{const u=$('#externalLink').value.trim();if(u)window.open(u,'_blank','noopener')};

  $('#themeBtn').onclick=()=>$('#themePopover').classList.toggle('hidden');$('#themeClose').onclick=()=>$('#themePopover').classList.add('hidden');
  ['primaryColor','secondaryColor','accentColor','canvasColor'].forEach(id=>{$('#'+id).oninput=e=>{const key=id.replace('Color','');state.theme[key]=e.target.value;save();render()}});
  $$('.presets button').forEach(b=>b.onclick=()=>commit(()=>state.theme={...PRESETS[b.dataset.preset]}));

  $('#exportBtn').onclick=()=>{persistModalFields();const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ia-board.json';a.click();URL.revokeObjectURL(a.href);toast('Tablero exportado')};
  $('#importInput').onchange=e=>{const file=e.target.files?.[0];if(!file)return;const r=new FileReader();r.onload=()=>{try{const imported=JSON.parse(r.result);history.push(snapshot());state=imported;future=[];save();render();toast('Tablero importado')}catch{alert('El archivo no es un JSON válido de IA Board.')}};r.readAsText(file);e.target.value=''};

  document.addEventListener('keydown',e=>{
    if(!$('#sectionModal').classList.contains('hidden')){if(e.key==='Escape')closeSection();if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();persistModalFields();toast('Guardado')}return}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();return}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo();return}
    if(e.key==='v'||e.key==='V')setTool('select');if(e.key==='h'||e.key==='H')setTool('hand');if(e.key==='p'||e.key==='P')setTool('page');if(e.key==='c'||e.key==='C')setTool('link');if(e.key==='n'||e.key==='N')setTool('note');if(e.key==='Escape')setTool('select');
  });
  document.addEventListener('click',e=>{if(!e.target.closest('#pageMenu')&&!e.target.closest('.page-more')&&!e.target.closest('.module-menu'))$('#pageMenu').classList.add('hidden')});

  // Normalize older/incomplete data
  state.theme=state.theme||{...PRESETS.emerald};state.camera=state.camera||{x:85,y:70,zoom:1};state.pages=state.pages||[];state.notes=state.notes||[];state.connections=state.connections||[];
  state.pages.forEach(p=>{p.sections=p.sections||[];p.color=p.color||state.theme.primary;p.sections.forEach(s=>{s.tags=s.tags||[];s.comments=s.comments||[];s.activity=s.activity||[activity('Creó la sección')];s.color=s.color||state.theme.secondary})});
  render();
})();
