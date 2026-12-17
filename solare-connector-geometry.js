/* Shared page connector geometry for the editor and public view. */
(function(root){
'use strict';
function anchorPoint(windowRect,headerRect,side){
 const w=windowRect,h=headerRect,x=h.left+h.width/2,y=h.top+h.height/2;
 switch(side){
 case 'top':return{x,y:h.top};
 case 'left':return{x:h.left,y};
 case 'right':return{x:h.right,y};
 default:return{x,y:Math.max(h.bottom,w.bottom)};
 }
}
function clean(points){
 const out=[];
 for(const p of points){if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;const q={x:Math.round(p.x*100)/100,y:Math.round(p.y*100)/100};const last=out[out.length-1];if(!last||Math.abs(last.x-q.x)>.1||Math.abs(last.y-q.y)>.1)out.push(q)}
 return out;
}
function downward(start,end){
 if(end.y<start.y)return null;
 const mid=start.y+(end.y-start.y)/2;
 return clean([start,{x:start.x,y:mid},{x:end.x,y:mid},end]);
}
function validWaypoints(points,start,end,fromSide,toSide){
 if(!Array.isArray(points)||!points.length||points.some(p=>!p||!Number.isFinite(+p.x)||!Number.isFinite(+p.y)))return null;
 const w=points.map(p=>({x:+p.x,y:+p.y}));
 // Legacy vertical routes were measured from the header. Do not draw an
 // initial segment back into a parent or enter a child from below.
 if(fromSide==='bottom'&&(w[0].y<start.y-.1||Math.abs(w[0].x-start.x)>.1))return null;
 if(toSide==='top'&&(w[w.length-1].y>end.y+.1||Math.abs(w[w.length-1].x-end.x)>.1))return null;
 return w;
}
const api={anchorPoint,downward,validWaypoints};if(typeof module==='object'&&module.exports)module.exports=api;else root.solareConnectorGeometry=api;
})(typeof globalThis==='object'?globalThis:this);