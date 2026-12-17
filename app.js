(function(){
  const auth=document.getElementById('authView');
  if(auth) auth.classList.remove('hidden');
  const urls=[
    'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
    'https://unpkg.com/@supabase/supabase-js@2'
  ];
  function showSdkError(){
    const msg=document.getElementById('authMsg');
    if(msg) msg.textContent='No pudimos conectar el acceso seguro. Recarga la página o inténtalo nuevamente.';
  }
  function start(){
    try{

const SUPABASE_URL='https://oixqitkoxwoglqfugorb.supabase.co';
const SUPABASE_KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
const supabase=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const COLORS=['#0067ff','#3b82f6','#8b5cf6','#14b8a6','#ef5a70','#f59e0b','#0f766e','#334155','#c2410c','#be123c','#047857','#2563eb'];
const THEME_PRESETS={
  solare:{primary:'#0067ff',secondary:'#3b82f6',accent:'#8b5cf6',canvas:'#ffffff'},
  ocean:{primary:'#0f6fb0',secondary:'#1ba7d8',accent:'#18a999',canvas:'#f7fbfd'},
  violet:{primary:'#6d28d9',secondary:'#8b5cf6',accent:'#c026d3',canvas:'#faf8ff'},
  sunset:{primary:'#c2410c',secondary:'#f59e0b',accent:'#ef5a70',canvas:'#fffaf5'}
};
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const authView=$('#authView'),dashView=$('#dashView'),boardView=$('#boardView'),work=$('#work'),view=$('#view'),board=$('#board'),menu=$('#menu'),backdrop=$('#backdrop'),connectionsSvg=$('#connections'),linkHint=$('#linkHint');
let currentUser=null,profileName='Usuario',boards=[],S=null,currentSection=null,tool='select',drag=null,pan=null,sectionDrag=null,history=[],future=[],authMode='login',saveTimer=null,camTimer=null,linkSource=null,noteDrag=null,themeTimer=null,schemaReady={connections:true,notes:true,theme:true};

function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.remove('hidden');clearTimeout(t._x);t._x=setTimeout(()=>t.classList.add('hidden'),2200)}
function initials(name){return (name||'U').split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase()||'U'}
function escapeHtml(v){const d=document.createElement('div');d.textContent=v??'';return d.innerHTML}
function setSync(txt='Guardado'){$('#syncState').textContent=txt}
function setBrowserTitle(projectTitle=''){document.title=projectTitle?`${projectTitle} - SOLARE IA`:'SOLARE IA'}
// Active board only. Realtime invalidates the view; data always comes from RLS reads.
let live=null, held=false, localEpoch=0;
for(const event of ['pointerdown','pointerup','pointercancel','input','keydown','dragend'])
 window.addEventListener(event,()=>{localEpoch++;if(event==='pointerdown')held=true;if(/^pointer(up|cancel)$/.test(event))held=false},true);
window.addEventListener('blur',()=>{held=false});
function stopLive(){
 const prev=live;live=null;if(!prev)return;
 clearTimeout(prev.timer);clearInterval(prev.poll);
 if(prev.channel)supabase.removeChannel(prev.channel).catch(()=>{});
}
function watchBoard(row){
 stopLive();
 const job=live={id:row.id,stamp:row.mcp_sync_revision??null,online:false,seq:0};
 const active=()=>live===job&&S?.id===job.id&&!boardView.classList.contains('hidden');
 const busy=()=>pendingDelete||held||drag||pan||sectionDrag||noteDrag||currentSection||linkSource||
  document.activeElement?.matches('input,textarea,[contenteditable=true]')||
  !menu.classList.contains('hidden')||/Guardando|Cargando/.test($('#syncState').textContent);
 function queue(delay=160){
  if(!active())return;
  job.seq++;clearTimeout(job.timer);
  if(!document.hidden)job.timer=setTimeout(refresh,delay);
 }
 job.queue=queue;
 async function refresh(){
  if(!active()||document.hidden)return;
  if(busy()||job.loading){queue(400);return}
  const seq=job.seq,epoch=localEpoch,prev=S;
  job.loading=true;
  try{
   const {data:b,error}=await supabase.from('boards').select('id,mcp_sync_revision').eq('id',job.id).single();
   if(error||!b)throw Error('board');
   if(!active()||seq!==job.seq||b.mcp_sync_revision===job.stamp)return;
   const {data:rows,error:err}=await supabase.from('pages')
    .select('id,board_id,title,x,y,color,created_at,sections(id,page_id,title,position,color,description_html,assignee,starred,watching)')
    .eq('board_id',job.id).order('created_at');
   if(err||!rows||rows.length>=1000||rows.some(p=>!Array.isArray(p.sections)||p.sections.length>=1000))throw Error('snapshot');
   if(!active()||seq!==job.seq)return;
   if(S!==prev||busy()||localEpoch!==epoch){queue(350);return}
   const byId=new Map(S.pages.flatMap(p=>p.sections.map(s=>[s.id,s])));
   const pages=rows.map((p,i)=>({...p,index:i+1,sections:p.sections.sort((a,b)=>a.position-b.position)
    .map(s=>dbSectionToState({...byId.get(s.id),...s}))}));
   const shape=ps=>JSON.stringify(ps.map(p=>[p.id,p.title,p.x,p.y,p.color,p.sections.map(s=>[s.id,s.title,s.desc,s.position,s.color])]));
   if(shape(S.pages)!==shape(pages)){
    S.pages=pages;history=[];future=[];renderBoard();
    toast('Sitemap actualizado');
   }
   window.dispatchEvent(new CustomEvent('solare:sync-connectors',{detail:{id:job.id}}));
   job.stamp=b.mcp_sync_revision;
  }catch{if(active())queue(5000)}finally{job.loading=false}
 }
 job.poll=setInterval(()=>{if(active()&&!document.hidden&&!job.online)queue(0)},6000);
 try{
  job.channel=supabase.channel('solare-board-'+job.id)
   .on('postgres_changes',{event:'UPDATE',schema:'public',table:'boards',filter:'id=eq.'+job.id},event=>{
    if(active()&&event.new?.id===job.id&&event.new.mcp_sync_revision!==job.stamp)queue();
   }).subscribe(status=>{job.online=status==='SUBSCRIBED';if(job.online)queue(0)});
 }catch{job.online=false}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)live?.queue(0)});
window.addEventListener('online',()=>live?.queue(0));
window.addEventListener('focus',()=>live?.queue(0));

function showOnly(which){if(which!==boardView){cancelPendingDelete(false);stopLive();}authView.classList.add('hidden');dashView.classList.add('hidden');boardView.classList.add('hidden');which.classList.remove('hidden');setBrowserTitle(which===boardView?S?.title:'')}
function dbSectionToState(s){return{...s,desc:s.description_html||'',star:s.starred,watch:s.watching,tags:s.tags||[],comments:s.comments||[],activity:s.activity||[]}}
function stateSectionToDb(s){return{title:s.title,description_html:s.desc||'',assignee:s.assignee||'',color:s.color,position:s.position??0,starred:!!s.star,watching:!!s.watch}}

/* AUTH */
function renderAuthMode(mode){
  authMode=mode;
  const signup=mode==='signup', recovery=mode==='recovery';
  $('#nameWrap').classList.toggle('hidden',!signup);
  $('#confirmWrap').classList.toggle('hidden',!recovery);
  $('#tabLogin').classList.toggle('active',mode==='login');
  $('#tabSignup').classList.toggle('active',signup);
  $('.authTabs').classList.toggle('hidden',recovery);
  $('#googleAuth').classList.toggle('hidden',recovery);
  $('.orDivider').classList.toggle('hidden',recovery);
  $('#loginMeta').classList.toggle('hidden',recovery||signup);
  $('#authSwitchHint').classList.toggle('hidden',recovery);
  $('#authTitle').textContent=recovery?'Crea una nueva contraseña':signup?'Crea tu cuenta':'Bienvenido de vuelta';
  $('#authLead').classList.remove('hidden');
  $('#authLead').textContent=recovery?'Define una contraseña nueva para recuperar el acceso.':signup?'Regístrate con tu correo o con Google.':'Inicia sesión para continuar con tus proyectos.';
  $('#authSubmit').textContent=recovery?'Guardar nueva contraseña':signup?'Crear cuenta':'Ingresar';
  $('#googleLabel').textContent=signup?'Crear cuenta con Google':'Continuar con Google';
  $('#emailLabel').textContent='Correo electrónico';
  $('#passwordLabel').textContent=recovery?'Nueva contraseña':'Contraseña';
  $('#email').disabled=recovery;
  $('#email').classList.toggle('hidden',recovery);
  $('#emailLabel').classList.toggle('hidden',recovery);
  $('#password').autocomplete=(signup||recovery)?'new-password':'current-password';
  $('#password').value='';
  $('#passwordConfirm').value='';
  $('#authMsg').textContent='';
  $('#authMsg').classList.remove('ok');
  $('#authSwitchHint').innerHTML=signup?'¿Ya tienes cuenta? <button id="authSwitchBtn" type="button">Iniciar sesión</button>':'¿No tienes cuenta? <button id="authSwitchBtn" type="button">Crear cuenta</button>';
  const sw=$('#authSwitchBtn');if(sw)sw.onclick=()=>renderAuthMode(signup?'login':'signup');
}
$('#tabLogin').onclick=()=>renderAuthMode('login');
$('#tabSignup').onclick=()=>renderAuthMode('signup');
$('#googleAuth').onclick=async()=>{const msg=$('#authMsg'),btn=$('#googleAuth');if(btn.disabled)return;btn.disabled=true;msg.textContent='Conectando con Google…';msg.classList.remove('ok');try{const{error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin}});if(error)throw error;}catch(error){msg.textContent=humanAuthError(error.message);btn.disabled=false;}};

