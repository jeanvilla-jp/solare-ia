(function(){
  'use strict';

  const SUPABASE_URL='https://oixqitkoxwoglqfugorb.supabase.co';
  const SUPABASE_KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
  const POLL_MS=900;

  let client=null;
  let activeSectionId=null;
  let pollTimer=null;
  let inFlight=false;
  let pendingRefresh=false;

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

  function ensureClient(){
    if(client)return true;
    if(!window.supabase?.createClient)return false;
    client=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{
      auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}
    });
    return true;
  }

  function stopPolling(){
    clearTimeout(pollTimer);
    pollTimer=null;
  }

  function schedulePolling(delay=POLL_MS){
    stopPolling();
    const backdrop=document.getElementById('backdrop');
    if(!activeSectionId||backdrop?.classList.contains('hidden'))return;
    pollTimer=setTimeout(async()=>{
      await refreshComments();
      schedulePolling();
    },delay);
  }

  function renderComments(rows){
    const host=document.getElementById('comments');
    if(!host)return;
    host.innerHTML='';
    (rows||[]).forEach(c=>{
      const item=document.createElement('div');
      item.className='commentItem';

      const top=document.createElement('div');
      top.className='phase4OwnerCommentTop';
      const name=document.createElement('b');
      name.textContent=c.author_name||'Usuario';
      top.appendChild(name);
      if(!c.author_id){
        const flag=document.createElement('span');
        flag.className='phase4GuestFlag';
        flag.textContent='Invitado';
        top.appendChild(flag);
      }
      const time=document.createElement('time');
      time.textContent=timeAgo(c.created_at);
      top.appendChild(time);

      const body=document.createElement('div');
      body.textContent=c.body||'';
      item.append(top,body);
      host.appendChild(item);
    });
  }

  async function refreshComments(){
    if(!activeSectionId)return;
    const backdrop=document.getElementById('backdrop');
    if(backdrop?.classList.contains('hidden'))return;
    if(!ensureClient())return;
    if(inFlight){pendingRefresh=true;return}
    inFlight=true;
    try{
      const{data,error}=await client
        .from('comments')
        .select('id,section_id,author_id,author_name,body,created_at')
        .eq('section_id',activeSectionId)
        .order('created_at',{ascending:true});
      if(error)throw error;
      renderComments(data||[]);
    }catch(err){
      console.warn('SOLARE guest comments owner refresh:',err?.message||err);
    }finally{
      inFlight=false;
      if(pendingRefresh){
        pendingRefresh=false;
        setTimeout(refreshComments,0);
      }
    }
  }

  function selectFromRow(row){
    const id=row?.dataset?.sid;
    if(!id)return;
    activeSectionId=id;
    setTimeout(()=>{
      refreshComments();
      schedulePolling();
    },50);
  }

  function selectFromBacklink(item){
    const pageTitle=item?.querySelector('.from-page')?.textContent?.trim();
    const sectionTitle=item?.querySelector('.to-section')?.textContent?.trim();
    if(!pageTitle||!sectionTitle)return;
    const win=[...document.querySelectorAll('.window')].find(w=>w.querySelector('.wtitle')?.textContent?.trim()===pageTitle);
    const row=[...(win?.querySelectorAll('.row[data-sid]')||[])].find(r=>r.querySelector('.rtitle')?.textContent?.trim()===sectionTitle);
    if(row)selectFromRow(row);
  }

  document.addEventListener('click',event=>{
    const row=event.target.closest('.row[data-sid]');
    if(row){selectFromRow(row);return}
    const backlink=event.target.closest('.backlink-item');
    if(backlink){selectFromBacklink(backlink);return}
    if(event.target.closest('#modalClose')){
      stopPolling();
      activeSectionId=null;
      pendingRefresh=false;
    }
  },true);

  const waitForBackdrop=()=>{
    const backdrop=document.getElementById('backdrop');
    if(!backdrop){setTimeout(waitForBackdrop,200);return}
    new MutationObserver(()=>{
      if(backdrop.classList.contains('hidden'))stopPolling();
      else if(activeSectionId){refreshComments();schedulePolling()}
    }).observe(backdrop,{attributes:true,attributeFilter:['class']});
  };

  const waitForSdk=()=>{
    if(ensureClient())return;
    setTimeout(waitForSdk,150);
  };

  waitForBackdrop();
  waitForSdk();
  window.addEventListener('focus',()=>{if(activeSectionId)schedulePolling(50)});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&activeSectionId)schedulePolling(50)});
  window.addEventListener('beforeunload',stopPolling);
})();