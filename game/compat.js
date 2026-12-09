/* 舊手機相容：iOS 17.4 以前、Chrome 122 以前不認得 CSS 的 light-dark()，
 * 這裡在這些手機上把 light-dark(淺色, 深色) 換成目前深淺色模式對應的顏色。新手機不會執行。 */
(function () {
  var force = /[?&]compat=1/.test(location.search);
  if (!force && window.CSS && CSS.supports && CSS.supports("color", "light-dark(#000,#fff)")) return;
  function dark() {
    var t = document.documentElement.dataset.theme;
    if (t === "dark") return true; if (t === "light") return false;
    var cs = getComputedStyle(document.documentElement).colorScheme || "";
    if (/^\s*dark\s*$/.test(cs)) return true; if (/^\s*light\s*$/.test(cs)) return false;
    return !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  }
  function conv(s, d) { // 處理巢狀括號，取 light-dark( a , b ) 其中一邊
    var out = "", i = 0, k;
    while ((k = s.indexOf("light-dark(", i)) >= 0) {
      out += s.slice(i, k); var j = k + 11, lv = 1, cut = -1;
      for (; j < s.length && lv; j++) { var c = s[j]; if (c === "(") lv++; else if (c === ")") lv--; else if (c === "," && lv === 1 && cut < 0) cut = j; }
      var a = s.slice(k + 11, cut), b = s.slice(cut + 1, j - 1);
      out += conv((d ? b : a).trim(), d); i = j;
    }
    return out + s.slice(i);
  }
  var ORIG = [], styleFix = function () {
    var d = dark();
    document.querySelectorAll("style").forEach(function (st) {
      if (st.id === "asy-css") return;
      if (!st.__ld) { if (st.textContent.indexOf("light-dark(") < 0) return; st.__ld = st.textContent; ORIG.push(st); }
      st.textContent = conv(st.__ld, d);
    });
    document.querySelectorAll("[style*='light-dark(']").forEach(function (el) { el.__ldi = el.getAttribute("style"); });
    document.querySelectorAll("*").forEach(function (el) { if (el.__ldi) el.setAttribute("style", conv(el.__ldi, d)); });
    VARS.forEach(function (v) { v.s.setProperty(v.n, conv(v.v, d)); });
  };
  // 程式裡用 setProperty 動態設定的顏色(例如練功房切換科目顏色)
  var VARS = [], sp = CSSStyleDeclaration.prototype.setProperty;
  CSSStyleDeclaration.prototype.setProperty = function (n, v, p) {
    if (typeof v === "string" && v.indexOf("light-dark(") >= 0) {
      var found = VARS.filter(function (x) { return x.s === this && x.n === n; }, this)[0];
      if (found) found.v = v; else VARS.push({ s: this, n: n, v: v });
      return sp.call(this, n, conv(v, dark()), p);
    }
    return sp.call(this, n, v, p);
  };
  window.__ldFix = styleFix;
  styleFix();
  document.addEventListener("DOMContentLoaded", styleFix);
  if (window.matchMedia) { var mq = matchMedia("(prefers-color-scheme: dark)"); (mq.addEventListener ? mq.addEventListener("change", styleFix) : mq.addListener(styleFix)); }
  new MutationObserver(styleFix).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();
