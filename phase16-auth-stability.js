(function(){
'use strict';

const AUTH_SCRIPT_RE=/@supabase\/supabase-js/i;
let sdkLoading=false;
const waitingScripts=[];

const solareAuthLock=async function(_name,_acquireTimeout,fn){
  return await fn();
};

function timeout(promise,ms,message){
  return Promise.race([
    promise,
    new Promise((_,reject)=>setTimeout(()=>reject(new Error(message)),ms))
  ]);
}

function projectRef(url=''){
  try{return new URL(url).hostname.split('.')[0]||''}catch{return''}
}

function storageKey(url){
  const ref=projectRef(url);
  return ref?`sb-${ref}-auth-token`:'';
}

function readStoredSession(url){
  const key=storageKey(url);
  if(!key)return null;
  try{
    const raw=localStorage.getItem(key);
    if(!raw)return null;
    const value=JSON.parse(raw);
    const session=value?.currentSession||value;
    const expiresAt=Number(session?.expires_at||0);
    if(!session?.access_token||!session?.refresh_token||!session?.user?.id)return null;
    if(expiresAt&&expiresAt*1000<=Date.now()+5000)return null;
    return session;
  }catch{return null}
}

function writeStoredSession(url,session){
  const key=storageKey(url);
  if(!key)throw new Error('No se pudo identificar el almacenamiento de sesión.');
  const normalized={
    ...session,
    expires_at:Number(session?.expires_at)||Math.floor(Date.now()/1000)+Number(session?.expires_in||3600)
  };
  localStorage.setItem(key,JSON.stringify(normalized));
  return normalized;
}

async function directPasswordLogin(url,key,credentials){
  const email=String(credentials?.email||'').trim();
  const password=String(credentials?.password||'');
  if(!email||!password)return{data:{user:null,session:null},error:new Error('Completa correo y contraseña.')};

  try{
    const response=await timeout(fetch(`${url}/auth/v1/token?grant_type=password`,{
      method:'POST',
      headers:{
        apikey:key,
        'Content-Type':'application/json'
      },
      body:JSON.stringify({email,password}),
      cache:'no-store'
    }),12000,'El acceso tardó demasiado. Intenta nuevamente.');

    const payload=await response.json().catch(()=>({}));
    if(!response.ok){
      const message=payload?.error_description||payload?.msg||payload?.message||'Correo o contraseña incorrectos.';
      return{data:{user:null,session:null},error:new Error(message)};
    }

    const session=writeStoredSession(url,payload);
    const msg=document.getElementById('authMsg');
    if(msg){
      msg.textContent='Acceso correcto. Abriendo SOLARE…';
      msg.classList.add('ok');
    }

    // Reload with a fresh client. On the next boot Supabase reads the stored
    // session and the dashboard uses the exact same authenticated user.
    setTimeout(()=>{
      const next=`${location.origin}${location.pathname}?auth=${Date.now()}`;
      location.replace(next);
    },80);

    return{data:{user:session.user,session},error:null};
  }catch(error){
    return{data:{user:null,session:null},error};
  }
}

function makeAuthStable(client,url,key){
  if(!client?.auth||client.__solareAuthStable)return client;

  const originalOnAuthStateChange=client.auth.onAuthStateChange.bind(client.auth);
  client.auth.onAuthStateChange=function(callback){
    if(typeof callback!=='function')return originalOnAuthStateChange(callback);
    return originalOnAuthStateChange(function(event,session){
      setTimeout(()=>{
        try{
          const result=callback(event,session);
          if(result&&typeof result.catch==='function')result.catch(error=>console.error('SOLARE auth callback error:',error));
        }catch(error){console.error('SOLARE auth callback error:',error)}
      },0);
    });
  };

  const originalGetSession=client.auth.getSession.bind(client.auth);
  client.auth.getSession=async function(){
    const stored=readStoredSession(url);
    if(stored){
      try{
        const result=await timeout(originalGetSession(),1500,'session-timeout');
        if(result?.data?.session)return result;
      }catch(_error){}
      return{data:{session:stored},error:null};
    }
    try{
      return await timeout(originalGetSession(),4000,'No se pudo comprobar la sesión.');
    }catch(error){
      return{data:{session:null},error};
    }
  };

  // Password login no longer passes through GoTrue's browser lock path.
  // Supabase's official token endpoint returns the same session payload.
  client.auth.signInWithPassword=function(credentials){
    return directPasswordLogin(url,key,credentials);
  };

  const originalSignOut=client.auth.signOut?.bind(client.auth);
  if(originalSignOut){
    client.auth.signOut=async function(options){
      const keyName=storageKey(url);
      if(keyName)try{localStorage.removeItem(keyName)}catch(_error){}
      try{return await timeout(originalSignOut(options),2000,'signout-timeout')}
      catch(_error){return{error:null}}
    };
  }

  try{Object.defineProperty(client,'__solareAuthStable',{value:true})}
  catch(_error){client.__solareAuthStable=true}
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
    const client=makeAuthStable(originalCreateClient(url,key,{
      ...opts,
      auth:{
        ...authOptions,
        persistSession:true,
        autoRefreshToken:true,
        detectSessionInUrl:true,
        lock:solareAuthLock
      }
    }),url,key);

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
  window.__solareAuthBootstrap='direct-rest-v3';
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
    if(!(node instanceof HTMLScriptElement)||!AUTH_SCRIPT_RE.test(node.src||''))return append(node);

    if(window.supabase&&typeof window.supabase.createClient==='function'){
      installSharedClient();
      if(typeof node.onload==='function')setTimeout(()=>node.onload.call(node,new Event('load')),0);
      return node;
    }

    if(sdkLoading){waitingScripts.push(node);return node}

    sdkLoading=true;
    node.src='/api/supabase-sdk.js?v=2.44.4-direct3';
    const originalLoad=node.onload;
    const originalError=node.onerror;

    node.onload=function(event){
      sdkLoading=false;
      installSharedClient();
      if(typeof originalLoad==='function')originalLoad.call(node,event);
      finishWaiting(true);
    };

    node.onerror=function(event){
      sdkLoading=false;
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
