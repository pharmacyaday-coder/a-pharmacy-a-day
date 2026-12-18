/* 學習站返回鍵：手機/瀏覽器的「返回」先回到這一頁的上一個畫面，回到這一頁的第一個畫面後才離開這一頁。
   每個畫面畫好後呼叫 ApharBack.set(回上一個畫面的函式)；第一個畫面呼叫 ApharBack.set(null)。
   畫面上的返回按鈕可呼叫 ApharBack.go()，和手機返回鍵做同一件事。 */
(function(){
  var up=null,armed=false,skip=0;
  function arm(){if(!armed){try{history.pushState({apb:1},"",location.href);armed=true}catch(e){}}}
  function disarm(){if(armed){armed=false;skip++;try{history.back()}catch(e){skip--}}}
  window.ApharBack={
    set:function(fn){up=typeof fn==="function"?fn:null;if(up)arm();else disarm()},
    has:function(){return !!up},
    go:function(){if(!up)return false;var f=up;f();return true}
  };
  addEventListener("popstate",function(){
    if(skip){skip--;return}
    if(!armed)return;
    armed=false;
    if(up){var f=up;up=null;try{f()}catch(e){}if(up)arm()}
  });
})();