$('#authForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const email=$('#email').value.trim(),password=$('#password').value,name=$('#fullName').value.trim(),confirm=$('#passwordConfirm').value;
  const msg=$('#authMsg');msg.textContent='Procesando…';msg.classList.remove('ok');
  try{
    if(authMode==='recovery'){
      if(password.length<8) throw new Error('Password too short');
      if(password!==confirm) throw new Error('Passwords do not match');
      const{error}=await supabase.auth.updateUser({password});
      if(error)throw error;
      msg.textContent='Contraseña actualizada. Tu sesión quedó abierta.';msg.classList.add('ok');
      const{data:{user}}=await supabase.auth.getUser();
      if(user)setTimeout(()=>hydrateUser(user),450);
    }else if(authMode==='signup'){
      const{data,error}=await supabase.auth.signUp({email,password,options:{data:{full_name:name||email.split('@')[0]},emailRedirectTo:location.origin}});
      if(error)throw error;
      if(!data.session){msg.textContent='Cuenta creada. Revisa tu correo para confirmar el acceso.';msg.classList.add('ok')}
      else{msg.textContent='Cuenta creada.';msg.classList.add('ok')}
    }else{
      const{error}=await supabase.auth.signInWithPassword({email,password});
      if(error)throw error;
    }
  }catch(err){msg.textContent=humanAuthError(err.message)}
});

$('#forgotBtn').onclick=async()=>{
  const email=$('#email').value.trim(),msg=$('#authMsg');
  if(!email){msg.textContent='Escribe tu correo primero.';return}
  msg.textContent='Enviando…';msg.classList.remove('ok');
  const{error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:location.origin});
  if(error)msg.textContent=humanAuthError(error.message);
  else{msg.textContent='Te enviamos un enlace para restablecer tu contraseña.';msg.classList.add('ok')}
};
function humanAuthError(m=''){
  if(/provider.*not enabled|unsupported provider|provider.*disabled/i.test(m))return'El acceso con Google todavía no está habilitado. Puedes ingresar con tu correo.';
  if(/Invalid login/i.test(m))return'Correo o contraseña incorrectos.';
  if(/already registered/i.test(m))return'Este correo ya tiene una cuenta.';
  if(/Passwords do not match/i.test(m))return'Las contraseñas no coinciden.';
  if(/Password|too short/i.test(m))return'La contraseña debe tener al menos 8 caracteres.';
  return m||'No se pudo completar la operación.'
}

async function hydrateUser(user){
  currentUser=user;
  const{data}=await supabase.from('profiles').select('full_name').eq('id',user.id).maybeSingle();
  profileName=data?.full_name||user.user_metadata?.full_name||user.email?.split('@')[0]||'Usuario';
  $('#workspaceEmail').textContent=user.email||'';$('#dashName').textContent=profileName;$('#dashAvatar').textContent=initials(profileName);$('#boardAvatar').textContent=initials(profileName);$('#hello').textContent=`Hola, ${profileName.split(' ')[0]}. Estos son tus proyectos.`;
  await loadBoards();showOnly(dashView)
}
async function boot(){
  // Supabase stores the refresh/access session locally. If it is valid, the user
  // enters directly without seeing the login again.
  const{data:{session},error}=await supabase.auth.getSession();
  if(error){showOnly(authView);renderAuthMode('login');return}
  if(session?.user)await hydrateUser(session.user);
  else{showOnly(authView);renderAuthMode('login')}
}
supabase.auth.onAuthStateChange(async(event,session)=>{
  if(event==='PASSWORD_RECOVERY'){
    currentUser=session?.user||currentUser;
    showOnly(authView);renderAuthMode('recovery');
    return;
  }
  if((event==='SIGNED_IN'||event==='TOKEN_REFRESHED')&&session?.user){
    // SIGNED_IN can fire again on refresh; only hydrate when auth/dashboard state needs it.
    if(!currentUser||currentUser.id!==session.user.id||!authView.classList.contains('hidden')) await hydrateUser(session.user);
  }
  if(event==='SIGNED_OUT'){
    currentUser=null;boards=[];S=null;showOnly(authView);renderAuthMode('login')
  }
});
$('#logout').onclick=async()=>{await supabase.auth.signOut()};


