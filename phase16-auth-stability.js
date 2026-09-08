(function(){
'use strict';
const AUTH_SCRIPT_RE=/@supabase\/supabase-js/i;
let sdkLoading=false;
let sdkLoaded=false;

function installSharedClient(){
  const lib=window.supabase;
  if(!lib||typeof lib.createClient!=='function'||window.__solareSharedClientInstalled)return;
  const original=lib.createClient.bind(lib);
  const clients=new Map();
  const createClient=function(url,key,options){
    const cacheKey=`${url}::${key}`;
    if(clients.has(cacheKey))return clients.get(cacheKey);
    const client=original(url,key,options);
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
    node.src='/api/supabase-sdk.js?v=2.44.4-clean';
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
      document.getElementById('authMsg').textContent='No pudimos cargar el acceso. Recarga la página.';
      originalError?.call(node,ev);
    };
    return append(node);
  };
}

function loadDirectLogin(){
  if(document.querySelector('script[data-solare-direct-auth]'))return;
  const script=document.createElement('script');
  script.src='./auth-direct.js?v=20260908b';
  script.async=false;
  script.dataset.solareDirectAuth='1';
  document.head.appendChild(script);
}

patchSupabaseLoader();
loadDirectLogin();
})();
