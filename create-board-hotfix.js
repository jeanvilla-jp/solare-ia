(function(){
  const SUPABASE_URL='https://oixqitkoxwoglqfugorb.supabase.co';
  const SUPABASE_KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
  let rpcClient=null;

  function showMessage(text){
    const t=document.getElementById('toast');
    if(t){
      t.textContent=text;
      t.classList.remove('hidden');
      clearTimeout(t.__rpcTimer);
      t.__rpcTimer=setTimeout(()=>t.classList.add('hidden'),2600);
    }
  }

  async function createBoardWithRpc(e){
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    if(!window.supabase||typeof window.supabase.createClient!=='function'){
      showMessage('El acceso todavía está cargando. Inténtalo nuevamente.');
      return;
    }

    try{
      rpcClient=rpcClient||window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
      const{data:{session},error:sessionError}=await rpcClient.auth.getSession();
      if(sessionError||!session){
        showMessage('Tu sesión expiró. Vuelve a iniciar sesión.');
        return;
      }

      showMessage('Creando proyecto…');
      const{data,error}=await rpcClient.rpc('create_board',{p_title:'Sin título'});
      if(error){
        console.error('create_board RPC error',error);
        showMessage(error.message||'No se pudo crear el proyecto.');
        return;
      }

      const created=Array.isArray(data)?data[0]:data;
      if(!created||!created.id){
        showMessage('El proyecto se creó, pero no se pudo abrir automáticamente.');
        location.reload();
        return;
      }

      location.reload();
    }catch(err){
      console.error('SOLARE create board hotfix error',err);
      showMessage('No se pudo crear el proyecto. Inténtalo nuevamente.');
    }
  }

  function install(){
    const btn=document.getElementById('newBoard');
    if(!btn||btn.dataset.rpcCreateBoard==='1')return;
    btn.dataset.rpcCreateBoard='1';
    btn.addEventListener('click',createBoardWithRpc,true);
  }

  install();
  const timer=setInterval(install,250);
  setTimeout(()=>clearInterval(timer),30000);
})();
