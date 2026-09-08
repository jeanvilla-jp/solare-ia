(function(){
  'use strict';

  const SUPABASE_URL='https://oixqitkoxwoglqfugorb.supabase.co';
  const SUPABASE_KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
  const POLL_MS=900;

  let activeSectionId=null;
  let pollTimer=null;
  let inFlight=false;
  let pendingRefresh=false;
  let commentMode=false;

  const $=q=>document.querySelector(q);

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
      if(name&&!name.value.trim())name.focus({preventScroll:true});
      else textarea?.focus({preventScroll:true});
    },120);
  }

  function ensureUi(){
    const body=$('.shareModalBody');
    if(!body)return null;
    let root=$('#phase4GuestDiscussion');
    if(root)return root;

    root=document.createElement('section');
    root.id='phase4GuestDiscussion';
    root.className='phase4GuestDiscussion';
    root.innerHTML=`
      <div class="phase4GuestHead">
        <div><span>Comentarios</span><strong>Deja una observación sobre esta sección</strong></div>
        <span class="phase4NoAccount">Sin cuenta</span>
      </div>
      <div id="phase4GuestComments" class="phase4GuestComments"><div class="phase4GuestEmpty">Todavía no hay comentarios de invitados.</div></div>
      <form id="phase4GuestForm" class="phase4GuestForm">
        <label for="phase4GuestName">Tu nombre</label>
        <input id="phase4GuestName" maxlength="80" autocomplete="name" placeholder="Ej. Andrea" required>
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
    return root;
  }

  function renderComments(rows){
    const host=$('#phase4GuestComments');
    if(!host)return;
    host.innerHTML='';
    if(!Array.isArray(rows)||!rows.length){
      const empty=document.createElement('div');
      empty.className='phase4GuestEmpty';
      empty.textContent='Todavía no hay comentarios de invitados.';
      host.appendChild(empty);
      return;
    }
    rows.forEach(row=>{
      const item=document.createElement('article');
      item.className='phase4GuestComment';
      const top=document.createElement('div');
      top.className='phase4GuestCommentTop';
      const name=document.createElement('strong');
      name.textContent=row.author_name||'Invitado';
      const badge=document.createElement('span');
      badge.textContent='Invitado';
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
    const author=(name?.value||'').trim().replace(/\s+/g,' ');
    const body=(textarea?.value||'').trim();
    msg.className='phase4GuestMsg';
    msg.textContent='';
    if(!author){msg.textContent='Escribe tu nombre.';name?.focus();return}
    if(!body){msg.textContent='Escribe un comentario.';textarea?.focus();return}
    if(author.length>80||body.length>2000){msg.textContent='Revisa la longitud del nombre o comentario.';return}

    send.disabled=true;
    send.textContent='Enviando…';
    try{
      await rpc('submit_guest_comment',{
        p_token:token,
        p_section_id:activeSectionId,
        p_author_name:author,
        p_body:body
      });
      try{localStorage.setItem('solare_guest_name',author)}catch{}
      name.value=author;
      textarea.value='';
      $('#phase4GuestCount').textContent='0 / 2000';
      msg.className='phase4GuestMsg is-ok';
      msg.textContent='Comentario enviado.';
      await refreshNow();
      schedulePolling(450);
      setTimeout(()=>{if(msg.textContent==='Comentario enviado.')msg.textContent=''},2200);
    }catch(err){
      msg.textContent=err.message||'No pudimos enviar el comentario.';
    }finally{
      send.disabled=false;
      send.textContent='Comentar';
    }
  }

  function selectSection(id){
    if(!id)return;
    activeSectionId=id;
    ensureUi();
    const msg=$('#phase4GuestMsg');
    if(msg)msg.textContent='';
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
        refreshNow();
        schedulePolling();
        if(commentMode)focusCommentForm();
      }
    }).observe(backdrop,{attributes:true,attributeFilter:['class']});
  }

  window.addEventListener('focus',()=>{if(activeSectionId)schedulePolling(80)});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&activeSectionId)schedulePolling(80)});
  window.addEventListener('hashchange',()=>{
    activeSectionId=null;
    stopPolling();
    pendingRefresh=false;
    setCommentMode(false);
    const host=$('#phase4GuestComments');
    if(host)host.innerHTML='<div class="phase4GuestEmpty">Selecciona una sección para comentar.</div>';
  });
  window.addEventListener('beforeunload',stopPolling);
})();