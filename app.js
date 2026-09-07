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
const COLORS=['#5b45f7','#17b897','#1ba7d8','#ef5a70','#f59e0b','#8b5cf6','#0f766e','#334155','#c2410c','#be123c','#047857','#2563eb'];
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const authView=$('#authView'),dashView=$('#dashView'),boardView=$('#boardView'),work=$('#work'),view=$('#view'),board=$('#board'),menu=$('#menu'),backdrop=$('#backdrop');
let currentUser=null,profileName='Usuario',boards=[],S=null,currentSection=null,tool='select',drag=null,pan=null,sectionDrag=null,history=[],future=[],authMode='login',saveTimer=null,camTimer=null;

function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.remove('hidden');clearTimeout(t._x);t._x=setTimeout(()=>t.classList.add('hidden'),2200)}
function initials(name){return (name||'U').split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase()||'U'}
function escapeHtml(v){const d=document.createElement('div');d.textContent=v??'';return d.innerHTML}
function setSync(txt='Guardado'){$('#syncState').textContent=txt}
function showOnly(which){authView.classList.add('hidden');dashView.classList.add('hidden');boardView.classList.add('hidden');which.classList.remove('hidden')}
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
  $('#authLead').textContent=recovery?'Define una contraseña nueva para recuperar el acceso.':signup?'Registra tu correo corporativo o crea tu cuenta con Google.':'Accede a tus proyectos y continúa exactamente donde los dejaste.';
  $('#authSubmit').textContent=recovery?'Guardar nueva contraseña':signup?'Crear cuenta':'Ingresar';
  $('#googleLabel').textContent=signup?'Crear cuenta con Google':'Continuar con Google';
  $('#emailLabel').textContent=signup?'Correo corporativo':'Correo';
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
$('#googleAuth').onclick=async()=>{const msg=$('#authMsg');msg.textContent='Conectando con Google…';msg.classList.remove('ok');const{error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin}});if(error)msg.textContent=humanAuthError(error.message)};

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
async function loadBoards(){const{data,error}=await supabase.from('boards').select('id,title,updated_at,created_at,cam_x,cam_y,cam_zoom').order('updated_at',{ascending:false});if(error){toast(error.message);return}boards=data||[];renderDashboard()}
function gradientFor(text=''){let h=0;for(const ch of text)h=(h*31+ch.charCodeAt(0))>>>0;const pairs=[['#6d5dfc','#19c5a3'],['#1ba7d8','#8b5cf6'],['#ef5a70','#f59e0b'],['#0f766e','#2563eb'],['#7c3aed','#ec4899']];return pairs[h%pairs.length]}
function timeAgo(date){const ms=Date.now()-new Date(date).getTime(),m=Math.floor(ms/60000);if(m<1)return'Ahora';if(m<60)return`Hace ${m} min`;const h=Math.floor(m/60);if(h<24)return`Hace ${h} h`;const d=Math.floor(h/24);return d===1?'Ayer':`Hace ${d} días`}
function boardCard(b){const [g1,g2]=gradientFor(b.title);const el=document.createElement('article');el.className='boardCard';el.style.setProperty('--g1',g1);el.style.setProperty('--g2',g2);el.innerHTML=`<div class="cardVisual"><div class="structure"><span class="stackMini"><i></i><i></i><i></i><i></i></span><span class="stackMini"><i></i><i></i><i></i></span><span class="stackMini"><i></i><i></i></span></div></div><div class="cardInfo"><div class="cardInfoText"><b></b><span>${timeAgo(b.updated_at)}</span></div><div class="openArrow">›</div></div>`;el.querySelector('b').textContent=b.title;el.onclick=()=>openBoard(b.id);return el}
function renderDashboard(filter=''){const f=filter.trim().toLowerCase();const visible=boards.filter(b=>!f||b.title.toLowerCase().includes(f));$('#cards').innerHTML='';$('#boardList').innerHTML='';$('#boardCount').textContent=`${boards.length} ${boards.length===1?'proyecto':'proyectos'}`;visible.forEach(b=>$('#cards').appendChild(boardCard(b)));const create=document.createElement('button');create.className='createProjectCard';create.innerHTML='<strong>＋ Crear nuevo proyecto</strong><span>Empieza con un canvas completamente en blanco.</span>';create.onclick=()=>$('#newBoard').click();$('#cards').appendChild(create);if(!visible.length&&f){const e=document.createElement('div');e.className='emptyDash';e.innerHTML='<b>No encontramos ese proyecto.</b><span>Prueba con otro nombre.</span>';$('#cards').appendChild(e)}boards.slice(0,9).forEach(b=>{const btn=document.createElement('button');btn.className='boardListItem';btn.textContent=b.title;btn.onclick=()=>openBoard(b.id);$('#boardList').appendChild(btn)})}
$('#searchBoards').oninput=e=>renderDashboard(e.target.value);
$('#newBoard').onclick=async()=>{setSync('Creando…');const{data,error}=await supabase.from('boards').insert({owner_id:currentUser.id,title:'Sin título'}).select().single();if(error){toast(error.message);return}boards.unshift(data);await openBoard(data.id,true)};

