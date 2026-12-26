/* A'phar 學習站：左右滑動換上一個／下一個(各頁共用)
   往左滑＝下一個，往右滑＝上一個。手指拖動時畫面跟著移動，放開後滑出、新內容從另一邊滑進來，
   手機會輕震一下；不能再往那邊時會輕輕彈回。在輸入框、可左右捲動的表格、影片上滑動不會觸發。 */
(function(){
const reduce=()=>{try{return matchMedia("(prefers-reduced-motion: reduce)").matches}catch(e){return false}};
function skip(t,root){for(let n=t;n&&n!==root;n=n.parentElement){if(n.matches&&n.matches("input,textarea,select,iframe,video,.vbox,.an-imgs,[data-noswipe]"))return true;
  if(n.scrollWidth>n.clientWidth+4){const ox=getComputedStyle(n).overflowX;if(ox==="auto"||ox==="scroll")return true}}return false}
window.ApharSwipe=function(el,o){if(!el||el.__sw)return;el.__sw=1;let x0,y0,t0,dx=0,on=false,lock=null;
  const tgt=()=>(o.target&&o.target())||el;
  el.addEventListener("touchstart",e=>{if(e.touches.length!==1||skip(e.target,el)){x0=null;return}x0=e.touches[0].clientX;y0=e.touches[0].clientY;t0=Date.now();dx=0;lock=null;on=false},{passive:true});
  el.addEventListener("touchmove",e=>{if(x0==null)return;const mx=e.touches[0].clientX-x0,my=e.touches[0].clientY-y0;
    if(lock==null&&(Math.abs(mx)>10||Math.abs(my)>10))lock=Math.abs(mx)>Math.abs(my)*1.3?"x":"y";
    if(lock!=="x")return;dx=mx;const dir=dx<0?"left":"right",ok=o.can?o.can(dir):true;const d=ok?dx*.9:dx*.25;
    if(!reduce()){const t=tgt();t.style.transition="none";t.style.transform=`translateX(${d}px)`;t.style.opacity=String(1-Math.min(.35,Math.abs(d)/900))}on=true},{passive:true});
  el.addEventListener("touchend",()=>{if(x0==null)return;x0=null;const t=tgt();if(!on){return}
    const dir=dx<0?"left":"right",ok=o.can?o.can(dir):true,fast=Date.now()-t0<350&&Math.abs(dx)>40;
    if(ok&&(Math.abs(dx)>70||fast)){try{navigator.vibrate&&navigator.vibrate(8)}catch(e){}
      if(reduce()){t.style.transform="";t.style.opacity="";o[dir]&&o[dir]();return}
      t.style.transition="transform .16s ease-in,opacity .16s ease-in";t.style.transform=`translateX(${dir==="left"?-70:70}px)`;t.style.opacity="0";
      setTimeout(()=>{o[dir]&&o[dir]();const n=tgt();n.style.transition="none";n.style.transform=`translateX(${dir==="left"?50:-50}px)`;n.style.opacity="0";
        requestAnimationFrame(()=>requestAnimationFrame(()=>{n.style.transition="transform .22s cubic-bezier(.2,.8,.2,1),opacity .22s ease-out";n.style.transform="";n.style.opacity=""}))},150)}
    else{t.style.transition="transform .25s cubic-bezier(.2,1.4,.4,1),opacity .2s";t.style.transform="";t.style.opacity=""}},{passive:true});
};
/* 第一次使用時提示一次 */
window.ApharSwipeHint=function(key,text){try{if(localStorage.getItem("aphar_swipehint_"+key))return;localStorage.setItem("aphar_swipehint_"+key,"1")}catch(e){return}
  if(!matchMedia("(pointer: coarse)").matches)return;const d=document.createElement("div");d.textContent=text;
  d.style.cssText="position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:rgba(20,20,22,.85);color:#fff;padding:10px 16px;border-radius:999px;font-size:14px;z-index:50;white-space:nowrap;transition:opacity .4s";
  document.body.appendChild(d);setTimeout(()=>{d.style.opacity="0";setTimeout(()=>d.remove(),450)},2600)};
})();
