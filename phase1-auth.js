(function(){
  const form=document.getElementById('authForm');
  const email=document.getElementById('email');
  const nameWrap=document.getElementById('nameWrap');
  const msg=document.getElementById('authMsg');
  if(!form||!email||!nameWrap||!msg)return;

  const isSignup=()=>!nameWrap.classList.contains('hidden');
  const isWebtiliaEmail=value=>/^[^\s@]+@webtilia\.com$/i.test((value||'').trim());

  function syncSignupUi(){
    if(isSignup()){
      email.placeholder='nombre@webtilia.com';
      email.setAttribute('inputmode','email');
    }else{
      email.placeholder='correo@empresa.com';
    }
  }

  new MutationObserver(syncSignupUi).observe(nameWrap,{attributes:true,attributeFilter:['class']});
  syncSignupUi();

  form.addEventListener('submit',event=>{
    if(!isSignup())return;
    if(isWebtiliaEmail(email.value))return;
    event.preventDefault();
    event.stopImmediatePropagation();
    msg.textContent='Solo puedes crear una cuenta con tu correo @webtilia.com.';
    msg.classList.remove('ok');
    email.focus();
  },true);
})();