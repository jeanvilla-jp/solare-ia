(function(){
'use strict';
const button=document.getElementById('nativeAiButton');
if(!button)return;
const dialog=document.createElement('dialog');dialog.className='solareAiPanel';dialog.setAttribute('aria-labelledby','solareAiTitle');document.body.append(dialog);
const el=(tag,cls,text)=>{const d=document.createElement(tag);if(cls)d.className=cls;if(text!==undefined)d.textContent=text;return d};
const header=el('header','solareAiHead'),title=el('h2','','Análisis de sitemap'),close=el('button','solareAiClose','×');title.id='solareAiTitle';close.type='button';close.setAttribute('aria-label','Cerrar análisis');header.append(title,close);
const body=el('div','solareAiBody'),footer=el('footer','solareAiFoot');dialog.append(header,body,footer);
let ctx,active,report,busy=false,selected=new Set(),message;
function setBusy(value){busy=value;button.disabled=value;close.disabled=value;}
function setMessage(text){if(message)message.textContent=text}
function action(text,fn,cls='solareAiPrimary'){const b=el('button',cls,text);b.type='button';b.onclick=fn;return b}
const labels={none:'Solo recomendación',rename_page:'Renombrar ventana',rename_section:'Renombrar sección',append_section_text:'Agregar contenido',add_section:'Crear sección',add_page:'Crear ventana',add_reference:'Referencia visual'};
function frame(){
 body.replaceChildren();footer.replaceChildren();
 body.append(el('div','solareAiEyebrow','SOLARE IA · INTELIGENCIA ARTIFICIAL'),el('h3','',active.title),el('p','solareAiIntro','Revisa la arquitectura, experiencia de usuario, navegación, contenido y oportunidades de mejora. Ningún cambio se realiza sin tu aprobación.'));
 message=el('p','solareAiMessage','');message.setAttribute('role','status');body.append(message);
}
function intro(){
 frame();
 body.append(el('div','solareAiNotice','Este análisis usa GPT-5.4 mini. Al analizar, se enviarán a OpenAI los textos y estructura del tablero, no las imágenes ni los comentarios. Se descontará el consumo de tu saldo de API. Prioriza sitios web reales como referencias de color, tipografía, composición y componentes. Solo enlaces, sin generar ni descargar imágenes. Disponible inicialmente para la cuenta propietaria autorizada.'));
 const b=action('Analizar sitemap',async()=>{
  if(busy)return;b.disabled=true;setBusy(true);setMessage('Analizando la estructura y el contenido…');
  try{report=await ctx.request({action:'analyze',board_id:active.id,confirm_cost:true});selected.clear();renderReport()}
  catch(e){setMessage(e.message);b.disabled=false}finally{setBusy(false)}
 });footer.append(b);
}
function renderReport(){
 frame();
 const overview=el('section','solareAiOverview');overview.append(el('div','solareAiEyebrow','RESUMEN DEL ANÁLISIS'),el('p','',report.summary));
 const cost=report.usage;overview.append(el('small','',report.counts.pages+' ventanas · '+report.counts.sections+' secciones · '+cost.input_tokens+' tokens entrada / '+cost.output_tokens+' salida · aprox. $'+cost.estimated_usd.toFixed(4)));body.append(overview);
 const heading=el('h3','','Recomendaciones');body.append(heading);
 const apply=action('Aplicar 0 seleccionadas',async()=>{
  if(busy||!selected.size||!confirm('¿Aplicar únicamente las '+selected.size+' mejoras seleccionadas? Se guardará una versión previa.'))return;
  setBusy(true);apply.disabled=true;setMessage('Guardando mejoras…');
  try{const r=await ctx.request({action:'apply',board_id:active.id,revision:report.revision,findings:[...selected].map(i=>report.findings[i]),confirm_apply:true});
   await ctx.refresh(active.id);report=null;selected.clear();frame();body.append(el('div','solareAiNotice',r.applied+' operaciones guardadas. '+(r.verified?'Persistencia verificada.':'Recarga y verifica antes de repetir.')));footer.append(action('Cerrar',()=>dialog.close()));}
  catch(e){setMessage(e.message);apply.disabled=false}finally{setBusy(false)}
 });
 apply.disabled=true;
 report.findings.forEach((f,i)=>{
  const card=el('article','solareAiFinding'),top=el('div','solareAiFindingTop');
  const priority=el('span','solareAiPriority',f.priority);top.append(priority,el('span','solareAiType',labels[f.kind]||f.kind));
  if(f.kind!=='none'){const check=el('input');check.type='checkbox';check.setAttribute('aria-label','Seleccionar recomendación '+(i+1));check.onchange=()=>{if(check.checked)selected.add(i);else selected.delete(i);apply.disabled=!selected.size;apply.textContent='Aplicar '+selected.size+' seleccionadas'};top.append(check)}
  card.append(top,el('p','',f.rationale));if(f.title)card.append(el('strong','',f.title));if(f.kind==='add_reference'&&f.reference){const ref=el('div','solareAiRef');if(f.location)ref.append(el('small','solareAiRefLocation',f.location));ref.append(el('p','','Qué observar: '+f.reference.purpose));const a=el('a','solareAiRefLink',f.reference.label+(f.reference.kind==='website'?' · Ver sitio web ↗':f.reference.kind==='gallery'?' · Ver galería ↗':' · Abrir búsqueda ↗'));a.href=f.reference.url;a.target='_blank';a.rel='noopener noreferrer';ref.append(a,el('small','solareAiRefHint',f.reference.kind==='website'?'Sitio web de referencia · busca el bloque indicado.':f.reference.kind==='gallery'?'Galería de diseño web · explora el tipo sugerido.':'Enlace de búsqueda; no se ha verificado una imagen individual.'));card.append(ref)}else if(f.text)card.append(el('div','solareAiProposed',f.text));body.append(card);
 });
 if(!report.findings.length)body.append(el('p','','No se detectaron mejoras concretas.'));
 footer.append(action('Volver',intro,'solareAiSecondary'),apply);
}
button.addEventListener('click',()=>{ctx=window.solareNativeAIContext;active=ctx?.board();if(!active)return;report=null;selected.clear();intro();dialog.showModal()});
close.onclick=()=>{if(!busy)dialog.close()};
dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
dialog.addEventListener('keydown',e=>e.stopPropagation());
// Render saved references outside the editable description; never rewrite its HTML.
const desc=document.getElementById('desc');
if(desc){
 const saved=el('section','solareAiSavedRefs');saved.hidden=true;desc.insertAdjacentElement('afterend',saved);
 const allowedSites=new Set(["https://superpower.com/","https://www.huhealth.co/","https://linear.app/","https://stripe.com/","https://www.apple.com/","https://www.notion.com/","https://www.allbirds.com/","https://www.patagonia.com/","https://www.lapa.ninja/"]);
 const allowed=/^https:\/\/(?:www\.pexels\.com\/search\/[a-z0-9% -]+\/|unsplash\.com\/s\/photos\/[a-z0-9% -]+|dribbble\.com\/search\/[a-z0-9% -]+)$/i;
 function renderSaved(){
  const paragraphs=[...desc.querySelectorAll('p')],refs=new Map();
  for(const p of paragraphs){
   const lines=p.innerText.split(/\r?\n/).map(x=>x.trim());
   for(let i=0;i+2<lines.length;i++){
    if(!lines[i].startsWith('REFERENCIA VISUAL · ')||!lines[i+1].startsWith('Qué observar: ')||(!allowedSites.has(lines[i+2])&&!allowed.test(lines[i+2])))continue;
    refs.set(lines[i+2],{label:lines[i].slice('REFERENCIA VISUAL · '.length),purpose:lines[i+1].slice('Qué observar: '.length)});
   }
  }
  saved.replaceChildren();saved.hidden=!refs.size;if(!refs.size)return;
  saved.append(el('h3','','Referencias visuales'));
  for(const [url,r] of refs){const item=el('div','solareAiSavedItem'),a=el('a','solareAiRefLink',r.label+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';item.append(a,el('small','',r.purpose));saved.append(item)}
 }
 new MutationObserver(renderSaved).observe(desc,{childList:true,subtree:true,characterData:true});renderSaved();
}
})();