(function(){
  'use strict';

  const SUPABASE_URL='https://oixqitkoxwoglqfugorb.supabase.co';
  const SUPABASE_KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
  const STORAGE='sb-oixqitkoxwoglqfugorb-auth-token';
  const POLL_MS=900;

  let activeSectionId=null;
  let pollTimer=null;
  let inFlight=false;
  let pendingRefresh=false;
  let commentMode=false;
  let viewerRole='guest';
  let viewerToken=null;
  let viewerPromise=null;

  const $=q=>document.querySelector(q);

  function session(){
    try{
      const raw=JSON.parse(localStorage.getItem(STORAGE)||'null');
      const accessToken=raw?.access_token||raw?.currentSession?.access_token;
      const user=raw?.user||raw?.currentSession?.user;
      return accessToken&&user?.id?{accessToken,user}:null;
    }catch{return null}
  }

  function shareToken(){
    let raw=(location.hash||'').replace(/^#/,'').trim();
    if(raw.startsWith('token='))raw=raw.slice(6);
    try{raw=decodeURIComponent(raw)}catch{}
    return /^[0-9a-f]{64}$/i.test(raw)?raw.toLowerCase():null;
  }

  function timeAgo(date){
    const ms=Date.now()-new Date(date).getTime();
    const m=Math.max(0,Math.floor(ms/60000));
    if(m<1)return'Ahora';
    if(m<60)return`Hace ${m} min`;
    const h=Math.floor(m/60);
    if(h<24)return`Hace ${h} h`;
    const d=Math.floor(h/24);
    return d===1?'Ayer':`Hace ${d} días`;
  }

  async function rpc(name,payload){
    const res=await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`,{
      method:'POST',
      headers:{
        apikey:SUPABASE_KEY,
        'Content-Type':'application/json',
        Accept:'application/json'
      },
      body:JSON.stringify(payload),
      cache:'no-store',
      referrerPolicy:'no-referrer'
    });
    const text=await res.text();
    let data=null;
    if(text){try{data=JSON.parse(text)}catch{data=text}}
    if(!res.ok){
      const message=data?.message||data?.error_description||'No se pudo completar la operación.';
      throw new Error(message);
    }
    return data;
  }

  async function authRpc(name,payload){
    const s=session();
    if(!s)throw new Error('Debes iniciar sesión como propietario.');
    const res=await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`,{
      method:'POST',
      headers:{
        apikey:SUPABASE_KEY,
        Authorization:`Bearer ${s.accessToken}`,
        'Content-Type':'application/json',
        Accept:'application/json'
      },
      body:JSON.stringify(payload),
      cache:'no-store',
      referrerPolicy:'no-referrer'
    });
    const text=await res.text();
    let data=null;
    if(text){try{data=JSON.parse(text)}catch{data=text}}
    if(!res.ok){
      const message=data?.message||data?.error_description||'No se pudo completar la operación.';
      throw new Error(message);
    }
    return data;
  }

  function applyViewerUi(){
    const root=$('#phase4GuestDiscussion');
    if(!root)return;
    const owner=viewerRole==='owner';
    root.classList.toggle('is-owner',owner);
    const subtitle=$('#phase4DiscussionSubtitle');
    const badge=$('#phase4ViewerBadge');
    const identity=$('#phase4GuestIdentity');
    const name=$('#phase4GuestName');
    const textarea=$('#phase4GuestBody');
    const send=$('#phase4GuestSend');
    if(subtitle)subtitle.textContent=owner?'Responde a los comentarios de esta sección':'Deja una observación sobre esta sección';
    if(badge){badge.textContent=owner?'Propietario':'Sin cuenta';badge.classList.toggle('is-owner',owner)}
    if(identity)identity.classList.toggle('hidden',owner);
    if(name)name.required=!owner;
    if(textarea)textarea.placeholder=owner?'Escribe una respuesta para el cliente…':'Escribe una observación, cambio o duda…';
    if(send&&!send.disabled)send.textContent=owner?'Responder':'Comentar';
  }

  async function resolveViewer(force=false){
    const token=shareToken();
    const s=session();
    if(!token||!s){viewerRole='guest';viewerToken=token;applyViewerUi();return viewerRole}
    if(!force&&viewerToken===token&&viewerPromise)return viewerPromise;
    viewerToken=token;
    viewerPromise=(async()=>{
      try{
        const role=await authRpc('get_public_share_role',{p_token:token});
        viewerRole=role==='owner'?'owner':'guest';
      }catch{viewerRole='guest'}
      applyViewerUi();
      return viewerRole;
    })();
    return viewerPromise;
  }

  function setCommentMode(enabled){
    commentMode=!!enabled;
    document.body.classList.toggle('phase4-comment-mode',commentMode);
    const btn=$('#commentModeBtn');
    const hint=$('#commentModeHint');
    if(btn){
      btn.classList.toggle('active',commentMode);
      btn.setAttribute('aria-pressed',commentMode?'true':'false');
    }
    if(hint)hint.classList.toggle('hidden',!commentMode);
  }

  function focusCommentForm(){
    const root=ensureUi();
    if(!root)return;
    setTimeout(()=>{
      root.scrollIntoView({behavior:'smooth',block:'start'});
      const name=$('#phase4GuestName');
      const textarea=$('#phase4GuestBody');
      if(viewerRole!=='owner'&&name&&!name.value.trim())name.focus({preventScroll:true});
      else textarea?.focus({preventScroll:true});
    },120);
  }

  function ensureUi(){
    const body=$('.shareModalBody');
    if(!body)return null;
    let root=$('#phase4GuestDiscussion');
    if(root){applyViewerUi();return root}

    root=document.createElement('section');
    root.id='phase4GuestDiscussion';
    root.className='phase4GuestDiscussion';
    root.innerHTML=`
      <div class="phase4GuestHead">
        <div><span>Comentarios</span><strong id="phase4DiscussionSubtitle">Deja una observación sobre esta sección</strong></div>
        <span id="phase4ViewerBadge" class="phase4NoAccount">Sin cuenta</span>
      </div>
      <div id="phase4GuestComments" class="phase4GuestComments"><div class="phase4GuestEmpty">Todavía no hay comentarios.</div></div>
      <form id="phase4GuestForm" class="phase4GuestForm">
        <div id="phase4GuestIdentity" class="phase4GuestIdentity">
          <label for="phase4GuestName">Tu nombre</label>
          <input id="phase4GuestName" maxlength="80" autocomplete="name" placeholder="Ej. Andrea" required>
        </div>
        <label for="phase4GuestBody">Comentario</label>
        <textarea id="phase4GuestBody" maxlength="2000" rows="3" placeholder="Escribe una observación, cambio o duda…" required></textarea>
        <div class="phase4GuestActions">
          <span id="phase4GuestCount">0 / 2000</span>
          <button id="phase4GuestSend" type="submit">Comentar</button>
        </div>
        <p id="phase4GuestMsg" class="phase4GuestMsg" aria-live="polite"></p>
      </form>`;
    body.appendChild(root);

    const name=$('#phase4GuestName');
    const textarea=$('#phase4GuestBody');
    const count=$('#phase4GuestCount');
    try{name.value=localStorage.getItem('solare_guest_name')||''}catch{}
    textarea.addEventListener('input',()=>{count.textContent=`${textarea.value.length} / 2000`});
    name.addEventListener('change',()=>{
      const value=name.value.trim().replace(/\s+/g,' ');
      name.value=value;
      try{if(value)localStorage.setItem('solare_guest_name',value)}catch{}
    });
    $('#phase4GuestForm').addEventListener('submit',submitComment);
    resolveViewer();
    return root;
  }

  function renderComments(rows){
    const host=$('#phase4GuestComments');
    if(!host)return;
    host.innerHTML='';
    if(!Array.isArray(rows)||!rows.length){
      const empty=document.createElement('div');
      empty.className='phase4GuestEmpty';
      empty.textContent='Todavía no hay comentarios.';
      host.appendChild(empty);
      return;
    }
    rows.forEach(row=>{
      const isOwner=row.author_role==='owner';
      const item=document.createElement('article');
      item.className='phase4GuestComment'+(isOwner?' is-owner-reply':'');
      const top=document.createElement('div');
      top.className='phase4GuestCommentTop';
      const name=document.createElement('strong');
      name.textContent=row.author_name||(isOwner?'Propietario':'Invitado');
      const badge=document.createElement('span');
      badge.className=isOwner?'phase4OwnerBadge':'phase4GuestBadge';
      badge.textContent=isOwner?'Propietario':'Invitado';
      const time=document.createElement('time');
      time.textContent=timeAgo(row.created_at);
      top.append(name,badge,time);
      const text=document.createElement('p');
      text.textContent=row.body||'';
      item.append(top,text);
      host.appendChild(item);
    });
  }

  async function loadComments(){
    const token=shareToken();
    if(!token||!activeSectionId)return;
    if($('#shareModalBackdrop')?.classList.contains('hidden'))return;
    if(inFlight){pendingRefresh=true;return}
    inFlight=true;
    try{
      let data=await rpc('get_public_guest_comments',{p_token:token,p_section_id:activeSectionId});
      if(data&&typeof data==='object'&&!Array.isArray(data)&&Array.isArray(data.get_public_guest_comments))data=data.get_public_guest_comments;
      renderComments(Array.isArray(data)?data:[]);
    }catch(err){
      const msg=$('#phase4GuestMsg');
      if(msg&&!msg.textContent)msg.textContent='No pudimos actualizar los comentarios.';
    }finally{
      inFlight=false;
      if(pendingRefresh){
        pendingRefresh=false;
        setTimeout(loadComments,0);
      }
    }
  }

  function refreshNow(){
    if(inFlight){pendingRefresh=true;return Promise.resolve()}
    return loadComments();
  }

  function stopPolling(){
    clearTimeout(pollTimer);
    pollTimer=null;
  }

  function schedulePolling(delay=POLL_MS){
    stopPolling();
    if(!activeSectionId||$('#shareModalBackdrop')?.classList.contains('hidden'))return;
    pollTimer=setTimeout(async()=>{
      await loadComments();
      schedulePolling();
    },delay);
  }

  async function submitComment(event){
    event.preventDefault();
    const token=shareToken();
    const name=$('#phase4GuestName');
    const textarea=$('#phase4GuestBody');
    const send=$('#phase4GuestSend');
    const msg=$('#phase4GuestMsg');
    if(!token||!activeSectionId)return;

    await resolveViewer(true);
    const owner=viewerRole==='owner';
    const author=(name?.value||'').trim().replace(/\s+/g,' ');
    const body=(textarea?.value||'').trim();
    msg.className='phase4GuestMsg';
    msg.textContent='';
    if(!owner&&!author){msg.textContent='Escribe tu nombre.';name?.focus();return}
    if(!body){msg.textContent=owner?'Escribe una respuesta.':'Escribe un comentario.';textarea?.focus();return}
    if((!owner&&author.length>80)||body.length>2000){msg.textContent='Revisa la longitud del nombre o comentario.';return}

    send.disabled=true;
    send.textContent='Enviando…';
    try{
      if(owner){
        await authRpc('submit_public_owner_comment',{
          p_token:token,
          p_section_id:activeSectionId,
          p_body:body
        });
      }else{
        await rpc('submit_guest_comment',{
          p_token:token,
          p_section_id:activeSectionId,
          p_author_name:author,
          p_body:body
        });
        try{localStorage.setItem('solare_guest_name',author)}catch{}
        name.value=author;
      }
      textarea.value='';
      $('#phase4GuestCount').textContent='0 / 2000';
      msg.className='phase4GuestMsg is-ok';
      msg.textContent=owner?'Respuesta publicada.':'Comentario enviado.';
      await refreshNow();
      schedulePolling(300);
      const successText=msg.textContent;
      setTimeout(()=>{if(msg.textContent===successText)msg.textContent=''},2200);
    }catch(err){
      msg.textContent=err.message||'No pudimos enviar el comentario.';
    }finally{
      send.disabled=false;
      send.textContent=viewerRole==='owner'?'Responder':'Comentar';
    }
  }

  function selectSection(id){
    if(!id)return;
    activeSectionId=id;
    ensureUi();
    const msg=$('#phase4GuestMsg');
    if(msg)msg.textContent='';
    resolveViewer();
    requestAnimationFrame(()=>{
      refreshNow();
      schedulePolling();
    });
  }

  document.addEventListener('click',event=>{
    const row=event.target.closest('.shareRow[data-sid]');
    if(row){
      selectSection(row.dataset.sid);
      if(commentMode)setTimeout(focusCommentForm,140);
    }
  },true);

  const modeBtn=$('#commentModeBtn');
  const modeClose=$('#commentModeClose');
  if(modeBtn)modeBtn.addEventListener('click',()=>setCommentMode(!commentMode));
  if(modeClose)modeClose.addEventListener('click',()=>setCommentMode(false));

  const backdrop=$('#shareModalBackdrop');
  if(backdrop){
    new MutationObserver(()=>{
      if(backdrop.classList.contains('hidden'))stopPolling();
      else if(activeSectionId){
        ensureUi();
        resolveViewer();
        refreshNow();
        schedulePolling();
        if(commentMode)focusCommentForm();
      }
    }).observe(backdrop,{attributes:true,attributeFilter:['class']});
  }

  window.addEventListener('focus',()=>{if(activeSectionId){resolveViewer(true);schedulePolling(80)}});
  window.addEventListener('storage',event=>{if(event.key===STORAGE){viewerPromise=null;viewerToken=null;resolveViewer(true)}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&activeSectionId){resolveViewer(true);schedulePolling(80)}});
  window.addEventListener('hashchange',()=>{
    activeSectionId=null;
    stopPolling();
    pendingRefresh=false;
    viewerRole='guest';
    viewerToken=null;
    viewerPromise=null;
    setCommentMode(false);
    const host=$('#phase4GuestComments');
    if(host)host.innerHTML='<div class="phase4GuestEmpty">Selecciona una sección para comentar.</div>';
    applyViewerUi();
  });
  window.addEventListener('beforeunload',stopPolling);
})();