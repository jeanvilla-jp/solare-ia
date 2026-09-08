(function(){
'use strict';
const URL='https://oixqitkoxwoglqfugorb.supabase.co';
const KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
const STORAGE='sb-oixqitkoxwoglqfugorb-auth-token';
const previousFetch=window.fetch.bind(window);
const state={boardId:null,role:null,people:[],seq:0};
let wrap=null,roleBadge=null,peopleBtn=null,pop=null,notice=null,noAccess=null;
const $=q=>document.querySelector(q);
function session(){try{const x=JSON.parse(localStorage.getItem(STORAGE)||'null');const accessToken=x?.access_token||x?.currentSession?.access_token;const user=x?.user||x?.currentSession?.user;return accessToken&&user?.id?{accessToken,user}:null}catch{return null}}
async function api(path,{method='GET',body}={}){const s=session();if(!s)throw new Error('not_authenticated');const headers={apikey:KEY,Authorization:`Bearer ${s.accessToken}`,Accept:'application/json'};if(body!==undefined)headers['Content-Type']='application/json';const r=await previousFetch(URL+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store'});const t=await r.text();let d=null;if(t){try{d=JSON.parse(t)}catch{d=t}}if(!r.ok)throw new Error(d?.message||d?.error_description||`Error ${r.status}`);return d}
function initials(v=''){return v.split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase()||'U'}
function roleLabel(r){return({owner:'Owner',editor:'Editor',commenter:'Puede comentar',viewer:'Solo lectura',none:'Sin acceso'})[r]||'Cargando…'}
function canEdit(){return state.role==='owner'||state.role==='editor'}
function canComment(){return canEdit()||state.role==='commenter'}
function escapeCssUrl(v=''){return v.replace(/["\\\n\r]/g,c=>encodeURIComponent(c))}
function toast(m){const t=$('#toast');if(!t)return;t.textContent=m;t.classList.remove('hidden');clearTimeout(t._p9);t._p9=setTimeout(()=>t.classList.add('hidden'),2600)}

function detectBoard(input){try{const raw=typeof input==='string'?input:input?.url;if(!raw)return;const u=new URL(raw,location.href);if(!u.pathname.endsWith('/rest/v1/boards'))return;const m=(u.searchParams.get('id')||'').match(/^eq\.([0-9a-f-]{36})$/i);if(!m||m[1]===state.boardId)return;state.boardId=m[1];state.role=null;state.people=[];closePop();setTimeout(()=>loadAccess(m[1]),0)}catch{}}
window.fetch=function(input,init){detectBoard(input);return previousFetch(input,init)};

function ensureUi(){
  const actions=$('#boardView .boardTopActions');if(!actions)return false;
  if(!wrap){wrap=document.createElement('div');wrap.className='phase9CollabWrap';wrap.innerHTML='<span class="phase9RoleBadge" data-role="loading">Cargando…</span><button class="phase9PeopleButton" type="button" title="Colaboradores"><span class="phase9AvatarStack"></span></button>';roleBadge=wrap.querySelector('.phase9RoleBadge');peopleBtn=wrap.querySelector('.phase9PeopleButton');const avatar=$('#boardAvatar');actions.insertBefore(wrap,avatar||actions.lastElementChild);peopleBtn.onclick=e=>{e.stopPropagation();pop?.classList.contains('hidden')?openPop():closePop()}}
  if(!pop){pop=document.createElement('section');pop.className='phase9Popover hidden';pop.innerHTML='<header class="phase9PopHead"><div><strong>Colaboradores del proyecto</strong><span>Permisos específicos para este sitemap</span></div><button class="phase9PopClose" type="button">×</button></header><div class="phase9OwnerHint">Los miembros del Team comienzan en <b>Solo lectura</b>. El propietario puede cambiar el permiso por proyecto sin sacarlos del Team.</div><div class="phase9People"><div class="phase9Loading">Cargando colaboradores…</div></div>';document.body.appendChild(pop);pop.onclick=e=>e.stopPropagation();pop.querySelector('.phase9PopClose').onclick=closePop}
  if(!notice){notice=document.createElement('div');notice.className='phase9AccessNotice hidden';document.body.appendChild(notice)}
  if(!noAccess){noAccess=document.createElement('div');noAccess.className='phase9NoAccess hidden';noAccess.innerHTML='<section class="phase9NoAccessCard"><strong>Ya no tienes acceso a este proyecto</strong><p>Sigues perteneciendo al Team, pero el propietario retiró tu acceso a este sitemap.</p><button type="button">Volver a proyectos</button></section>';document.body.appendChild(noAccess);noAccess.querySelector('button').onclick=()=>{location.href=location.origin}}
  return true;
}
function positionPop(){if(!pop||!peopleBtn)return;const r=peopleBtn.getBoundingClientRect(),w=390;let left=Math.min(innerWidth-w-10,Math.max(10,r.right-w));let top=r.bottom+7;if(top+500>innerHeight)top=Math.max(60,r.top-505);pop.style.left=`${left}px`;pop.style.top=`${top}px`}
function openPop(){if(!pop)return;positionPop();pop.classList.remove('hidden');peopleBtn?.classList.add('active');renderPeople()}
function closePop(){pop?.classList.add('hidden');peopleBtn?.classList.remove('active')}
function avatarElement(p,more=''){const a=document.createElement('span');a.className='phase9Avatar'+(more?' more':'');if(more){a.textContent=more;return a}if(p.avatar_url){a.style.backgroundImage=`url("${escapeCssUrl(p.avatar_url)}")`;a.textContent=''}else a.textContent=initials(p.full_name||p.email);a.title=`${p.full_name||p.email} · ${roleLabel(p.access_role)}`;return a}
function renderStack(){if(!peopleBtn)return;const h=peopleBtn.querySelector('.phase9AvatarStack');h.innerHTML='';state.people.filter(p=>p.access_role!=='none').slice(0,4).forEach(p=>h.appendChild(avatarElement(p)));const n=state.people.filter(p=>p.access_role!=='none').length-4;if(n>0)h.appendChild(avatarElement({},`+${n}`));if(!h.children.length){const a=document.createElement('span');a.className='phase9Avatar';a.textContent='U';h.appendChild(a)}}
function renderPeople(){if(!pop)return;const h=pop.querySelector('.phase9People');h.innerHTML='';if(!state.people.length){h.innerHTML='<div class="phase9Empty">No encontramos colaboradores para este proyecto.</div>';return}const mine=state.role==='owner';state.people.forEach(p=>{const row=document.createElement('div');row.className='phase9Person';const av=document.createElement('span');av.className='phase9PersonAvatar';if(p.avatar_url){av.style.backgroundImage=`url("${escapeCssUrl(p.avatar_url)}")`;av.textContent=''}else av.textContent=initials(p.full_name||p.email);const info=document.createElement('span');info.className='phase9PersonInfo';const strong=document.createElement('strong');strong.textContent=p.full_name||'Usuario';const small=document.createElement('span');small.textContent=p.email||'';info.append(strong,small);row.append(av,info);if(p.is_owner){const fixed=document.createElement('span');fixed.className='phase9FixedRole owner';fixed.textContent='Owner';row.appendChild(fixed)}else if(mine){const select=document.createElement('select');[['editor','Editor'],['commenter','Comentar'],['viewer','Solo lectura'],['none','Sin acceso']].forEach(([v,l])=>{const o=document.createElement('option');o.value=v;o.textContent=l;o.selected=v===p.access_role;select.appendChild(o)});select.onchange=()=>changeRole(p,select);row.appendChild(select)}else{const fixed=document.createElement('span');fixed.className='phase9FixedRole';fixed.textContent=roleLabel(p.access_role);row.appendChild(fixed)}h.appendChild(row)})}
async function changeRole(p,select){const old=p.access_role,next=select.value;if(old===next)return;select.disabled=true;select.closest('.phase9Person')?.classList.add('phase9MemberSaving');try{await api('/rest/v1/rpc/set_board_member_role',{method:'POST',body:{p_board_id:state.boardId,p_user_id:p.member_user_id,p_role:next}});p.access_role=next;renderStack();renderPeople();toast(`Permiso actualizado: ${roleLabel(next)}`)}catch(e){select.value=old;toast(e.message||'No se pudo cambiar el permiso.')}finally{select.disabled=false}}

function applyRestrictions(){
  if(!ensureUi())return;
  const boardView=$('#boardView'),restricted=state.role&&state.role!=='owner'&&state.role!=='editor';
  boardView?.classList.toggle('phase9Restricted',!!restricted);boardView?.classList.toggle('phase9Commenter',state.role==='commenter');boardView?.classList.toggle('phase9Viewer',state.role==='viewer');
  if(roleBadge){roleBadge.dataset.role=state.role||'loading';roleBadge.textContent=roleLabel(state.role)}
  const name=$('#boardName');if(name)name.readOnly=!!restricted;
  const title=$('#mtitle');if(title)title.readOnly=!!restricted;
  const assignee=$('#assignee');if(assignee)assignee.readOnly=!!restricted;
  const desc=$('#desc');if(desc)desc.contentEditable=restricted?'false':'true';
  const tag=$('#tagin');if(tag)tag.disabled=!!restricted;
  const comment=$('#comment');if(comment)comment.disabled=state.role==='viewer';
  const send=$('#send');if(send)send.disabled=state.role==='viewer';
  document.querySelectorAll('.row .dots').forEach(el=>{el.draggable=!restricted});
  if(state.role==='commenter'||state.role==='viewer'){notice.classList.remove('hidden');notice.innerHTML=state.role==='commenter'?'<b>Comentar</b><span>Puedes revisar y comentar, pero no modificar el sitemap.</span>':'<b>Solo lectura</b><span>Puedes revisar el proyecto sin modificarlo.</span>'}else notice?.classList.add('hidden');
  noAccess?.classList.toggle('hidden',state.role!=='none');
}
async function loadAccess(id){const n=++state.seq;if(!session())return;try{const [roleData,people]=await Promise.all([api('/rest/v1/rpc/get_my_board_role',{method:'POST',body:{p_board_id:id}}),api('/rest/v1/rpc/get_board_collaborators',{method:'POST',body:{p_board_id:id}})]);if(n!==state.seq||state.boardId!==id)return;state.role=Array.isArray(roleData)?roleData[0]:roleData;state.people=Array.isArray(people)?people:[];ensureUi();renderStack();renderPeople();applyRestrictions()}catch(e){if(n!==state.seq)return;console.warn('SOLARE Phase 9:',e.message);if(/board_access_required|42501|permission/i.test(e.message||'')){state.role='none';applyRestrictions()}}}

function blockEditEvent(e){if(!state.boardId||canEdit())return false;const t=e.target;if(!t)return false;const editTarget=t.closest?.('#newPage,#themeBtn,#undo,#redo,.tool[data-tool="page"],.tool[data-tool="connect"],.tool[data-tool="note"],.window .more,.window .addsec,.row .reorder,.row .dots,.note-delete,.editbar button,#addtag,#colors button,#star,#watch,#delSec');if(editTarget){e.preventDefault();e.stopImmediatePropagation();toast(state.role==='commenter'?'Tu permiso permite comentar, no editar.':'Este proyecto está en solo lectura.');return true}return false}
document.addEventListener('click',e=>{if(blockEditEvent(e))return;if(!e.target.closest?.('.phase9Popover,.phase9PeopleButton'))closePop()},true);
document.addEventListener('dblclick',e=>{if(!state.boardId||canEdit())return;if(e.target.closest?.('#work,.wtitle,.rtitle')){e.preventDefault();e.stopImmediatePropagation()}},true);
document.addEventListener('pointerdown',e=>{if(!state.boardId||canEdit())return;if(e.target.closest?.('.titlebar,.note-card')&&!e.target.closest?.('.row,input,textarea,button')){e.preventDefault();e.stopImmediatePropagation()}},true);
document.addEventListener('click',e=>{if(!state.boardId||canEdit())return;if(e.target.closest?.('#modalClose')){e.preventDefault();e.stopImmediatePropagation();$('#backdrop')?.classList.add('hidden')}if(e.target.closest?.('#backDash')){e.preventDefault();e.stopImmediatePropagation();location.href=location.origin}},true);
document.addEventListener('keydown',e=>{if(!state.boardId||canEdit())return;if(e.key==='Escape'&&!$('#backdrop')?.classList.contains('hidden')){e.preventDefault();e.stopImmediatePropagation();$('#backdrop')?.classList.add('hidden')}if(!['INPUT','TEXTAREA'].includes(e.target?.tagName)&&!e.target?.isContentEditable&&['p','c','n'].includes(e.key.toLowerCase())){e.preventDefault();e.stopImmediatePropagation()}},true);
window.addEventListener('resize',()=>{if(pop&&!pop.classList.contains('hidden'))positionPop()});

function boot(){ensureUi();setInterval(()=>{if(!$('#boardView')?.classList.contains('hidden')){applyRestrictions();renderStack()}},900)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();