/* DASHBOARD */
async function loadBoards(){const{data,error}=await supabase.from('boards') .select('id,title,owner_id,updated_at,created_at,cam_x,cam_y,cam_zoom').is('deleted_at',null).order('updated_at',{ascending:false});if(error){toast(error.message);return}boards=data||[];renderDashboard()}
function gradientFor(text=''){let h=0;for(const ch of text)h=(h*31+ch.charCodeAt(0))>>>0;const pairs=[['#6d5dfc','#19c5a3'],['#1ba7d8','#8b5cf6'],['#ef5a70','#f59e0b'],['#0f766e','#2563eb'],['#7c3aed','#ec4899']];return pairs[h%pairs.length]}
function timeAgo(date){const ms=Date.now()-new Date(date).getTime(),m=Math.floor(ms/60000);if(m<1)return'Ahora';if(m<60)return`Hace ${m} min`;const h=Math.floor(m/60);if(h<24)return`Hace ${h} h`;const d=Math.floor(h/24);return d===1?'Ayer':`Hace ${d} días`}
async function requestTrashProject(b){
 if(!b||b.owner_id!==currentUser?.id){toast('Solo el propietario puede eliminar este proyecto.');return}
 if(!await window.solareConfirm({title:'¿Eliminar proyecto?',message:'«'+b.title+'» se moverá a la papelera. Puedes restaurarlo desde allí.',action:'Mover a la papelera',danger:true}))return;
 const {data,error}=await supabase.rpc('trash_board',{p_board_id:b.id});if(error||data!==true){toast('No se pudo eliminar el proyecto. '+(error?.message||''));return}await loadBoards();toast('Proyecto movido a la papelera.');window.dispatchEvent(new Event('solare:projects-changed'));
}
window.solareTrashProject=requestTrashProject;
function attachProjectActions(node,b,list=false){window.solareProjectActions?.(node,b,{list,open:()=>openBoard(b.id),remove:b.owner_id===currentUser?.id?()=>requestTrashProject(b):null})}
function boardCard(b){const [g1,g2]=gradientFor(b.title);const el=document.createElement('article');el.className='boardCard';el.style.setProperty('--g1',g1);el.style.setProperty('--g2',g2);el.innerHTML=`<div class="cardVisual"><div class="structure"><span class="stackMini"><i></i><i></i><i></i><i></i></span><span class="stackMini"><i></i><i></i><i></i></span><span class="stackMini"><i></i><i></i></span></div></div><div class="cardInfo"><div class="cardInfoText"><b></b><span>${timeAgo(b.updated_at)}</span></div><div class="openArrow">›</div></div>`;el.querySelector('b').textContent=b.title;el.onclick=()=>openBoard(b.id);queueMicrotask(()=>{if(el.isConnected)attachProjectActions(el,b)});return el}
function renderDashboard(filter=''){const f=filter.trim().toLowerCase();const visible=boards.filter(b=>!f||b.title.toLowerCase().includes(f));$('#cards').innerHTML='';$('#boardList').innerHTML='';$('#boardCount').textContent=`${boards.length} ${boards.length===1?'proyecto':'proyectos'}`;visible.forEach(b=>$('#cards').appendChild(boardCard(b)));const create=document.createElement('button');create.className='createProjectCard';create.innerHTML='<strong>＋ Crear nuevo proyecto</strong><span>Empieza con un canvas completamente en blanco.</span>';create.onclick=()=>$('#newBoard').click();$('#cards').appendChild(create);if(!visible.length&&f){const e=document.createElement('div');e.className='emptyDash';e.innerHTML='<b>No encontramos ese proyecto.</b><span>Prueba con otro nombre.</span>';$('#cards').appendChild(e)}boards.slice(0,9).forEach(b=>{const btn=document.createElement('button');btn.className='boardListItem';btn.textContent=b.title;btn.onclick=()=>openBoard(b.id);$('#boardList').appendChild(btn);attachProjectActions(btn,b,true)})}
$('#searchBoards').oninput=e=>renderDashboard(e.target.value);
$('#newBoard').onclick=async()=>{setSync('Creando…');const{data,error}=await supabase.from('boards').insert({owner_id:currentUser.id,title:'Sin título'}).select().single();if(error){toast(error.message);return}boards.unshift(data);await openBoard(data.id,true)};

/* BOARD LOAD */
async function openBoard(id,focusName=false){if(pendingDelete?.committing)return;cancelPendingDelete(false);setSync('Cargando…');const{data:b,error}=await supabase.from('boards').select('*').eq('id',id).single();if(error){toast(error.message);return}const{data:pages,error:pe}=await supabase.from('pages').select('*').eq('board_id',id).order('created_at');if(pe){toast(pe.message);return}let sections=[];const pageIds=(pages||[]).map(p=>p.id);if(pageIds.length){const{data:s,error:se}=await supabase.from('sections').select('*').in('page_id',pageIds).order('position');if(se){toast(se.message);return}sections=s||[]}const sectionIds=sections.map(s=>s.id);let tagRows=[],commentRows=[],activityRows=[];if(sectionIds.length){const [t,c,a]=await Promise.all([supabase.from('section_tags').select('*').in('section_id',sectionIds),supabase.from('comments').select('*').in('section_id',sectionIds).order('created_at'),supabase.from('activity').select('*').in('section_id',sectionIds).order('created_at',{ascending:false})]);tagRows=t.data||[];commentRows=c.data||[];activityRows=a.data||[]}
const pState=(pages||[]).map((p,i)=>({...p,index:i+1,sections:sections.filter(s=>s.page_id===p.id).map(s=>dbSectionToState({...s,tags:tagRows.filter(t=>t.section_id===s.id).map(t=>t.tag),comments:commentRows.filter(c=>c.section_id===s.id),activity:activityRows.filter(a=>a.section_id===s.id)}))}));
const[{data:connRows,error:ce},{data:noteRows,error:ne}]=await Promise.all([supabase.from('connections').select('*').eq('board_id',id),supabase.from('notes').select('*').eq('board_id',id)]);
schemaReady={connections:!ce,notes:!ne,theme:true};
S={id:b.id,title:b.title,cam:{x:b.cam_x||0,y:b.cam_y||0,z:b.cam_zoom||1},pages:pState,
  connections:ce?[]:(connRows||[]).map(c=>({id:c.id,from:c.from_section_id,to:c.to_section_id})),
  notes:ne?[]:(noteRows||[]).map(n=>({id:n.id,x:n.x,y:n.y,text:n.text||''})),
  theme:{primary:b.theme_primary||'#0067ff',secondary:b.theme_secondary||'#3b82f6',accent:b.theme_accent||'#8b5cf6',canvas:b.theme_canvas||'#ffffff'}
};
history=[];future=[];currentSection=null;linkSource=null;
if(ce||ne)toast('Conectores/notas requieren aplicar la migración de base de datos (ver supabase/migrations)');
showOnly(boardView);renderBoard();watchBoard(b);setSync('Guardado');if(focusName)setTimeout(()=>{$('#boardName').focus();$('#boardName').select()},50)}
$('#backDash').onclick=async()=>{if(pendingDelete?.committing){toast('Espera a que termine el borrado.');return}cancelPendingDelete(false);if(currentSection)await closeModal();S=null;currentSection=null;await loadBoards();showOnly(dashView)};


