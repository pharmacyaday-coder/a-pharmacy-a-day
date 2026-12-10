/* 點圖放大：題目、選項裡的圖右上角加「放大」按鈕；題幹圖直接點圖也可以放大 */
(function(){
  var SEL='img.fig,img.oimg,.qimgs img,img[alt="題目附圖"]';
  var css=document.createElement('style');
  css.textContent='.zw{position:relative;display:inline-block;max-width:100%;vertical-align:top}.zw.blk{display:block}'+
  '.zb{position:absolute;top:2px;right:2px;width:26px;height:26px;border-radius:50%;background:rgba(0,0,0,.38);color:#fff;display:flex;align-items:center;justify-content:center;cursor:zoom-in;z-index:2;-webkit-tap-highlight-color:transparent}'+
  '.zb svg{width:15px;height:15px}'+
  '.zbox{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.88);overflow:auto;-webkit-overflow-scrolling:touch;display:flex;align-items:center;justify-content:center;padding:56px 10px 40px}'+
  '.zbox img{display:block;margin:auto;background:#fff;border-radius:8px;padding:6px;max-width:100%;max-height:calc(100vh - 110px);width:auto;height:auto;object-fit:contain;cursor:zoom-in}'+
  '.zbox.big{display:block}.zbox.big img{max-width:none;max-height:none;cursor:zoom-out}'+
  '.zx{position:fixed;top:10px;right:10px;width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.92);color:#222;font-size:22px;line-height:40px;text-align:center;cursor:pointer;z-index:100000}'+
  '.zh{position:fixed;left:0;right:0;bottom:12px;text-align:center;color:#ddd;font-size:13px;pointer-events:none;z-index:100000}';
  document.head.appendChild(css);
  var ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6"/></svg>';
  function wrap(img){
    if(img.dataset.zw||img.closest('.zbox'))return;
    img.dataset.zw=1;
    var w=document.createElement('span');w.className='zw';
    if(getComputedStyle(img).display==='block')w.className='zw blk';
    img.parentNode.insertBefore(w,img);w.appendChild(img);
    var b=document.createElement('span');b.className='zb';b.setAttribute('role','button');b.setAttribute('aria-label','放大圖片');b.innerHTML=ICON;
    w.appendChild(b);
  }
  function scan(){var l=document.querySelectorAll(SEL);for(var i=0;i<l.length;i++)wrap(l[i])}
  var box=null;
  function close(){if(box){box.remove();box=null;document.documentElement.style.overflow=''}}
  function open(src,alt){
    close();
    box=document.createElement('div');box.className='zbox';
    box.innerHTML='<button class="zx" aria-label="關閉">✕</button><img alt=""><div class="zh">點圖片可再放大／縮小，點空白處關閉</div>';
    var im=box.querySelector('img');im.src=src;im.alt=alt||'放大的圖片';
    im.addEventListener('click',function(e){
      e.stopPropagation();
      if(box.classList.toggle('big')){
        var vw=window.innerWidth;im.style.width=Math.max(vw*1.8,Math.min(im.naturalWidth,vw*3))+'px';
      }else im.style.width='';
    });
    box.addEventListener('click',function(e){if(e.target===box||e.target.classList.contains('zx'))close()});
    document.body.appendChild(box);document.documentElement.style.overflow='hidden';
  }
  // 用捕獲階段攔截，按放大鈕時不會同時選到選項
  window.addEventListener('click',function(e){
    var t=e.target;if(!t||!t.closest)return;
    var b=t.closest('.zb');
    if(b){e.preventDefault();e.stopImmediatePropagation();var img=b.parentNode.querySelector('img');if(img)open(img.currentSrc||img.src,img.alt);return}
    if(t.tagName==='IMG'&&t.dataset.zw&&!t.closest('button,.opt,[data-k],a,label')){e.preventDefault();e.stopImmediatePropagation();open(t.currentSrc||t.src,t.alt)}
  },true);
  document.addEventListener('keydown',function(e){if(e.key==='Escape')close()});
  new MutationObserver(function(){scan()}).observe(document.documentElement,{childList:true,subtree:true});
  if(document.readyState!=='loading')scan();else document.addEventListener('DOMContentLoaded',scan);
})();
