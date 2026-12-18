/* A'phar 學習站：我的補充筆記(歷屆試題、練功房共用)
 * 1. 筆記先存在學生這台裝置的瀏覽器(IndexedDB，與查詢頁共用同一個資料庫，同一題的筆記互通)
 * 2. 有設定 NOTES_URL 時，另外同步一份到老師的 Google 試算表；圖片存到老師的雲端硬碟
 * 3. 只收文字與圖片(不收其他檔案)；圖片上傳前壓縮到約 300 KB 以內
 * 只送暱稱(沒填就用匿名裝置代號)，不送其他個人資料。 */
(function(){
"use strict";
/* 後台部署好之後，把網址貼在這裡(tools/notes-backend/Code.gs)；空字串＝只存在學生裝置 */
var NOTES_URL="https://script.google.com/macros/s/AKfycbyoVRfXclljEtG6qwRcAN_196GEzLlNV3wHO4AZDItaky-GtkSPDBf-bBAk1daYGOA/exec";
var NOTE_MAX=5000,IMGS_MAX=6,IMG_SIDE=1280,IMG_TARGET=300*1024;
var DB=null,ready=null;
function css(){if(document.getElementById("an-css"))return;var s=document.createElement("style");s.id="an-css";s.textContent=
".annote{margin-top:14px;padding:14px;border-radius:14px;border:1px solid var(--line,#e5d9cf);background:var(--card,#fff);text-align:left}"+
".annote h4{margin:0 0 6px;font-size:15px;text-align:center}.annote .an-hint{text-align:center}.annote textarea::placeholder{text-align:center}"+
".annote .an-hint{margin:0 0 8px;font-size:12.5px;color:var(--soft,#7a6e66);line-height:1.5}"+
".annote textarea{width:100%;min-height:76px;box-sizing:border-box;font:inherit;font-size:16px;line-height:1.6;padding:10px;border-radius:10px;border:1px solid var(--line,#e5d9cf);background:transparent;color:inherit;resize:vertical}"+
".annote .an-bar{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:8px}"+
".annote .an-add{font:inherit;font-size:14px;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--line,#e5d9cf);background:transparent;color:inherit;cursor:pointer}"+
".annote .an-st{font-size:13px;color:var(--soft,#7a6e66)}"+
".annote .an-imgs{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px;margin-top:8px}"+
".annote .an-img{position:relative}.annote .an-img img{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:10px;display:block}"+
".annote .an-del{position:absolute;right:4px;top:4px;font:inherit;font-size:12px;padding:3px 8px;border-radius:999px;border:0;background:rgba(0,0,0,.6);color:#fff;cursor:pointer}"+
".annote input[type=file]{display:none}"+
".annote .an-save{font:inherit;font-size:14px;font-weight:700;min-height:40px;padding:0 16px;border-radius:999px;border:0;background:var(--a,#0b3550);color:#fff;cursor:pointer}"+
".annote .an-list{display:grid;gap:8px;margin-bottom:10px}.annote .an-list:empty{display:none}"+
".annote .an-item{border-left:3px solid var(--a,#0b3550);padding:6px 0 6px 10px}"+
".annote .an-meta{display:flex;justify-content:space-between;align-items:center;font-size:12.5px;color:var(--soft,#7a6e66)}"+
".annote .an-x{font:inherit;font-size:12.5px;border:0;background:none;color:var(--soft,#7a6e66);cursor:pointer;min-height:32px}"+
".annote .an-txt{margin:2px 0 0;white-space:pre-wrap;line-height:1.6;font-size:15px}";
document.head.appendChild(s)}
function idbOpen(){return new Promise(function(res,rej){try{var r=indexedDB.open("aphar_notes",1);r.onupgradeneeded=function(){if(!r.result.objectStoreNames.contains("n"))r.result.createObjectStore("n",{keyPath:"k"})};r.onsuccess=function(){res(r.result)};r.onerror=function(){rej(r.error)};r.onblocked=function(){rej(new Error("blocked"))}}catch(e){rej(e)}})}
function tx(mode,fn){return new Promise(function(res,rej){var t;try{t=DB.transaction("n",mode)}catch(e){rej(e);return}var r=fn(t.objectStore("n")),out;if(r)r.onsuccess=function(){out=r.result};t.oncomplete=function(){res(out)};t.onerror=function(){rej(t.error)};t.onabort=function(){rej(t.error||new Error("abort"))}})}
function open(){if(!ready)ready=Promise.race([idbOpen(),new Promise(function(r,j){setTimeout(function(){j(new Error("timeout"))},8000)})]).then(function(d){DB=d}).catch(function(){DB=null});return ready}
function fmt(t){var d=new Date(t);function z(n){return String(n).padStart(2,"0")}return d.getFullYear()+"/"+z(d.getMonth()+1)+"/"+z(d.getDate())+" "+z(d.getHours())+":"+z(d.getMinutes())}
function rid(){return Math.random().toString(36).slice(2,10)+Date.now().toString(36)}
function lsGet(k){try{var v=localStorage.getItem(k);return v?JSON.parse(v):""}catch(e){try{return localStorage.getItem(k)||""}catch(_){return""}}}
function dev(){var d=lsGet("aphar_dev");if(!/^[a-z0-9]{4,12}$/.test(d||"")){d=Math.random().toString(36).slice(2,6).padEnd(4,"0");try{localStorage.setItem("aphar_dev",JSON.stringify(d))}catch(e){}}return d}
function stu(){var s=String(lsGet("aphar_stu")||"").trim();return s||("未命名-"+dev())}
function readAs(b,how){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(r.result)};r.onerror=function(){rej(r.error)};r[how](b)})}
/* 壓縮：長邊最多 1280px，品質逐步降低直到 300 KB 以內 */
function shrink(f){return new Promise(function(res,rej){var u=URL.createObjectURL(f),im=new Image();
  im.onload=function(){try{var w=im.naturalWidth,h=im.naturalHeight,side=IMG_SIDE,c=document.createElement("canvas"),g=c.getContext("2d");
    function draw(sd){var s=Math.min(1,sd/Math.max(w,h));c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height)}
    draw(side);var q=.8;
    (function step(){c.toBlob(function(b){if(!b){URL.revokeObjectURL(u);rej(new Error("encode"));return}
      if(b.size<=IMG_TARGET||(q<=.42&&side<=720)){URL.revokeObjectURL(u);res(b);return}
      if(q>.45)q-=.12;else{side=Math.round(side*.8);draw(side)}step()},"image/jpeg",q)})()}catch(e){URL.revokeObjectURL(u);rej(e)}};
  im.onerror=function(){URL.revokeObjectURL(u);rej(new Error("decode"))};im.src=u})}
