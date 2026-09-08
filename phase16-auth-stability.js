(function(){
'use strict';

const AUTH_SCRIPT_RE=/@supabase\/supabase-js/i;
let sdkLoading=false;
let sdkReady=false;
const waitingScripts=[];

// SOLARE only needs one auth client in this page. Some Chromium sessions can
// leave the Web Locks based auth lock waiting indefinitely after repeated
// reloads/deploys. Supabase supports a custom lock implementation; running the
// critical section directly avoids that browser-level stall while the shared
// client below still guarantees a single in-page GoTrue client.
const solareAuthLock=async function(_name,_acquireTimeout,fn){
  return await fn();
};

function withTimeout(promise,ms,message){
  return Promise.race([
    promise,
    new Promise((_,reject)=>setTimeout(()=>reject(new Error(message)),ms))
  ]);
}

function makeAuthCallbacksNonBlocking(client){
  if(!client?.auth||client.__solareAuthClean)return client;

  const originalOnAuthStateChange=client.auth.onAuthStateChange.bind(client.auth);
  client.auth.onAuthStateChange=function(callback){
    if(typeof callback!=='function')return originalOnAuthStateChange(callback);
    return originalOnAuthStateChange(function(event,session){
      // Never await database work while GoTrue is still processing an auth
      // event. SOLARE hydrates the dashboard on the next task instead.
      setTimeout(()=>{
        try{
          const result=callback(event,session);
          if(result&&typeof result.catch==='function'){
            result.catch(error=>console.error('SOLARE auth callback error:',error));
          }
        }catch(error){
          console.error('SOLARE auth callback error:',error);
        }
      },0);
    });
  };

  // Do not leave the UI on "Procesando…" forever if the auth request itself
  // fails to settle. This does not change successful Supabase sessions.
  const originalSignIn=client.auth.signInWithPassword?.bind(client.auth);
  if(originalSignIn){
    client.auth.signInWithPassword=function(credentials){
      return withTimeout(
        originalSignIn(credentials),
        12000,
        'El acceso tardó demasiado. Intenta nuevamente.'
      );
    };
  }

  try{Object.defineProperty(client,'__solareAuthClean',{value:true})}
  catch(_error){client.__solareAuthClean=true}
  return client;
}

function installSharedClient(){
  const lib=window.supabase;
  if(!lib||typeof lib.createClient!=='function'||window.__solareSharedClientInstalled)return;

  const originalCreateClient=lib.createClient.bind(lib);
  const clients=new Map();

  function createClient(url,key,options){
    const cacheKey=`${url}::${key}`;
    if(clients.has(cacheKey))return clients.get(cacheKey);

    const opts=options&&typeof options==='object'?options:{};
    const authOptions=opts.auth&&typeof opts.auth==='object'?opts.auth:{};
    const client=makeAuthCallbacksNonBlocking(originalCreateClient(url,key,{
      ...opts,
      auth:{
        ...authOptions,
        persistSession:true,
        autoRefreshToken:true,
        detectSessionInUrl:true,
        lock:solareAuthLock
      }
    }));
    clients.set(cacheKey,client);
    window.__solareSupabaseClient=client;
    return client;
  }

  try{
    window.supabase=new Proxy(lib,{
      get(target,prop,receiver){
        if(prop==='createClient')return createClient;
        return Reflect.get(target,prop,receiver);
      }
    });
  }catch(_error){
    window.supabase={...lib,createClient};
  }

  window.__solareSharedClientInstalled=true;
  window.__solareAuthBootstrap='clean-v2-netlify';
}

function finishWaiting(success){
  const queued=waitingScripts.splice(0);
  queued.forEach(script=>{
    const handler=success?script.onload:script.onerror;
    if(typeof handler==='function')setTimeout(()=>handler.call(script,new Event(success?'load':'error')),0);
  });
}

function patchLegacySdkLoader(){
  const head=document.head;
  if(!head||head.__solareSdkLoaderClean)return;
  head.__solareSdkLoaderClean=true;

  const append=head.appendChild.bind(head);
  head.appendChild=function(node){
    if(!(node instanceof HTMLScriptElement)||!AUTH_SCRIPT_RE.test(node.src||'')){
      return append(node);
    }

    if(window.supabase&&typeof window.supabase.createClient==='function'){
      installSharedClient();
      if(typeof node.onload==='function')setTimeout(()=>node.onload.call(node,new Event('load')),0);
      return node;
    }

    if(sdkLoading){
      waitingScripts.push(node);
      return node;
    }

    sdkLoading=true;
    node.src='/api/supabase-sdk.js?v=2.44.4-netlify-auth2';
    const originalLoad=node.onload;
    const originalError=node.onerror;

    node.onload=function(event){
      sdkLoading=false;
      sdkReady=true;
      installSharedClient();
      if(typeof originalLoad==='function')originalLoad.call(node,event);
      finishWaiting(true);
    };

    node.onerror=function(event){
      sdkLoading=false;
      sdkReady=false;
      const msg=document.getElementById('authMsg');
      if(msg)msg.textContent='No se pudo cargar el acceso de SOLARE. Recarga la página.';
      if(typeof originalError==='function')originalError.call(node,event);
      finishWaiting(false);
    };

    return append(node);
  };
}

patchLegacySdkLoader();
})();