/* BOARD RENDER */
function renderBoard(){if(!S)return;$('#boardName').value=S.title;view.style.transform=`translate(${S.cam.x}px,${S.cam.y}px) scale(${S.cam.z})`;$('#ztext').textContent=Math.round(S.cam.z*100)+'%';board.innerHTML='';S.pages.forEach((p,i)=>{p.index=i+1;if(!pendingDelete?.pages.has(p.id))board.appendChild(pageEl(p))});(S.notes||[]).forEach(n=>{if(!pendingDelete?.notes.has(n.id))board.appendChild(noteEl(n))});applyTheme();$$('.tool[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===tool));linkHint.classList.toggle('hidden',tool!=='connect');requestAnimationFrame(renderConnections);if(currentSection&&!backdrop.classList.contains('hidden'))fillModal()}
function pageEl(p){const el=document.createElement('div');el.className='window';el.dataset.id=p.id;el.style.left=p.x+'px';el.style.top=p.y+'px';const t=document.createElement('div');t.className='titlebar';t.style.background=p.color;t.innerHTML='<span class="windowIndex"></span><span class="wtitle"></span><button class="more">•••</button>';t.querySelector('.windowIndex').textContent=String(p.index).padStart(2,'0');t.querySelector('.wtitle').textContent=p.title;t.querySelector('.wtitle').ondblclick=e=>{e.stopPropagation();editPageTitle(p.id)};t.onpointerdown=e=>startPageDrag(e,p.id);t.querySelector('.more').onpointerdown=e=>e.stopPropagation();t.querySelector('.more').onclick=e=>openMenu(e,p);const m=document.createElement('div');m.className='module';m.innerHTML=`<div class="mhead"><span class="moduleIcon">▦</span><span class="mlabelWrap"><span class="mlabel">MÓDULO</span><span class="mcount">${p.sections.length} ${p.sections.length===1?'sección':'secciones'}</span></span><button class="addsec">＋</button></div><div class="rows"></div>`;m.querySelector('.addsec').onclick=()=>addSection(p.id);const rows=m.querySelector('.rows');p.sections.slice().sort((a,b)=>(a.position??0)-(b.position??0)) .forEach((s,i)=>{if(!pendingDelete?.sections.has(s.id))rows.appendChild(sectionRow(p,s,i))});el.append(t,m);return el}
function sectionRow(p,s,i){const r=document.createElement('div');r.className='row'+(linkSource===s.id?' link-source':'');r.dataset.sid=s.id;r.innerHTML='<span class="dots" title="Arrastra para reordenar">⠿</span><span class="rdot"></span><span class="rtitle"></span><span class="reorder"><button class="up">↑</button><button class="down">↓</button></span><span class="person">○</span>';r.querySelector('.rdot').style.background=s.color;r.querySelector('.rtitle').textContent=s.title;const up=r.querySelector('.up'),dn=r.querySelector('.down');up.disabled=i===0;dn.disabled=i===p.sections.length-1;up.onclick=e=>{e.stopPropagation();moveSection(p.id,s.id,-1)};dn.onclick=e=>{e.stopPropagation();moveSection(p.id,s.id,1)};r.onclick=e=>{e.stopPropagation();if(e.target.closest('.edit,.reorder,.dots'))return;if(tool==='connect'){handleLinkClick(s.id);return}openSection(s.id)};r.querySelector('.rtitle').ondblclick=e=>{e.stopPropagation();editSectionTitle(s.id)};const h=r.querySelector('.dots');h.draggable=true;h.ondragstart=e=>{sectionDrag={pid:p.id,sid:s.id};r.classList.add('moving');e.dataTransfer.setData('text/plain',s.id)};h.ondragend=()=>{sectionDrag=null;r.classList.remove('moving')};r.ondragover=e=>{if(sectionDrag?.pid===p.id)e.preventDefault()};r.ondrop=e=>{if(sectionDrag?.pid!==p.id)return;e.preventDefault();reorderDrop(p.id,sectionDrag.sid,s.id);sectionDrag=null};return r}

/* Deferred destructive actions. No DB deletion until grace period ends.
   A backup is required, and navigation cancels pending deletion. */
let pendingDelete=null;
function removeUndoNotice(){document.getElementById('solareUndoNotice')?.remove()}
function showUndoNotice(count){
 removeUndoNotice();const n=document.createElement('div');n.id='solareUndoNotice';n.className='solareUndoNotice';n.setAttribute('role','status');
 const text=document.createElement('div'),strong=document.createElement('strong'),small=document.createElement('small');strong.textContent=count+' elemento(s) eliminado(s)';small.textContent='Deshacer con Ctrl+Z durante 15 segundos';text.append(strong,small);const btn=document.createElement('button');btn.type='button';btn.textContent='Deshacer';btn.onclick=()=>cancelPendingDelete(true);n.append(text,btn);document.body.append(n);
}
function cancelPendingDelete(announce=true){
 const p=pendingDelete;if(!p||p.committing)return false;
 clearTimeout(p.timer);pendingDelete=null;removeUndoNotice();
 if(S===p.state&&!boardView.classList.contains('hidden')){renderBoard();live?.queue(0);if(announce)toast('Eliminación deshecha.');}return true;
}
function stageDelete({pages=[],sections=[],notes=[]}){
 if(!S||pendingDelete?.committing)return;
 if(boardView.classList.contains('phase9Restricted'))return;
 const p=pendingDelete||{state:S,pages:new Set(),sections:new Set(),notes:new Set(),committing:false};
 if(p.state!==S)return;
 for(const id of pages)if(findPage(id))p.pages.add(id);
 for(const id of sections)if(findSection(id))p.sections.add(id);
 for(const id of notes)if(S.notes.some(n=>n.id===id))p.notes.add(id);
 for(const id of p.pages)for(const s of findPage(id)?.sections||[])p.sections.delete(s.id);
 if(!p.pages.size&&!p.sections.size&&!p.notes.size)return;
 pendingDelete=p;clearTimeout(p.timer);p.timer=setTimeout(()=>commitPendingDelete(p),15000);
 if(currentSection&&(p.sections.has(currentSection)||p.pages.has(findSection(currentSection)?.p.id))){currentSection=null;backdrop.classList.add('hidden')}
 renderBoard();showUndoNotice(p.pages.size+p.sections.size+p.notes.size);
}
async function commitPendingDelete(p){
 if(pendingDelete!==p||S!==p.state||boardView.classList.contains('hidden')){cancelPendingDelete(false);return}
 // Never delete while another save or a section edit is in progress.
 if(currentSection||/Guardando|Cargando/.test($('#syncState').textContent)){p.timer=setTimeout(()=>commitPendingDelete(p),800);return}
 p.committing=true;removeUndoNotice();setSync('Guardando…');let count=0,failed=0;
 try{
  const {data:backup,error:be}=await supabase.rpc('create_board_version',{p_board_id:p.state.id,p_label:'Antes de eliminar elementos'});
  if(be||!backup)throw Error('No se pudo crear el respaldo.');
  for(const [table,ids] of [['sections',p.sections],['pages',p.pages],['notes',p.notes]]){
   if(!ids.size)continue;
   let q=supabase.from(table).delete().in('id',[...ids]);if(table!=='sections')q=q.eq('board_id',p.state.id);
   const {data,error}=await q.select('id');if(error){failed+=ids.size;continue}
   const deleted=new Set((data||[]).map(x=>x.id));count+=deleted.size;failed+=ids.size-deleted.size;
   const secIds=new Set(table==='sections'?[...deleted]:table==='pages'?p.state.pages.filter(x=>deleted.has(x.id)).flatMap(x=>x.sections.map(s=>s.id)):[]);
   if(table==='pages')p.state.pages=p.state.pages.filter(x=>!deleted.has(x.id));
   if(table==='sections')for(const page of p.state.pages)page.sections=page.sections.filter(s=>!deleted.has(s.id));
   if(table==='notes')p.state.notes=p.state.notes.filter(x=>!deleted.has(x.id));
   p.state.connections=(p.state.connections||[]).filter(c=>!secIds.has(c.from)&&!secIds.has(c.to));
  }
 }catch(e){failed=p.pages.size+p.sections.size+p.notes.size;console.warn('Solare delete cancelled',e)}
 finally{
  pendingDelete=null;if(S===p.state){if(count){history=[];future=[]}renderBoard();setSync('Guardado');live?.queue(0);toast(failed?'No se pudieron eliminar todos los elementos. Los restantes siguen en el proyecto.':count+' elemento(s) eliminado(s).');}
 }
}
/* HISTORY - current session */
function snapshot(){return JSON.parse(JSON.stringify(S))}function pushHistory(){history.push(snapshot());if(history.length>40)history.shift();future=[]}
$('#undo').onclick=()=>{if(cancelPendingDelete(true))return;if(pendingDelete?.committing)return;if(!history.length)return;future.push(snapshot());S=history.pop();renderBoard();toast('Deshacer aplicado en esta sesión')};$('#redo').onclick=()=>{if(pendingDelete)return;if(!future.length)return;history.push(snapshot());S=future.pop();renderBoard();toast('Rehacer aplicado en esta sesión')};

/* PAGE CRUD */
async function addPage(x,y){pushHistory();setSync('Guardando…');const payload={board_id:S.id,title:'Nueva ventana',x,y,color:'#0067ff'};const{data,error}=await supabase.from('pages').insert(payload).select().single();if(error){toast(error.message);return}const p={...data,index:S.pages.length+1,sections:[]};S.pages.push(p);renderBoard();setSync('Guardado');requestAnimationFrame(()=>editPageTitle(p.id))}
function editable(el,initial,onDone){el.contentEditable='true';el.classList.add('edit');el.focus();const range=document.createRange();range.selectNodeContents(el);const sel=getSelection();sel.removeAllRanges();sel.addRange(range);let done=false;const finish=async(cancel=false)=>{if(done)return;done=true;const v=cancel?initial:((el.textContent||'').trim()||'Sin título');el.contentEditable='false';el.classList.remove('edit');await onDone(v)};el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();finish()}if(e.key==='Escape'){e.preventDefault();finish(true)}};el.onblur=()=>finish()}
function findPage(id){return S.pages.find(p=>p.id===id)}function findSection(id){for(const p of S.pages){const s=p.sections.find(x=>x.id===id);if(s)return{p,s}}return null}
function editPageTitle(id){const p=findPage(id),el=document.querySelector(`[data-id="${CSS.escape(id)}"] .wtitle`);if(!p||!el)return;editable(el,p.title,async v=>{p.title=v;setSync('Guardando…');const{error}=await supabase.from('pages').update({title:v}).eq('id',id);if(error)toast(error.message);setSync('Guardado');renderBoard()})}
function editSectionTitle(id){const f=findSection(id),el=document.querySelector(`[data-sid="${CSS.escape(id)}"] .rtitle`);if(!f||!el)return;editable(el,f.s.title,async v=>{f.s.title=v;await supabase.from('sections').update({title:v}).eq('id',id);await logActivity(id,'Renombró la sección');renderBoard()})}
function startPageDrag(e,id){if(tool!=='select'||e.target.closest('.edit,.more'))return;const p=findPage(id);if(!p)return;e.preventDefault();drag={sx:e.clientX,sy:e.clientY,ox:p.x,oy:p.y};const el=e.currentTarget.closest('.window');el.setPointerCapture(e.pointerId);const move=v=>{p.x=drag.ox+(v.clientX-drag.sx)/S.cam.z;p.y=drag.oy+(v.clientY-drag.sy)/S.cam.z;el.style.left=p.x+'px';el.style.top=p.y+'px';renderConnections()};const up=async()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);drag=null;setSync('Guardando…');await supabase.from('pages').update({x:p.x,y:p.y}).eq('id',id);setSync('Guardado')};el.addEventListener('pointermove',move);el.addEventListener('pointerup',up)}
function openMenu(e,p){e.stopPropagation();menu.innerHTML='';const item=(txt,fn,cls='')=>{const b=document.createElement('button');b.textContent=txt;b.className=cls;b.onclick=()=>{menu.classList.add('hidden');fn()};menu.appendChild(b)};item('Renombrar',()=>editPageTitle(p.id));item('Agregar sección',()=>addSection(p.id));item('Duplicar ventana',()=>duplicatePage(p));const pal=document.createElement('div');pal.className='palette';COLORS.slice(0,6).forEach(c=>{const b=document.createElement('button');b.className='sw';b.style.background=c;b.onclick=async()=>{p.color=c;menu.classList.add('hidden');renderBoard();await supabase.from('pages').update({color:c}).eq('id',p.id)};pal.appendChild(b)});menu.appendChild(pal);item('Eliminar ventana',()=>deletePage(p.id),'danger');menu.style.left=Math.min(e.clientX,innerWidth-200)+'px';menu.style.top=Math.min(e.clientY,innerHeight-210)+'px';menu.classList.remove('hidden')}
async function deletePage(id){stageDelete({pages:[id]})}
async function duplicatePage(p){pushHistory();setSync('Guardando…');const{data:newPage,error}=await supabase.from('pages').insert({board_id:S.id,title:p.title+' (copia)',x:p.x+40,y:p.y+40,color:p.color}).select().single();if(error){toast(error.message);return}const np={...newPage,index:S.pages.length+1,sections:[]};const ordered=p.sections.slice().sort((a,b)=>a.position-b.position);for(let i=0;i<ordered.length;i++){const s=ordered[i];const{data:ns,error:se}=await supabase.from('sections').insert({page_id:np.id,title:s.title,description_html:s.desc||'',assignee:s.assignee,color:s.color,position:i}).select().single();if(se){toast(se.message);continue}np.sections.push(dbSectionToState({...ns,tags:[],comments:[],activity:[]}))}S.pages.push(np);renderBoard();setSync('Guardado')}


