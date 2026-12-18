/**
 * A'phar 學習站：跨裝置同步(不含個人資料)
 * 每台裝置的紀錄各存成一個檔案：<配對代碼>__<裝置代號>.json
 * 只存作答紀錄，不存姓名、LINE、電話、Email。
 */
var FOLDER_NAME = 'Aphar學習站同步資料';
var KEY_RE = /^[A-HJ-NP-Z2-9]{10}$/;   // 配對代碼：10碼，排除容易看錯的 I、O、0、1
var DEV_RE = /^[a-z0-9]{4,12}$/;
var MAX_BYTES = 3 * 1024 * 1024;

function folder_() {
  var it = DriveApp.getFoldersByName(FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
}
function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function filesOf_(k) {
  var f = folder_(), res = [], it = f.searchFiles("title contains '" + k + "__' and trashed = false");
  while (it.hasNext()) { var x = it.next(); if (x.getName().indexOf(k + '__') === 0) res.push(x); }
  return res;
}

/** 讀取：回傳同一組配對代碼下所有裝置的紀錄 */
function doGet(e) {
  var k = String((e.parameter || {}).k || '');
  if (!KEY_RE.test(k)) return out_({ ok: false, err: 'key' });
  var devs = filesOf_(k).map(function (x) {
    var d = x.getName().slice(k.length + 2).replace(/\.json$/, '');
    var data = null; try { data = JSON.parse(x.getBlob().getDataAsString()); } catch (err) {}
    return { d: d, t: x.getLastUpdated().getTime(), data: data };
  });
  return out_({ ok: true, devs: devs });
}

/** 寫入：每台裝置只覆寫自己的檔案；a=del 則刪除這台裝置的紀錄 */
function doPost(e) {
  var body = (e.postData && e.postData.contents) || '';
  if (body.length > MAX_BYTES) return out_({ ok: false, err: 'size' });
  var r; try { r = JSON.parse(body); } catch (err) { return out_({ ok: false, err: 'json' }); }
  if (!KEY_RE.test(String(r.k)) || !DEV_RE.test(String(r.d))) return out_({ ok: false, err: 'key' });
  var name = r.k + '__' + r.d + '.json', f = folder_(), it = f.getFilesByName(name);
  var file = it.hasNext() ? it.next() : null;
  if (r.a === 'del') { if (file) file.setTrashed(true); return out_({ ok: true }); }
  var text = JSON.stringify(r.data || {});
  if (file) file.setContent(text); else f.createFile(name, text, 'application/json');
  return out_({ ok: true });
}

/** 每月清理：超過一年沒更新的同步檔案移到垃圾桶 */
function cleanup() {
  var limit = Date.now() - 365 * 24 * 3600 * 1000, it = folder_().getFiles();
  while (it.hasNext()) { var x = it.next(); if (x.getLastUpdated().getTime() < limit) x.setTrashed(true); }
}
function setup() {
  folder_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'cleanup') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('cleanup').timeBased().onMonthDay(1).atHour(4).create();
}