/* BOARD LOAD */
async function openBoard(id,focusName=false){setSync('Cargando…');const{data:b,error}=await supabase.from('boards').select('*').eq('id',id).single();if(error){toast(error.message);return}const{data:pages,error:pe}=await supabase.from('pages').select('*').eq('board_id',id).order('created_at');if(pe){toast(pe.message);return}let sections=[];const pageIds=(pages||[]).map(p=>p.id);if(pageIds.length){const{data:s,error:se}=await supabase.from('sections').select('*').in('page_id',pageIds).order('position');if(se){toast(se.message);return}sections=s||[]}const sectionIds=sections.map(s=>s.id);let tagRows=[],commentRows=[],activityRows=[];if(sectionIds.length){const [t,c,a]=await Promise.all([supabase.from('section_tags').select('*').in('section_id',sectionIds),supabase.from('comments').select('*').in('section_id',sectionIds).order('created_at'),supabase.from('activity').select('*').in('section_id',sectionIds).order('created_at',{ascending:false})]);tagRows=t.data||[];commentRows=c.data||[];activityRows=a.data||[]}
const pState=(pages||[]).map((p,i)=>({...p,index:i+1,sections:sections.filter(s=>s.page_id===p.id).map(s=>dbSectionToState({...s,tags:tagRows.filter(t=>t.section_id===s.id).map(t=>t.tag),comments:commentRows.filter(c=>c.section_id===s.id),activity:activityRows.filter(a=>a.section_id===s.id)}))}));S={id:b.id,title:b.title,cam:{x:b.cam_x||0,y:b.cam_y||0,z:b.cam_zoom||1},pages:pState};history=[];future=[];currentSection=null;showOnly(boardView);renderBoard();setSync('Guardado');if(focusName)setTimeout(()=>{$('#boardName').focus();$('#boardName').select()},50)}
$('#backDash').onclick=async()=>{if(currentSection)await closeModal();S=null;currentSection=null;await loadBoards();showOnly(dashView)};


