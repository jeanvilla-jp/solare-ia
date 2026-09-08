(function(){
  'use strict';

  const SUPABASE_URL='https://oixqitkoxwoglqfugorb.supabase.co';
  const SUPABASE_KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
  const AUTH_STORAGE_KEY='sb-oixqitkoxwoglqfugorb-auth-token';
  const nativeFetch=window.fetch.bind(window);
  const state={boardId:null,share:null,owner:false,request:0};
  let shareBtn=null,popover=null,statusEl=null,toggleBtn=null,linkArea=null,linkInput=null,rotateBtn=null,copyBtn=null;

  function session(){
    try{
      const raw=localStorage.getItem(AUTH_STORAGE_KEY);
      if(!raw)return null;
      const parsed=JSON.parse(raw);
      const accessToken=parsed?.access_token||parsed?.currentSession?.access_token||null;
      const user=parsed?.user||parsed?.currentSession?.user||null;
      if(!accessToken||!user?.id)return null;
      return{accessToken,user};
    }catch{return null}
  }

  function toast(message){
    const el=document.getElementById('toast');
    if(!el)return;
    el.textContent=message;
    el.classList.remove('hidden');
    clearTimeout(el._phase3Timer);
    el._phase3Timer=setTimeout(()=>el.classList.add('hidden'),2600);
  }

  function captureBoardFromUrl(input){
    try{
      const raw=typeof input==='string'?input:input?.url;
      if(!raw)return;
      const u=new URL(raw,location.href);
      if(!u.pathname.endsWith('/rest/v1/boards'))return;
      const filter=u.searchParams.get('id')||'';
      const match=filter.match(/^eq\.([0-9a-f-]{36})$/i);
      if(!match)return;
      if(state.boardId===match[1])return;
      state.boardId=match[1];
      state.share=null;
      state.owner=false;
      closePopover();
      syncOwnerState(match[1]);
    }catch{}
  }

  window.fetch=function(input,init){
    captureBoardFromUrl(input);
    return nativeFetch(input,init);
  };

  async function api(path,{method='GET',body=null,prefer=''}={}){
    const s=session();
    if(!s)throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.');
    const headers={
      apikey:SUPABASE_KEY,
      Authorization:`Bearer ${s.accessToken}`,
      Accept:'application/json'
    };
    if(body!==null)headers['Content-Type']='application/json';
    if(prefer)headers.Prefer=prefer;
    const res=await nativeFetch(`${SUPABASE_URL}${path}`,{
      method,headers,body:body===null?undefined:JSON.stringify(body)
    });
    const text=await res.text();
    let data=null;
    if(text){try{data=JSON.parse(text)}catch{data=text}}
    if(!res.ok){
      const message=data?.message||data?.error_description||`Error ${res.status}`;
      throw new Error(message);
    }
    return data;
  }

  function normalizeRpc(data){
    if(Array.isArray(data))return data[0]||null;
    return data||null;
  }

  function publicUrl(token){
    return `${location.origin}/share.html#${token}`;
  }

  function renderShareState(){
    if(!statusEl||!toggleBtn||!linkArea)return;
    const active=!!state.share?.is_active;
    statusEl.className=`phase3ShareStatus ${active?'is-active':'is-off'}`;
    statusEl.innerHTML=`<span></span>${active?'Enlace público activo':'Enlace público desactivado'}`;
    toggleBtn.textContent=active?'Desactivar enlace':'Activar enlace';
    toggleBtn.classList.toggle('danger',active);
    linkArea.classList.toggle('hidden',!active||!state.share?.token);
    if(active&&state.share?.token)linkInput.value=publicUrl(state.share.token);
  }

  async function syncOwnerState(boardId){
    const request=++state.request;
    if(shareBtn)shareBtn.hidden=true;
    const s=session();
    if(!s||!boardId)return;
    try{
      const rows=await api(`/rest/v1/boards?id=eq.${encodeURIComponent(boardId)}&select=owner_id`);
      if(request!==state.request||state.boardId!==boardId)return;
      const ownerId=Array.isArray(rows)?rows[0]?.owner_id:null;
      state.owner=ownerId===s.user.id;
      if(shareBtn)shareBtn.hidden=!state.owner;
    }catch{
      if(shareBtn)shareBtn.hidden=true;
    }
  }

  async function loadShare(){
    if(!state.boardId||!state.owner)return;
    statusEl.className='phase3ShareStatus is-loading';
    statusEl.innerHTML='<span></span>Cargando configuración…';
    toggleBtn.disabled=true;
    try{
      const rows=await api(`/rest/v1/board_shares?board_id=eq.${encodeURIComponent(state.boardId)}&select=token,is_active`);
      state.share=Array.isArray(rows)?(rows[0]||null):null;
      renderShareState();
    }catch(err){
      statusEl.className='phase3ShareStatus is-off';
      statusEl.textContent='No se pudo cargar el enlace.';
      toast(err.message);
    }finally{
      toggleBtn.disabled=false;
    }
  }

  async function toggleShare(){
    if(!state.boardId||!state.owner)return;
    toggleBtn.disabled=true;
    const active=!!state.share?.is_active;
    try{
      const data=await api(`/rest/v1/rpc/${active?'disable_board_share':'enable_board_share'}`,{
        method:'POST',body:{p_board_id:state.boardId}
      });
      state.share=normalizeRpc(data);
      renderShareState();
      toast(active?'Enlace público desactivado':'Enlace público activado');
    }catch(err){toast(err.message)}
    finally{toggleBtn.disabled=false}
  }

  async function rotateShare(){
    if(!state.boardId||!state.owner)return;
    if(!confirm('El enlace anterior dejará de funcionar. ¿Generar un enlace nuevo?'))return;
    rotateBtn.disabled=true;
    try{
      const data=await api('/rest/v1/rpc/rotate_board_share',{
        method:'POST',body:{p_board_id:state.boardId}
      });
      state.share=normalizeRpc(data);
      renderShareState();
      toast('Nuevo enlace generado');
    }catch(err){toast(err.message)}
    finally{rotateBtn.disabled=false}
  }

  async function copyLink(){
    const value=linkInput?.value||'';
    if(!value)return;
    try{
      await navigator.clipboard.writeText(value);
      copyBtn.textContent='Copiado';
      setTimeout(()=>copyBtn.textContent='Copiar',1400);
      toast('Enlace copiado');
    }catch{
      linkInput.focus();linkInput.select();
      document.execCommand('copy');
      toast('Enlace copiado');
    }
  }

  function closePopover(){
    if(popover)popover.classList.add('hidden');
  }

  function openPopover(){
    if(!state.owner||!state.boardId)return;
    popover.classList.remove('hidden');
    loadShare();
  }

  function setup(){
    const actions=document.querySelector('.boardTopActions');
    if(!actions||document.getElementById('phase3ShareBtn'))return;

    shareBtn=document.createElement('button');
    shareBtn.id='phase3ShareBtn';
    shareBtn.className='phase3ShareBtn';
    shareBtn.type='button';
    shareBtn.hidden=true;
    shareBtn.innerHTML='<span>↗</span> Compartir';
    const newPage=document.getElementById('newPage');
    actions.insertBefore(shareBtn,newPage||actions.lastElementChild);

    popover=document.createElement('section');
    popover.id='phase3SharePopover';
    popover.className='phase3SharePopover hidden';
    popover.setAttribute('aria-label','Compartir proyecto');
    popover.innerHTML=`
      <div class="phase3ShareHead">
        <div><strong>Compartir proyecto</strong><small>Vista pública de solo lectura</small></div>
        <button id="phase3ShareClose" type="button" aria-label="Cerrar">×</button>
      </div>
      <div class="phase3ShareBody">
        <p class="phase3ShareIntro">Cualquier persona con el enlace podrá recorrer y revisar este sitemap sin crear una cuenta.</p>
        <div id="phase3ShareStatus" class="phase3ShareStatus is-loading"><span></span>Cargando configuración…</div>
        <button id="phase3ShareToggle" class="phase3ShareToggle" type="button">Activar enlace</button>
        <div id="phase3ShareLinkArea" class="phase3ShareLinkArea hidden">
          <label>Enlace público</label>
          <div class="phase3ShareCopyRow"><input id="phase3ShareUrl" readonly><button id="phase3CopyShare" type="button">Copiar</button></div>
          <div class="phase3ShareFoot"><span>El visitante no podrá editar el proyecto.</span><button id="phase3RotateShare" type="button">Generar nuevo enlace</button></div>
        </div>
      </div>`;
    document.body.appendChild(popover);

    statusEl=document.getElementById('phase3ShareStatus');
    toggleBtn=document.getElementById('phase3ShareToggle');
    linkArea=document.getElementById('phase3ShareLinkArea');
    linkInput=document.getElementById('phase3ShareUrl');
    rotateBtn=document.getElementById('phase3RotateShare');
    copyBtn=document.getElementById('phase3CopyShare');

    shareBtn.addEventListener('click',e=>{e.stopPropagation();openPopover()});
    document.getElementById('phase3ShareClose').onclick=closePopover;
    toggleBtn.onclick=toggleShare;
    rotateBtn.onclick=rotateShare;
    copyBtn.onclick=copyLink;
    popover.addEventListener('click',e=>e.stopPropagation());
    document.addEventListener('click',e=>{
      if(popover.classList.contains('hidden'))return;
      if(e.target===shareBtn||shareBtn.contains(e.target))return;
      closePopover();
    });
    document.addEventListener('keydown',e=>{if(e.key==='Escape')closePopover()});
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});
  else setup();
})();