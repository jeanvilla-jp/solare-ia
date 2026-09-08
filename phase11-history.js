(function(){
'use strict';
const URL='https://oixqitkoxwoglqfugorb.supabase.co';
const KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
const STORAGE='sb-oixqitkoxwoglqfugorb-auth-token';
const previousFetch=window.fetch.bind(window);
const state={boardId:null,role:null,seq:0,lastAuto:0};
let trashBackdrop=null,autoTimer=null;
const $=q=>document.querySelector(q);
function session(){try{const x=JSON.parse(localStorage.getItem(STORAGE)||'null');const accessToken=x?.access_token||x?.currentSession?.access_token;const user=x?.user||x?.currentSession?.user;return accessToken&&user?.id?{accessToken,user}:null}catch{return null}}
async function api(path,{method='GET',body}={}){const s=session();if(!s)throw new Error('not_authenticated');const headers={apikey:KEY,Authorization:`Bearer ${s.accessToken}`,Accept:'application/json'};if(body!==undefined)headers['Content-Type']='application/json';const r=await previousFetch(URL+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store'});const t=await r.text();let d=null;if(t){try{d=JSON.parse(t)}catch{d=t}}if(!r.ok)throw new Error(d?.message||d?.error_description||`Error ${r.status}`);return d}
function canEdit(){return state.role==='owner'||state.role==='editor'}
function toast(m){const t=$('#toast');if(!t)return;t.textContent=m;t.classList.remove('hidden');clearTimeout(t._p11);t._p11=setTimeout(()=>t.classList.add('hidden'),2800)}
function ago(v){const ms=Date.now()-new Date(v).getTime(),m=Math.floor(ms/60000);if(m<1)return'Ahora';if(m<60)return`Hace ${m} min`;const h=Math.floor(m/60);if(h<24)return`Hace ${h} h`;const d=Math.floor(h/24);return d===1?'Ayer':`Hace ${d} días`}

function detectBoard(input){try{const raw=typeof input==='string'?input:input?.url;if(!raw)return;const u=new URL(raw,location.href);if(!u.pathname.endsWith('/rest/v1/boards'))return;const m=(u.searchParams.get('id')||'').match(/^eq\.([0-9a-f-]{36})$/i);if(!m||m[1]===state.boardId)return;state.boardId=m[1];state.role=null;clearTimeout(autoTimer);setTimeout(()=>loadMeta(m[1]),60)}catch{}}
window.fetch=function(input,init){detectBoard(input);return previousFetch(input,init)};

async function loadMeta(id){const n=++state.seq;try{const r=await api('/rest/v1/rpc/get_my_board_role',{method:'POST',body:{p_board_id:id}});if(n!==state.seq||state.boardId!==id)return;state.role=Array.isArray(r)?r[0]:r;scheduleAuto()}catch(e){console.warn('SOLARE recovery engine:',e.message)}}
async function createVersion(){if(!state.boardId||!canEdit())return;try{await api('/rest/v1/rpc/create_board_version',{method:'POST',body:{p_board_id:state.boardId,p_label:'Versión automática'}});state.lastAuto=Date.now()}catch(e){console.warn('SOLARE recovery snapshot:',e.message)}}
function scheduleAuto(){clearTimeout(autoTimer);if(!state.boardId||!canEdit())return;autoTimer=setTimeout(async()=>{if(state.boardId&&canEdit()&&!$('#boardView')?.classList.contains('hidden'))await createVersion();scheduleAuto()},5*60*1000);if(!state.lastAuto)setTimeout(()=>{if(state.boardId&&canEdit()&&!$('#boardView')?.classList.contains('hidden'))createVersion()},30000)}

function ensureTrashEntry(){const side=$('#dashView .side'),bottom=side?.querySelector('.sideBottom');if(!side||!bottom||$('#phase11TrashEntry'))return;const b=document.createElement('button');b.id='phase11TrashEntry';b.className='phase11TrashEntry';b.type='button';b.innerHTML='<span>⌫</span><span>Papelera</span><span>›</span>';side.insertBefore(b,bottom);b.onclick=openTrash}
function ensureTrash(){if(trashBackdrop)return;trashBackdrop=document.createElement('div');trashBackdrop.className='phase11TrashBackdrop hidden';trashBackdrop.innerHTML='<section class="phase11TrashPanel"><header class="phase11TrashHead"><div><strong>Papelera</strong><span>Los proyectos eliminados pueden restaurarse o borrarse definitivamente.</span></div><button class="phase11Close" type="button">×</button></header><div class="phase11TrashList"><div class="phase11Loading">Cargando…</div></div></section>';document.body.appendChild(trashBackdrop);trashBackdrop.onclick=e=>{if(e.target===trashBackdrop)closeTrash()};trashBackdrop.querySelector('.phase11Close').onclick=closeTrash}
async function openTrash(){ensureTrash();trashBackdrop.classList.remove('hidden');const h=trashBackdrop.querySelector('.phase11TrashList');h.innerHTML='<div class="phase11Loading">Cargando…</div>';try{const rows=await api('/rest/v1/rpc/list_trash',{method:'POST',body:{}});renderTrash(Array.isArray(rows)?rows:[])}catch(e){h.innerHTML=`<div class="phase11Empty">${e.message||'No se pudo abrir la papelera.'}</div>`}}
function closeTrash(){trashBackdrop?.classList.add('hidden')}
function renderTrash(rows){const h=trashBackdrop.querySelector('.phase11TrashList');h.innerHTML='';if(!rows.length){h.innerHTML='<div class="phase11Empty">La papelera está vacía.</div>';return}rows.forEach(x=>{const r=document.createElement('div');r.className='phase11TrashRow';const info=document.createElement('div');info.className='phase11TrashInfo';const strong=document.createElement('strong');strong.textContent=x.title||'Sin título';const span=document.createElement('span');span.textContent=`Eliminado ${ago(x.deleted_at).toLowerCase()}`;info.append(strong,span);const restore=document.createElement('button');restore.type='button';restore.textContent='Restaurar';restore.onclick=()=>trashAction('restore_trashed_board',x.board_id,false);const del=document.createElement('button');del.type='button';del.className='danger';del.textContent='Eliminar';del.onclick=()=>trashAction('delete_board_forever',x.board_id,true);r.append(info,restore,del);h.appendChild(r)})}
async function trashAction(fn,id,permanent){if(permanent&&!confirm('Esta acción es definitiva y no se puede deshacer. ¿Eliminar proyecto?'))return;trashBackdrop.querySelector('.phase11TrashPanel')?.classList.add('phase11Busy');try{await api(`/rest/v1/rpc/${fn}`,{method:'POST',body:{p_board_id:id}});toast(permanent?'Proyecto eliminado definitivamente.':'Proyecto restaurado.');await openTrash();if(!permanent)setTimeout(()=>location.reload(),450)}catch(e){toast(e.message||'No se pudo completar la acción.')}finally{trashBackdrop.querySelector('.phase11TrashPanel')?.classList.remove('phase11Busy')}}

function boot(){ensureTrashEntry()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();

/* Work-preview bootstrap: keep the Supabase SDK request on the SOLARE/Vercel origin. */
(function(){
'use strict';
const head=document.head;
if(!head||head.__solareSdkGuard)return;
head.__solareSdkGuard=true;
const append=head.appendChild.bind(head);
let sdkAttempt=0;
head.appendChild=function(node){
  if(node instanceof HTMLScriptElement&&/@supabase\/supabase-js@2/.test(node.src||'')){
    sdkAttempt+=1;
    node.src=`/api/supabase-sdk.js?v=2.44.4&a=${sdkAttempt}`;
    const onload=node.onload,onerror=node.onerror;
    let settled=false;
    const timer=setTimeout(()=>{
      if(settled)return;
      settled=true;
      try{node.remove()}catch{}
      if(typeof onerror==='function')onerror.call(node,new Event('error'));
    },10000);
    node.onload=e=>{if(settled)return;settled=true;clearTimeout(timer);if(typeof onload==='function')onload.call(node,e)};
    node.onerror=e=>{if(settled)return;settled=true;clearTimeout(timer);if(typeof onerror==='function')onerror.call(node,e)};
  }
  return append(node);
};
})();