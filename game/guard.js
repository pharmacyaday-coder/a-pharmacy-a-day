/* A'phar 學習站防護：題庫解密、進度班通行碼、防複製、浮水印、隱形標記
   通行碼不放在網站裡；學生點進度班 LINE 社群的專屬連結(…/home/#k=通行碼)後記在這台裝置。 */
(function () {
  "use strict";
  var me = document.currentScript;
  var LOCK = !!(me && me.getAttribute("data-lock"));
  var MARK = !(me && me.getAttribute("data-nowm"));
  var PK = "aphar_pass";
  var ls = {
    get: function (k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : ""; } catch (e) { return ""; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  /* 1. 專屬連結：#k=通行碼 → 記住後從網址列拿掉 */
  try {
    var m = /(^#|&)k=([A-Za-z0-9]{6,40})/.exec(location.hash);
    if (m) {
      ls.set(PK, m[2]);
      var rest = location.hash.slice(1).split("&").filter(function (p) { return p.indexOf("k=") !== 0; }).join("&");
      history.replaceState(history.state, "", location.pathname + location.search + (rest ? "#" + rest : ""));
    }
  } catch (e) {}

  var BOT = (function () {
    try { return navigator.webdriver === true || /HeadlessChrome|PhantomJS|Puppeteer|Playwright|bot|crawl|spider|GPT|Claude|Anthropic|Perplexity|Bytespider|CCBot/i.test(navigator.userAgent); } catch (e) { return false; }
  })();
  var PASS = BOT ? "" : String(ls.get(PK) || "");

  function dev() {
    var d = String(ls.get("aphar_dev") || "");
    return (d.slice(-4) || "0000").toUpperCase();
  }

  /* 2. 解密 */
  var keyP = null;
  function b64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function key() {
    if (!keyP) {
      var te = new TextEncoder();
      keyP = crypto.subtle.importKey("raw", te.encode(PASS), "PBKDF2", false, ["deriveKey"]).then(function (k) {
        return crypto.subtle.deriveKey({ name: "PBKDF2", salt: te.encode("aphar-study-v1"), iterations: 150000, hash: "SHA-256" }, k, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
      });
    }
    return keyP;
  }
  function decryptBytes(w) {
    if (!PASS) return Promise.reject(new Error("locked"));
    return key().then(function (k) { return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(w.iv) }, k, b64(w.d)); })
      .then(function (buf) { return new Uint8Array(buf); })
      .catch(function (e) { if (e && e.message === "locked") throw e; badPass(); throw e; });
  }
  function decryptText(w) { return decryptBytes(w).then(function (u) { return new TextDecoder().decode(u); }); }

  /* 隱形標記：解析文字結尾加上看不見的字元(含裝置碼)，被搬到別處時可當證據 */
  var ZW = (function () {
    var s = "AP" + dev(), o = "\u2060";
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i).toString(2); while (c.length < 8) c = "0" + c; for (var j = 0; j < 8; j++) o += c[j] === "1" ? "\u200d" : "\u200c"; }
    return o + "\u2060";
  })();
  function tag(text, url) {
    try {
      if (/expl-[^/]*\.json/.test(url)) {
        var o = JSON.parse(text);
        if (o && o.q) Object.keys(o.q).forEach(function (n) { var a = o.q[n]; if (Array.isArray(a) && a.length && typeof a[a.length - 1] === "string") a[a.length - 1] += ZW; });
        return JSON.stringify(o);
      }
      if (/practice\/data\/[^/]*\.json|bank_all\.json/.test(url)) {
        var arr = JSON.parse(text);
        if (Array.isArray(arr)) arr.forEach(function (q) { if (q && Array.isArray(q.e) && q.e.length && typeof q.e[q.e.length - 1] === "string") q.e[q.e.length - 1] += ZW; });
        return JSON.stringify(arr);
      }
    } catch (e) {}
    return text;
  }

  /* 讀題庫時自動解密(各頁原本的 fetch 不用改) */
  var F = window.fetch && window.fetch.bind(window);
  if (F) window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    var abs; try { abs = new URL(url, location.href); } catch (e) { return F(input, init); }
    if (abs.origin !== location.origin || !/\.json$/.test(abs.pathname)) return F(input, init);
    return F(input, init).then(function (r) {
      if (!r.ok) return r;
      return r.clone().text().then(function (t) {
        if (t.slice(0, 8) !== '{"_ae":1') return r;
        var w = JSON.parse(t);
        return decryptText(w).then(function (p) {
          return new Response(tag(p, abs.pathname), { status: 200, headers: { "Content-Type": "application/json" } });
        }, function (e) { showLock(); throw e; });
      });
    });
  };

  /* 頁面內嵌的加密內容(考場複習手冊) */
  window.APGuard = {
    page: function () {
      var src = document.getElementById("apenc"), box = document.getElementById("apsec");
      if (!src || !box) return Promise.resolve();
      return decryptText(JSON.parse(src.textContent)).then(function (h) { box.outerHTML = h; src.remove(); }, function (e) { showLock(); throw e; });
    },
    download: function (url, name) {
      return F(url).then(function (r) { return r.json(); }).then(decryptBytes).then(function (u) {
        var a = document.createElement("a"), b = new Blob([u], { type: "application/pdf" });
        a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      }, function () { showLock(); });
    },
    unlocked: function () { return !!PASS; }
  };

  /* 3. 沒有通行碼：顯示提示 */
  var lockShown = false;
  function badPass() { if (PASS) { ls.set(PK, ""); PASS = ""; } }
  function showLock() {
    if (lockShown) return; lockShown = true;
    var go = function () {
      var d = document.createElement("div");
      d.id = "ap-lock";
      d.innerHTML = '<div><b>A\u2019phar 學習站</b><p>學習站只開放給 A\u2019phar 進度班同學</p><p>請從進度班 LINE 社群公告的學習站連結開啟</p><p class="s">點過一次連結，這台裝置之後就能直接使用</p></div>';
      document.body.appendChild(d);
    };
    document.body ? go() : document.addEventListener("DOMContentLoaded", go);
  }
  if (LOCK && !PASS) showLock();

  /* 4. 防複製 */
  var css = document.createElement("style");
  css.textContent =
    "html body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}" +
    "input,textarea,select,[contenteditable],[contenteditable] *{-webkit-user-select:text!important;user-select:text!important;-webkit-touch-callout:default!important}" +
    "img,svg,canvas{-webkit-user-drag:none;user-drag:none}" +
    "html.ap-blur body>*:not(#ap-lock){filter:blur(18px)!important;transition:none!important}" +
    "#ap-lock{position:fixed;inset:0;z-index:2147483647;background:#f6efe8;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;font:17px/1.7 system-ui,sans-serif;color:#4a3b33}" +
    "#ap-lock b{display:block;font-size:24px;margin-bottom:10px;color:#b06d4c}#ap-lock p{margin:4px 0}#ap-lock .s{font-size:14px;color:#8a7a70;margin-top:12px}" +
    "#ap-wm{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483646}" +
    "@media print{html body *{display:none!important}html body::after{content:'A\u2019phar 學習站內容不提供列印';display:block;padding:40px;font-size:20px}}";
  (document.head || document.documentElement).appendChild(css);

  function editable(t) { return t && t.closest && t.closest("input,textarea,select,[contenteditable]"); }
  ["contextmenu", "dragstart", "selectstart", "copy", "cut"].forEach(function (ev) {
    document.addEventListener(ev, function (e) { if (!editable(e.target)) e.preventDefault(); }, true);
  });
  var html = document.documentElement, blurT = 0;
  function blurFor(ms) { html.classList.add("ap-blur"); clearTimeout(blurT); if (ms) blurT = setTimeout(function () { html.classList.remove("ap-blur"); }, ms); }
  function unblur() { clearTimeout(blurT); html.classList.remove("ap-blur"); }
  document.addEventListener("keydown", function (e) {
    var k = (e.key || "").toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (e.key === "F12" || (mod && e.shiftKey && /^[ijc]$/.test(k)) || (mod && /^[supa]$/.test(k) && !editable(e.target)) || (mod && /^[cx]$/.test(k) && !editable(e.target))) { e.preventDefault(); e.stopPropagation(); }
    if (e.metaKey && e.shiftKey) blurFor(4000);              /* Mac 截圖快捷鍵 */
    if (e.key === "Meta" || e.key === "OS") blurFor(1500);  /* Windows 鍵(Win+Shift+S) */
    if (k === "printscreen") blurFor(2500);
  }, true);
  document.addEventListener("keyup", function (e) {
    if ((e.key || "").toLowerCase() === "printscreen") { try { navigator.clipboard.writeText("A\u2019phar 學習站內容不提供截圖"); } catch (x) {} blurFor(2500); }
  }, true);
  window.addEventListener("blur", function () {
    setTimeout(function () { var a = document.activeElement; if (a && a.tagName === "IFRAME") return; blurFor(0); }, 0);
  });
  window.addEventListener("focus", unblur);
  document.addEventListener("visibilitychange", function () { if (document.hidden) blurFor(0); else unblur(); });
  document.addEventListener("pointerdown", unblur, true);

  /* 5. 浮水印：很淡、間距大，圖片和結構式上面不畫 */
  if (MARK) {
    var cv, ctx, tile, raf = 0;
    function mkTile(r) {
      var t = document.createElement("canvas"); t.width = 520 * r; t.height = 360 * r;
      var x = t.getContext("2d"); x.scale(r, r); x.translate(260, 180); x.rotate(-0.42);
      x.font = "14px sans-serif"; x.textAlign = "center"; x.fillStyle = "rgba(120,100,90,0.06)";
      x.fillText("A\u2019 phar藥師國考小教室 · " + dev(), 0, 0); return t;
    }
    function draw() {
      raf = 0; if (!cv) return;
      var r = Math.min(window.devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
      if (cv.width !== w * r || cv.height !== h * r) { cv.width = w * r; cv.height = h * r; tile = mkTile(r); }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = ctx.createPattern(tile, "repeat"); ctx.fillRect(0, 0, cv.width, cv.height);
      var els = document.querySelectorAll("img,svg,canvas:not(#ap-wm),video,iframe");
      for (var i = 0; i < els.length; i++) {
        var b = els[i].getBoundingClientRect();
        if (b.width < 24 || b.height < 24 || b.bottom < 0 || b.top > h) continue;
        ctx.clearRect((b.left - 4) * r, (b.top - 4) * r, (b.width + 8) * r, (b.height + 8) * r);
      }
    }
    function sched() { if (!raf) raf = requestAnimationFrame(draw); }
    function start() {
      cv = document.createElement("canvas"); cv.id = "ap-wm"; cv.setAttribute("aria-hidden", "true");
      document.body.appendChild(cv); ctx = cv.getContext("2d"); sched();
      addEventListener("scroll", sched, true); addEventListener("resize", sched);
      new MutationObserver(function (l) { for (var i = 0; i < l.length; i++) if (l[i].target !== cv) { sched(); return; } }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden", "open"] });
      setInterval(sched, 1500);
    }
    document.body ? start() : document.addEventListener("DOMContentLoaded", start);
  }
})();