/* BOARD RENDER */
function renderBoard(){if(!S)return;$('#boardName').value=S.title;view.style.transform=`translate(${S.cam.x}px,${S.cam.y}px) scale(${S.cam.z})`;$('#ztext').textContent=Math.round(S.cam.z*100)+'%';board.innerHTML='';S.pages.forEach((p,i)=>{p.index=i+1;board.appendChild(pageEl(p))});$$('.tool').forEach(b=>b.classList.toggle('active',b.dataset.tool===tool));if(currentSection&&!backdrop.classList.contains('hidden'))fillModal()}
function pageEl(p){const el=document.createElement('div');el.className='window';el.dataset.id=p.id;el.style.left=p.x+'px';el.style.top=p.y+'px';const t=document.createElement('div');t.className='titlebar';t.style.background=p.color;t.innerHTML='<span class="windowIndex"></span><span class="wtitle"></span><button class="more">•••</button>';t.querySelector('.windowIndex').textContent=String(p.index).padStart(2,'0');t.querySelector('.wtitle').textContent=p.title;t.querySelector('.wtitle').ondblclick=e=>{e.stopPropagation();editPageTitle(p.id)};t.onpointerdown=e=>startPageDrag(e,p.id);t.querySelector('.more').onpointerdown=e=>e.stopPropagation();t.querySelector('.more').onclick=e=>openMenu(e,p);const m=document.createElement('div');m.className='module';m.innerHTML=`<div class="mhead"><span class="moduleIcon">▦</span><span class="mlabelWrap"><span class="mlabel">MÓDULO</span><span class="mcount">${p.sections.length} ${p.sections.length===1?'sección':'secciones'}</span></span><button class="addsec">＋</button></div><div class="rows"></div>`;m.querySelector('.addsec').onclick=()=>addSection(p.id);const rows=m.querySelector('.rows');p.sections.sort((a,b)=>a.position-b.position).forEach((s,i)=>rows.appendChild(sectionRow(p,s,i)));el.append(t,m);return el}
function sectionRow(p,s,i){const r=document.createElement('div');r.className='row';r.dataset.sid=s.id;r.innerHTML='<span class="dots" title="Arrastra para reordenar">⠿</span><span class="rdot"></span><span class="rtitle"></span><span class="reorder"><button class="up">↑</button><button class="down">↓</button></span><span class="person">○</span>';r.querySelector('.rdot').style.background=s.color;r.querySelector('.rtitle').textContent=s.title;const up=r.querySelector('.up'),dn=r.querySelector('.down');up.disabled=i===0;dn.disabled=i===p.sections.length-1;up.onclick=e=>{e.stopPropagation();moveSection(p.id,s.id,-1)};dn.onclick=e=>{e.stopPropagation();moveSection(p.id,s.id,1)};r.onclick=e=>{e.stopPropagation();if(e.target.closest('.edit,.reorder,.dots'))return;openSection(s.id)};r.querySelector('.rtitle').ondblclick=e=>{e.stopPropagation();editSectionTitle(s.id)};const h=r.querySelector('.dots');h.draggable=true;h.ondragstart=e=>{sectionDrag={pid:p.id,sid:s.id};r.classList.add('moving');e.dataTransfer.setData('text/plain',s.id)};h.ondragend=()=>{sectionDrag=null;r.classList.remove('moving')};r.ondragover=e=>{if(sectionDrag?.pid===p.id)e.preventDefault()};r.ondrop=e=>{if(sectionDrag?.pid!==p.id)return;e.preventDefault();reorderDrop(p.id,sectionDrag.sid,s.id);sectionDrag=null};return r}

/* HISTORY - current session */
function snapshot(){return JSON.parse(JSON.stringify(S))}function pushHistory(){history.push(snapshot());if(history.length>40)history.shift();future=[]}
$('#undo').onclick=()=>{if(!history.length)return;future.push(snapshot());S=history.pop();renderBoard();toast('Deshacer aplicado en esta sesión')};$('#redo').onclick=()=>{if(!future.length)return;history.push(snapshot());S=future.pop();renderBoard();toast('Rehacer aplicado en esta sesión')};

