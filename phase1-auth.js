(function(){
  const form=document.getElementById('authForm');
  const email=document.getElementById('email');
  const nameWrap=document.getElementById('nameWrap');
  const msg=document.getElementById('authMsg');
  if(!form||!email||!nameWrap||!msg)return;

  const PROD_ORIGIN='https://solare-ia.vercel.app';
  const SUPABASE_URL='https://oixqitkoxwoglqfugorb.supabase.co';
  const SUPABASE_KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
  const initialHash=new URLSearchParams((location.hash||'').replace(/^#/,''));
  const returningFromSignup=initialHash.get('type')==='signup';
  const confirmationError=initialHash.get('error_description')||initialHash.get('error');
  let signupClient=null;
  let confirmationHandled=false;

  const isSignup=()=>!nameWrap.classList.contains('hidden');
  const isAllowedSignupEmail=value=>/^[^\s@]+@(webtilia\.com|gmail\.com)$/i.test((value||'').trim());

  function syncSignupUi(){
    const label=document.getElementById('emailLabel');
    const lead=document.getElementById('authLead');
    if(isSignup()){
      email.placeholder='nombre@webtilia.com o nombre@gmail.com';
      email.setAttribute('inputmode','email');
      if(label)label.textContent='Correo';
      if(lead)lead.textContent='Crea tu cuenta con un correo @webtilia.com o @gmail.com.';
    }else{
      email.placeholder='correo@empresa.com';
    }
  }

  function waitForSupabaseSdk(timeout=10000){
    return new Promise((resolve,reject)=>{
      const started=Date.now();
      const tick=()=>{
        if(window.supabase?.createClient)return resolve(window.supabase);
        if(Date.now()-started>=timeout)return reject(new Error('No pudimos conectar el acceso seguro.'));
        setTimeout(tick,50);
      };
      tick();
    });
  }

  async function getSignupClient(){
    if(signupClient)return signupClient;
    const sdk=await waitForSupabaseSdk();
    signupClient=sdk.createClient(SUPABASE_URL,SUPABASE_KEY,{
      auth:{
        persistSession:false,
        autoRefreshToken:false,
        detectSessionInUrl:false,
        storageKey:'solare-signup-helper'
      }
    });
    return signupClient;
  }

  function showLoginMessage(text,isError=false){
    try{history.replaceState({},'',location.pathname+location.search)}catch(_e){}
    document.getElementById('authView')?.classList.remove('hidden');
    document.getElementById('dashView')?.classList.add('hidden');
    document.getElementById('boardView')?.classList.add('hidden');
    document.getElementById('tabLogin')?.click();
    setTimeout(()=>{
      msg.textContent=text;
      msg.classList.toggle('ok',!isError);
    },0);
  }

  async function finishSignupConfirmation(){
    if(confirmationHandled)return;
    confirmationHandled=true;

    if(confirmationError){
      showLoginMessage('No pudimos validar ese enlace. Solicita una nueva verificación e inténtalo otra vez.',true);
      return;
    }

    const started=Date.now();
    const waitForApp=async()=>{
      const dash=document.getElementById('dashView');
      const logout=document.getElementById('logout');
      if(dash&&!dash.classList.contains('hidden')&&logout&&typeof logout.onclick==='function'){
        try{await logout.onclick()}catch(_e){}
        showLoginMessage('Correo verificado correctamente. Ya puedes iniciar sesión.');
        return;
      }
      if(Date.now()-started<12000){
        setTimeout(waitForApp,100);
        return;
      }
      showLoginMessage('Correo verificado. Ya puedes iniciar sesión.');
    };
    waitForApp();
  }

  function friendlyRateLimitMessage(){
    const text=String(msg.textContent||'');
    if(/email rate limit exceeded|rate limit/i.test(text)){
      msg.textContent='Se alcanzó temporalmente el límite de correos de verificación. Inténtalo nuevamente más tarde.';
      msg.classList.remove('ok');
    }
  }

  new MutationObserver(syncSignupUi).observe(nameWrap,{attributes:true,attributeFilter:['class']});
  new MutationObserver(friendlyRateLimitMessage).observe(msg,{childList:true,characterData:true,subtree:true});
  syncSignupUi();

  form.addEventListener('submit',async event=>{
    if(!isSignup())return;

    event.preventDefault();
    event.stopImmediatePropagation();

    const value=email.value.trim();
    const password=document.getElementById('password')?.value||'';
    const fullName=document.getElementById('fullName')?.value.trim()||'';

    if(!isAllowedSignupEmail(value)){
      msg.textContent='Puedes crear una cuenta con correo @webtilia.com o @gmail.com.';
      msg.classList.remove('ok');
      email.focus();
      return;
    }
    if(password.length<8){
      msg.textContent='La contraseña debe tener al menos 8 caracteres.';
      msg.classList.remove('ok');
      return;
    }

    msg.textContent='Creando cuenta…';
    msg.classList.remove('ok');

    try{
      const client=await getSignupClient();
      const{data,error}=await client.auth.signUp({
        email:value,
        password,
        options:{
          data:{full_name:fullName||value.split('@')[0]},
          emailRedirectTo:PROD_ORIGIN
        }
      });
      if(error)throw error;
      if(data?.session){
        msg.textContent='Cuenta creada correctamente.';
      }else{
        msg.textContent='Cuenta creada. Revisa tu correo y confirma tu cuenta para continuar.';
      }
      msg.classList.add('ok');
    }catch(err){
      const text=String(err?.message||'');
      if(/already registered|already been registered/i.test(text))msg.textContent='Este correo ya tiene una cuenta.';
      else if(/password|too short/i.test(text))msg.textContent='La contraseña debe tener al menos 8 caracteres.';
      else if(/email rate limit exceeded|rate limit/i.test(text))msg.textContent='Se alcanzó temporalmente el límite de correos de verificación. Inténtalo nuevamente más tarde.';
      else if(/SOLARE_ALLOWED_EMAIL_ONLY|Database error saving new user/i.test(text))msg.textContent='Solo se permiten cuentas @webtilia.com o @gmail.com.';
      else msg.textContent=text||'No se pudo crear la cuenta. Inténtalo nuevamente.';
      msg.classList.remove('ok');
    }
  },true);

  if(returningFromSignup||confirmationError){
    if(document.readyState==='complete')setTimeout(finishSignupConfirmation,80);
    else window.addEventListener('load',()=>setTimeout(finishSignupConfirmation,80),{once:true});
  }
})();