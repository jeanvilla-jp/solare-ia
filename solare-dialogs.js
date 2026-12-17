(function(){
'use strict';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
let active=null;
window.solareConfirm=function({title='Confirmar acción',message='',action='Confirmar',danger=false}={}){
 if(active)return Promise.resolve(false);
 return new Promise(resolve=>{
  const d=el('dialog','solareConfirmDialog');d.setAttribute('aria-labelledby','solareConfirmTitle');const icon=el('div','solareConfirmIcon'+(danger?' danger':''));const svg=window.solareIconoir?.(danger?'trash':'info-circle');if(svg)icon.append(svg);
  const heading=el('h2','',title);heading.id='solareConfirmTitle';const description=el('p','',message);const foot=el('div','solareConfirmActions');const cancel=el('button','solareConfirmCancel','Cancelar'),ok=el('button','solareConfirmAccept'+(danger?' danger':''),action);cancel.type=ok.type='button';foot.append(cancel,ok);d.append(icon,heading,description,foot);document.body.append(d);active=d;
  const previous=document.activeElement;let ended=false;function done(v){if(ended)return;ended=true;d.close();d.remove();active=null;if(previous?.isConnected)previous.focus();resolve(v)}
  cancel.onclick=()=>done(false);ok.onclick=()=>done(true);d.addEventListener('cancel',e=>{e.preventDefault();done(false)});d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)done(false)}});d.addEventListener('keydown',e=>e.stopPropagation());d.showModal();cancel.focus();
 });
};
let menu;
function closeMenu(){menu?.remove();menu=null}
function openMenu(e,board,deleteFn,openFn,anchor){
 e.preventDefault();e.stopPropagation();closeMenu();
 const m=el('div','solareProjectMenu');m.setAttribute('role','menu');const head=el('div','solareProjectMenuTitle',board.title||'Proyecto');m.append(head);
 const add=(name,label,fn,danger=false)=>{const b=el('button',danger?'danger':'');b.type='button';b.setAttribute('role','menuitem');const svg=window.solareIconoir?.(name);if(svg)b.append(svg);b.append(el('span','',label));b.onclick=ev=>{ev.stopPropagation();closeMenu();fn()};m.append(b)};
 add('nav-arrow-right','Abrir proyecto',openFn);if(deleteFn)add('trash','Mover a la papelera',deleteFn,true);
 document.body.append(m);menu=m;const r=anchor?.getBoundingClientRect();const x=e.type==='contextmenu'?e.clientX:r?.right||e.clientX,y=e.type==='contextmenu'?e.clientY:r?.bottom||e.clientY;
 m.style.left=Math.max(8,Math.min(x-(r&&e.type!=='contextmenu'?m.offsetWidth:0),innerWidth-m.offsetWidth-8))+'px';m.style.top=Math.max(8,Math.min(y,innerHeight-m.offsetHeight-8))+'px';m.querySelector('button')?.focus();
}
window.solareProjectActions=function(node,board,{remove,open,list=false}={}){
 if(!node||node.dataset.solareProjectActions)return;node.dataset.solareProjectActions='1';
 const context=e=>openMenu(e,board,remove,open);node.addEventListener('contextmenu',context);
 const b=el('button','solareProjectMore');b.type='button';b.title='Opciones de '+board.title;b.setAttribute('aria-label',b.title);const svg=window.solareIconoir?.('more-horiz');if(svg)b.append(svg);else b.textContent='⋯';b.onclick=e=>openMenu(e,board,remove,open,b);
 if(list){const wrap=el('div','solareProjectListWrap');node.replaceWith(wrap);wrap.append(node,b);wrap.addEventListener('contextmenu',e=>{if(e.target===b||e.target.closest('.solareProjectMore'))context(e)})}else{node.classList.add('solareProjectActionCard');node.append(b)}
};
document.addEventListener('pointerdown',e=>{if(menu&&!menu.contains(e.target)&&!e.target.closest('.solareProjectMore'))closeMenu()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()},true);
window.addEventListener('resize',closeMenu);window.addEventListener('scroll',closeMenu,true);
})();