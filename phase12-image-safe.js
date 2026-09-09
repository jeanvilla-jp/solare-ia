(function(){
'use strict';
if(document.querySelector('script[data-solare-safe-images-v2]'))return;
const s=document.createElement('script');
s.src='./phase12-image-safe-v2.js?v=20260909b';
s.defer=true;
s.dataset.solareSafeImagesV2='1';
document.head.appendChild(s);
})();
