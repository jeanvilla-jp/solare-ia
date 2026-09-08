(function(){
'use strict';

const SUPABASE_URL='https://oixqitkoxwoglqfugorb.supabase.co';
const SUPABASE_KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
const STORAGE='sb-oixqitkoxwoglqfugorb-auth-token';
const nativeFetch=window.fetch.bind(window);
const state={notifications:[],pending:new Set(),activeAnchor:null,loading:false,lastUserId:null};
let popover=null,listEl=null,markAllBtn=null;
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];

function session(){
  try{
    const x=JSON.parse(localStorage.getItem(STORAGE)||'null');
    const accessToken=x?.access_token||x?.currentSession?.access_token;
    const user=x?.user||x?.currentSession?.user;
    return accessToken&&user?.id?{accessToken,user}:null;
  }catch{return null}
}

async function api(path,{method='GET',body,prefer}={}){
  const s=session();
  if(!s)throw new Error('not_authenticated');
  const headers={apikey:SUPABASE_KEY,Authorization:`Bearer ${s.accessToken}`,Accept:'application/json'};
  if(body!==undefined)headers['Content-Type']='application/json';
  if(prefer)headers.Prefer=prefer;
  const r=await nativeFetch(SUPABASE_URL+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store'});
  const t=await r.text();let d=null;
  if(t){try{d=JSON.parse(t)}catch{d=t}}
  if(!r.ok)throw new Error(d?.message||d?.error_description||`Error ${r.status}`);
  return d;
}

function toast(message){
  const el=$('#toast');if(!el)return;
  el.textContent=message;el.classList.remove('hidden');
  clearTimeout(el._p7);el._p7=setTimeout(()=>el.classList.add('hidden'),3000);
}

function errorText(m=''){
  if(/user_not_registered/i.test(m))return'Ese correo todavía no tiene una cuenta confirmada en SOLARE.';
  if(/already_team_member/i.test(m))return'Ese usuario ya pertenece al Team.';
  if(/only_team_owner_can_invite/i.test(m))return'Solo el owner del Team puede enviar invitaciones.';
  if(/invalid_email/i.test(m))return'Escribe un correo válido.';
  if(/invitation_already_resolved/i.test(m))return'Esta invitación ya fue respondida.';
  if(/invitation_not_found/i.test(m))return'Esta invitación ya no está disponible.';
  if(/not_authenticated|JWT|token|session/i.test(m))return'Tu sesión expiró. Vuelve a iniciar sesión.';
  return m||'No se pudo completar la operación.';
}

function injectStyles(){
  if($('#phase7Styles'))return;
  const s=document.createElement('style');s.id='phase7Styles';
  s.textContent=`
  .phase7Bell{width:34px;height:34px;border:1px solid #dfe5ec;border-radius:7px;background:#fff;color:#5f6d7b;display:grid;place-items:center;position:relative;font-size:15px;flex:0 0 auto}.phase7Bell:hover,.phase7Bell.active{background:#f2f7ff;color:#0067ff;border-color:#bdd2f8}.phase7BellBadge{position:absolute;right:-5px;top:-5px;min-width:17px;height:17px;padding:0 4px;border-radius:10px;background:#0067ff;color:#fff;border:2px solid #fff;font-size:8px;font-weight:900;display:grid;place-items:center}.phase7BellBadge.hidden{display:none!important}
  #dashView .phase7Bell{background:#172532;border-color:#344a5b;color:#dce7ef}#dashView .phase7Bell:hover,#dashView .phase7Bell.active{background:#20374a;color:#8db7ff;border-color:#52749a}#dashView .phase7BellBadge{border-color:#101923}
  .phase7Popover{position:fixed;z-index:120;width:min(390px,calc(100vw - 20px));max-height:min(610px,calc(100vh - 80px));display:flex;flex-direction:column;background:#fff;border:1px solid #dfe5ec;border-radius:12px;box-shadow:0 22px 60px rgba(17,24,39,.22);overflow:hidden;color:#172434}.phase7Popover.hidden{display:none!important}.phase7Head{display:flex;align-items:center;padding:14px 15px 12px;border-bottom:1px solid #edf0f3}.phase7Head div{flex:1}.phase7Head strong{display:block;font-size:13px}.phase7Head small{display:block;color:#8a96a3;font-size:9px;margin-top:3px}.phase7MarkAll{border:0;background:transparent;color:#0067ff;font-size:9px;font-weight:800;padding:7px;white-space:nowrap}.phase7MarkAll:disabled{opacity:.4}
  .phase7List{overflow:auto;padding:6px}.phase7Empty{min-height:210px;display:grid;place-items:center;text-align:center;color:#8b97a4;padding:30px}.phase7Empty span{font-size:28px}.phase7Empty b{display:block;color:#435160;font-size:11px;margin-top:9px}.phase7Empty small{display:block;font-size:9px;line-height:1.5;margin-top:5px}
  .phase7Item{display:grid;grid-template-columns:38px 1fr;gap:9px;padding:10px;border-radius:9px;position:relative;cursor:pointer}.phase7Item:hover{background:#f6f8fb}.phase7Item.unread{background:#f4f8ff}.phase7Item.unread:hover{background:#edf4ff}.phase7ItemDot{position:absolute;right:9px;top:12px;width:6px;height:6px;border-radius:50%;background:#0067ff}.phase7Icon{width:36px;height:36px;border-radius:9px;display:grid;place-items:center;background:#edf4ff;color:#0067ff;font-size:15px}.phase7Item.comment .phase7Icon{background:#eefbf6;color:#0d8a62}.phase7Item.system .phase7Icon{background:#f5efff;color:#7c3aed}.phase7Body{min-width:0;padding-right:8px}.phase7Body strong{display:block;font-size:10px;color:#243241}.phase7Body p{margin:3px 0 0;font-size:9px;color:#667482;line-height:1.5}.phase7Meta{display:flex;align-items:center;gap:7px;margin-top:6px;color:#9aa4ae;font-size:8px}.phase7Actions{display:flex;gap:6px;margin-top:9px}.phase7Actions button{height:29px;border-radius:6px;padding:0 10px;font-size:9px;font-weight:850}.phase7Accept{border:0;background:#0067ff;color:#fff}.phase7Accept:hover{background:#0057d9}.phase7Decline{border:1px solid #dce3ea;background:#fff;color:#657382}.phase7Actions button:disabled{opacity:.55;cursor:wait}
  .phase7InvitePending{color:#0067ff!important}.phase7InviteFormNote{color:#7f8b97!important}
  @media(max-width:720px){.phase7Popover{left:10px!important;right:10px!important;width:auto}.boardTop .phase7Bell{width:32px;height:32px}}
  `;document.head.appendChild(s);
}

function ensurePopover(){
  if(popover)return;
  popover=document.createElement('section');popover.id='phase7Popover';popover.className='phase7Popover hidden';popover.setAttribute('aria-label','Notificaciones');
  popover.innerHTML='<header class="phase7Head"><div><strong>Notificaciones</strong><small id="phase7HeadStatus">Actividad reciente de SOLARE</small></div><button id="phase7MarkAll" class="phase7MarkAll" type="button">Marcar todo leído</button></header><div id="phase7List" class="phase7List"></div>';
  document.body.appendChild(popover);listEl=$('#phase7List');markAllBtn=$('#phase7MarkAll');markAllBtn.onclick=markAllRead;
  popover.onclick=e=>e.stopPropagation();
}

function makeBell(locationName){
  const b=document.createElement('button');b.type='button';b.className='phase7Bell';b.dataset.phase7Location=locationName;b.title='Notificaciones';b.setAttribute('aria-label','Notificaciones');b.innerHTML='<span>🔔</span><span class="phase7BellBadge hidden">0</span>';
  b.onclick=e=>{e.stopPropagation();togglePopover(b)};return b;
}

function ensureBells(){
  ensurePopover();
  const dashActions=$('#dashView .dashActions');
  if(dashActions&&!dashActions.querySelector('.phase7Bell')){
    const b=makeBell('dashboard'),before=$('#newBoard');dashActions.insertBefore(b,before||null);
  }
  const boardActions=$('#boardView .boardTopActions');
  if(boardActions&&!boardActions.querySelector('.phase7Bell')){
    const b=makeBell('board'),before=$('#newPage');boardActions.insertBefore(b,before||null);
  }
}

function positionPopover(anchor){
  if(!anchor||!popover)return;
  const r=anchor.getBoundingClientRect(),w=Math.min(390,window.innerWidth-20);
  let left=Math.max(10,Math.min(window.innerWidth-w-10,r.right-w));
  let top=r.bottom+8;if(top+420>window.innerHeight)top=Math.max(68,r.top-430);
  popover.style.left=`${left}px`;popover.style.top=`${top}px`;
}
function closePopover(){popover?.classList.add('hidden');$$('.phase7Bell').forEach(b=>b.classList.remove('active'));state.activeAnchor=null}
function togglePopover(anchor){ensurePopover();if(state.activeAnchor===anchor&&!popover.classList.contains('hidden')){closePopover();return}state.activeAnchor=anchor;$$('.phase7Bell').forEach(b=>b.classList.toggle('active',b===anchor));positionPopover(anchor);popover.classList.remove('hidden');render();load()}

function timeAgo(v){const d=new Date(v),ms=Date.now()-d.getTime(),m=Math.floor(ms/60000);if(m<1)return'Ahora';if(m<60)return`Hace ${m} min`;const h=Math.floor(m/60);if(h<24)return`Hace ${h} h`;const day=Math.floor(h/24);return day===1?'Ayer':`Hace ${day} días`}
function iconFor(type){return type==='team_invite'?'👥':type==='comment'?'💬':'✦'}

function render(){
  ensureBells();
  const unread=state.notifications.filter(n=>!n.is_read).length;
  $$('.phase7Bell').forEach(b=>{const badge=b.querySelector('.phase7BellBadge');badge.textContent=unread>9?'9+':String(unread);badge.classList.toggle('hidden',unread===0)});
  if(!listEl)return;
  markAllBtn.disabled=unread===0;
  $('#phase7HeadStatus').textContent=unread?`${unread} ${unread===1?'pendiente':'pendientes'}`:'Todo al día';
  listEl.innerHTML='';
  if(!state.notifications.length){listEl.innerHTML='<div class="phase7Empty"><div><span>🔔</span><b>No tienes notificaciones</b><small>Las invitaciones, comentarios y novedades aparecerán aquí.</small></div></div>';return}
  state.notifications.forEach(n=>listEl.appendChild(notificationNode(n)));
}

function notificationNode(n){
  const item=document.createElement('article');item.className=`phase7Item ${n.type||'system'}${n.is_read?'':' unread'}`;
  const icon=document.createElement('span');icon.className='phase7Icon';icon.textContent=iconFor(n.type);
  const body=document.createElement('div');body.className='phase7Body';
  const title=document.createElement('strong');title.textContent=n.title||'Notificación';
  const p=document.createElement('p');p.textContent=n.body||'';
  const meta=document.createElement('div');meta.className='phase7Meta';meta.textContent=timeAgo(n.created_at);
  body.append(title,p,meta);item.append(icon,body);
  if(!n.is_read){const dot=document.createElement('span');dot.className='phase7ItemDot';item.appendChild(dot)}
  if(n.type==='team_invite'&&n.invitation_id&&state.pending.has(n.invitation_id)){
    const actions=document.createElement('div');actions.className='phase7Actions';
    const accept=document.createElement('button');accept.type='button';accept.className='phase7Accept';accept.textContent='Aceptar';accept.onclick=e=>{e.stopPropagation();respondInvitation(n,true,accept,decline)};
    const decline=document.createElement('button');decline.type='button';decline.className='phase7Decline';decline.textContent='Rechazar';decline.onclick=e=>{e.stopPropagation();respondInvitation(n,false,accept,decline)};
    actions.append(accept,decline);body.appendChild(actions);
  }
  item.onclick=()=>markRead(n);
  return item;
}

async function load(){
  const s=session();ensureBells();
  $$('.phase7Bell').forEach(b=>b.hidden=!s);
  if(!s||state.loading)return;
  state.loading=true;state.lastUserId=s.user.id;
  try{
    const [ns,is]=await Promise.all([
      api(`/rest/v1/notifications?user_id=eq.${encodeURIComponent(s.user.id)}&select=id,type,title,body,actor_id,team_id,board_id,section_id,invitation_id,metadata,is_read,created_at&order=created_at.desc&limit=40`),
      api(`/rest/v1/team_invitations?invitee_id=eq.${encodeURIComponent(s.user.id)}&status=eq.pending&select=id,status,team_id,created_at`)
    ]);
    state.notifications=Array.isArray(ns)?ns:[];state.pending=new Set((Array.isArray(is)?is:[]).map(x=>x.id));render();
  }catch(e){console.warn('SOLARE notifications:',e.message)}finally{state.loading=false}
}

async function markRead(n){
  if(!n||n.is_read)return;
  n.is_read=true;render();
  try{await api(`/rest/v1/notifications?id=eq.${encodeURIComponent(n.id)}`,{method:'PATCH',body:{is_read:true},prefer:'return=minimal'})}catch{n.is_read=false;render()}
}
async function markAllRead(){
  const s=session();if(!s)return;markAllBtn.disabled=true;
  state.notifications.forEach(n=>n.is_read=true);render();
  try{await api(`/rest/v1/notifications?user_id=eq.${encodeURIComponent(s.user.id)}&is_read=eq.false`,{method:'PATCH',body:{is_read:true},prefer:'return=minimal'})}catch(e){toast(errorText(e.message));await load()}
}

async function respondInvitation(n,accept,acceptBtn,declineBtn){
  if(!n?.invitation_id)return;acceptBtn.disabled=true;declineBtn.disabled=true;const old=acceptBtn.textContent;acceptBtn.textContent=accept?'Aceptando…':old;declineBtn.textContent=accept?'Rechazar':'Rechazando…';
  try{
    await api(`/rest/v1/rpc/${accept?'accept_team_invitation':'decline_team_invitation'}`,{method:'POST',body:{p_invitation_id:n.invitation_id}});
    toast(accept?'Invitación aceptada. Ya perteneces al Team.':'Invitación rechazada.');
    await load();
    if(accept)setTimeout(()=>location.reload(),650);
  }catch(e){toast(errorText(e.message));acceptBtn.disabled=false;declineBtn.disabled=false;acceptBtn.textContent='Aceptar';declineBtn.textContent='Rechazar'}
}

async function currentTeamId(){
  const active=$('.phase5TeamItem.active');
  const fromDataset=active?.dataset?.teamDashboardId||active?.dataset?.teamId;
  if(fromDataset)return fromDataset;
  const s=session(),title=$('#phase5TeamTitle')?.textContent?.trim();if(!s||!title)return null;
  const rows=await api(`/rest/v1/teams?owner_id=eq.${encodeURIComponent(s.user.id)}&select=id,name`);
  const matches=(Array.isArray(rows)?rows:[]).filter(t=>t.name===title);return matches.length===1?matches[0].id:null;
}

function bindInviteForm(form){
  if(!form||form.dataset.phase7Bound==='1')return;form.dataset.phase7Bound='1';
  const label=form.querySelector('label');if(label)label.textContent='Invitar usuario registrado';
  const small=form.querySelector('small');if(small){small.textContent='Recibirá una notificación y deberá aceptar antes de entrar al Team.';small.classList.add('phase7InviteFormNote')}
  const button=form.querySelector('button[type="submit"]');if(button)button.textContent='Invitar';
  form.addEventListener('submit',async e=>{
    e.preventDefault();e.stopImmediatePropagation();
    const email=$('#phase5InviteEmail')?.value?.trim(),msg=$('#phase5InviteMsg'),btn=form.querySelector('button[type="submit"]');if(!email||!btn)return;
    btn.disabled=true;btn.textContent='Enviando…';if(msg){msg.textContent='';msg.classList.remove('ok','phase7InvitePending')}
    try{
      const teamId=await currentTeamId();if(!teamId)throw new Error('No pudimos identificar el Team. Cierra y vuelve a abrir Administrar Team.');
      await api('/rest/v1/rpc/invite_team_member_by_email',{method:'POST',body:{p_team_id:teamId,p_email:email}});
      $('#phase5InviteEmail').value='';if(msg){msg.textContent='Invitación enviada. Aparecerá en su centro de notificaciones.';msg.classList.add('ok','phase7InvitePending')}
      toast('Invitación enviada');
    }catch(err){if(msg){msg.textContent=errorText(err.message);msg.classList.remove('ok','phase7InvitePending')}else toast(errorText(err.message))}
    finally{btn.disabled=false;btn.textContent='Invitar'}
  },true);
}

function observePhase5(){
  bindInviteForm($('#phase5InviteForm'));
  new MutationObserver(()=>bindInviteForm($('#phase5InviteForm'))).observe(document.body,{childList:true,subtree:true});
}

function boot(){
  injectStyles();ensureBells();ensurePopover();observePhase5();load();
  document.addEventListener('click',e=>{if(popover&&!popover.classList.contains('hidden')&&!e.target.closest('.phase7Bell'))closePopover()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closePopover()});
  window.addEventListener('resize',()=>{if(state.activeAnchor&&!popover.classList.contains('hidden'))positionPopover(state.activeAnchor)});
  setInterval(()=>{const s=session();if(s?.user?.id!==state.lastUserId){state.notifications=[];state.pending.clear();state.lastUserId=s?.user?.id||null}load()},3500);
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
