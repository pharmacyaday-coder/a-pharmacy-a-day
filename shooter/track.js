/* 學習站使用紀錄：送到跟練功房同一份Google表單(紀錄工作表)。
   APTrack.start(主題) / .quiz(主題,{...}) / .end(sid,主題,{...}) / .quit(sid,主題,{...}) */
(function(){
  var URL="https://script.google.com/macros/s/AKfycbx_n9Qw4utyxNJ2COu54wXA_fpcBXH9PKNWPjnCG7eMbVNzidgLmZnffTdERiet-r7K/exec";
  function get(k){try{var v=localStorage.getItem(k);if(!v)return "";try{return JSON.parse(v)}catch(e){return v}}catch(e){return ""}}
  function dev(){var d=get("aphar_dev");if(!/^[a-z0-9]{4}$/.test(d)){d=Math.random().toString(36).slice(2,6).padEnd(4,"0");try{localStorage.setItem("aphar_dev",JSON.stringify(d))}catch(e){}}return d}
  function stu(){var s=get("aphar_stu");return (typeof s==="string"&&s.trim())||("未命名-"+dev())}
  function newSid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
  function send(r){r.c=(r.c||'')+'(公開版)';r.stu=stu();r.t=new Date().toISOString();var body=JSON.stringify(r);
    try{if(!(navigator.sendBeacon&&navigator.sendBeacon(URL,body)))fetch(URL,{method:"POST",mode:"no-cors",body:body,keepalive:true})}catch(e){}}
  function merge(a,b){for(var k in b)a[k]=b[k];return a}
  window.APTrack={
    sid:newSid,
    start:function(c,sid){sid=sid||newSid();send({m:"start",c:c,sid:sid});return sid},
    quiz:function(c,sid,o){send(merge({m:"quiz",c:c,sid:sid},o||{}))},
    end:function(c,sid,o){send(merge({m:"end",c:c,sid:sid},o||{}))},
    quit:function(c,sid,o){send(merge({m:"quit",c:c,sid:sid},o||{}))}
  };
})();
