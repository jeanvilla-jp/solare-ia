(function(){
'use strict';

const SUPABASE_URL='https://oixqitkoxwoglqfugorb.supabase.co';
const SUPABASE_KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
const STORAGE_KEY='sb-oixqitkoxwoglqfugorb-auth-token';
const AUTH_SCRIPT_RE=/@supabase\/supabase-js/i;
const REFRESH_SAFETY_SECONDS=90;
let sdkLoading=false;
const waitingScripts=[];
let refreshTimer=null;

function nowSeconds(){return Math.floor(Date.now()/1000)}
function normalizeSession(data){
  if(!data||!data.access_token||!data.user)return null;
  const expiresAt=Number(data.expires_at)||nowSeconds()+Number(data.expires_in||3600);
  return {...data,expires_at:expiresAt};
}
function readSession(){
  try{
    const raw=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');
    if(!raw)return null;
    const session=raw.currentSession||raw;
    if(!session?.access_token||!session?.user?.id)return null;
    return session;
  }catch(_error){return null}
}
function writeSession(session){
  if(!session)return;
  localStorage.setItem(STORAGE_KEY,JSON.stringify(session));
}
function clearSession(){
  localStorage.removeItem(STORAGE_KEY);
  if(refreshTimer){clearTimeout(refreshTimer);refreshTimer=null}
}
function sessionIsFresh(session){
  if(!session?.access_token||!session?.user?.id)return false;
  if(!session.expires_at)return true;
  return Number(session.expires_at)>nowSeconds()+REFRESH_SAFETY_SECONDS;
}
function authHeaders(token){
  const headers={apikey:SUPABASE_KEY,'Content-Type':'application/json'};
  if(token)headers.Authorization=`Bearer ${token}`;
  return headers;
}
async function authRequest(path,{method='POST',body,token}={}){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),12000);
  try{
    const response=await fetch(SUPABASE_URL+path,{
      method,
      headers:authHeaders(token),
      body:body===undefined?undefined:JSON.stringify(body),
      signal:controller.signal,
      cache:'no-store'
    });
    const text=await response.text();
    let data=null;
    if(text){try{data=JSON.parse(text)}catch{data={message:text}}}
    if(!response.ok){
      const message=data?.msg||data?.message||data?.error_description||data?.error||`Error ${response.status}`;
      throw new Error(message);
    }
    return data;
  }catch(error){
    if(error?.name==='AbortError')throw new Error('El acceso tardó demasiado. Intenta nuevamente.');
    throw error;
  }finally{clearTimeout(timeout)}
}
function humanError(error){
  const message=error?.message||String(error||'');
  if(/invalid login|invalid credentials/i.test(message))return new Error('Correo o contraseña incorrectos.');
  if(/email not confirmed/i.test(message))return new Error('Confirma tu correo antes de ingresar.');
  return new Error(message||'No se pudo iniciar sesión.');
}
function reloadClean(){
  const url=location.origin+location.pathname+location.search;
  setTimeout(()=>location.replace(url),40);
}
async function refreshStoredSession({reload=true}={}){
  const current=readSession();
  if(!current?.refresh_token){clearSession();return null}
  try{
    const data=await authRequest('/auth/v1/token?grant_type=refresh_token',{body:{refresh_token:current.refresh_token}});
    const fresh=normalizeSession(data);
    if(!fresh)throw new Error('No se pudo renovar la sesión.');
    writeSession(fresh);
    armRefresh(fresh);
    if(reload)reloadClean();
    return fresh;
  }catch(error){
    console.warn('SOLARE session refresh failed:',error?.message||error);
    clearSession();
    if(reload)reloadClean();
    return null;
  }
}
function armRefresh(session){
  if(refreshTimer){clearTimeout(refreshTimer);refreshTimer=null}
  if(!session?.expires_at||!session?.refresh_token)return;
  const delay=Math.max(15000,(Number(session.expires_at)-nowSeconds()-120)*1000);
  refreshTimer=setTimeout(()=>refreshStoredSession({reload:true}),delay);
}

