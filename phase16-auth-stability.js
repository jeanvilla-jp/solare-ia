(function(){
  const AUTH_SCRIPT_RE=/@supabase\/supabase-js/i;
  const SCRIPT_TIMEOUT=10500;
  const UI_RELEASE_TIMEOUT=2800;
  let failed=false;
  let ready=false;
  let slowTimer=null;
  let releaseTimer=null;
  let sdkAttempt=0;

  function $(id){return document.getElementById(id)}

  function injectStyles(){
    if(document.getElementById('phase16AuthStyles')) return;
    const style=document.createElement('style');
    style.id='phase16AuthStyles';
    style.textContent=`
      #authSubmit[disabled]{opacity:.72;cursor:wait;pointer-events:none}
      #authSubmit.phase16-retry{cursor:pointer}
      #authMsg.phase16-status{min-height:20px;margin-top:12px;color:#5b6472}
      #authMsg.phase16-error{min-height:20px;margin-top:12px;color:#b42318}
    `;
    document.head.appendChild(style);
  }

  function setBooting(){
    const btn=$('authSubmit');
    const msg=$('authMsg');
    if(btn){
      btn.disabled=true;
      btn.dataset.phase16Original=btn.textContent||'Ingresar';
      btn.textContent='Conectando…';
    }
    slowTimer=setTimeout(()=>{
      if(ready||failed) return;
      if(msg&&!msg.textContent){
        msg.textContent='Preparando el acceso seguro…';
        msg.classList.add('phase16-status');
      }
    },900);

    releaseTimer=setTimeout(()=>{
      if(ready||failed) return;
      if(window.supabase&&typeof window.supabase.createClient==='function') markReady();
    },UI_RELEASE_TIMEOUT);
  }

  function markReady(){
    if(ready) return;
    ready=true;
    clearTimeout(slowTimer);
    clearTimeout(releaseTimer);
    const btn=$('authSubmit');
    const msg=$('authMsg');
    const title=$('authTitle');
    if(btn){
      btn.disabled=false;
      btn.classList.remove('phase16-retry');
      if(btn.textContent==='Conectando…') btn.textContent=btn.dataset.phase16Original||'Ingresar';
    }
    if(title&&title.textContent.trim()==='Iniciar sesión') title.textContent='Bienvenido de vuelta';
    if(msg){
      msg.classList.remove('phase16-status','phase16-error');
      if(msg.textContent==='Preparando el acceso seguro…') msg.textContent='';
    }
  }

  function markFailed(){
    if(ready||failed) return;
    failed=true;
    clearTimeout(slowTimer);
    clearTimeout(releaseTimer);
    const btn=$('authSubmit');
    const msg=$('authMsg');
    if(btn){
      btn.disabled=false;
      btn.classList.add('phase16-retry');
      btn.textContent='Reintentar conexión';
    }
    if(msg){
      msg.textContent='No pudimos cargar el acceso seguro. Reintenta sin cerrar la página.';
      msg.classList.remove('phase16-status');
      msg.classList.add('phase16-error');
    }
  }

  function makeAuthCallbacksNonBlocking(client){
    if(!client?.auth||client.__solareAuthCallbacksNonBlocking) return client;

    const originalOnAuthStateChange=client.auth.onAuthStateChange.bind(client.auth);
    client.auth.onAuthStateChange=function(callback){
      if(typeof callback!=='function') return originalOnAuthStateChange(callback);

      return originalOnAuthStateChange(function(event,session){
        // Supabase waits for auth callbacks to finish. Some SOLARE callbacks load
        // profile/boards through Supabase, which can deadlock signInWithPassword.
        // Always release the internal auth event first, then run SOLARE work.
        setTimeout(()=>{
          try{
            const result=callback(event,session);
            if(result&&typeof result.catch==='function'){
              result.catch(err=>console.error('SOLARE auth callback:',err));
            }
          }catch(err){
            console.error('SOLARE auth callback:',err);
          }
        },0);
      });
    };

    try{
      Object.defineProperty(client,'__solareAuthCallbacksNonBlocking',{value:true,configurable:false});
    }catch(_e){
      client.__solareAuthCallbacksNonBlocking=true;
    }
    return client;
  }

  function installSupabaseClientGuard(){
    const lib=window.supabase;
    if(!lib||typeof lib.createClient!=='function'||window.__solareSupabaseClientGuard) return;

    const originalCreateClient=lib.createClient.bind(lib);
    const clients=window.__solareSupabaseClients instanceof Map?window.__solareSupabaseClients:new Map();
    window.__solareSupabaseClients=clients;

    const guardedCreateClient=function(url,key,options){
      const cacheKey=`${url}::${key}`;
      if(clients.has(cacheKey)) return makeAuthCallbacksNonBlocking(clients.get(cacheKey));

      const opts=options&&typeof options==='object'?options:{};
      const auth=opts.auth&&typeof opts.auth==='object'?opts.auth:{};
      const solareLock=async function(_name,_timeout,fn){return await fn()};
      const client=makeAuthCallbacksNonBlocking(
        originalCreateClient(url,key,{...opts,auth:{...auth,lock:solareLock}})
      );

      clients.set(cacheKey,client);
      window.__solareSupabaseClient=client;
      return client;
    };

    try{
      window.supabase=new Proxy(lib,{
        get(target,prop,receiver){
          if(prop==='createClient') return guardedCreateClient;
          return Reflect.get(target,prop,receiver);
        }
      });
    }catch(_e){
      try{window.supabase={...lib,createClient:guardedCreateClient}}catch(_e2){}
    }
    window.__solareSupabaseClientGuard=true;
  }

  function watchApp(){
    const auth=$('authView');
    const title=$('authTitle');
    if(!auth||!title) return;

    const check=()=>{
      if(auth.classList.contains('hidden') || title.textContent.trim()!=='Iniciar sesión') markReady();
    };

    new MutationObserver(check).observe(auth,{attributes:true,attributeFilter:['class'],subtree:true,childList:true,characterData:true});
    check();

    setTimeout(()=>{
      if(!ready&&!failed&&!(window.supabase&&typeof window.supabase.createClient==='function')) markFailed();
    },SCRIPT_TIMEOUT+800);
  }

  function installScriptTimeout(){
    const head=document.head;
    if(!head||head.__solarePhase16Patched) return;
    head.__solarePhase16Patched=true;
    const originalAppend=head.appendChild.bind(head);

    head.appendChild=function(node){
      if(!(node instanceof HTMLScriptElement) || !AUTH_SCRIPT_RE.test(node.src||'')){
        return originalAppend(node);
      }

      if(window.supabase&&typeof window.supabase.createClient==='function'){
        installSupabaseClientGuard();
        queueMicrotask(()=>{
          try{if(typeof node.onload==='function') node.onload(new Event('load'))}
          finally{markReady()}
        });
        return node;
      }

      sdkAttempt+=1;
      node.src=`/api/supabase-sdk.js?v=2.44.4&a=${sdkAttempt}`;

      const originalLoad=node.onload;
      const originalError=node.onerror;
      let settled=false;
      const timer=setTimeout(()=>{
        if(settled) return;
        settled=true;
        node.onload=null;
        node.onerror=null;
        try{node.remove()}catch(_e){}
        if(typeof originalError==='function') originalError.call(node,new Event('error'));
        markFailed();
      },SCRIPT_TIMEOUT);

      node.onload=function(ev){
        if(settled) return;
        settled=true;
        clearTimeout(timer);
        installSupabaseClientGuard();
        try{
          if(typeof originalLoad==='function') originalLoad.call(node,ev);
        }finally{
          markReady();
        }
      };
      node.onerror=function(ev){
        if(settled) return;
        settled=true;
        clearTimeout(timer);
        if(typeof originalError==='function') originalError.call(node,ev);
        markFailed();
      };
      return originalAppend(node);
    };
  }

  function installRetry(){
    const form=$('authForm');
    if(!form) return;
    form.addEventListener('submit',function(ev){
      if(!failed) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      location.reload();
    },true);
  }

  injectStyles();
  installScriptTimeout();
  setBooting();
  installRetry();
  watchApp();

  window.addEventListener('error',function(){
    const auth=$('authView');
    if(auth&&!auth.classList.contains('hidden')&&!ready&&!(window.supabase&&typeof window.supabase.createClient==='function')){
      setTimeout(()=>{if(!ready) markFailed()},250);
    }
  });
})();
