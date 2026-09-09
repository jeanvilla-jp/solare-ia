(function(){
'use strict';
if(!document.querySelector('script[data-solare-safe-images-v2]')){
  const s=document.createElement('script');
  s.src='./phase12-image-safe-v2.js?v=20260909b';
  s.defer=true;
  s.dataset.solareSafeImagesV2='1';
  document.head.appendChild(s);
}
if(!document.querySelector('script[data-solare-image-delete-guard]')){
  const d=document.createElement('script');
  d.src='./phase12-image-delete-guard.js?v=20260909a';
  d.defer=true;
  d.dataset.solareImageDeleteGuard='1';
  document.head.appendChild(d);
}
})();