/* PAGE CRUD */
async function addPage(x,y){pushHistory();setSync('Guardando…');const payload={board_id:S.id,title:'Nueva ventana',x,y,color:'#5b45f7'};const{data,error}=await supabase.from('pages').insert(payload).select().single();if(error){toast(error.message);return}const p={...data,index:S.pages.length+1,sections:[]};S.pages.push(p);renderBoard();setSync('Guardado');requestAnimationFrame(()=>editPageTitle(p.id))}
function editable(el,initial,onDone){el.contentEditable='true';el.classList.add('edit');el.focus();const range=document.createRange();range.selectNodeContents(el);const sel=getSelection();sel.removeAllRanges();sel.addRange(range);let done=false;const finish=async(cancel=false)=>{if(done)return;done=true;const v=cancel?initial:((el.textContent||'').trim()||'Sin título');el.contentEditable='false';el.classList.remove('edit');await onDone(v)};el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();finish()}if(e.key==='Escape'){e.preventDefault();finish(true)}};el.onblur=()=>finish()}
function findPage(id){return S.pages.find(p=>p.id===id)}function findSection(id){for(const p of S.pages){const s=p.sections.find(x=>x.id===id);if(s)return{p,s}}return null}
function editPageTitle(id){const p=findPage(id),el=document.querySelector(`[data-id="${CSS.escape(id)}"] .wtitle`);if(!p||!el)return;editable(el,p.title,async v=>{p.title=v;setSync('Guardando…');const{error}=await supabase.from('pages').update({title:v}).eq('id',id);if(error)toast(error.message);setSync('Guardado');renderBoard()})}
function editSectionTitle(id){const f=findSection(id),el=document.querySelector(`[data-sid="${CSS.escape(id)}"] .rtitle`);if(!f||!el)return;editable(el,f.s.title,async v=>{f.s.title=v;await supabase.from('sections').update({title:v}).eq('id',id);await logActivity(id,'Renombró la sección');renderBoard()})}
function startPageDrag(e,id){if(tool!=='select'||e.target.closest('.edit,.more'))return;const p=findPage(id);if(!p)return;e.preventDefault();drag={sx:e.clientX,sy:e.clientY,ox:p.x,oy:p.y};const el=e.currentTarget.closest('.window');el.setPointerCapture(e.pointerId);const move=v=>{p.x=drag.ox+(v.clientX-drag.sx)/S.cam.z;p.y=drag.oy+(v.clientY-drag.sy)/S.cam.z;el.style.left=p.x+'px';el.style.top=p.y+'px'};const up=async()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);drag=null;setSync('Guardando…');await supabase.from('pages').update({x:p.x,y:p.y}).eq('id',id);setSync('Guardado')};el.addEventListener('pointermove',move);el.addEventListener('pointerup',up)}
function openMenu(e,p){e.stopPropagation();menu.innerHTML='';const item=(txt,fn,cls='')=>{const b=document.createElement('button');b.textContent=txt;b.className=cls;b.onclick=()=>{menu.classList.add('hidden');fn()};menu.appendChild(b)};item('Renombrar',()=>editPageTitle(p.id));item('Agregar sección',()=>addSection(p.id));const pal=document.createElement('div');pal.className='palette';COLORS.slice(0,6).forEach(c=>{const b=document.createElement('button');b.className='sw';b.style.background=c;b.onclick=async()=>{p.color=c;menu.classList.add('hidden');renderBoard();await supabase.from('pages').update({color:c}).eq('id',p.id)};pal.appendChild(b)});menu.appendChild(pal);item('Eliminar ventana',()=>deletePage(p.id),'danger');menu.style.left=Math.min(e.clientX,innerWidth-200)+'px';menu.style.top=Math.min(e.clientY,innerHeight-210)+'px';menu.classList.remove('hidden')}
async function deletePage(id){pushHistory();const{error}=await supabase.from('pages').delete().eq('id',id);if(error){toast(error.message);return}S.pages=S.pages.filter(p=>p.id!==id);renderBoard()}


/* SECTION CRUD */
async function addSection(pid){const p=findPage(pid);if(!p)return;pushHistory();const pos=p.sections.length;const{data,error}=await supabase.from('sections').insert({page_id:pid,title:'Nueva sección',assignee:profileName,color:'#1ba7d8',position:pos}).select().single();if(error){toast(error.message);return}const s=dbSectionToState({...data,tags:[],comments:[],activity:[]});p.sections.push(s);await logActivity(s.id,'Sección creada');renderBoard();requestAnimationFrame(()=>editSectionTitle(s.id))}
async function persistPositions(p){setSync('Guardando…');await Promise.all(p.sections.map((s,i)=>{s.position=i;return supabase.from('sections').update({position:i}).eq('id',s.id)}));setSync('Guardado')}
async function moveSection(pid,sid,d){const p=findPage(pid),i=p?.sections.findIndex(x=>x.id===sid),j=i+d;if(!p||i<0||j<0||j>=p.sections.length)return;pushHistory();const[x]=p.sections.splice(i,1);p.sections.splice(j,0,x);renderBoard();await persistPositions(p)}
async function reorderDrop(pid,fromId,toId){if(fromId===toId)return;const p=findPage(pid),from=p?.sections.findIndex(x=>x.id===fromId),to=p?.sections.findIndex(x=>x.id===toId);if(!p||from<0||to<0)return;pushHistory();const[x]=p.sections.splice(from,1);p.sections.splice(to,0,x);renderBoard();await persistPositions(p)}
async function deleteSection(id){const f=findSection(id);if(!f)return;pushHistory();const{error}=await supabase.from('sections').delete().eq('id',id);if(error){toast(error.message);return}f.p.sections=f.p.sections.filter(s=>s.id!==id);await persistPositions(f.p);currentSection=null;backdrop.classList.add('hidden');renderBoard()}

