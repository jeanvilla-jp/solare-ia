(function(){
  'use strict';
  const ORIGIN='https://oixqitkoxwoglqfugorb.supabase.co';
  const KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
  const nativeFetch=window.fetch.bind(window);
  window.fetch=function(input,init={}){
    try{
      const raw=typeof input==='string'?input:input?.url;
      const url=new URL(raw,location.href);
      if(url.origin===ORIGIN){
        const headers=new Headers(init.headers||{});
        if(!headers.has('Authorization'))headers.set('Authorization',`Bearer ${KEY}`);
        init={...init,headers};
      }
    }catch{}
    return nativeFetch(input,init);
  };
})();
