(function(){
'use strict';
const $=q=>document.querySelector(q);
let menuBtn=null,scrim=null,net=null,touchHint=null,lastOnline=true,hideNetTimer=null;
const clickTimes=new WeakMap(),formTimes=new WeakMap();
function ensureDashboardNav(){const dash=$('#dashView');if(!dash)return;if(!menuBtn){menuBtn=document.createElement('button');menuBtn.type='button';menuBtn.className='phase12MenuBtn';menuBtn.setAttribute('aria-label','Abrir navegación');menuBtn.textContent='☰';dash.appendChild(menuBtn);menuBtn.onclick=e=>{e.stopPropagation();toggleMenu()}}if(!scrim){scrim=document.createElement('div');scrim.className='phase12SideScrim';dash.appendChild(scrim);scrim.onclick=closeMenu}}
function toggleMenu(force){const dash=$('#dashView');if(!dash)return;const open=force===undefined?!dash.classList.contains('phase12MenuOpen'):!!force;dash.classList.toggle('phase12MenuOpen',open);menuBtn?.setAttribute('aria-expanded',String(open));document.body.style.overflow=open&&innerWidth<=900?'hidden':''}
function closeMenu(){toggleMenu(false)}
document.addEventListener('click',e=>{if(innerWidth>900)return;if(e.target.closest?.('.side .navBtn,.side .boardListItem,.phase5TeamItem,.phase5TeamEmptySide,.phase11TrashEntry'))setTimeout(closeMenu,80)},true);
window.addEventListener('resize',()=>{if(innerWidth>900)closeMenu();setViewportVar();normalizeBoardToolbar()});
window.addEventListener('orientationchange',()=>setTimeout(()=>{closeMenu();setViewportVar();normalizeBoardToolbar()},120));

function ensureNet(){if(net)return;net=document.createElement('div');net.className='phase12Net';net.innerHTML='<i></i><span></span>';document.body.appendChild(net)}
function networkState(forceMessage=false){ensureNet();const online=navigator.onLine!==false,c=navigator.connection||navigator.mozConnection||navigator.webkitConnection;const slow=online&&!!c&&(c.effectiveType==='slow-2g'||c.effectiveType==='2g'||(typeof c.downlink==='number'&&c.downlink>0&&c.downlink<.8));clearTimeout(hideNetTimer);net.classList.remove('offline','online');if(!online){net.classList.add('show','offline');net.querySelector('span').textContent='Sin conexión · tus cambios no podrán guardarse hasta reconectar.'}else if(slow){net.classList.add('show');net.querySelector('span').textContent='Conexión lenta · SOLARE puede tardar un poco más en guardar.'}else if(forceMessage||lastOnline===false){net.classList.add('show','online');net.querySelector('span').textContent='Conexión recuperada.';hideNetTimer=setTimeout(()=>net.classList.remove('show'),2600)}else net.classList.remove('show');lastOnline=online}
window.addEventListener('online',()=>networkState(true));window.addEventListener('offline',()=>networkState());try{navigator.connection?.addEventListener('change',()=>networkState())}catch{}

function throttleTarget(el,ms=900){const now=Date.now(),last=clickTimes.get(el)||0;if(now-last<ms)return false;clickTimes.set(el,now);return true}
document.addEventListener('click',e=>{const el=e.target.closest?.('#newBoard,#phase5CreateSubmit,#phase5Assign,.phase10Send,.phase5InviteForm button[type="submit"]');if(!el)return;if(!throttleTarget(el)){e.preventDefault();e.stopImmediatePropagation();return}el.classList.add('phase12Busy');setTimeout(()=>el.classList.remove('phase12Busy'),700)},true);
document.addEventListener('submit',e=>{const form=e.target;if(!(form instanceof HTMLFormElement))return;const now=Date.now(),last=formTimes.get(form)||0;if(now-last<900){e.preventDefault();e.stopImmediatePropagation();return}formTimes.set(form,now)},true);

function setViewportVar(){const h=window.visualViewport?.height||innerHeight;document.documentElement.style.setProperty('--phase12-vh',`${h}px`)}
function ensureTouchHint(){if(touchHint)return;const board=$('#boardView');if(!board)return;touchHint=document.createElement('div');touchHint.className='phase12TouchHint';touchHint.textContent='Arrastra el canvas para navegar · pellizca o usa + / − para zoom';board.appendChild(touchHint)}
function improveA11y(){const map=[['#dashAvatar','Abrir mi cuenta'],['#newBoard','Crear nuevo proyecto'],['#backDash','Volver a proyectos'],['#zin','Acercar'],['#zout','Alejar']];map.forEach(([s,l])=>{const el=$(s);if(el&&!el.getAttribute('aria-label'))el.setAttribute('aria-label',l)});document.querySelectorAll('button').forEach(b=>{if(!b.type)b.type='button'})}
function keyboardDrawer(e){if(e.key==='Escape'&&$('#dashView')?.classList.contains('phase12MenuOpen'))closeMenu()}
document.addEventListener('keydown',keyboardDrawer,true);

function normalizeBoardToolbar(){
  const actions=$('#boardView .boardTopActions');if(!actions)return;
  const profile=$('#boardAvatar');if(profile)profile.hidden=true;
  const roleBadge=actions.querySelector('.phase9RoleBadge');if(roleBadge)roleBadge.hidden=true;
  const collab=actions.querySelector('.phase9CollabWrap');
  const boardBell=actions.querySelector('.phase7Bell');
  const ordered=[$('#newPage'),collab,$('#phase6ExportBtn'),$('#phase3ShareBtn'),boardBell].filter(Boolean);
  ordered.forEach(el=>actions.appendChild(el));
  actions.classList.add('phase12UnifiedToolbar');
  if(collab)collab.setAttribute('aria-label','Participantes del proyecto');
  const people=collab?.querySelector('.phase9PeopleButton');if(people){people.title='Participantes del proyecto';people.setAttribute('aria-label','Participantes del proyecto')}
}

function ensureImageResizeAssets(){
  if(!document.querySelector('link[data-solare-image-resize]')){const l=document.createElement('link');l.rel='stylesheet';l.href='./phase13-image-resize.css?v=20260908b';l.dataset.solareImageResize='1';document.head.appendChild(l)}
  if(!document.querySelector('script[data-solare-image-resize]')){const s=document.createElement('script');s.src='./phase13-image-resize.js?v=20260908b';s.defer=true;s.dataset.solareImageResize='1';document.head.appendChild(s)}
}
function ensureConnectorAssets(){
  if(!document.querySelector('link[data-solare-connectors]')){const l=document.createElement('link');l.rel='stylesheet';l.href='./phase15-connectors-advanced.css?v=20260908a';l.dataset.solareConnectors='1';document.head.appendChild(l)}
  if(!document.querySelector('script[data-solare-connectors]')){const s=document.createElement('script');s.src='./phase15-connectors-advanced.js?v=20260908a';s.defer=true;s.dataset.solareConnectors='1';document.head.appendChild(s)}
}

function boot(){ensureDashboardNav();ensureNet();ensureTouchHint();improveA11y();setViewportVar();networkState();normalizeBoardToolbar();ensureImageResizeAssets();ensureConnectorAssets();[80,220,520,1100,2200].forEach(ms=>setTimeout(normalizeBoardToolbar,ms));setInterval(()=>{ensureDashboardNav();ensureTouchHint();networkState()},5000)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();