/* SECTION CRUD */
async function addSection(pid){const p=findPage(pid);if(!p)return;pushHistory();const pos=p.sections.length;const{data,error}=await supabase.from('sections').insert({page_id:pid,title:'Nueva sección',assignee:profileName,color:'#1ba7d8',position:pos}).select().single();if(error){toast(error.message);return}const s=dbSectionToState({...data,tags:[],comments:[],activity:[]});p.sections.push(s);await logActivity(s.id,'Sección creada');renderBoard();requestAnimationFrame(()=>editSectionTitle(s.id))}
let sectionOrderQueue=Promise.resolve();
function normalizeSectionPositions(p){p.sections.forEach((s,i)=>{s.position=i})}
function queueSectionOrder(task){const run=sectionOrderQueue.then(task,task);sectionOrderQueue=run.catch(()=>{});return run}
async function persistPositions(p){
  setSync('Guardando…');
  normalizeSectionPositions(p);
  const results=await Promise.all(p.sections.map((s,i)=>supabase.from('sections').update({position:i}).eq('id',s.id).select('id').single()));
  const failed=results.find(r=>r?.error||!r?.data?.id);
  if(failed){setSync('Error al guardar');toast('No se pudo guardar el nuevo orden');return false}
  setSync('Guardado');return true
}
function moveSection(pid,sid,d){return queueSectionOrder(async()=>{
  const p=findPage(pid),i=p?.sections.findIndex(x=>x.id===sid),j=i+d;
  if(!p||i<0||j<0||j>=p.sections.length)return false;
  pushHistory();
  const previous=p.sections.slice();
  const[x]=p.sections.splice(i,1);p.sections.splice(j,0,x);
  normalizeSectionPositions(p);renderBoard();
  const ok=await persistPositions(p);
  if(!ok){p.sections=previous;normalizeSectionPositions(p);renderBoard()}
  return ok
})}
function reorderDrop(pid,fromId,toId){return queueSectionOrder(async()=>{
  if(fromId===toId)return true;
  const p=findPage(pid),from=p?.sections.findIndex(x=>x.id===fromId),to=p?.sections.findIndex(x=>x.id===toId);
  if(!p||from<0||to<0)return false;
  pushHistory();
  const previous=p.sections.slice();
  const[x]=p.sections.splice(from,1);p.sections.splice(to,0,x);
  normalizeSectionPositions(p);renderBoard();
  const ok=await persistPositions(p);
  if(!ok){p.sections=previous;normalizeSectionPositions(p);renderBoard()}
  return ok
})}
async function deleteSection(id){if(currentSection)await persistModal();stageDelete({sections:[id]})}

