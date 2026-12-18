/**
 * A'phar 學習站：學生補充筆記同步(老師端)
 * - 文字寫進試算表「A'phar學生補充筆記」，同一位學生同一題只佔一列，之後修改會更新那一列
 * - 圖片存到雲端硬碟資料夾「Aphar學生筆記圖片」，試算表放連結(只有老師自己看得到)
 * - 只收暱稱與匿名裝置代號，不收其他個人資料
 * 部署：Apps Script 新專案貼上本檔 → 部署 → 新增部署作業 → 網頁應用程式
 *       執行身分：我　存取權：所有人 → 複製網址，貼到 game/notes.js 的 NOTES_URL
 */
var SHEET_NAME = "A'phar學生補充筆記";
var FOLDER_NAME = 'Aphar學生筆記圖片';
var MAX_TEXT = 5000, MAX_IMG = 450 * 1024, MAX_IMGS = 6;
var HEAD = ['更新時間', '暱稱', '頁面', '題目', '筆記內容', '圖片', '裝置代號', '識別碼'];

function book_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('SHEET_ID'), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create(SHEET_NAME);
    var sh = ss.getSheets()[0]; sh.setName('筆記'); sh.appendRow(HEAD); sh.setFrozenRows(1);
    sh.setColumnWidth(5, 420); sh.hideColumns(8);
    p.setProperty('SHEET_ID', ss.getId());
  }
  return ss.getSheetByName('筆記') || ss.getSheets()[0];
}
function folder_() {
  var it = DriveApp.getFoldersByName(FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
}
function clip_(s, n) { return String(s == null ? '' : s).slice(0, n); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var d = JSON.parse((e.postData && e.postData.contents) || '{}');
    var dev = clip_(d.dev, 12), k = clip_(d.k, 120);
    if (!/^[a-z0-9]{4,12}$/.test(dev) || !k) return out_({ ok: false, err: 'bad' });
    var sh = book_(), key = dev + '|' + k;
    /* 圖片 */
    var links = [], f = null;
    (d.imgs || []).slice(0, MAX_IMGS).forEach(function (im) {
      var m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(String(im.data || ''));
      if (!m) return;
      var bytes = Utilities.base64Decode(m[2]);
      if (bytes.length > MAX_IMG) return;
      f = f || folder_();
      var file = f.createFile(Utilities.newBlob(bytes, 'image/' + m[1], clip_(d.stu, 20) + '_' + clip_(d.label, 40) + '_' + clip_(im.id, 20) + '.jpg'));
      links.push(file.getUrl());
    });
    /* 找同一位學生同一題的那一列 */
    var last = sh.getLastRow(), row = 0;
    if (last > 1) {
      var ids = sh.getRange(2, 8, last - 1, 1).getValues();
      for (var i = ids.length - 1; i >= 0; i--) { if (ids[i][0] === key) { row = i + 2; break; } }
    }
    var old = row ? String(sh.getRange(row, 6).getValue() || '') : '';
    var pics = old ? old.split('\n').concat(links) : links;
    var vals = [[new Date(), clip_(d.stu, 30), clip_(d.page, 20), clip_(d.label, 80), clip_(d.text, MAX_TEXT), pics.join('\n'), dev, key]];
    if (row) sh.getRange(row, 1, 1, 8).setValues(vals); else sh.appendRow(vals[0]);
    return out_({ ok: true });
  } catch (err) {
    return out_({ ok: false, err: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}
function doGet() { return out_({ ok: true, app: 'aphar-notes' }); }
