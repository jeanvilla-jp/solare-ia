const {test}=require('node:test');const assert=require('node:assert/strict');
const {anchorPoint,downward,validWaypoints}=require('../solare-connector-geometry.js');
const head={left:100,top:20,right:386,bottom:63,width:286,height:43};
const card={left:100,top:20,right:386,bottom:310,width:286,height:290};
test('bottom anchor uses full card, not header',()=>{assert.deepEqual(anchorPoint(card,head,'bottom'),{x:243,y:310});assert.deepEqual(anchorPoint({...card,bottom:365},head,'bottom'),{x:243,y:365})});
test('top and lateral anchors retain original locations',()=>{assert.deepEqual(anchorPoint(card,head,'top'),{x:243,y:20});assert.deepEqual(anchorPoint(card,head,'left'),{x:100,y:41.5});assert.deepEqual(anchorPoint(card,head,'right'),{x:386,y:41.5})});
test('siblings on the same row share a horizontal trunk below parent',()=>{const a=downward({x:243,y:310},{x:60,y:500}),b=downward({x:243,y:310},{x:480,y:500});assert.deepEqual(a[1],b[1]);assert.equal(a[1].y,405);assert.ok([...a,...b].every(p=>p.y>=310&&p.y<=500))});
test('aligned windows and tight gaps stay outside cards',()=>{assert.equal(downward({x:243,y:310},{x:243,y:320})[1].y,315);assert.equal(downward({x:1,y:20},{x:2,y:10}),null)});
test('old waypoints entering the module are visually rerouted, valid manual route retained',()=>{const a={x:243,y:310},b={x:60,y:500};assert.equal(validWaypoints([{x:243,y:100},{x:60,y:100}],a,b,'bottom','top'),null);const w=[{x:243,y:420},{x:60,y:420}];assert.deepEqual(validWaypoints(w,a,b,'bottom','top'),w)});