/* SECTION MODAL */
function openSection(id){currentSection=id;backdrop.classList.remove('hidden');fillModal()}
function fillModal(){const f=findSection(currentSection);if(!f)return;const s=f.s;$('#mtitle').value=s.title;$('#desc').innerHTML=s.desc||'';$('#assignee').value=s.assignee||profileName;$('#star').textContent=s.star?'★':'☆';$('#watch').style.background=s.watch?'#eeecff':'#fff';renderTags(s);renderComments(s);renderActivity(s);renderBacklinks(s);$('#colors').innerHTML='';COLORS.forEach(c=>{const b=document.createElement('button');b.className='color';b.style.background=c;b.onclick=async()=>{s.color=c;await supabase.from('sections').update({color:c}).eq('id',s.id);await logActivity(s.id,'Cambió el color');renderBoard();backdrop.classList.remove('hidden');fillModal()};$('#colors').appendChild(b)})}
function renderBacklinks(s){const related=(S.connections||[]).filter(c=>c.from===s.id||c.to===s.id);$('#backlinkCount').textContent=related.length;const w=$('#backlinks');w.innerHTML='';if(!related.length){w.innerHTML='<div class="empty">Las conexiones de esta sección aparecerán aquí.</div>';return}related.forEach(c=>{const otherId=c.from===s.id?c.to:c.from;const other=findSection(otherId);if(!other)return;const d=document.createElement('div');d.className='backlink-item';d.innerHTML='<span class="from-page"></span><span class="arrow">›</span><span class="to-section"></span>';d.querySelector('.from-page').textContent=other.p.title;d.querySelector('.to-section').textContent=other.s.title;d.onclick=()=>gotoBacklink(otherId);w.appendChild(d)})}
async function gotoBacklink(id){await closeModal();focusSection(id)}
function focusSection(id){const f=findSection(id);if(!f)return;const targetX=f.p.x+143,targetY=f.p.y+120,z=S.cam.z;S.cam.x=work.clientWidth/2-targetX*z;S.cam.y=work.clientHeight/2-targetY*z;renderBoard();queueCamSave();openSection(id)}
function renderTags(s){$('#tags').innerHTML='';s.tags.forEach(t=>{const x=document.createElement('span');x.className='tag';x.innerHTML=`<span>${escapeHtml(t)}</span><button>×</button>`;x.querySelector('button').onclick=()=>removeTag(s.id,t);$('#tags').appendChild(x)})}
function renderComments(s){$('#comments').innerHTML='';s.comments.forEach(c=>{const d=document.createElement('div');d.className='commentItem';d.innerHTML=`<b>${escapeHtml(c.author_name||'Usuario')}</b><time>${timeAgo(c.created_at)}</time><div>${escapeHtml(c.body)}</div>`;$('#comments').appendChild(d)})}
function renderActivity(s){$('#activity').innerHTML=s.activity.slice(0,7).map(a=>`• ${escapeHtml(a.event)} · ${escapeHtml(a.actor_name||'Usuario')}`).join('<br>')||'Sin actividad aún.'}
async function persistModal(){if(!currentSection)return;const f=findSection(currentSection);if(!f)return;const s=f.s;s.title=$('#mtitle').value.trim()||'Sin título';s.desc=$('#desc').innerHTML;s.assignee=$('#assignee').value.trim()||profileName;setSync('Guardando…');const{error}=await supabase.from('sections').update(stateSectionToDb(s)).eq('id',s.id);if(error)toast(error.message);setSync('Guardado')}
async function closeModal(){await persistModal();currentSection=null;backdrop.classList.add('hidden');renderBoard()}
$('#modalClose').addEventListener('click',e=>{e.preventDefault();e.stopPropagation();closeModal()});backdrop.addEventListener('click',e=>{if(e.target===backdrop)closeModal()});$$('.editbar button').forEach(b=>b.onclick=()=>{document.execCommand(b.dataset.cmd,false,null);$('#desc').focus()});
$('#send').onclick=async()=>{const f=findSection(currentSection),body=$('#comment').value.trim();if(!f||!body)return;const{data,error}=await supabase.from('comments').insert({section_id:f.s.id,author_id:currentUser.id,author_name:profileName,body}).select().single();if(error){toast(error.message);return}f.s.comments.push(data);$('#comment').value='';await logActivity(f.s.id,'Añadió un comentario');renderComments(f.s)};
$('#addtag').onclick=async()=>{const f=findSection(currentSection),tag=$('#tagin').value.trim();if(!f||!tag||f.s.tags.includes(tag))return;const{error}=await supabase.from('section_tags').insert({section_id:f.s.id,tag});if(error){toast(error.message);return}f.s.tags.push(tag);$('#tagin').value='';renderTags(f.s);await logActivity(f.s.id,`Añadió la etiqueta ${tag}`)};$('#tagin').onkeydown=e=>{if(e.key==='Enter')$('#addtag').click()};
async function removeTag(sid,tag){const f=findSection(sid);if(!f)return;await supabase.from('section_tags').delete().eq('section_id',sid).eq('tag',tag);f.s.tags=f.s.tags.filter(x=>x!==tag);renderTags(f.s)}
$('#star').onclick=async()=>{const f=findSection(currentSection);if(!f)return;f.s.star=!f.s.star;await supabase.from('sections').update({starred:f.s.star}).eq('id',f.s.id);fillModal()};$('#watch').onclick=async()=>{const f=findSection(currentSection);if(!f)return;f.s.watch=!f.s.watch;await supabase.from('sections').update({watching:f.s.watch}).eq('id',f.s.id);fillModal()};$('#delSec').onclick=()=>deleteSection(currentSection);
async function logActivity(sectionId,event){const row={section_id:sectionId,actor_id:currentUser.id,actor_name:profileName,event};const{data}=await supabase.from('activity').insert(row).select().single();const f=findSection(sectionId);if(data&&f){f.s.activity.unshift(data);if(currentSection===sectionId)renderActivity(f.s)}}