/* 同步到老師端：文字每次送；圖片只送還沒送過的 */
var sendTm={};
function sync(rec,page){if(!NOTES_URL)return;clearTimeout(sendTm[rec.k]);sendTm[rec.k]=setTimeout(function(){
  var fresh=(rec.files||[]).filter(function(f){return !f.up});
  Promise.all(fresh.map(function(f){return readAs(f.blob,"readAsDataURL").then(function(d){return{id:f.id,data:d}})})).then(function(imgs){
    var body=JSON.stringify({v:1,stu:stu(),dev:dev(),k:rec.k,label:rec.label||"",page:page||"",text:rec.text||"",imgs:imgs,t:new Date().toISOString()});
    return fetch(NOTES_URL,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain;charset=utf-8"},body:body}).then(function(){
      fresh.forEach(function(f){f.up=true});return tx("readwrite",function(s){return s.put(rec)})})}).catch(function(){})},2500)}
/* 跨裝置同步：筆記文字另存一份在 localStorage(aphar_notes_sync)，由 sync.js 帶到其他裝置；圖片只留在原本的裝置 */
var MK="aphar_notes_sync";
function mirGet(){try{return JSON.parse(localStorage.getItem(MK)||"{}")||{}}catch(e){return{}}}
function mirSet(k,rec,delId){try{var M=mirGet(),m=M[k]||{l:"",it:[],del:[]};m.l=rec.label||m.l;
  m.it=(rec.items||[]).map(function(i){return{id:i.id,t:i.t,x:String(i.text||"").slice(0,NOTE_MAX)}});
  if(delId&&m.del.indexOf(delId)<0)m.del.push(delId);m.del=m.del.slice(-200);
  if(!m.it.length&&!m.del.length)delete M[k];else M[k]=m;localStorage.setItem(MK,JSON.stringify(M))}catch(e){}}
