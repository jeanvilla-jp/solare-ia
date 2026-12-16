const test=require('node:test');
const assert=require('node:assert/strict');
const handler=require('../../api/solare-mcp.js');
const link='https://solare-ia.vercel.app/share.html#'+'a'.repeat(64);
function call(method,params,headers={}){
 let body;let status;
 const res={setHeader(){},status(n){status=n;return this},json(v){body=v;return this},end(){return this}};
 return handler({method:'POST',headers,body:{jsonrpc:'2.0',id:1,method,params}},res).then(()=>({status,body}));
}
test('only exact Solare shared URLs accepted',()=>{
 assert.equal(handler.shareToken(link),'a'.repeat(64));
 for(const x of ['https://example.com/share.html#'+'a'.repeat(64),link.replace('/share.html','/index.html'),link.slice(0,-1),link.replace('https:','http:')])assert.throws(()=>handler.shareToken(x));
});
test('text is HTML escaped',()=>assert.equal(handler.escapeText('<script>&"'),'&lt;script&gt;&amp;&quot;'));
test('read only by default and protocol initializes',async()=>{
 const init=await call('initialize',{protocolVersion:'2025-06-18'});
 assert.equal(init.body.result.protocolVersion,'2025-06-18');
 const tools=await call('tools/list');
 assert.deepEqual(tools.body.result.tools.map(t=>t.name),['read_sitemap']);
 const write=await call('tools/call',{name:'update_sitemap_title',arguments:{link}});
 assert.equal(write.body.result.isError,true);
});
test('foreign origin rejected',async()=>{
 const r=await call('tools/list',{}, {origin:'https://other.example'});
 assert.equal(r.status,403);
});
test('invalid link rejected without accessing database',async()=>{
 const r=await call('tools/call',{name:'read_sitemap',arguments:{link:'https://other.example/'}});
 assert.equal(r.body.result.isError,true);
});

test('batch tool stays hidden unless the release switch and OAuth are configured',async()=>{
 const old={...process.env};
 try{
  Object.assign(process.env,{SOLARE_SUPABASE_PUBLISHABLE_KEY:'test',SOLARE_MCP_RESOURCE:'https://example.com/mcp',SOLARE_MCP_OAUTH_CLIENT_ID:'test-client'});
  delete process.env.SOLARE_MCP_ENABLE_WRITES;
  assert.deepEqual((await call('tools/list')).body.result.tools.map(t=>t.name),['read_sitemap']);
  process.env.SOLARE_MCP_ENABLE_WRITES='true';
  assert.deepEqual((await call('tools/list')).body.result.tools.map(t=>t.name),['read_sitemap','apply_sitemap_edits']);
  const denied=await call('tools/call',{name:'apply_sitemap_edits',arguments:{link,revision:'a'.repeat(64),operations:[]}});
  assert.equal(denied.body.result.isError,true);
 } finally{
  for(const key of ['SOLARE_SUPABASE_PUBLISHABLE_KEY','SOLARE_MCP_RESOURCE','SOLARE_MCP_OAUTH_CLIENT_ID','SOLARE_MCP_ENABLE_WRITES']){if(old[key]===undefined)delete process.env[key];else process.env[key]=old[key];}
 }
});
test('pagination retains records and rejects stale revisions',()=>{
 const data={board:{id:'test',title:'Test'},share_mode:'viewer',pages:[],sections:[{id:'example',description_html:'x'.repeat(40000)}],tags:[],connections:[],notes:[],page_connections:[]};
 const first=handler.paginate(data);
 let next=first,records=[...first.records];
 while(next.next_part!==null){next=handler.paginate(data,next.next_part,first.revision);records.push(...next.records);}
 assert.equal(JSON.parse(records.map(r=>r.json_fragment).join('')).description_html.length,40000);
 assert.throws(()=>handler.paginate(data,1,'a'.repeat(64)),/revisión/);
});