/* BOARD INTERACTIONS */
function setTool(t){tool=t;linkSource=null;work.classList.toggle('hand',t==='hand');linkHint.textContent='Selecciona una sección de origen';renderBoard()}$$('.tool[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
$('#fitTool').onclick=fitAll;
function handleLinkClick(id){
  if(!schemaReady.connections){toast('Los conectores requieren aplicar la migración de base de datos');return}
  if(!linkSource){linkSource=id;linkHint.textContent='Ahora selecciona la sección de destino';renderBoard();return}
  if(linkSource===id){linkSource=null;linkHint.textContent='Selecciona una sección de origen';renderBoard();return}
  const from=linkSource,to=id;linkSource=null;
  const fFrom=findSection(from),fTo=findSection(to);
  if(!fFrom||!fTo){toast('No se pudo crear la conexión: sección no encontrada');renderBoard();return}
  const exists=(S.connections||[]).some(c=>(c.from===from&&c.to===to)||(c.from===to&&c.to===from));
  if(exists){toast('Esas secciones ya están conectadas');linkHint.textContent='Selecciona una sección de origen';renderBoard();return}
  linkHint.textContent='Selecciona una sección de origen';
  (async()=>{
    const{data,error}=await supabase.from('connections').insert({board_id:S.id,from_section_id:from,to_section_id:to}).select().single();
    if(error){toast('No se pudo guardar la conexión');renderBoard();return}
    S.connections=S.connections||[];S.connections.push({id:data.id,from:data.from_section_id,to:data.to_section_id});
    renderBoard();
  })();
}
function rectInBoard(el){const r=el.getBoundingClientRect(),wr=work.getBoundingClientRect(),z=S.cam.z;return{x:(r.left-wr.left-S.cam.x)/z,y:(r.top-wr.top-S.cam.y)/z,w:r.width/z,h:r.height/z}}
function renderConnections(){if(!S||!connectionsSvg)return;connectionsSvg.innerHTML='';(S.connections||[]).forEach(c=>{const a=document.querySelector(`[data-sid="${CSS.escape(c.from)}"]`),b=document.querySelector(`[data-sid="${CSS.escape(c.to)}"]`);if(!a||!b)return;const ar=rectInBoard(a),br=rectInBoard(b);const x1=ar.x+ar.w,y1=ar.y+ar.h/2,x2=br.x,y2=br.y+br.h/2;const dir=x2>=x1?1:-1;const sx=dir===1?x1:ar.x,ex=dir===1?x2:br.x+br.w;const bend=Math.max(60,Math.abs(ex-sx)*.45);const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('class','connection-path');path.setAttribute('d',`M ${sx} ${y1} C ${sx+dir*bend} ${y1}, ${ex-dir*bend} ${y2}, ${ex} ${y2}`);connectionsSvg.appendChild(path);const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');dot.setAttribute('class','connection-end');dot.setAttribute('cx',ex);dot.setAttribute('cy',y2);dot.setAttribute('r','3.5');connectionsSvg.appendChild(dot)})}
window.solareDuplicateSelection=async function(items){
 if(!S||!Array.isArray(items)||!items.length)return [];
 const state=S,created=[];pushHistory();setSync('Guardando…');
 for(const item of items){
  if(S!==state)break;
  const [type,id]=item.key.split(':');
  if(type==='n'){
   const n=state.notes.find(n=>n.id===id);if(!n)continue;
   const {data,error}=await supabase.from('notes').insert({board_id:state.id,x:item.x,y:item.y,text:n.text||''}).select().single();
   if(error){toast(error.message);continue}state.notes.push({id:data.id,x:data.x,y:data.y,text:data.text||''});created.push('n:'+data.id);
  }else if(type==='w'){
   const p=state.pages.find(p=>p.id===id);if(!p)continue;
   const {data,error}=await supabase.from('pages').insert({board_id:state.id,title:p.title,x:item.x,y:item.y,color:p.color}).select().single();
   if(error){toast(error.message);continue}
   const np={...data,index:state.pages.length+1,sections:[]};
   let failed=false;
   for(const [i,s] of p.sections.slice().sort((a,b)=>a.position-b.position).entries()){
    const {data:ns,error:se}=await supabase.from('sections').insert({page_id:np.id,title:s.title,description_html:s.desc||'',assignee:s.assignee,color:s.color,position:i}).select().single();
    if(se){failed=true;break}np.sections.push(dbSectionToState({...ns,tags:[],comments:[],activity:[]}));
   }
   if(failed){const {error:rollback}=await supabase.from('pages').delete().eq('id',np.id).eq('board_id',state.id);if(rollback)state.pages.push(np);continue}
   state.pages.push(np);created.push('w:'+np.id);
  }
 }
 if(S===state){renderBoard();setSync(created.length===items.length?'Guardado':'Error al duplicar');toast(created.length+' elemento(s) duplicado(s)'+(created.length!==items.length?' · algunos no se pudieron copiar':''));}
 return created;
};
function noteEl(n){const el=document.createElement('div');el.className='note-card';el.dataset.nid=n.id;el.style.left=n.x+'px';el.style.top=n.y+'px';el.innerHTML='<button class="note-delete" title="Eliminar nota">×</button><textarea placeholder="Escribe una nota…"></textarea>';const ta=el.querySelector('textarea');ta.value=n.text||'';let noteTextTimer=null;ta.addEventListener('pointerdown',e=>e.stopPropagation());ta.addEventListener('input',()=>{n.text=ta.value;clearTimeout(noteTextTimer);setSync('Guardando…');noteTextTimer=setTimeout(async()=>{const{error}=await supabase.from('notes').update({text:n.text}).eq('id',n.id);if(error)schemaReady.notes=false;setSync('Guardado')},400)});el.querySelector('.note-delete').addEventListener('pointerdown',e=>e.stopPropagation());el.querySelector('.note-delete').onclick=()=>stageDelete({notes:[n.id]});el.addEventListener('pointerdown',e=>{if(tool!=='select'||e.target===ta||e.target.closest('button'))return;noteDrag={id:n.id,sx:e.clientX,sy:e.clientY,ox:n.x,oy:n.y};el.setPointerCapture(e.pointerId)});el.addEventListener('pointermove',e=>{if(!noteDrag||noteDrag.id!==n.id)return;n.x=noteDrag.ox+(e.clientX-noteDrag.sx)/S.cam.z;n.y=noteDrag.oy+(e.clientY-noteDrag.sy)/S.cam.z;el.style.left=n.x+'px';el.style.top=n.y+'px'});el.addEventListener('pointerup',async()=>{if(!noteDrag||noteDrag.id!==n.id)return;noteDrag=null;setSync('Guardando…');const{error}=await supabase.from('notes').update({x:n.x,y:n.y}).eq('id',n.id);if(error)schemaReady.notes=false;setSync('Guardado')});return el}
async function addNote(x,y){if(!schemaReady.notes){toast('Las notas requieren aplicar la migración de base de datos');return}const{data,error}=await supabase.from('notes').insert({board_id:S.id,x,y,text:''}).select().single();if(error){toast('No se pudo crear la nota');return}S.notes=S.notes||[];S.notes.push({id:data.id,x:data.x,y:data.y,text:data.text||''});renderBoard()}
function fitAll(){if(!S)return;if(!S.pages.length&&!(S.notes||[]).length)return;let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;S.pages.forEach(p=>{minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);maxX=Math.max(maxX,p.x+286);maxY=Math.max(maxY,p.y+130+p.sections.length*54)});(S.notes||[]).forEach(n=>{minX=Math.min(minX,n.x);minY=Math.min(minY,n.y);maxX=Math.max(maxX,n.x+200);maxY=Math.max(maxY,n.y+130)});const pad=110,w=Math.max(1,maxX-minX),h=Math.max(1,maxY-minY);const z=Math.max(.35,Math.min(1.4,(work.clientWidth-pad)/w,(work.clientHeight-pad)/h));S.cam.z=z;S.cam.x=(work.clientWidth-w*z)/2-minX*z;S.cam.y=(work.clientHeight-h*z)/2-minY*z;renderBoard();queueCamSave()}
function applyTheme(){if(!S||!S.theme)return;const r=document.documentElement.style;r.setProperty('--board-primary',S.theme.primary);r.setProperty('--board-secondary',S.theme.secondary);r.setProperty('--board-accent',S.theme.accent);r.setProperty('--board-canvas',S.theme.canvas);const canvas=String(S.theme.canvas||'#ffffff').toLowerCase();const isDefault=canvas==='#ffffff';const hex=/^#[0-9a-f]{6}$/.test(canvas)?canvas:'#ffffff';const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));const dark=isDefault||(.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]<140);work.classList.toggle('solareCanvasDefault',isDefault);work.classList.toggle('solareCanvasDark',dark);work.style.setProperty('--canvas-dot',dark?'rgba(255,255,255,.13)':'rgba(16,25,35,.14)');$('#themePrimary').value=S.theme.primary;$('#themeSecondary').value=S.theme.secondary;$('#themeAccent').value=S.theme.accent;$('#themeCanvas').value=S.theme.canvas;$$('.themePresets button').forEach(b=>{const pr=THEME_PRESETS[b.dataset.preset];b.classList.toggle('active',pr&&pr.primary===S.theme.primary&&pr.secondary===S.theme.secondary&&pr.accent===S.theme.accent&&pr.canvas===S.theme.canvas)})}
function queueThemeSave(){clearTimeout(themeTimer);setSync('Guardando…');themeTimer=setTimeout(async()=>{const{error}=await supabase.from('boards').update({theme_primary:S.theme.primary,theme_secondary:S.theme.secondary,theme_accent:S.theme.accent,theme_canvas:S.theme.canvas}).eq('id',S.id);if(error){schemaReady.theme=false;toast('El color se aplicó solo en esta sesión (falta aplicar la migración de base de datos)')}setSync('Guardado')},350)}
$('#themeBtn').onclick=()=>$('#themePopover').classList.toggle('hidden');$('#themeClose').onclick=()=>$('#themePopover').classList.add('hidden');
['themePrimary','themeSecondary','themeAccent','themeCanvas'].forEach(id=>{$('#'+id).oninput=e=>{const key=id.replace('theme','').toLowerCase();S.theme[key]=e.target.value;applyTheme();queueThemeSave()}});
$$('.themePresets button').forEach(b=>b.onclick=()=>{const pr=THEME_PRESETS[b.dataset.preset];if(!pr)return;S.theme={...pr};applyTheme();queueThemeSave()});
function point(e){const r=work.getBoundingClientRect();return{x:(e.clientX-r.left-S.cam.x)/S.cam.z,y:(e.clientY-r.top-S.cam.y)/S.cam.z}}
function queueCamSave(){clearTimeout(camTimer);setSync('Guardando…');camTimer=setTimeout(async()=>{await supabase.from('boards').update({cam_x:S.cam.x,cam_y:S.cam.y,cam_zoom:S.cam.z}).eq('id',S.id);setSync('Guardado')},320)}
function zoom(f,cx=work.clientWidth/2,cy=work.clientHeight/2){const o=S.cam.z,n=Math.max(.35,Math.min(2.2,o*f)),wx=(cx-S.cam.x)/o,wy=(cy-S.cam.y)/o;S.cam.x=cx-wx*n;S.cam.y=cy-wy*n;S.cam.z=n;renderBoard();queueCamSave()}
$('#zin').onclick=()=>zoom(1.15);$('#zout').onclick=()=>zoom(1/1.15);$('#newPage').onclick=()=>{const r=work.getBoundingClientRect(),p=point({clientX:r.left+work.clientWidth/2-143,clientY:r.top+work.clientHeight/2-90});addPage(p.x,p.y)};
$('#boardName').onchange=async e=>{S.title=e.target.value.trim()||'Sin título';setBrowserTitle(S.title);setSync('Guardando…');await supabase.from('boards').update({title:S.title}).eq('id',S.id);setSync('Guardado')};
work.onpointerdown=e=>{if(e.target!==work&&e.target!==view&&e.target!==board)return;menu.classList.add('hidden');if(tool==='page'){const p=point(e);addPage(p.x,p.y);setTool('select');return}if(tool==='note'){const p=point(e);addNote(p.x,p.y);setTool('select');return}if(tool==='connect'){linkSource=null;linkHint.textContent='Selecciona una sección de origen';renderBoard();return}if(tool==='hand'||e.button===1){pan={x:e.clientX,y:e.clientY,ox:S.cam.x,oy:S.cam.y};work.classList.add('panning');work.setPointerCapture(e.pointerId)}};work.onpointermove=e=>{if(!pan)return;S.cam.x=pan.ox+e.clientX-pan.x;S.cam.y=pan.oy+e.clientY-pan.y;view.style.transform=`translate(${S.cam.x}px,${S.cam.y}px) scale(${S.cam.z})`;renderConnections()};work.onpointerup=()=>{if(pan){pan=null;work.classList.remove('panning');queueCamSave()}};work.ondblclick=e=>{if(e.target!==work&&e.target!==view&&e.target!==board)return;if(tool!=='select')return;const p=point(e);addPage(p.x,p.y)};work.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();const r=work.getBoundingClientRect();zoom(e.deltaY<0?1.1:1/1.1,e.clientX-r.left,e.clientY-r.top)}},{passive:false});
document.addEventListener('click',e=>{if(!e.target.closest('.menu')&&!e.target.closest('.more'))menu.classList.add('hidden');if(!e.target.closest('.themePopover')&&!e.target.closest('#themeBtn'))$('#themePopover').classList.add('hidden')});
document.addEventListener('keydown',e=>{
  if(boardView.classList.contains('hidden'))return;
  const typing=['INPUT','TEXTAREA'].includes(e.target.tagName)||e.target.isContentEditable;
  if(!backdrop.classList.contains('hidden')){if(e.key==='Escape')closeModal();return}
  if(typing)return;
  if(e.key==='Delete'&&tool==='select'&&S&&!e.defaultPrevented&&!e.repeat){
    const items=[...board.querySelectorAll('.solareMultiSelected')].filter(el=>el.matches('.window[data-id],.note-card[data-nid]'));
    if(items.length){
      e.preventDefault();
      e.stopImmediatePropagation();
      const state=S;
      const pages=items.filter(el=>el.matches('.window')).map(el=>el.dataset.id);
      const notes=items.filter(el=>el.matches('.note-card')).map(el=>el.dataset.nid);
      stageDelete({pages,notes});
      return;
    }
  }
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();return}
  if(e.key==='Escape'){if(tool==='connect'&&linkSource){linkSource=null;linkHint.textContent='Selecciona una sección de origen';renderBoard()}setTool('select');return}
  const k=e.key.toLowerCase();
  if(k==='v')setTool('select');if(k==='h')setTool('hand');if(k==='p')setTool('page');if(k==='c')setTool('connect');if(k==='n')setTool('note');if(k==='f')fitAll();
});
window.addEventListener('beforeunload',()=>{if(currentSection)persistModal()});

