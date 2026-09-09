(function(){
'use strict';

const SUPABASE_URL='https://oixqitkoxwoglqfugorb.supabase.co';
const SUPABASE_KEY='sb_publishable_g4OxrUXM9WpqLOWGdeV8Vw_6rXwoZFf';
const SAVE_DELAY=650;
const GUARD_MS=5000;
const $=q=>document.querySelector(q);

let activeSectionId=null;
let draft=null;
let saveTimer=null;
let guardUntil=0;
let guardTimer=null;
let restoring=false;
let saveSeq=0;

function modalOpen(){
  const backdrop=$('#backdrop');
  return !!backdrop&&!backdrop.classList.contains('hidden');
}

function token(){
  try{
    const exact=localStorage.getItem('sb-oixqitkoxwoglqfugorb-auth-token');
    if(exact){
      const v=JSON.parse(exact);
      return v?.access_token||v?.currentSession?.access_token||v?.session?.access_token||null;
    }
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i)||'';
      if(!/^sb-.*-auth-token$/.test(key))continue;
      const raw=localStorage.getItem(key);if(!raw)continue;
      const v=JSON.parse(raw);
      const t=v?.access_token||v?.currentSession?.access_token||v?.session?.access_token;
      if(t)return t;
    }
  }catch(_e){}
  return null;
}

function setSync(text){
  const el=$('#syncState');
  if(el)el.textContent=text;
}

function toast(text){
  const el=$('#toast');
  if(!el)return;
  el.textContent=text;
  el.classList.remove('hidden');
  clearTimeout(el._saveGuardTimer);
  el._saveGuardTimer=setTimeout(()=>el.classList.add('hidden'),2400);
}

function snapshot(){
  if(!modalOpen()||!activeSectionId)return null;
  const title=$('#mtitle'),desc=$('#desc'),assignee=$('#assignee');
  if(!title||!desc||!assignee)return null;
  draft={
    id:activeSectionId,
    title:title.value.trim()||'Sin título',
    description_html:desc.innerHTML,
    assignee:assignee.value.trim()
  };
  return draft;
}

function restore(){
  if(restoring||!draft||!modalOpen()||draft.id!==activeSectionId)return;
  const title=$('#mtitle'),desc=$('#desc'),assignee=$('#assignee');
  if(!title||!desc||!assignee)return;
  restoring=true;
  if(title.value!==draft.title)title.value=draft.title;
  if(desc.innerHTML!==draft.description_html)desc.innerHTML=draft.description_html;
  if(assignee.value.trim()!==draft.assignee)assignee.value=draft.assignee;
  restoring=false;
}

function armGuard(){
  if(!snapshot())return;
  guardUntil=Date.now()+GUARD_MS;
  clearTimeout(guardTimer);
  const tick=()=>{
    if(!modalOpen()||Date.now()>guardUntil){guardTimer=null;return}
    restore();
    guardTimer=setTimeout(tick,90);
  };
  guardTimer=setTimeout(tick,0);
}

async function saveNow(){
  clearTimeout(saveTimer);saveTimer=null;
  const d=snapshot()||draft;
  if(!d||!d.id)return false;
  const accessToken=token();
  if(!accessToken){
    setSync('Guardado');
    return false;
  }
  const seq=++saveSeq;
  setSync('Guardando…');
  try{
    const url=new URL(`${SUPABASE_URL}/rest/v1/sections`);
    url.searchParams.set('id',`eq.${d.id}`);
    const response=await fetch(url,{method:'PATCH',headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({title:d.title,description_html:d.description_html,assignee:d.assignee}),keepalive:true});
    if(!response.ok)throw new Error(`HTTP ${response.status}`);
    if(seq===saveSeq)setSync('Guardado');
    return true;
  }catch(err){
    if(seq===saveSeq)setSync('Error al guardar');
    console.warn('SOLARE section autosave:',err?.message||err);
    toast('No se pudo guardar el último cambio. Intenta nuevamente.');
    return false;
  }
}

function queueSave(){
  if(restoring||!snapshot())return;
  clearTimeout(saveTimer);
  saveTimer=setTimeout(saveNow,SAVE_DELAY);
}

function resolveBacklinkTarget(item){
  const pageTitle=item?.querySelector('.from-page')?.textContent?.trim();
  const sectionTitle=item?.querySelector('.to-section')?.textContent?.trim();
  if(!pageTitle||!sectionTitle)return null;
  const win=[...document.querySelectorAll('.window')].find(w=>w.querySelector('.wtitle')?.textContent?.trim()===pageTitle);
  const row=[...(win?.querySelectorAll('.row[data-sid]')||[])].find(r=>r.querySelector('.rtitle')?.textContent?.trim()===sectionTitle);
  return row?.dataset?.sid||null;
}

function bind(){
  document.addEventListener('click',event=>{
    const row=event.target.closest?.('.row[data-sid]');
    if(row){activeSectionId=row.dataset.sid;draft=null;return}
    const backlink=event.target.closest?.('.backlink-item');
    if(backlink){
      snapshot();
      const next=resolveBacklinkTarget(backlink);
      if(next){activeSectionId=next;draft=null}
      return;
    }
    if(event.target.closest?.('#colors .color,#star,#watch')){
      armGuard();
      saveNow();
      return;
    }
    if(event.target.closest?.('.editbar button')){
      setTimeout(queueSave,0);
      setTimeout(queueSave,120);
      return;
    }
    if(event.target.closest?.('#modalClose')||event.target===$('#backdrop')){
      snapshot();
      saveNow();
    }
  },true);

  ['input','change'].forEach(type=>document.addEventListener(type,event=>{
    if(event.target?.matches?.('#mtitle,#desc,#assignee'))queueSave();
  },true));

  const desc=$('#desc');
  if(desc){
    new MutationObserver(()=>{
      if(restoring)return;
      if(Date.now()<=guardUntil){restore();return}
      if(modalOpen())queueSave();
    }).observe(desc,{childList:true,subtree:true,characterData:true,attributes:true});
  }

  const backdrop=$('#backdrop');
  if(backdrop){
    new MutationObserver(()=>{
      if(backdrop.classList.contains('hidden')){
        clearTimeout(guardTimer);guardTimer=null;guardUntil=0;draft=null;activeSectionId=null;
      }else{
        setTimeout(()=>{if(activeSectionId)snapshot()},80);
      }
    }).observe(backdrop,{attributes:true,attributeFilter:['class']});
  }

  document.addEventListener('visibilitychange',()=>{if(document.hidden&&modalOpen())saveNow()});
  window.addEventListener('pagehide',()=>{if(modalOpen())saveNow()});
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();

(function loadSafeSectionImages(){
  if(document.querySelector('script[data-solare-safe-images]'))return;
  const s=document.createElement('script');
  s.src='./phase12-image-safe.js?v=20260909a';
  s.defer=true;
  s.dataset.solareSafeImages='1';
  document.head.appendChild(s);
})();