/* SECTION MODAL */
function openSection(id){currentSection=id;backdrop.classList.remove('hidden');fillModal()}
function fillModal(){const f=findSection(currentSection);if(!f)return;const s=f.s;$('#mtitle').value=s.title;$('#desc').innerHTML=s.desc||'';$('#assignee').value=s.assignee||profileName;$('#star').textContent=s.star?'★':'☆';$('#watch').style.background=s.watch?'#eeecff':'#fff';renderTags(s);renderComments(s);renderActivity(s);$('#colors').innerHTML='';COLORS.forEach(c=>{const b=document.createElement('button');b.className='color';b.style.background=c;b.onclick=async()=>{s.color=c;await supabase.from('sections').update({color:c}).eq('id',s.id);await logActivity(s.id,'Cambió el color');renderBoard();backdrop.classList.remove('hidden');fillModal()};$('#colors').appendChild(b)})}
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
function setTool(t){tool=t;work.classList.toggle('hand',t==='hand');renderBoard()}$$('.tool').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
function point(e){const r=work.getBoundingClientRect();return{x:(e.clientX-r.left-S.cam.x)/S.cam.z,y:(e.clientY-r.top-S.cam.y)/S.cam.z}}
function queueCamSave(){clearTimeout(camTimer);setSync('Guardando…');camTimer=setTimeout(async()=>{await supabase.from('boards').update({cam_x:S.cam.x,cam_y:S.cam.y,cam_zoom:S.cam.z}).eq('id',S.id);setSync('Guardado')},320)}
function zoom(f,cx=work.clientWidth/2,cy=work.clientHeight/2){const o=S.cam.z,n=Math.max(.35,Math.min(2.2,o*f)),wx=(cx-S.cam.x)/o,wy=(cy-S.cam.y)/o;S.cam.x=cx-wx*n;S.cam.y=cy-wy*n;S.cam.z=n;renderBoard();queueCamSave()}
$('#zin').onclick=()=>zoom(1.15);$('#zout').onclick=()=>zoom(1/1.15);$('#newPage').onclick=()=>{const r=work.getBoundingClientRect(),p=point({clientX:r.left+work.clientWidth/2-143,clientY:r.top+work.clientHeight/2-90});addPage(p.x,p.y)};
$('#boardName').onchange=async e=>{S.title=e.target.value.trim()||'Sin título';setSync('Guardando…');await supabase.from('boards').update({title:S.title}).eq('id',S.id);setSync('Guardado')};
work.onpointerdown=e=>{if(e.target!==work&&e.target!==view&&e.target!==board)return;menu.classList.add('hidden');if(tool==='page'){const p=point(e);addPage(p.x,p.y);setTool('select');return}if(tool==='hand'||e.button===1){pan={x:e.clientX,y:e.clientY,ox:S.cam.x,oy:S.cam.y};work.classList.add('panning');work.setPointerCapture(e.pointerId)}};work.onpointermove=e=>{if(!pan)return;S.cam.x=pan.ox+e.clientX-pan.x;S.cam.y=pan.oy+e.clientY-pan.y;view.style.transform=`translate(${S.cam.x}px,${S.cam.y}px) scale(${S.cam.z})`};work.onpointerup=()=>{if(pan){pan=null;work.classList.remove('panning');queueCamSave()}};work.ondblclick=e=>{if(e.target!==work&&e.target!==view&&e.target!==board)return;const p=point(e);addPage(p.x,p.y)};work.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();const r=work.getBoundingClientRect();zoom(e.deltaY<0?1.1:1/1.1,e.clientX-r.left,e.clientY-r.top)}},{passive:false});
document.addEventListener('click',e=>{if(!e.target.closest('.menu')&&!e.target.closest('.more'))menu.classList.add('hidden')});document.addEventListener('keydown',e=>{if(!boardView.classList.contains('hidden')){if(!backdrop.classList.contains('hidden')){if(e.key==='Escape')closeModal();return}if(e.key==='Escape')setTool('select');if(e.key.toLowerCase()==='v')setTool('select');if(e.key.toLowerCase()==='h')setTool('hand');if(e.key.toLowerCase()==='p')setTool('page')}});window.addEventListener('beforeunload',()=>{if(currentSection)persistModal()});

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
