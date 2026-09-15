(function(){
  'use strict';
  const work=document.getElementById('shareWork');
  if(!work)return;

  let bridging=false;
  let gesture=null;
  let blockClickUntil=0;
  let manualClick=false;

  function clearSelection(){
    try{window.getSelection()?.removeAllRanges()}catch(_e){}
  }

  // Prevent browser text/image dragging from fighting canvas navigation.
  work.addEventListener('selectstart',e=>{
    e.preventDefault();
  },true);

  work.addEventListener('dragstart',e=>{
    e.preventDefault();
  },true);

  // If the drag starts on top of a card/section, forward that same pointer
  // to the canvas so the existing camera logic can pan normally.
  work.addEventListener('pointerdown',e=>{
    if(bridging||e.button!==0)return;
    clearSelection();

    const overContent=e.target.closest?.('.shareWindow,.shareNote');
    if(!overContent)return;

    gesture={
      id:e.pointerId,
      x:e.clientX,
      y:e.clientY,
      moved:false,
      row:e.target.closest?.('.shareRow')||null
    };

    try{
      bridging=true;
      const forwarded=new PointerEvent('pointerdown',{
        bubbles:true,
        cancelable:true,
        pointerId:e.pointerId,
        pointerType:e.pointerType||'mouse',
        isPrimary:e.isPrimary!==false,
        button:e.button,
        buttons:e.buttons||1,
        clientX:e.clientX,
        clientY:e.clientY,
        screenX:e.screenX,
        screenY:e.screenY,
        ctrlKey:e.ctrlKey,
        shiftKey:e.shiftKey,
        altKey:e.altKey,
        metaKey:e.metaKey
      });
      work.dispatchEvent(forwarded);
    }catch(_e){}
    finally{bridging=false}

    e.preventDefault();
    e.stopImmediatePropagation();
  },true);

  work.addEventListener('pointermove',e=>{
    if(!gesture||gesture.id!==e.pointerId)return;
    if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>5)gesture.moved=true;
  },true);

  function finishGesture(e){
    if(!gesture||gesture.id!==e.pointerId)return;
    const g=gesture;
    gesture=null;
    blockClickUntil=Date.now()+220;

    // A short tap on a section must keep behaving as a normal click.
    if(g.row&&!g.moved){
      setTimeout(()=>{
        if(!g.row?.isConnected)return;
        manualClick=true;
        try{g.row.click()}finally{manualClick=false}
      },0);
    }
  }

  work.addEventListener('pointerup',finishGesture,true);
  work.addEventListener('pointercancel',finishGesture,true);

  // Suppress the browser-generated click after a drag/tap we already handled.
  work.addEventListener('click',e=>{
    if(manualClick)return;
    if(Date.now()>blockClickUntil)return;
    if(!e.target.closest?.('.shareRow'))return;
    e.preventDefault();
    e.stopImmediatePropagation();
  },true);
})();
