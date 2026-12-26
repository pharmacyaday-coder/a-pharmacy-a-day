/* 公開版：使用紀錄的主題前面加「公開版｜」，和原本學習站分開統計 */
(function(){
  var REC="AKfycbx_n9Qw4utyxNJ2COu54wXA_fpcBXH9PKNWPjnCG7eMbVNzidgLmZnffTdERiet-r7K",P="公開版｜";
  function tag(u,b){if(String(u).indexOf(REC)<0||typeof b!=="string")return b;
    try{var o=JSON.parse(b);if(String(o.c||"").indexOf(P)!==0)o.c=P+(o.c||"");return JSON.stringify(o)}catch(e){return b}}
  var sb=navigator.sendBeacon&&navigator.sendBeacon.bind(navigator);
  if(sb)navigator.sendBeacon=function(u,b){return sb(u,tag(u,b))};
  var f=window.fetch&&window.fetch.bind(window);
  if(f)window.fetch=function(u,o){if(o&&o.body)o=Object.assign({},o,{body:tag(typeof u==="string"?u:(u&&u.url)||"",o.body)});return f(u,o)};
})();
