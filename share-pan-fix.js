(function(){
  'use strict';
  const work=document.getElementById('shareWork');
  if(!work)return;

  // Prevent browser text/image dragging from fighting canvas navigation.
  work.addEventListener('selectstart',e=>{
    e.preventDefault();
  },true);

  work.addEventListener('dragstart',e=>{
    e.preventDefault();
  },true);

  // Clear any old browser selection as soon as the user starts navigating.
  work.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    try{window.getSelection()?.removeAllRanges()}catch(_e){}
  },true);
})();
