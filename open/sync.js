/* A'phar 學習站：跨裝置同步(配對一次，之後打開就自動合併)
 * - 不需要帳號，也不上傳任何個人資料：學生自填的暱稱、藥籃名字都不會上傳。
 * - 每台裝置只上傳自己的作答紀錄；打開頁面時把同一組同步碼底下所有裝置的紀錄合併進來。
 */
(function () {
  var SYNC_URL = "https://script.google.com/macros/s/AKfycbz2FSUer9vMs4GSH9oe5UODg6C-RtsqA-NMTl-MSZBicDgFWrpl91skKgdAurz-kLOO/exec";
  var ME = document.currentScript && document.currentScript.src || location.href;
  var KEY_K = "aphar_sync_key", AT_K = "aphar_sync_at";
  var ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  var KEY_RE = /^[A-HJ-NP-Z2-9]{10}$/;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function J(s, d) { try { var v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } }
  function dev() {
    var d = lsGet("aphar_dev"); d = d ? J(d, d) : "";
    if (!/^[a-z0-9]{4,12}$/.test(d)) { d = Math.random().toString(36).slice(2, 10); lsSet("aphar_dev", JSON.stringify(d)); }
    return d;
  }
  function key() { var k = lsGet(KEY_K); return k && KEY_RE.test(k) ? k : null; }
  function newKey() {
    var a = new Uint32Array(10), s = ""; crypto.getRandomValues(a);
    for (var i = 0; i < 10; i++) s += ALPHA[a[i] % ALPHA.length];
    return s;
  }
  var fmtKey = function (k) { return k.slice(0, 5) + "-" + k.slice(5); };
  var cleanKey = function (s) { return String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/O/g, "0").replace(/I/g, "1"); };

  /* 哪些紀錄要同步 */
  function synced(k) {
    if (k === "drugCatchLog" || k === "drugCatchBest" || k === "drugCatchBadges" || k === "drugCatchChallengeBest") return true;
    if (k === "drugShooterBest" || k === "drugShooterBestLv") return true;
    if (k.indexOf("aphar_") !== 0) return false;
    if (/^aphar_(dev|stu|theme|subj|sound|bgm_muted|open_day|sync_.*|exam_prog_.*)$/.test(k)) return false;
    if (/wrong_need$/.test(k)) return false;
    return true;
  }
  function strip(v) { // 紀錄裡的暱稱(stu)不上傳
    if (Array.isArray(v)) return v.map(function (r) { if (r && typeof r === "object" && "stu" in r) { var o = {}; for (var x in r) if (x !== "stu") o[x] = r[x]; return o; } return r; });
    return v;
  }
  function collect() {
    var o = {};
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (synced(k)) o[k] = strip(J(lsGet(k), null)); }
    return o;
  }
  function sig(r) { var o = {}; for (var x in r) if (x !== "stu") o[x] = r[x]; return JSON.stringify(o); }

  /* 合併規則：同一筆紀錄只算一次；成績取較好的 */
  function merge(k, a, b) {
    if (a == null) return b; if (b == null) return a;
    if (/log$/i.test(k) && Array.isArray(a) && Array.isArray(b)) {
      var seen = {}, out = [];
      a.concat(b).forEach(function (r) { var s = sig(r); if (!seen[s]) { seen[s] = 1; out.push(r); } });
      out.sort(function (x, y) { return String(x && x.t || "").localeCompare(String(y && y.t || "")); });
      return out.slice(-5000);
    }
    if (k === "aphar_days" && Array.isArray(a)) { var s = {}; a.concat(b).forEach(function (d) { s[d] = 1; }); return Object.keys(s).sort().slice(-400); }
    if (k === "drugCatchBest" && Array.isArray(a) && Array.isArray(b)) return a.map(function (x, i) { var y = b[i]; return x == null ? (y == null ? null : y) : (y == null ? x : Math.max(x, y)); });
    if (k === "drugCatchChallengeBest" || k === "drugShooterBest" || k === "drugShooterBestLv") return Math.max(+a || 0, +b || 0);
    if (k === "aphar_notes_sync" && typeof a === "object" && typeof b === "object") { // 補充筆記文字：每題取兩邊的聯集，刪掉的不會再回來
      var n = JSON.parse(JSON.stringify(a));
      Object.keys(b).forEach(function (q) {
        var x = n[q] || { l: "", it: [], del: [] }, y = b[q] || {};
        var del = {}; (x.del || []).concat(y.del || []).forEach(function (id) { del[id] = 1; });
        var seen = {}, it = [];
        (x.it || []).concat(y.it || []).forEach(function (e) { if (e && !seen[e.id] && !del[e.id]) { seen[e.id] = 1; it.push(e); } });
        it.sort(function (p1, p2) { return (p1.t || 0) - (p2.t || 0); });
        n[q] = { l: x.l || y.l || "", it: it, del: Object.keys(del).slice(-200) };
      });
      return n;
    }
    if (k === "aphar_exam_best") {
      var o = JSON.parse(JSON.stringify(a));
      Object.keys(b).forEach(function (id) { var x = o[id], y = b[id]; if (!x) { o[id] = y; return; } o[id] = { best: Math.max(x.best || 0, y.best || 0), n: Math.max(x.n || 0, y.n || 0), last: (y.n || 0) > (x.n || 0) ? y.last : x.last }; });
      return o;
    }
    if (/^aphar_exam_last_/.test(k)) return (b.at || 0) > (a.at || 0) ? b : a;
    if (/best$/.test(k) && typeof a === "object") { // 練功房各單元最佳成績
      var r = JSON.parse(JSON.stringify(a));
      Object.keys(b).forEach(function (c) { var x = r[c], y = b[c]; if (!x || (y && y.n && (y.ok / y.n) > (x.ok / x.n))) r[c] = y; });
      return r;
    }
    if (/wrong$/.test(k) && typeof a === "object") { // 錯題：兩邊都有的題目，保留還要再練的次數
      var w = JSON.parse(JSON.stringify(a));
      Object.keys(b).forEach(function (id) { w[id] = id in w ? Math.min(w[id], b[id]) : b[id]; });
      return w;
    }
    if (typeof a === "object" && typeof b === "object" && !Array.isArray(a)) { var m = JSON.parse(JSON.stringify(b)); for (var x in a) m[x] = a[x]; return m; }
    return a;
  }

  function push(useBeacon) {
    var k = key(); if (!k || SYNC_URL.indexOf("http") !== 0) return;
    var body = JSON.stringify({ k: k, d: dev(), data: collect() });
    try {
      if (useBeacon && navigator.sendBeacon && navigator.sendBeacon(SYNC_URL, body)) return;
      fetch(SYNC_URL, { method: "POST", mode: "no-cors", body: body, keepalive: body.length < 60000 });
    } catch (e) {}
  }
  function pull() {
    var k = key(); if (!k || SYNC_URL.indexOf("http") !== 0) return Promise.resolve(false);
    return fetch(SYNC_URL + "?k=" + k + "&_=" + Date.now()).then(function (r) { return r.json(); }).then(function (res) {
      if (!res || !res.ok) return false;
      var changed = false, me = dev();
      (res.devs || []).forEach(function (x) {
        if (!x.data || x.d === me) return;
        Object.keys(x.data).forEach(function (k2) {
          if (!synced(k2)) return;
          var cur = J(lsGet(k2), null), nv = merge(k2, cur, x.data[k2]);
          var s = JSON.stringify(nv); if (s !== JSON.stringify(cur)) { lsSet(k2, s); changed = true; }
        });
      });
      lsSet(AT_K, String(Date.now()));
      return changed;
    });
  }
  function syncNow() { return pull().then(function (c) { push(false); return c; }, function () { return false; }); }

  /* 自動同步：打開時合併一次；離開頁面時上傳 */
  var lastPush = 0;
  function onHide() { if (Date.now() - lastPush > 3000) { lastPush = Date.now(); push(true); } }
  document.addEventListener("visibilitychange", function () { if (document.hidden) onHide(); });
  addEventListener("pagehide", onHide);
  if (key()) syncNow().then(function (changed) {
    if (changed && window.APHAR_SYNC_RELOAD && !sessionStorage.getItem("aphar_sync_reloaded")) { sessionStorage.setItem("aphar_sync_reloaded", "1"); location.reload(); }
    else document.dispatchEvent(new CustomEvent("aphar-synced", { detail: { changed: changed } }));
  });

  /* 同步面板 */
  var css = ".asy-bg{position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center;z-index:9999}" +
    ".asy{background:#fff;color:#2b2420;width:100%;max-width:460px;border-radius:22px 22px 0 0;padding:20px 18px calc(22px + env(safe-area-inset-bottom,0px));font:16px/1.6 system-ui,'Noto Sans TC',sans-serif;max-height:92vh;overflow:auto}" +
    "@media(min-width:600px){.asy-bg{align-items:center}.asy{border-radius:22px}}" +
    ".asy h2{margin:0 0 6px;font-size:21px}.asy p{margin:0 0 10px}.asy .soft{color:#8a7d74;font-size:14px}" +
    ".asy button{display:block;width:100%;min-height:48px;margin:10px 0 0;border-radius:14px;border:0;background:#d9661a;color:#fff;font:inherit;font-weight:800;cursor:pointer}" +
    ".asy button.g{background:#f3ebe4;color:#2b2420}.asy .code{font:800 28px/1.2 ui-monospace,Menlo,monospace;letter-spacing:.08em;text-align:center;margin:8px 0;user-select:all}" +
    ".asy .qr{display:flex;justify-content:center;margin:6px 0}.asy .qr img{width:200px;height:200px;image-rendering:pixelated}" +
    ".asy input{width:100%;min-height:48px;border-radius:14px;border:2px solid #eadfd6;padding:0 14px;font:800 22px ui-monospace,Menlo,monospace;letter-spacing:.08em;text-transform:uppercase;text-align:center}" +
    ".asy .ok{color:#3a9a5b;font-weight:700}.asy .no{color:#d9534f;font-weight:700}";
  function el(html) { var st = document.getElementById("asy-css"); if (!st) { st = document.createElement("style"); st.id = "asy-css"; st.textContent = css; document.head.appendChild(st); } var d = document.createElement("div"); d.className = "asy-bg"; d.innerHTML = '<div class="asy" role="dialog" aria-modal="true">' + html + "</div>"; d.onclick = function (e) { if (e.target === d) d.remove(); }; document.body.appendChild(d); return d; }
  function loadJS(f, cb) { var g = f === "qrcode.min.js" ? "qrcode" : "jsQR"; if (window[g]) return cb(); var s = document.createElement("script"); s.src = new URL(f, ME).href; s.onload = cb; document.head.appendChild(s); }
  function qrImg(text) { var q = qrcode(0, "M"); q.addData(text); q.make(); return q.createDataURL(6, 2); }
  function link(k) { return new URL("home/?sync=" + k, ME).href; }
  function when() { var t = +lsGet(AT_K); if (!t) return "還沒同步過"; var m = Math.round((Date.now() - t) / 60000); return m < 1 ? "剛剛同步過" : m < 60 ? m + " 分鐘前同步過" : Math.round(m / 60) + " 小時前同步過"; }

  function join(k, box, quiet) {
    lsSet(KEY_K, k);
    box.innerHTML = '<h2>合併中…</h2><p class="soft">正在把紀錄合在一起，請稍等。</p>';
    syncNow().then(function () { box.innerHTML = '<h2 class="ok">✓ 合併完成！</h2><p>兩台裝置的紀錄已經合在一起。之後每次打開都會自動同步，不用再做任何事。</p><button id="asy-done">好</button>'; box.querySelector("#asy-done").onclick = function () { location.reload(); }; });
  }
  function codeFrom(text) { // QR 內容可能是同步連結或同步碼
    var t = String(text || ""), m = /[?&]sync=([A-Za-z0-9-]+)/.exec(t);
    var c = cleanKey(m ? m[1] : t);
    return KEY_RE.test(c) ? c : null;
  }
  var poll = null;
  function closeAll(d) { if (poll) { clearInterval(poll); poll = null; } stopCam(); d.remove(); }
  function panel() {
    var k = key();
    if (!k) { k = newKey(); lsSet(KEY_K, k); push(false); lsSet(AT_K, String(Date.now())); }
    var d = el('<h2>跨裝置同步</h2><p>在另一台裝置打開學習站，按「跨裝置同步」→「掃描另一台」，對準下面的 QR code，兩台的紀錄就會自動合併。</p>' +
      '<div class="qr" id="asy-qr"></div><div class="code">' + fmtKey(k) + '</div><p class="soft" id="asy-at" style="text-align:center">' + when() + '</p>' +
      '<button id="asy-scan">📷 掃描另一台</button><button class="g" id="asy-in">輸入同步碼</button><button class="g" id="asy-x">關閉</button>' +
      '<p class="soft" style="text-align:center;margin-top:12px">不需要帳號，也不會上傳你的名字或任何個人資料。<br><a href="#" id="asy-off" style="color:inherit">這台裝置停止同步</a></p>');
    var box = d.firstChild;
    loadJS("qrcode.min.js", function () { var q = box.querySelector("#asy-qr"); if (q) q.innerHTML = '<img alt="同步 QR code" src="' + qrImg(link(k)) + '">'; });
    box.querySelector("#asy-x").onclick = function () { closeAll(d); if (window.APHAR_SYNC_RELOAD && box.dataset.changed) location.reload(); };
    d.onclick = function (e) { if (e.target === d) box.querySelector("#asy-x").onclick(); };
    box.querySelector("#asy-scan").onclick = function () { scan(box, d); };
    box.querySelector("#asy-in").onclick = function () { enter(box); };
    box.querySelector("#asy-off").onclick = function (e) {
      e.preventDefault();
      if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = "再按一次確認(這台的紀錄會留著)"; return; }
      try { fetch(SYNC_URL, { method: "POST", mode: "no-cors", body: JSON.stringify({ k: k, d: dev(), a: "del" }) }); } catch (x) {}
      lsDel(KEY_K); lsDel(AT_K); closeAll(d);
    };
    // 面板開著時，另一台一掃完，這台也馬上合併
    poll = setInterval(function () { pull().then(function (c) { var at = box.querySelector("#asy-at"); if (!at) return; if (c) { box.dataset.changed = 1; at.innerHTML = '<span class="ok">✓ 已合併另一台的紀錄</span>'; } else if (!box.dataset.changed) at.textContent = when(); }, function () {}); }, 5000);
  }
  /* 在學習站裡直接開相機掃描(iPhone 加到主畫面也能用，不會跳到 Safari) */
  var cam = null;
  function stopCam() { if (cam) { cam.getTracks().forEach(function (t) { t.stop(); }); cam = null; } }
  function scan(box, d) {
    box.innerHTML = '<h2>掃描另一台的 QR code</h2><p class="soft">把另一台「跨裝置同步」畫面上的 QR code 放進框裡。</p>' +
      '<div style="position:relative;border-radius:16px;overflow:hidden;background:#000;aspect-ratio:1"><video id="asy-v" playsinline muted autoplay style="width:100%;height:100%;object-fit:cover"></video></div>' +
      '<p class="no" id="asy-err" hidden></p><button class="g" id="asy-in">改成輸入同步碼</button><button class="g" id="asy-x">取消</button>';
    box.querySelector("#asy-x").onclick = function () { closeAll(d); };
    box.querySelector("#asy-in").onclick = function () { stopCam(); enter(box); };
    var err = function (m) { var e = box.querySelector("#asy-err"); if (e) { e.hidden = false; e.textContent = m; } };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { err("這個瀏覽器沒辦法開相機，請改用「輸入同步碼」。"); return; }
    loadJS("jsqr.min.js", function () {
      navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }).then(function (st) {
        cam = st; var v = box.querySelector("#asy-v"); if (!v) { stopCam(); return; }
        v.srcObject = st; v.play && v.play();
        var cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
        (function tick() {
          if (!cam) return;
          if (v.readyState >= 2 && v.videoWidth) {
            var w = Math.min(640, v.videoWidth), h = Math.round(v.videoHeight * w / v.videoWidth);
            cv.width = w; cv.height = h; cx.drawImage(v, 0, 0, w, h);
            var r = window.jsQR(cx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
            var c = r && codeFrom(r.data);
            if (c) { stopCam(); if (c === key()) { box.innerHTML = '<h2 class="ok">✓ 已經是同一組</h2><p>這兩台已經配對好了，紀錄會自動同步。</p><button id="asy-done">好</button>'; box.querySelector("#asy-done").onclick = function () { closeAll(d); }; } else join(c, box); return; }
          }
          requestAnimationFrame(tick);
        })();
      }, function () { err("沒有取得相機權限。可以在瀏覽器設定允許相機，或改用「輸入同步碼」。"); });
    });
  }
  function enter(box) {
    box.innerHTML = '<h2>輸入同步碼</h2><p>在另一台裝置的學習站按「跨裝置同步」，就會看到 10 碼的同步碼。</p><input id="asy-code" inputmode="text" autocomplete="off" autocapitalize="characters" maxlength="11" placeholder="XXXXX-XXXXX"><p class="no" id="asy-err" hidden>同步碼是 10 個英文字母或數字，請再確認一次。</p><button id="asy-go">合併</button><button class="g" id="asy-x">取消</button>';
    box.querySelector("#asy-x").onclick = function () { closeAll(box.parentNode); };
    box.querySelector("#asy-go").onclick = function () { var c = codeFrom(box.querySelector("#asy-code").value); if (!c) { box.querySelector("#asy-err").hidden = false; return; } if (c === key()) { box.parentNode.remove(); return; } join(c, box); };
  }
  /* 掃 QR code 開進來：?sync=XXXXXXXXXX，按一下就合併 */
  function fromLink() {
    var u = new URLSearchParams(location.search), c = cleanKey(u.get("sync"));
    if (!c) return;
    try { history.replaceState(null, "", location.pathname); } catch (e) {}
    if (!KEY_RE.test(c) || c === key()) return;
    var d = el('<h2>合併中…</h2>'); join(c, d.firstChild);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fromLink); else fromLink();

  window.ApharSync = { open: panel, now: syncNow, key: key };
})();
