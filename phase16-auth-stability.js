(function(){
'use strict';
const AUTH_SCRIPT_RE=/@supabase\/supabase-js/i;
const STORAGE='sb-oixqitkoxwoglqfugorb-auth-token';
const SESSION_TIMEOUT=2500;
let sdkLoading=false;
let sdkLoaded=false;

function readStoredSession(){
  try{
    const raw=localStorage.getItem(STORAGE);
    if(!raw)return null;
    const parsed=JSON.parse(raw);
    const session=parsed?.currentSession||parsed;
    if(!session?.access_token||!session?.refresh_token||!session?.user?.id)return null;
    const exp=Number(session.expires_at||0);
    if(exp&&exp<=Math.floor(Date.now()/1000)-15)return null;
    return session;
  }catch(_e){return null}
}

function withTimeout(promise,ms,fallback){
  return Promise.race([
    promise,
    new Promise(resolve=>setTimeout(()=>resolve(fallback),ms))
  ]);
}

function hardenAuth(client){
  if(!client?.auth||client.__solareAuthHardened)return client;

  const originalOnAuthStateChange=client.auth.onAuthStateChange.bind(client.auth);
  client.auth.onAuthStateChange=function(callback){
    if(typeof callback!=='function')return originalOnAuthStateChange(callback);
    return originalOnAuthStateChange(function(event,session){
      setTimeout(()=>{
        try{
          const result=callback(event,session);
          if(result&&typeof result.catch==='function')result.catch(err=>console.error('SOLARE auth callback:',err));
        }catch(err){console.error('SOLARE auth callback:',err)}
      },0);
    });
  };

  const originalGetSession=client.auth.getSession.bind(client.auth);
  client.auth.getSession=async function(){
    const stored=readStoredSession();
    if(stored)return{data:{session:stored},error:null};
    const timeoutResult={data:{session:null},error:null};
    try{return await withTimeout(originalGetSession(),SESSION_TIMEOUT,timeoutResult)}catch(error){return{data:{session:null},error}}
  };

  const originalSignOut=client.auth.signOut.bind(client.auth);
  client.auth.signOut=async function(options){
    localStorage.removeItem(STORAGE);
    const timeoutResult={error:null};
    try{return await withTimeout(originalSignOut(options),SESSION_TIMEOUT,timeoutResult)}catch(_e){return timeoutResult}
  };

  try{Object.defineProperty(client,'__solareAuthHardened',{value:true})}catch(_e){client.__solareAuthHardened=true}
  return client;
}

function installSharedClient(){
  const lib=window.supabase;
  if(!lib||typeof lib.createClient!=='function'||window.__solareSharedClientInstalled)return;
  const original=lib.createClient.bind(lib);
  const clients=new Map();
  const solareLock=async function(_name,_acquireTimeout,fn){return await fn()};

  const createClient=function(url,key,options){
    const cacheKey=`${url}::${key}`;
    if(clients.has(cacheKey))return clients.get(cacheKey);
    const opts=options&&typeof options==='object'?options:{};
    const auth=opts.auth&&typeof opts.auth==='object'?opts.auth:{};
    const client=hardenAuth(original(url,key,{...opts,auth:{...auth,lock:solareLock}}));
    clients.set(cacheKey,client);
    window.__solareSupabaseClient=client;
    return client;
  };

  try{
    window.supabase=new Proxy(lib,{get(target,prop,receiver){
      if(prop==='createClient')return createClient;
      return Reflect.get(target,prop,receiver);
    }});
  }catch(_e){
    try{window.supabase={...lib,createClient}}catch(_e2){}
  }
  window.__solareSharedClientInstalled=true;
}

function patchSupabaseLoader(){
  const head=document.head;
  if(!head||head.__solareAuthLoaderPatched)return;
  head.__solareAuthLoaderPatched=true;
  const append=head.appendChild.bind(head);
  head.appendChild=function(node){
    if(!(node instanceof HTMLScriptElement)||!AUTH_SCRIPT_RE.test(node.src||''))return append(node);

    if(window.supabase?.createClient){
      installSharedClient();
      queueMicrotask(()=>node.onload?.(new Event('load')));
      return node;
    }

    if(sdkLoading){
      const wait=setInterval(()=>{
        if(!sdkLoaded)return;
        clearInterval(wait);
        installSharedClient();
        node.onload?.(new Event('load'));
      },40);
      return node;
    }

    sdkLoading=true;
    node.src='/api/supabase-sdk.js?v=2.44.4-stable';
    const originalLoad=node.onload;
    const originalError=node.onerror;
    node.onload=function(ev){
      sdkLoading=false;
      sdkLoaded=true;
      installSharedClient();
      originalLoad?.call(node,ev);
    };
    node.onerror=function(ev){
      sdkLoading=false;
      const msg=document.getElementById('authMsg');
      if(msg)msg.textContent='No pudimos cargar el acceso. Recarga la página.';
      originalError?.call(node,ev);
    };
    return append(node);
  };
}

function loadDirectLogin(){
  if(document.querySelector('script[data-solare-direct-auth]'))return;
  const script=document.createElement('script');
  script.src='./auth-direct.js?v=20260908f';
  script.async=false;
  script.dataset.solareDirectAuth='1';
  document.head.appendChild(script);
}

patchSupabaseLoader();
loadDirectLogin();
})();
