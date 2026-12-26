/* 使用紀錄排隊送出：歷屆試題交卷時一次有80多筆，同時送出時表單端來不及收會漏記。
   改成先存在瀏覽器裡，每2秒送一筆(表單端處理一筆約1秒)(送法跟練功房相同，不等回應)；
   中途關掉頁面，下次打開學習站首頁、練功房或歷屆試題會接著送。 */
(function(){
  var KEY="recq_pub",GAP=2000,owner=false,timer=null,mem=[],last=0;
  function read(){try{var a=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(a)?a:[]}catch(e){return mem}}
  function write(a){mem=a;try{if(a.length)localStorage.setItem(KEY,JSON.stringify(a.slice(-1000)));else localStorage.removeItem(KEY)}catch(e){}}
  function pump(){
    if(!owner||timer)return;
    if(navigator.onLine===false)return; /* 沒網路先留著，恢復後再送 */
    var wait=last+GAP-Date.now();
    if(wait>0&&wait<=GAP){timer=setTimeout(function(){timer=null;pump()},wait);return}
    var a=read();if(!a.length)return;
    var it=a.shift();write(a);last=Date.now();
    try{if(!(navigator.sendBeacon&&navigator.sendBeacon(it.u,it.b)))fetch(it.u,{method:"POST",mode:"no-cors",body:it.b,keepalive:true}).catch(function(){})}catch(e){}
    if(a.length)timer=setTimeout(function(){timer=null;pump()},GAP);
  }
  window.APRecQ={push:function(u,b){var a=read();a.push({u:u,b:b});write(a);pump()},size:function(){return read().length}};
  /* 同時開兩個分頁時，由其中一個負責送，避免重複 */
  function own(){owner=true;pump();setInterval(pump,5000)}
  if(navigator.locks&&navigator.locks.request)navigator.locks.request("aphar-recq-pub",function(){own();return new Promise(function(){})}).catch(own);
  else own();
  window.addEventListener("online",pump);
})();
