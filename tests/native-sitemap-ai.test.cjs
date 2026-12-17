const test=require('node:test');const assert=require('node:assert/strict');const {plan,revision,aiInput}=require('../api/sitemap-ai.js');
const s={board:{id:'board',title:'Demo'},owner_id:'owner',pages:[{id:'home',title:'HOME',x:0,y:0},{id:'products',title:'PRODUCTOS',x:500,y:0}],sections:[{id:'sec',page_id:'products',title:'Listado',position:0,description_html:'<p>Texto</p><img src="private.png">'}],pageConnections:[],connections:[],notes:[]};
const f=(kind,target_id,title,text)=>({kind,target_id,title,text,rationale:'Prueba',priority:'Media'});
test('no conexiones entre ventanas principales',()=>{const ops=plan(s,[f('add_page','','NOSOTROS','Objetivo')]);assert.equal(ops.length,2);assert.equal(ops[0].y,0);assert.ok(ops[0].x>500);assert.equal(ops.some(o=>o.action==='connect_pages'),false)});
test('internas debajo del padre y conexiones exclusivamente jerárquicas',()=>{const ops=plan(s,[f('add_page','products','DETALLE','Objetivo'),f('add_page','products','CATEGORÍAS','Objetivo')]);const p=ops.filter(o=>o.action==='add_page');assert.equal(p[0].y,p[1].y);assert.ok(p[0].y>0);assert.ok(Math.abs(p[0].x-p[1].x)>=440);assert.ok(ops.filter(o=>o.action==='connect_pages').every(o=>o.from_page_id==='products'))});
test('no edita referencias ni IDs externos',()=>{assert.throws(()=>plan(s,[f('rename_page','outside','X','')]));assert.throws(()=>plan(s,[f('add_page','','PRODUCTOS','X')]));const [op]=plan(s,[f('append_section_text','sec','','Nuevo')]);assert.equal(op.expected_html,s.sections[0].description_html);assert.equal(op.action,'append_section_text');assert.ok(!aiInput(s).includes('private.png'))});
test('cambios generan nueva revisión',()=>{assert.notEqual(revision(s),revision({...s,pages:[...s.pages,{id:'new',title:'Nueva',x:0,y:0}]}))});
test('rechaza solicitudes sin autenticación antes de acceder a datos',async()=>{const handler=require('../api/sitemap-ai.js');const old=process.env.VERCEL_ENV;process.env.VERCEL_ENV='preview';let status;const res={setHeader(){},status(n){status=n;return this},json(){return this}};try{await handler({method:'POST',headers:{},body:{}},res);assert.ok([401,503].includes(status))}finally{if(old===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=old}});

const {reference}=require('../api/sitemap-ai.js');
const rf=(source,query,purpose='Observar encuadre y jerarquía')=>({...f('add_reference','sec','Referencia',purpose),reference_source:source,reference_query:query});
test('construye enlaces de búsqueda de fuentes permitidas',()=>{assert.equal(reference('pexels','modern office','Encuadre').url,'https://www.pexels.com/search/modern%20office/');assert.equal(reference('unsplash','modern office','Luz').url,'https://unsplash.com/s/photos/modern-office');assert.equal(reference('dribbble','product page','Jerarquía').url,'https://dribbble.com/search/product-page')});
test('rechaza URLs arbitrarias, dominios e inyección',()=>{assert.throws(()=>reference('evil','office','Foto'));assert.throws(()=>reference('pexels','https://evil.example','Foto'));assert.throws(()=>reference('pexels','../private','Foto'));assert.throws(()=>reference('pexels','office','<script>'));assert.throws(()=>reference('pexels','office','https://evil.example'))});
test('guarda referencias seleccionadas y texto en una operación sin tocar HTML anterior',()=>{const ops=plan(s,[rf('pexels','modern office'),f('append_section_text','sec','','Nuevo contenido'),rf('dribbble','product page')]);assert.equal(ops.length,1);assert.equal(ops[0].action,'append_section_text');assert.equal(ops[0].expected_html,s.sections[0].description_html);assert.ok(ops[0].text.includes('https://www.pexels.com/search/modern%20office/'));assert.ok(ops[0].text.includes('https://dribbble.com/search/product-page'));assert.ok(ops[0].text.includes('Nuevo contenido'));assert.ok(!ops[0].text.includes('<img'))});
test('rechaza referencia duplicada, sección ajena y más de tres por sección',()=>{assert.throws(()=>plan(s,[rf('pexels','office'),rf('pexels','office')]));assert.throws(()=>plan(s,[{...rf('pexels','office'),target_id:'outside'}]));assert.throws(()=>plan(s,['office','school','team','food'].map(q=>rf('pexels',q))));const prev={...s,sections:[{...s.sections[0],description_html:'<p>https://www.pexels.com/search/office/</p>'}]};assert.throws(()=>plan(prev,[rf('pexels','office')]))});
test('no confía en URL devuelta por cliente o modelo',()=>{const op=plan(s,[{...rf('pexels','office'),reference:{url:'https://evil.example'}}])[0];assert.ok(op.text.includes('https://www.pexels.com/search/office/'));assert.ok(!op.text.includes('evil.example'))});

test('referencias prioritarias de sitios reales, sin URL inventada',()=>{const r=reference('superpower','','Observar el hero y su contraste cromático');assert.equal(r.url,'https://superpower.com/');assert.equal(r.kind,'website');assert.equal(reference('linear','','Observar la jerarquía').url,'https://linear.app/');assert.equal(reference('lapaninja','','Buscar sitios corporativos').kind,'gallery')});
test('guarda link de sitio real y bloque visual sin generar imágenes',()=>{const op=plan(s,[rf('huhealth','','Revisar el buscador y tarjetas de servicios')])[0];assert.equal(op.expected_html,s.sections[0].description_html);assert.ok(op.text.includes('https://www.huhealth.co/'));assert.ok(op.text.includes('(sitio web)'));assert.ok(op.text.includes('Revisar el buscador'));assert.ok(!op.text.includes('<img'))});
test('no permite reemplazar el link de catálogo con URL del cliente',()=>{const op=plan(s,[{...rf('stripe','','Composición del hero'),reference:{url:'https://malicious.example'}}])[0];assert.ok(op.text.includes('https://stripe.com/'));assert.ok(!op.text.includes('malicious.example'))});

const {analysisMode,matchesMode}=require('../api/sitemap-ai.js');
test('validates selected analysis scope and preserves backwards compatibility',()=>{assert.equal(analysisMode(undefined),'complete');assert.equal(analysisMode('references'),'references');assert.equal(analysisMode('structure'),'structure');assert.throws(()=>analysisMode('anything'));assert.throws(()=>analysisMode('__proto__'))});
test('reference-only scope cannot return structure edits, structure excludes references',()=>{assert.equal(matchesMode({kind:'add_reference'},'references'),true);assert.equal(matchesMode({kind:'add_page'},'references'),false);assert.equal(matchesMode({kind:'add_reference'},'structure'),false);assert.equal(matchesMode({kind:'add_page'},'structure'),true);assert.equal(matchesMode({kind:'add_reference'},'complete'),true)});

test('native AI authorization is tied to authenticated user, not the test board',async()=>{
 const handler=require('../api/sitemap-ai.js');
 const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',board='33333333-3333-4333-8333-333333333333';
 const vars={VERCEL_ENV:'production',VITE_SUPABASE_PUBLISHABLE_KEY:'mock',OPENAI_API_KEY:'mock',SOLARE_AI_AUTHORIZED_USER_ID:owner};
 const old=Object.fromEntries(Object.keys(vars).map(k=>[k,process.env[k]]));Object.assign(process.env,vars);
 const original=global.fetch;let user=owner,role='owner',boardOwner=owner,calls=[];
 global.fetch=async url=>{
  const u=new URL(url);calls.push(u.pathname+u.search);
  if(u.pathname==='/auth/v1/user')return Response.json({id:user,is_anonymous:false});
  if(u.pathname.endsWith('/rpc/get_my_board_role'))return Response.json(role);
  if(u.pathname.endsWith('/boards')){assert.equal(u.searchParams.get('id'),'eq.'+board);return Response.json([{id:board,title:'Proyecto',owner_id:boardOwner}])}
  return Response.json([]);
 };
 async function call(){let status,payload;const res={setHeader(){},status(n){status=n;return this},json(v){payload=v;return this}};await handler({method:'POST',headers:{authorization:'Bearer mock'},body:{action:'status',board_id:board}},res);return{status,payload}}
 try{
  assert.equal((await call()).status,200);assert.ok(calls.every(c=>!c.includes('9478aa3f')));
  user=other;calls=[];assert.equal((await call()).status,403);assert.equal(calls.length,1);
  user=owner;role='editor';assert.equal((await call()).status,403);
  role='owner';boardOwner=other;assert.equal((await call()).status,403);
  delete process.env.SOLARE_AI_AUTHORIZED_USER_ID;calls=[];assert.equal((await call()).status,503);assert.equal(calls.length,0);
 }finally{global.fetch=original;for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v}}
});