function installAuthFacade(client){
  if(!client?.auth||client.__solareRestAuth)return client;
  const auth=client.auth;

  auth.signInWithPassword=async function(credentials){
    try{
      const data=await authRequest('/auth/v1/token?grant_type=password',{
        body:{email:String(credentials?.email||'').trim(),password:String(credentials?.password||'')}
      });
      const session=normalizeSession(data);
      if(!session)throw new Error('Supabase no devolvió una sesión válida.');
      writeSession(session);
      armRefresh(session);
      reloadClean();
      return {data:{session,user:session.user},error:null};
    }catch(error){
      return {data:{session:null,user:null},error:humanError(error)};
    }
  };

  auth.getSession=async function(){
    const session=readSession();
    if(!session)return {data:{session:null},error:null};
    if(sessionIsFresh(session)){
      armRefresh(session);
      return {data:{session},error:null};
    }
    // A stale session is cleared instead of entering GoTrue's lock path.
    // The user can sign in again immediately with the same account.
    clearSession();
    return {data:{session:null},error:null};
  };

  auth.getUser=async function(){
    const session=readSession();
    return {data:{user:session?.user||null},error:null};
  };

  auth.signOut=async function(){
    clearSession();
    reloadClean();
    return {error:null};
  };

  auth.onAuthStateChange=function(callback){
    // boot() is the single source of truth for initial session hydration.
    // Keeping this subscription inert avoids any database work from running
    // inside GoTrue callbacks while preserving the API shape expected by app.js.
    let active=true;
    const subscription={unsubscribe(){active=false}};
    void callback;void active;
    return {data:{subscription}};
  };

  auth.signUp=async function(credentials){
    try{
      const payload={
        email:String(credentials?.email||'').trim(),
        password:String(credentials?.password||''),
        data:credentials?.options?.data||{}
      };
      const redirectTo=credentials?.options?.emailRedirectTo;
      const suffix=redirectTo?`?redirect_to=${encodeURIComponent(redirectTo)}`:'';
      const data=await authRequest('/auth/v1/signup'+suffix,{body:payload});
      const session=normalizeSession(data);
      if(session){writeSession(session);armRefresh(session);reloadClean()}
      return {data:{user:data?.user||session?.user||null,session},error:null};
    }catch(error){return {data:{user:null,session:null},error:humanError(error)}}
  };

  auth.resetPasswordForEmail=async function(email,options={}){
    try{
      const redirectTo=options?.redirectTo;
      const suffix=redirectTo?`?redirect_to=${encodeURIComponent(redirectTo)}`:'';
      await authRequest('/auth/v1/recover'+suffix,{body:{email:String(email||'').trim()}});
      return {data:{},error:null};
    }catch(error){return {data:null,error:humanError(error)}}
  };

  auth.updateUser=async function(attributes){
    const session=readSession();
    if(!session?.access_token)return {data:{user:null},error:new Error('Tu sesión expiró. Vuelve a iniciar sesión.')};
    try{
      const user=await authRequest('/auth/v1/user',{method:'PUT',body:attributes,token:session.access_token});
      const next={...session,user:user||session.user};
      writeSession(next);
      return {data:{user:next.user},error:null};
    }catch(error){return {data:{user:null},error:humanError(error)}}
  };

  try{Object.defineProperty(client,'__solareRestAuth',{value:true})}
  catch(_error){client.__solareRestAuth=true}
  return client;
}

function installSharedClient(){
  const lib=window.supabase;
  if(!lib||typeof lib.createClient!=='function'||window.__solareRestClientInstalled)return;
  const originalCreateClient=lib.createClient.bind(lib);
  const clients=new Map();

  function createClient(url,key,options){
    const stored=readSession();
    const cacheKey=`${url}::${key}::${stored?.access_token||'anon'}`;
    if(clients.has(cacheKey))return clients.get(cacheKey);
    const opts=options&&typeof options==='object'?options:{};
    const authOptions=opts.auth&&typeof opts.auth==='object'?opts.auth:{};
    const globalOptions=opts.global&&typeof opts.global==='object'?opts.global:{};
    const headers={...(globalOptions.headers||{})};
    if(stored?.access_token)headers.Authorization=`Bearer ${stored.access_token}`;
    const client=originalCreateClient(url,key,{
      ...opts,
      global:{...globalOptions,headers},
      auth:{
        ...authOptions,
        persistSession:false,
        autoRefreshToken:false,
        detectSessionInUrl:false,
        storageKey:'solare-disabled-gotrue-storage'
      }
    });
    installAuthFacade(client);
    clients.set(cacheKey,client);
    window.__solareSupabaseClient=client;
    if(sessionIsFresh(stored))armRefresh(stored);
    return client;
  }

  try{
    window.supabase=new Proxy(lib,{
      get(target,prop,receiver){
        if(prop==='createClient')return createClient;
        return Reflect.get(target,prop,receiver);
      }
    });
  }catch(_error){window.supabase={...lib,createClient}}

  window.__solareRestClientInstalled=true;
  window.__solareAuthBootstrap='rest-runtime-v1';
}

function finishWaiting(success){
  const queued=waitingScripts.splice(0);
  queued.forEach(script=>{
    const handler=success?script.onload:script.onerror;
    if(typeof handler==='function')setTimeout(()=>handler.call(script,new Event(success?'load':'error')),0);
  });
}

function patchSdkLoader(){
  const head=document.head;
  if(!head||head.__solareRestSdkLoader)return;
  head.__solareRestSdkLoader=true;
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
    node.src='/api/supabase-sdk.js?v=2.44.4-rest1';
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

patchSdkLoader();
})();
