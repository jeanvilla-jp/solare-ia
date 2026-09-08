(function(){
'use strict';
const SUPABASE_URL='https://oixqitkoxwoglqfugorb.supabase.co';
const SUPABASE_KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
const STORAGE='sb-oixqitkoxwoglqfugorb-auth-token';
let busy=false;

function isLoginMode(){
  const auth=document.getElementById('authView');
  const nameWrap=document.getElementById('nameWrap');
  const confirmWrap=document.getElementById('confirmWrap');
  const btn=document.getElementById('authSubmit');
  return !!auth&&!auth.classList.contains('hidden')&&nameWrap?.classList.contains('hidden')&&confirmWrap?.classList.contains('hidden')&&/Ingresar|Sign in/i.test(btn?.textContent||'');
}

function human(message=''){
  if(/invalid login credentials/i.test(message))return'Correo o contraseña incorrectos.';
  if(/email not confirmed/i.test(message))return'Confirma tu correo antes de iniciar sesión.';
  if(/rate limit|too many requests/i.test(message))return'Demasiados intentos. Espera un momento y vuelve a intentar.';
  return message||'No pudimos iniciar sesión.';
}

function waitForDashboard(timeout=2600){
  return new Promise(resolve=>{
    const start=Date.now();
    const tick=()=>{
      const dash=document.getElementById('dashView');
      if(dash&&!dash.classList.contains('hidden'))return resolve(true);
      if(Date.now()-start>=timeout)return resolve(false);
      setTimeout(tick,80);
    };
    tick();
  });
}

async function login(){
  if(busy||!isLoginMode())return;
  const email=document.getElementById('email')?.value.trim()||'';
  const password=document.getElementById('password')?.value||'';
  const btn=document.getElementById('authSubmit');
  const msg=document.getElementById('authMsg');
  if(!email||!password){if(msg)msg.textContent='Completa tu correo y contraseña.';return}
  busy=true;
  if(btn){btn.disabled=true;btn.textContent='Ingresando…'}
  if(msg){msg.textContent='Validando acceso…';msg.classList.remove('ok')}
  try{
    const response=await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`,{
      method:'POST',
      headers:{'Content-Type':'application/json',apikey:SUPABASE_KEY,Authorization:`Bearer ${SUPABASE_KEY}`},
      body:JSON.stringify({email,password}),
      cache:'no-store'
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data?.error_description||data?.msg||data?.message||`Error ${response.status}`);
    if(!data?.access_token||!data?.refresh_token||!data?.user)throw new Error('La sesión recibida no es válida.');

    const client=window.__solareSupabaseClient;
    if(client?.auth?.setSession){
      if(msg)msg.textContent='Acceso correcto. Abriendo SOLARE…';
      const{error}=await client.auth.setSession({access_token:data.access_token,refresh_token:data.refresh_token});
      if(error)throw error;
      const opened=await waitForDashboard();
      if(opened)return;
    }else{
      const session={...data,expires_at:data.expires_at||Math.floor(Date.now()/1000)+(Number(data.expires_in)||3600)};
      localStorage.setItem(STORAGE,JSON.stringify(session));
    }

    if(msg){msg.textContent='Acceso correcto. Cargando proyectos…';msg.classList.add('ok')}
    location.replace(`${location.origin}/?solare_session=${Date.now()}`);
  }catch(error){
    if(msg){msg.textContent=human(error?.message);msg.classList.remove('ok')}
    if(btn){btn.disabled=false;btn.textContent='Ingresar'}
    busy=false;
  }
}

document.addEventListener('submit',function(event){
  if(event.target?.id!=='authForm'||!isLoginMode())return;
  event.preventDefault();
  event.stopImmediatePropagation();
  login();
},true);

document.addEventListener('click',function(event){
  const btn=event.target?.closest?.('#authSubmit');
  if(!btn||!isLoginMode())return;
  event.preventDefault();
  event.stopImmediatePropagation();
  login();
},true);
})();