function day(t){var d=new Date(t);function z(n){return String(n).padStart(2,"0")}return d.getFullYear()+"/"+z(d.getMonth()+1)+"/"+z(d.getDate())}
function mount(box,opt){
  css();box.classList.add("annote");var k=opt.k;if(!k){box.remove();return}
  box.innerHTML='<h4>我的補充筆記</h4>'+(NOTES_URL?'<p class="an-hint">筆記會同步一份給老師，用來改進解析；只會送出暱稱</p>':'')+
    '<div class="an-list"></div>'+
    '<textarea rows="3" maxlength="'+NOTE_MAX+'" placeholder="寫下自己的整理、口訣或錯的原因" aria-label="新增筆記"></textarea><div class="an-imgs an-pend"></div>'+
    '<div class="an-bar"><button type="button" class="an-add">＋ 附圖片</button><input type="file" accept="image/*" multiple tabindex="-1" aria-hidden="true"><button type="button" class="an-save">新增筆記</button><span class="an-st" aria-live="polite"></span></div>';
  var ta=box.querySelector("textarea"),st=box.querySelector(".an-st"),list=box.querySelector(".an-list"),pend=box.querySelector(".an-pend"),fi=box.querySelector("input"),add=box.querySelector(".an-add"),sv=box.querySelector(".an-save");
  function say(t){st.textContent=t}
  ta.disabled=add.disabled=sv.disabled=true;say("讀取中…");
  open().then(function(){
    if(!DB){say("這個瀏覽器存不了筆記(可能是無痕模式)，換一般視窗再試");return null}
    return tx("readonly",function(s){return s.get(k)})}).then(function(rec){
    if(!DB)return;rec=rec||{k:k,label:opt.label||"",text:"",files:[],t:0};
    var joined=function(){return (rec.items||[]).map(function(i){return day(i.t)+"\n"+i.text}).join("\n\n")};
    if(rec.items&&joined()!==(rec.text||""))rec.items=null; /* 在查詢頁改過，改用查詢頁的版本 */
    if(!rec.items){rec.items=(rec.text||"").trim()||(rec.files||[]).length?[{id:rid(),t:rec.t||Date.now(),text:rec.text||"",files:rec.files||[]}]:[]}
    ta.disabled=add.disabled=sv.disabled=false;say("");
    var urls=[],draft=[],busy=false;
    /* 合併其他裝置同步過來的筆記文字 */
    var mm=mirGet()[k],merged=false;
    if(mm){var dl={};(mm.del||[]).forEach(function(id){dl[id]=1});
      var have={};rec.items=rec.items.filter(function(i){if(dl[i.id]){merged=true;return false}have[i.id]=1;return true});
      (mm.it||[]).forEach(function(e){if(!have[e.id]&&!dl[e.id]){rec.items.push({id:e.id,t:e.t||Date.now(),text:e.x||"",files:[]});merged=true}})}
    function save(delId){rec.label=opt.label||rec.label;mirSet(k,rec,delId);
      rec.text=rec.items.map(function(i){return day(i.t)+"\n"+i.text}).join("\n\n");
      rec.files=[].concat.apply([],rec.items.map(function(i){return i.files||[]}));
      if(!rec.items.length)return tx("readwrite",function(s){return s.delete(k)});
      rec.t=Date.now();return tx("readwrite",function(s){return s.put(rec)}).then(function(){sync(rec,opt.page)})}
    function pic(f,onDel){var u=URL.createObjectURL(f.blob);urls.push(u);var el=document.createElement("div");el.className="an-img";
      var a=document.createElement("a");a.href=u;a.target="_blank";a.rel="noopener";var im=document.createElement("img");im.src=u;im.alt=f.name;a.appendChild(im);el.appendChild(a);
      if(onDel){var d=document.createElement("button");d.type="button";d.className="an-del";d.textContent="移除";d.onclick=onDel;el.appendChild(d)}return el}
    function draw(){urls.forEach(function(u){URL.revokeObjectURL(u)});urls=[];list.textContent="";
      rec.items.slice().sort(function(x,y){return x.t-y.t}).forEach(function(it){
        var c=document.createElement("div");c.className="an-item";
        var h=document.createElement("div");h.className="an-meta";var dt=document.createElement("span");dt.textContent=day(it.t);
        var del=document.createElement("button");del.type="button";del.className="an-x";del.textContent="刪除";
        del.onclick=function(){if(del.dataset.sure){rec.items=rec.items.filter(function(x){return x!==it});save(it.id).then(draw,function(){say("刪除失敗，請再試一次")})}else{del.dataset.sure=1;del.textContent="確定刪除？";setTimeout(function(){if(del.isConnected){delete del.dataset.sure;del.textContent="刪除"}},3000)}};
        h.appendChild(dt);h.appendChild(del);c.appendChild(h);
        if(it.text){var p=document.createElement("p");p.className="an-txt";p.textContent=it.text;c.appendChild(p)}
        if((it.files||[]).length){var g=document.createElement("div");g.className="an-imgs";it.files.forEach(function(f){g.appendChild(pic(f))});c.appendChild(g)}
        list.appendChild(c)});
      pend.textContent="";draft.forEach(function(f){pend.appendChild(pic(f,function(){draft=draft.filter(function(x){return x!==f});draw()}))})}
    add.onclick=function(){fi.click()};
    fi.onchange=function(){var fs=[].slice.call(fi.files);fi.value="";if(!fs.length)return;add.disabled=true;say("處理中…");var bad=0;
      fs.reduce(function(p,f){return p.then(function(){if(draft.length>=IMGS_MAX){bad++;return}if(!/^image\//i.test(f.type)&&!/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name||"")){bad++;return}
        return shrink(f).then(function(b){draft.push({id:rid(),name:String(f.name||"圖片").replace(/\.[^.]+$/,"")+".jpg",type:"image/jpeg",size:b.size,blob:b})}).catch(function(){bad++})})},Promise.resolve())
      .then(function(){add.disabled=false;draw();say(bad?"有 "+bad+" 個沒加進去(只收圖片，每則最多 "+IMGS_MAX+" 張)":"")})};
    sv.onclick=function(){if(busy)return;var t=ta.value.trim().slice(0,NOTE_MAX);if(!t&&!draft.length){say("先寫點內容或附一張圖片");return}
      busy=true;sv.disabled=true;say("儲存中…");rec.items.push({id:rid(),t:Date.now(),text:t,files:draft});
      save().then(function(){ta.value="";draft=[];draw();say("已新增")},function(e){rec.items.pop();say(e&&/quota/i.test(e.name+e.message)?"這台裝置空間不夠，存不進去":"儲存失敗，請再試一次")}).then(function(){busy=false;sv.disabled=false})};
    if(merged)save().then(draw,draw);else{mirSet(k,rec);draw()}})}
window.ApharNotes={mount:mount};
})();
