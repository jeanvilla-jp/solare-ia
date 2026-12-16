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
