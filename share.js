(function(){
  'use strict';
  const SUPABASE_URL='https://oixqitkoxwoglqfugorb.supabase.co';
  const SUPABASE_KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
  const REFRESH_MS=1800;
  const work=document.getElementById('shareWork');
  const view=document.getElementById('shareView');
  const boardEl=document.getElementById('shareBoard');
  const svg=document.getElementById('shareConnections');
  const titleEl=document.getElementById('shareTitle');
  const zoomText=document.getElementById('shareZoomText');
  const stateEl=document.getElementById('shareState');
  const stateIcon=document.getElementById('shareStateIcon');
  const stateTitle=document.getElementById('shareStateTitle');
  const stateText=document.getElementById('shareStateText');
  const modalBackdrop=document.getElementById('shareModalBackdrop');
  const modalTitle=document.getElementById('shareModalTitle');
  const modalDesc=document.getElementById('shareModalDesc');
  const modalMeta=document.getElementById('shareModalMeta');

  let snapshot=null;
  let cam={x:0,y:0,z:1};
  let pan=null;
  let resizeTimer=null;
  let refreshTimer=null;
  let refreshInFlight=false;
  let currentToken=null;
  let lastSnapshotSignature='';
  let activeSectionId=null;

  function getToken(){
    let raw=(location.hash||'').replace(/^#/,'').trim();
    if(raw.startsWith('token='))raw=raw.slice(6);
    try{raw=decodeURIComponent(raw)}catch{}
    return /^[0-9a-f]{64}$/i.test(raw)?raw.toLowerCase():null;
  }

  function setState(kind,title,text){
    stateIcon.className=`shareStateIcon ${kind}`;
    stateTitle.textContent=title;
    stateText.textContent=text;
    stateEl.classList.remove('hidden','is-clear');
  }

  function clearState(){
    stateEl.classList.add('is-clear');
    setTimeout(()=>{if(stateEl.classList.contains('is-clear'))stateEl.classList.add('hidden')},220);
  }

  async function requestSnapshot(token){
    const res=await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_public_board_snapshot`,{
      method:'POST',
      headers:{apikey:SUPABASE_KEY,'Content-Type':'application/json','Accept':'application/json'},
      body:JSON.stringify({p_token:token}),
      cache:'no-store',
      referrerPolicy:'no-referrer'
    });
    if(!res.ok)throw new Error(`No se pudo abrir el proyecto (${res.status})`);
    let data=await res.json();
    if(Array.isArray(data)&&data.length===1&&data[0]?.get_public_board_snapshot)data=data[0].get_public_board_snapshot;
    return data;
  }

  function snapshotSignature(data){
    try{return JSON.stringify(data)}catch{return String(Date.now())}
  }

  function applySnapshot(data,{initial=false}={}){
    const signature=snapshotSignature(data);
    if(!initial&&signature===lastSnapshotSignature)return false;
    lastSnapshotSignature=signature;
    snapshot=data;
    document.title=`${data.board.title||'Sitemap'} · SOLARE IA`;
    titleEl.textContent=data.board.title||'Sitemap compartido';
    applyTheme();
    render();
    if(activeSectionId&&!modalBackdrop.classList.contains('hidden')){
      if(sections().some(s=>s.id===activeSectionId))openSection(activeSectionId);
      else closeModal();
    }
    if(initial)requestAnimationFrame(()=>requestAnimationFrame(()=>{fitAll();clearState()}));
    return true;
  }

  function stopRefresh(){
    clearTimeout(refreshTimer);
    refreshTimer=null;
  }

  function scheduleRefresh(delay=REFRESH_MS){
    stopRefresh();
    if(!currentToken||!snapshot)return;
    refreshTimer=setTimeout(refreshSnapshot,delay);
  }

  async function refreshSnapshot(){
    if(refreshInFlight||!currentToken||!snapshot){scheduleRefresh();return}
    if(document.hidden){scheduleRefresh(4500);return}
    refreshInFlight=true;
    try{
      const data=await requestSnapshot(currentToken);
      if(!data||!data.board){
        stopRefresh();
        snapshot=null;
        boardEl.innerHTML='';
        svg.innerHTML='';
        closeModal();
        setState('off','Este enlace ya no está disponible','El propietario pudo haber desactivado o renovado el enlace compartido.');
        return;
      }
      applySnapshot(data,{initial:false});
    }catch(err){
      console.warn('SOLARE share refresh:',err);
    }finally{
      refreshInFlight=false;
      if(snapshot)scheduleRefresh();
    }
  }

  async function load(){
    stopRefresh();
    currentToken=getToken();
    lastSnapshotSignature='';
    if(!currentToken){
      setState('off','Enlace no disponible','Este enlace de SOLARE no es válido o está incompleto.');
      return;
    }
    setState('loading','Abriendo sitemap','Estamos preparando la vista de solo lectura.');
    try{
      const data=await requestSnapshot(currentToken);
      if(!data||!data.board){
        setState('off','Este enlace ya no está disponible','El propietario pudo haber desactivado o renovado el enlace compartido.');
        return;
      }
      applySnapshot(data,{initial:true});
      scheduleRefresh();
    }catch(err){
      console.error(err);
      setState('error','No pudimos abrir el sitemap','Inténtalo nuevamente. Si el problema continúa, solicita un nuevo enlace al propietario.');
    }
  }

  function applyTheme(){
    if(!snapshot?.board)return;
    const b=snapshot.board;
    const root=document.documentElement;
    root.style.setProperty('--primary',safeColor(b.theme_primary,'#0067ff'));
    root.style.setProperty('--secondary',safeColor(b.theme_secondary,'#3b82f6'));
    root.style.setProperty('--accent',safeColor(b.theme_accent,'#8b5cf6'));
    root.style.setProperty('--canvas',safeColor(b.theme_canvas,'#ffffff'));
  }

  function safeColor(value,fallback){return /^#[0-9a-f]{6}$/i.test(value||'')?value:fallback}
  function esc(value){const d=document.createElement('div');d.textContent=value??'';return d.innerHTML}
  function pages(){return Array.isArray(snapshot?.pages)?snapshot.pages:[]}
  function sections(){return Array.isArray(snapshot?.sections)?snapshot.sections:[]}
  function notes(){return Array.isArray(snapshot?.notes)?snapshot.notes:[]}
  function connections(){return Array.isArray(snapshot?.connections)?snapshot.connections:[]}
  function tags(){return Array.isArray(snapshot?.tags)?snapshot.tags:[]}

  function render(){
    boardEl.innerHTML='';
    pages().forEach((p,index)=>boardEl.appendChild(pageNode(p,index)));
    notes().forEach(n=>boardEl.appendChild(noteNode(n)));
    if(!pages().length&&!notes().length){
      const empty=document.createElement('div');empty.className='shareEmptyCanvas';empty.textContent='Este sitemap todavía no tiene contenido.';boardEl.appendChild(empty);
    }
    applyCamera();
    requestAnimationFrame(renderConnections);
  }

  function pageNode(p,index){
    const pageSections=sections().filter(s=>s.page_id===p.id).sort((a,b)=>(a.position||0)-(b.position||0));
    const el=document.createElement('article');
    el.className='shareWindow';
    el.dataset.pageId=p.id;
    el.style.left=`${Number(p.x)||0}px`;
    el.style.top=`${Number(p.y)||0}px`;
    const color=safeColor(p.color,safeColor(snapshot.board.theme_primary,'#0067ff'));
    el.innerHTML=`<header class="shareWindowTitle" style="background:${color}"><span class="shareWindowIndex">${String(index+1).padStart(2,'0')}</span><strong>${esc(p.title||'Sin título')}</strong></header><div class="shareModule"><div class="shareModuleHead"><span class="shareModuleIcon">▦</span><span class="shareModuleLabel"><b>MÓDULO</b><small>${pageSections.length} ${pageSections.length===1?'sección':'secciones'}</small></span></div><div class="shareRows"></div></div>`;
    const rows=el.querySelector('.shareRows');
    if(!pageSections.length){rows.innerHTML='<div class="shareEmptyRows">Sin secciones</div>'}
    else pageSections.forEach(s=>rows.appendChild(sectionNode(s)));
    return el;
  }

  function sectionNode(s){
    const row=document.createElement('button');
    row.type='button';
    row.className='shareRow';
    row.dataset.sid=s.id;
    row.innerHTML=`<span class="shareRowDot" style="background:${safeColor(s.color,'#1479d1')}"></span><span class="shareRowTitle">${esc(s.title||'Sin título')}</span><span class="shareRowArrow">›</span>`;
    row.onclick=()=>openSection(s.id);
    return row;
  }

  function noteNode(n){
    const el=document.createElement('aside');
    el.className='shareNote';
    el.style.left=`${Number(n.x)||0}px`;
    el.style.top=`${Number(n.y)||0}px`;
    el.textContent=n.text||'';
    return el;
  }

  function sanitizeHtml(html){
    if(!html)return'';
    const allowed=new Set(['P','DIV','BR','STRONG','B','EM','I','UL','OL','LI']);
    const parser=new DOMParser();
    const doc=parser.parseFromString(`<div>${html}</div>`,'text/html');
    const root=doc.body.firstElementChild;
    const clean=node=>{
      [...node.childNodes].forEach(child=>{
        if(child.nodeType===Node.COMMENT_NODE){child.remove();return}
        if(child.nodeType!==Node.ELEMENT_NODE)return;
        if(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','SVG','MATH','LINK','META'].includes(child.tagName)){child.remove();return}
        if(!allowed.has(child.tagName)){
          const frag=doc.createDocumentFragment();
          while(child.firstChild)frag.appendChild(child.firstChild);
          child.replaceWith(frag);
          clean(node);
          return;
        }
        [...child.attributes].forEach(a=>child.removeAttribute(a.name));
        clean(child);
      });
    };
    clean(root);
    return root.innerHTML;
  }

  function openSection(id){
    const s=sections().find(x=>x.id===id);if(!s)return;
    activeSectionId=id;
    modalTitle.textContent=s.title||'Sin título';
    modalDesc.innerHTML=sanitizeHtml(s.description_html||'');
    modalMeta.innerHTML='';
    if((s.assignee||'').trim())addMeta('Responsable',s.assignee.trim());
    tags().filter(t=>t.section_id===id).forEach(t=>addMeta('Etiqueta',t.tag));
    modalBackdrop.classList.remove('hidden');
  }

  function addMeta(label,value){
    const pill=document.createElement('span');pill.className='shareMetaPill';
    const strong=document.createElement('strong');strong.textContent=`${label}: `;
    pill.append(strong,document.createTextNode(value||''));modalMeta.appendChild(pill);
  }

  function closeModal(){activeSectionId=null;modalBackdrop.classList.add('hidden')}
  document.getElementById('shareModalClose').onclick=closeModal;
  modalBackdrop.addEventListener('click',e=>{if(e.target===modalBackdrop)closeModal()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});

  function applyCamera(){
    cam.z=Math.max(.18,Math.min(2.2,cam.z));
    view.style.transform=`translate(${cam.x}px,${cam.y}px) scale(${cam.z})`;
    zoomText.textContent=`${Math.round(cam.z*100)}%`;
    requestAnimationFrame(renderConnections);
  }

  function bounds(){
    const items=[];
    pages().forEach(p=>{
      const count=sections().filter(s=>s.page_id===p.id).length;
      items.push({x:Number(p.x)||0,y:Number(p.y)||0,w:360,h:49+24+39+(count?count*44:44)+12});
    });
    notes().forEach(n=>items.push({x:Number(n.x)||0,y:Number(n.y)||0,w:190,h:100}));
    if(!items.length)return{x:0,y:0,w:600,h:360};
    const minX=Math.min(...items.map(i=>i.x)),minY=Math.min(...items.map(i=>i.y));
    const maxX=Math.max(...items.map(i=>i.x+i.w)),maxY=Math.max(...items.map(i=>i.y+i.h));
    return{x:minX,y:minY,w:Math.max(1,maxX-minX),h:Math.max(1,maxY-minY)};
  }

  function fitAll(){
    if(!snapshot)return;
    const b=bounds();
    const w=work.clientWidth,h=work.clientHeight,margin=w<700?34:70;
    const z=Math.min(1.15,(w-margin*2)/b.w,(h-margin*2)/b.h);
    cam.z=Math.max(.22,z);
    cam.x=(w-b.w*cam.z)/2-b.x*cam.z;
    cam.y=(h-b.h*cam.z)/2-b.y*cam.z;
    applyCamera();
  }

  function zoomAt(next,clientX,clientY){
    const rect=work.getBoundingClientRect();
    const px=clientX-rect.left,py=clientY-rect.top;
    const old=cam.z;
    next=Math.max(.18,Math.min(2.2,next));
    const wx=(px-cam.x)/old,wy=(py-cam.y)/old;
    cam.z=next;cam.x=px-wx*next;cam.y=py-wy*next;applyCamera();
  }

  document.getElementById('shareZoomIn').onclick=()=>zoomAt(cam.z*1.15,work.clientWidth/2,work.clientHeight/2+62);
  document.getElementById('shareZoomOut').onclick=()=>zoomAt(cam.z/1.15,work.clientWidth/2,work.clientHeight/2+62);
  document.getElementById('shareFit').onclick=fitAll;
  work.addEventListener('wheel',e=>{
    e.preventDefault();
    zoomAt(cam.z*(e.deltaY<0?1.1:.9),e.clientX,e.clientY);
  },{passive:false});

  work.addEventListener('pointerdown',e=>{
    if(e.button!==0||e.target.closest('.shareWindow,.shareNote'))return;
    pan={id:e.pointerId,x:e.clientX,y:e.clientY,cx:cam.x,cy:cam.y};
    work.setPointerCapture(e.pointerId);work.classList.add('is-panning');
  });
  work.addEventListener('pointermove',e=>{
    if(!pan||pan.id!==e.pointerId)return;
    cam.x=pan.cx+(e.clientX-pan.x);cam.y=pan.cy+(e.clientY-pan.y);applyCamera();
  });
  const endPan=e=>{if(!pan||pan.id!==e.pointerId)return;pan=null;work.classList.remove('is-panning');try{work.releasePointerCapture(e.pointerId)}catch{}};
  work.addEventListener('pointerup',endPan);work.addEventListener('pointercancel',endPan);

  function renderConnections(){
    if(!snapshot||!svg)return;
    svg.innerHTML='';
    const workRect=work.getBoundingClientRect();
    connections().forEach(c=>{
      const from=document.querySelector(`[data-sid="${CSS.escape(c.from_section_id)}"]`);
      const to=document.querySelector(`[data-sid="${CSS.escape(c.to_section_id)}"]`);
      if(!from||!to)return;
      const a=from.getBoundingClientRect(),b=to.getBoundingClientRect();
      const x1=(a.right-workRect.left-cam.x)/cam.z;
      const y1=(a.top+a.height/2-workRect.top-cam.y)/cam.z;
      const x2=(b.left-workRect.left-cam.x)/cam.z;
      const y2=(b.top+b.height/2-workRect.top-cam.y)/cam.z;
      const bend=Math.max(55,Math.abs(x2-x1)*.42);
      const path=document.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('d',`M ${x1} ${y1} C ${x1+bend} ${y1}, ${x2-bend} ${y2}, ${x2} ${y2}`);
      svg.appendChild(path);
    });
  }

  window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(snapshot)fitAll()},120)});
  window.addEventListener('focus',()=>{if(snapshot)scheduleRefresh(80)});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&snapshot)scheduleRefresh(80)});
  window.addEventListener('hashchange',()=>{stopRefresh();snapshot=null;currentToken=null;lastSnapshotSignature='';activeSectionId=null;boardEl.innerHTML='';svg.innerHTML='';stateEl.classList.remove('hidden','is-clear');load()});
  window.addEventListener('beforeunload',stopRefresh);
  load();
})();