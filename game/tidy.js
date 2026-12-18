/* A'phar 學習站：中文斷行整理(各頁共用)
   1. 文字照順序一路排滿，每行盡量排到底，不提早換行
   2. 逗號、句號等標點不放在行首(跟著上一行尾端)
   3. 段落最後一行不會只剩一兩個字(把最後幾個字一起帶到下一行)
   4. 很短的上色重點詞(4個字以內)不拆開
   依實際螢幕寬度量，轉向或縮放視窗會重排 */
(function(){
function lines(el){const rg=document.createRange();rg.selectNodeContents(el);const rs=[...rg.getClientRects()].filter(r=>r.width>0.5);
  const L=[];rs.forEach(r=>{let l=L.find(x=>Math.abs(x.b-r.bottom)<10);if(!l){l={b:r.bottom,l:r.left,r:r.right};L.push(l)}l.l=Math.min(l.l,r.left);l.r=Math.max(l.r,r.right)});return L.sort((a,b)=>a.b-b.b)}
function lastLineW(el){const L=lines(el);if(L.length<2)return Infinity;const x=L[L.length-1];return x.r-x.l}
function words(el){el.style.lineBreak="strict";el.style.wordBreak="normal";el.style.overflowWrap="anywhere";return el}
function widow(el){const em=parseFloat(getComputedStyle(el).fontSize)||16;if(lastLineW(el)>=em*2.2)return;
  let tn=null;const it=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;while((n=it.nextNode()))if(n.nodeValue.trim())tn=n;
  if(!tn||tn.parentNode.closest("sub,sup,svg"))return;
  const want=3;const nodes=[];let len=0,cur=tn;
  while(cur&&len<want){if(cur.nodeType===3){const t=cur.nodeValue;const need=want-len;
      if(t.length>need){const a=document.createTextNode(t.slice(0,t.length-need)),b=document.createTextNode(t.slice(-need));cur.replaceWith(a,b);nodes.unshift(b);len+=need;break}
      nodes.unshift(cur);len+=t.length}else{nodes.unshift(cur);len+=(cur.textContent||"").length}
    cur=nodes[0].previousSibling}
  if(!nodes.length)return;const sp=document.createElement("span");sp.className="wd";sp.style.whiteSpace="nowrap";nodes[0].before(sp);nodes.forEach(x=>sp.appendChild(x))}
window.ApharWords=words;
/* sel：要整理的段落；keep：上色或粗體的重點詞 */
window.ApharTidy=function(root,sel,keep){if(!root)return;
  root.querySelectorAll("span.wd").forEach(w=>w.replaceWith(...w.childNodes));root.normalize();
  if(keep)root.querySelectorAll(keep).forEach(b=>{b.style.whiteSpace=b.textContent.trim().length<=4?"nowrap":"normal"});
  root.querySelectorAll(sel).forEach(el=>{words(el);widow(el)})};
})();
