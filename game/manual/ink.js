/* 考場複習手冊手寫功能(三本共用)
   - 右下角「手寫」打開工具列：筆、螢光筆、橡皮擦、顏色、粗細、復原、重做、清除本頁、完成
   - 沒有觸控筆：一指寫字，兩指捲動或縮放
   - 偵測到觸控筆：改成筆寫字、手指捲動翻頁(避免手掌誤觸)，可用「手指也能寫」切換
   - 筆記存在這台裝置的瀏覽器(IndexedDB)，不上傳
   - 座標以頁寬1000為單位；手機版與電腦平板版排版不同，分開存
   - 頁面以順序編號；日後手冊若插入新頁，請在該頁加 data-ink="自訂編號"，舊筆記才不會移位 */
(function () {
  "use strict";
  var BOOK = (location.pathname.match(/manual\/([a-z]+)/) || [])[1] || "x";
  var NAME = { sy: "生藥", yj: "藥劑", bp: "生物藥劑", yl: "藥理藥化", zy: "中藥" }[BOOK] || BOOK;
  var NS = "http://www.w3.org/2000/svg", TOPIC = "手寫筆記｜" + NAME;
  var INK = ["#1f2937", "#d62828", "#1d5fd1", "#1b7f3b"], HL = ["#ffd400", "#ff8fb8", "#6fdc6f", "#62c4ff"];
  var W = { pen: [2, 3.4, 6], hl: [14, 22, 34] };
  var pages = [], on = false, penSeen = false, fingerDraw = true, undo = [], redo = [], sid = null, t0 = 0, lay = "";
  var set = { tool: "pen", pen: { c: 1, w: 1 }, hl: { c: 0, w: 1 } };
  try { var o = JSON.parse(localStorage.getItem("aphar_ink_set") || "null"); if (o && o.pen && o.hl) { set = o; penSeen = !!o.penSeen; fingerDraw = o.fd !== false; } } catch (e) {}
  function keep() { set.penSeen = penSeen; set.fd = fingerDraw; try { localStorage.setItem("aphar_ink_set", JSON.stringify(set)); } catch (e) {} }

  /* ---------- 儲存 ---------- */
  var dbP = new Promise(function (ok) {
    try {
      var r = indexedDB.open("aphar_ink", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("p"); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = r.onblocked = function () { ok(null); };
    } catch (e) { ok(null); }
  });
  function K(p, l) { return BOOK + "|" + (l || lay) + "|" + p.id; }
  function load(k) {
    return dbP.then(function (db) {
      if (!db) { try { return JSON.parse(localStorage.getItem("aphar_ink_" + k) || "[]"); } catch (e) { return []; } }
      return new Promise(function (ok) { var q = db.transaction("p").objectStore("p").get(k); q.onsuccess = function () { ok(q.result || []); }; q.onerror = function () { ok([]); }; });
    });
  }
  function save(p) {
    var k = K(p), a = p.st.map(function (s) { return { t: s.t, c: s.c, w: s.w, p: s.p }; });
    return dbP.then(function (db) {
      return new Promise(function (ok, no) {
        if (!db) { try { localStorage.setItem("aphar_ink_" + k, JSON.stringify(a)); ok(); } catch (e) { no(e); } return; }
        var tx = db.transaction("p", "readwrite"), s = tx.objectStore("p");
        a.length ? s.put(a, k) : s.delete(k); tx.oncomplete = ok; tx.onerror = tx.onabort = no;
      });
    }).catch(function () { toast("這台裝置的空間不足，剛剛的筆記沒有存到"); });
  }

  /* ---------- 每頁一層透明畫布 ---------- */
  function mk(n, a, par) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (par) par.appendChild(e); return e; }
  function path(p) {
    var n = p.length; if (n < 4) return "M" + p[0] + " " + p[1] + "l0.01 0";
    var d = "M" + p[0] + " " + p[1], i;
    for (i = 2; i < n - 2; i += 2) d += "Q" + p[i] + " " + p[i + 1] + " " + ((p[i] + p[i + 2]) / 2).toFixed(1) + " " + ((p[i + 1] + p[i + 3]) / 2).toFixed(1);
    return d + "L" + p[n - 2] + " " + p[n - 1];
  }
  function draw(pg, s) {
    s.el = mk("path", { d: path(s.p), fill: "none", stroke: s.c, "stroke-width": s.w * pg.k, "stroke-linecap": "round", "stroke-linejoin": "round", "stroke-opacity": s.t === "hl" ? 0.38 : 1 });
    (s.t === "hl" ? pg.gh : pg.gp).appendChild(s.el);
  }
  function fit(pg) {
    var w = pg.host.offsetWidth, h = pg.host.offsetHeight; if (!w || !h) return;
    pg.svg.setAttribute("viewBox", "0 0 1000 " + (1000 * h / w).toFixed(1));
  }
  function addPage(sec, i) {
    var host = document.createElement("div"); host.className = "ap-ink"; host.setAttribute("aria-hidden", "true");
    if (getComputedStyle(sec).position === "static") sec.style.position = "relative";
    sec.appendChild(host);
    var sh = host.attachShadow({ mode: "open" });
    sh.innerHTML = "<style>svg{position:absolute;inset:0;width:100%;height:100%;display:block;overflow:hidden}</style>";
    var svg = mk("svg", { preserveAspectRatio: "none" }, sh);
    var pg = { id: sec.getAttribute("data-ink") || "p" + i, sec: sec, host: host, svg: svg, gh: mk("g", {}, svg), gp: mk("g", {}, svg), st: [], k: 1 };
    pages.push(pg); bind(pg); fit(pg);
    if (window.ResizeObserver) new ResizeObserver(function () { fit(pg); }).observe(host);
  }
  function layout() { return document.documentElement.clientWidth > 600 ? "d" : "m"; }
  function loadAll() {
    lay = layout(); undo = []; redo = []; ui();
    var mine = lay;
    Promise.all(pages.map(function (pg) {
      return load(K(pg)).then(function (a) {
        if (mine !== lay) return 0;
        pg.gh.textContent = pg.gp.textContent = ""; pg.k = lay === "m" ? 2 : 1; pg.st = a;
        a.forEach(function (s) { draw(pg, s); }); return a.length;
      });
    })).then(function (n) {
      if (mine !== lay || n.some(Boolean) || !on) return;
      Promise.all(pages.map(function (pg) { return load(K(pg, lay === "m" ? "d" : "m")); })).then(function (b) {
        if (b.some(function (x) { return x.length; })) toast("直拿和橫拿的版面不同，筆記分開存，轉回去就看得到");
      });
    });
  }

  /* ---------- 書寫 ---------- */
  var cur = null, lastPen = 0;
  function pt(pg, e) { var r = pg.host.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 10000) / 10, Math.round((e.clientY - r.top) / r.width * 10000) / 10]; }
  function near(s, x, y, rad) {
    var p = s.p, R = rad + s.w * 0.5, i, ax, ay, dx, dy, t;
    if (p.length < 4) return Math.hypot(p[0] - x, p[1] - y) < R;
    for (i = 0; i < p.length - 2; i += 2) {
      ax = p[i]; ay = p[i + 1]; dx = p[i + 2] - ax; dy = p[i + 3] - ay;
      t = dx || dy ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))) : 0;
      if (Math.hypot(ax + t * dx - x, ay + t * dy - y) < R) return true;
    }
    return false;
  }
  function erase(pg, q) {
    var f = cur.last || q, n = Math.max(1, Math.ceil(Math.hypot(q[0] - f[0], q[1] - f[1]) / 8)), i;
    for (i = 1; i <= n; i++) (function (x, y) {
      pg.st = pg.st.filter(function (s, ix) {
        if (!near(s, x, y, 9 * pg.k)) return true;
        s.el.remove(); cur.gone.push(s); return false;
      });
    })(f[0] + (q[0] - f[0]) * i / n, f[1] + (q[1] - f[1]) * i / n);
    cur.last = q;
  }
  function commit(op) { undo.push(op); if (undo.length > 200) undo.shift(); redo = []; save(op.pg); ui(); }
  function cancel() {
    if (!cur) return; var c = cur; cur = null;
    if (c.s) c.s.el.remove();
    else if (c.gone.length) { c.pg.st = c.before; c.gone.forEach(function (s) { draw(c.pg, s); }); }
  }
  function finish() {
    if (!cur) return; var c = cur; cur = null;
    if (c.s) { c.s.el.setAttribute("d", path(c.s.p)); c.pg.st.push(c.s); commit({ pg: c.pg, add: [c.s], del: [] }); }
    else if (c.gone.length) commit({ pg: c.pg, add: [], del: c.gone });
  }
  function bind(pg) {
    var h = pg.host, raf = 0;
    h.addEventListener("pointerdown", function (e) {
      if (!on) return;
      if (e.pointerType === "pen") {
        lastPen = Date.now();
        if (!penSeen) { penSeen = true; fingerDraw = false; keep(); mode(); toast("偵測到觸控筆：用筆寫字，手指捲動"); }
      }
      if (e.pointerType === "touch" && (!fingerDraw || !e.isPrimary)) { if (fingerDraw) cancel(); return; }
      if (cur || (e.pointerType === "mouse" && e.button !== 0)) return;
      e.preventDefault(); try { h.setPointerCapture(e.pointerId); } catch (x) {}
      var q = pt(pg, e), er = set.tool === "er" || (e.pointerType === "pen" && (e.buttons & 32));
      cur = { id: e.pointerId, pg: pg, gone: [], before: pg.st.slice() };
      if (er) erase(pg, q);
      else { var t = set.tool === "hl" ? "hl" : "pen", v = set[t]; cur.s = { t: t, c: (t === "hl" ? HL : INK)[v.c], w: W[t][v.w], p: q }; draw(pg, cur.s); }
    });
    h.addEventListener("pointermove", function (e) {
      if (!cur || cur.id !== e.pointerId || cur.pg !== pg) return;
      if (e.pointerType === "pen") lastPen = Date.now();
      var L = e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (!L.length) L = [e];
      L.forEach(function (v) {
        var q = pt(pg, v); if (!cur.s) return erase(pg, q);
        var p = cur.s.p, n = p.length; if (Math.hypot(q[0] - p[n - 2], q[1] - p[n - 1]) > 1.5 * pg.k) p.push(q[0], q[1]);
      });
      if (cur.s && !raf) raf = requestAnimationFrame(function () { raf = 0; if (cur && cur.s) cur.s.el.setAttribute("d", path(cur.s.p)); });
    });
    h.addEventListener("pointerup", function (e) { if (cur && cur.id === e.pointerId) finish(); });
    h.addEventListener("pointercancel", function (e) { if (cur && cur.id === e.pointerId) cancel(); });
    /* 筆在寫的時候不讓頁面捲動；寫字的手勢也不要被當成左右滑翻頁 */
    function pen(e) { return cur || Date.now() - lastPen < 400 || [].some.call(e.changedTouches || [], function (t) { return t.touchType === "stylus"; }); }
    ["touchstart", "touchmove", "touchend"].forEach(function (n) {
      h.addEventListener(n, function (e) {
        if (!on) return;
        if (!fingerDraw && pen(e)) { if (e.cancelable) e.preventDefault(); e.stopPropagation(); }
        else if (fingerDraw) e.stopPropagation();
      }, { passive: false });
    });
    h.addEventListener("contextmenu", function (e) { if (on) e.preventDefault(); });
  }
  function step(from, to, back) {
    var op = from.pop(); if (!op) return; to.push(op);
    var out = back ? op.add : op.del, inn = back ? op.del : op.add;
    op.pg.st = op.pg.st.filter(function (s) { return out.indexOf(s) < 0 || (s.el.remove(), false); });
    inn.forEach(function (s) { draw(op.pg, s); op.pg.st.push(s); });
    if (!op.pg.host.getClientRects().length || !vis(op.pg)) op.pg.sec.scrollIntoView({ block: "nearest" });
    save(op.pg); ui();
  }
  function vis(pg) { var r = pg.host.getBoundingClientRect(); return Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)); }
  function clearPage() {
    var pg = pages.slice().sort(function (a, b) { return vis(b) - vis(a); })[0];
    if (!pg || !pg.st.length) return toast("這一頁沒有筆記");
    var d = pg.st; pg.st = []; d.forEach(function (s) { s.el.remove(); });
    commit({ pg: pg, add: [], del: d }); toast("已清除這一頁，按復原可以還原");
  }

  /* ---------- 工具列 ---------- */
  var nav = document.querySelector("nav"), main = nav ? getComputedStyle(nav).backgroundColor : "#0b3550";
  var box = document.createElement("div"); box.id = "ap-inkbar"; var R = box.attachShadow({ mode: "open" });
  var I = {
    pen: '<path d="M4 20l1-5L16.5 3.5a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3L9 19z"/><path d="M14 6l4 4"/>',
    hl: '<path d="M9 13l-3 3 2 3h3l3-3"/><path d="M9 13L18 4l4 4-8 8z"/><path d="M3 22h11"/>',
    er: '<path d="M8 20l-5-5a2 2 0 0 1 0-3L12 3a2 2 0 0 1 3 0l6 6a2 2 0 0 1 0 3l-8 8z"/><path d="M8 8l8 8M8 20h13"/>',
    un: '<path d="M8 5L3 10l5 5"/><path d="M3 10h11a6 6 0 0 1 0 12h-3"/>', re: '<path d="M16 5l5 5-5 5"/><path d="M21 10H10a6 6 0 0 0 0 12h3"/>'
  };
  function ic(k) { return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[k] + "</svg>"; }
  R.innerHTML = "<style>:host{--m:" + main + "}*{box-sizing:border-box}[hidden]{display:none!important}" +
    "button{font:700 15px/1 -apple-system,BlinkMacSystemFont,'PingFang TC','Noto Sans TC','Microsoft JhengHei',sans-serif;color:#2b2f36;background:none;border:0;padding:0;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;border-radius:12px;-webkit-tap-highlight-color:transparent;white-space:nowrap}" +
    "button:focus-visible{outline:3px solid #ffb84d;outline-offset:1px}button:disabled{opacity:.3;cursor:default}" +
    ".fab{position:fixed;right:14px;bottom:calc(16px + var(--b,0px) + env(safe-area-inset-bottom,0px));z-index:40;height:48px;padding:0 18px 0 14px;gap:6px;border-radius:999px;background:var(--m);color:#fff;border:2px solid #fff;box-shadow:0 3px 12px rgba(0,0,0,.3)}" +
    ".bar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(12px + var(--b,0px) + env(safe-area-inset-bottom,0px));z-index:41;display:flex;gap:6px 12px;align-items:center;justify-content:center;background:#fff;border:1px solid #d5dae0;border-radius:20px;padding:8px 10px;box-shadow:0 6px 24px rgba(0,0,0,.26);touch-action:manipulation;user-select:none;-webkit-user-select:none}" +
    ".g{display:flex;align-items:center;justify-content:center;gap:4px}.t{width:44px;height:44px}.t[aria-pressed=true]{background:var(--m);color:#fff}" +
    ".c{width:38px;height:44px}.c i{width:24px;height:24px;border-radius:50%;background:var(--c);border:2px solid #fff;box-shadow:0 0 0 1px #c3c9d1}.c[aria-pressed=true] i{box-shadow:0 0 0 3px var(--m)}" +
    ".w{width:38px;height:44px}.w i{width:22px;border-radius:9px;background:#2b2f36}.w[aria-pressed=true]{background:#e6eaef}.sep{width:1px;height:26px;background:#d5dae0}" +
    ".ok{height:44px;padding:0 16px;background:var(--m);color:#fff;border-radius:999px}.x{height:44px;padding:0 14px;border:1.5px solid #c3c9d1}.x[aria-pressed=true]{background:var(--m);border-color:var(--m);color:#fff}" +
    ".tip{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--h,130px) + var(--b,0px) + env(safe-area-inset-bottom,0px));z-index:42;width:max-content;max-width:calc(100vw - 32px);padding:10px 16px;border-radius:14px;background:rgba(28,32,38,.92);color:#fff;font:600 15px/1.5 -apple-system,'PingFang TC','Noto Sans TC','Microsoft JhengHei',sans-serif;text-align:center;pointer-events:none}" +
    "@media(max-width:700px){.bar{flex-direction:column;width:max-content;max-width:calc(100vw - 12px)}.bar>.sep{display:none}}@media(max-width:350px){.g{gap:0}.c,.w{width:34px}.ok{padding:0 12px}}</style>" +
    '<button type="button" class="fab">' + ic("pen") + "手寫</button>" +
    '<div class="bar" role="toolbar" aria-label="手寫工具列" hidden><div class="g">' +
    '<button type="button" class="t" data-t="pen" aria-label="筆" title="筆">' + ic("pen") + '</button><button type="button" class="t" data-t="hl" aria-label="螢光筆" title="螢光筆">' + ic("hl") + '</button><button type="button" class="t" data-t="er" aria-label="橡皮擦" title="橡皮擦">' + ic("er") + "</button>" +
    '<button type="button" class="t un" aria-label="復原" title="復原">' + ic("un") + '</button><button type="button" class="t re" aria-label="重做" title="重做">' + ic("re") + '</button><button type="button" class="ok">完成</button></div><span class="sep"></span><div class="g opt"></div></div><div class="tip" role="status" hidden></div>';
  var q = function (s) { return R.querySelector(s); }, fab = q(".fab"), bar = q(".bar"), opt = q(".opt"), tip = q(".tip"), tt;
  function toast(m) { tip.textContent = m; tip.style.setProperty("--h", (on ? bar.offsetHeight + 24 : 76) + "px"); tip.hidden = false; clearTimeout(tt); tt = setTimeout(function () { tip.hidden = true; }, 3200); }
  function ui() {
    R.querySelectorAll("[data-t]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.t === set.tool); });
    q(".un").disabled = !undo.length; q(".re").disabled = !redo.length;
    var h = "", t = set.tool, v = set[t];
    if (t === "er") h = '<button type="button" class="x" data-a="clr">清除這一頁</button>';
    else {
      (t === "hl" ? HL : INK).forEach(function (c, i) { h += '<button type="button" class="c" data-c="' + i + '" style="--c:' + c + '" aria-label="' + (t === "hl" ? ["黃", "粉紅", "綠", "藍"] : ["黑", "紅", "藍", "綠"])[i] + '色" aria-pressed="' + (v.c === i) + '"><i></i></button>'; });
      h += '<span class="sep"></span>';
      [3, 5, 9].forEach(function (z, i) { h += '<button type="button" class="w" data-w="' + i + '" aria-label="' + ["細", "中", "粗"][i] + '" aria-pressed="' + (v.w === i) + '"><i style="height:' + z + 'px"></i></button>'; });
    }
    if (penSeen) h += '<button type="button" class="x" data-a="fd" aria-pressed="' + fingerDraw + '">手指也能寫</button>';
    if (opt.innerHTML !== h) opt.innerHTML = h;
  }
  function mode() {
    document.documentElement.classList.toggle("ap-inking", on);
    document.documentElement.classList.toggle("ap-fd", on && fingerDraw);
    fab.hidden = on; bar.hidden = !on; ui();
  }
  function open(fromHist) {
    if (on) return; on = true; mode(); t0 = Date.now();
    if (!fromHist) try { history.pushState(Object.assign({}, history.state, { ink: 1 }), "", location.href); } catch (e) {}
    try { sid = APTrack.start(TOPIC); } catch (e) {}
    try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
    if (matchMedia("(pointer:coarse)").matches) toast(fingerDraw ? "一指寫字，兩指捲動" : "用筆寫字，手指捲動");
  }
  function stop() { if (sid) { try { APTrack.end(TOPIC, sid, { dur: Math.round((Date.now() - t0) / 1000) }); } catch (e) {} sid = null; } }
  function close() { if (!on) return; finish(); on = false; mode(); stop(); }
  fab.onclick = function () { open(); };
  q(".ok").onclick = function () { if (history.state && history.state.ink) history.back(); else close(); };
  addEventListener("popstate", function () { var s = history.state && history.state.ink; if (on && !s) close(); else if (!on && s) open(true); });
  addEventListener("pagehide", function () { finish(); stop(); });
  addEventListener("pageshow", function (e) { if (e.persisted && on && !sid) { t0 = Date.now(); try { sid = APTrack.start(TOPIC); } catch (x) {} } });
  q(".un").onclick = function () { step(undo, redo, true); }; q(".re").onclick = function () { step(redo, undo, false); };
  bar.addEventListener("click", function (e) {
    var b = e.target.closest("button"), d = b && b.dataset; if (!b) return;
    if (d.t) set.tool = d.t; else if (d.c) set[set.tool].c = +d.c; else if (d.w) set[set.tool].w = +d.w;
    else if (d.a === "clr") return clearPage(); else if (d.a === "fd") { fingerDraw = !fingerDraw; mode(); toast(fingerDraw ? "一指寫字，兩指捲動" : "用筆寫字，手指捲動"); } else return;
    keep(); ui();
  });
  addEventListener("keydown", function (e) {
    if (!on || !(e.ctrlKey || e.metaKey)) return; var k = (e.key || "").toLowerCase();
    if (k === "z") { e.preventDefault(); e.shiftKey ? step(redo, undo, false) : step(undo, redo, true); } else if (k === "y") { e.preventDefault(); step(redo, undo, false); }
  });

  var css = document.createElement("style");
  css.textContent = ".ap-ink{position:absolute;inset:0;z-index:3;pointer-events:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}" +
    ".ap-inking .ap-ink{pointer-events:auto;cursor:crosshair;touch-action:pan-x pan-y pinch-zoom}.ap-fd .ap-ink{touch-action:pinch-zoom}" +
    ".ap-inking body{padding-bottom:130px!important}@media print{#ap-inkbar{display:none}}";
  document.head.appendChild(css);
  function flip() { box.style.setProperty("--b", document.documentElement.classList.contains("flip") ? "56px" : "0px"); }
  function init() {
    var L = document.querySelectorAll("section.s"); if (!L.length) L = document.querySelectorAll("#v1 main,#v2 main");
    if (!L.length) return setTimeout(init, 200);
    document.body.appendChild(box); flip();
    new MutationObserver(flip).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    [].forEach.call(L, addPage); mode(); loadAll();
    if (history.state && history.state.ink) open(true);
    place();
    var r; addEventListener("resize", function () { clearTimeout(r); r = setTimeout(function () { if (layout() !== lay) { cancel(); loadAll(); } }, 250); });
  }
  /* 重新整理時停在原本的位置(生物藥劑那頁自己有做；翻頁模式也自己記頁碼) */
  function place() {
    if (BOOK === "bp") return; var k = "aphar_ink_y_" + BOOK, y = 0, moved = false, H = document.documentElement;
    try { var n = performance.getEntriesByType("navigation")[0]; if (n && n.type === "reload") y = +sessionStorage.getItem(k) || 0; } catch (e) {}
    addEventListener("pagehide", function () { try { sessionStorage.setItem(k, Math.round(scrollY)); } catch (e) {} });
    if (!y) return;
    ["touchstart", "wheel", "keydown", "pointerdown"].forEach(function (t) { addEventListener(t, function () { moved = true; }, { passive: true, once: true, capture: true }); });
    [0, 400, 1500].forEach(function (t) { setTimeout(function () { if (!moved && !H.classList.contains("flip")) scrollTo(0, y); }, t); });
  }
  init();
})();