window.solareNativeAIContext={
 board:()=>S?{id:S.id,title:S.title}:null,
 request:async (payload)=>{
  const id=S?.id;
  if(!id||payload.board_id!==id||currentSection||!backdrop.classList.contains('hidden'))throw Error('Cierra la sección abierta y vuelve a intentar.');
  if(pendingDelete)throw Error('Deshaz o espera a que termine la eliminación pendiente.');
  if($('#syncState').textContent!=='Guardado')throw Error('Espera a que se guarden los cambios del proyecto.');
  const {data:{session},error}=await supabase.auth.getSession();
  if(error||!session?.access_token||S?.id!==id)throw Error('Tu sesión no está disponible.');
  const r=await fetch('/api/sitemap-ai',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify(payload),cache:'no-store',signal:AbortSignal.timeout(90000)});
  const result=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(result.error||'No se pudo conectar con Solare IA.');
  return result;
 },
 refresh:async id=>{if(S?.id===id)await openBoard(id)}
};
boot();

    }catch(err){
      console.error('SOLARE IA bootstrap error',err);
      const msg=document.getElementById('authMsg');
      if(msg) msg.textContent='Ocurrió un error al iniciar SOLARE IA. Recarga la página.';
      if(auth) auth.classList.remove('hidden');
    }
  }
  function load(i){
    if(i>=urls.length){showSdkError();return;}
    const sc=document.createElement('script');
    sc.src=urls[i];
    sc.async=true;
    sc.onload=()=>{
      if(window.supabase&&typeof window.supabase.createClient==='function') start();
      else load(i+1);
    };
    sc.onerror=()=>load(i+1);
    document.head.appendChild(sc);
  }
  load(0);
})();
