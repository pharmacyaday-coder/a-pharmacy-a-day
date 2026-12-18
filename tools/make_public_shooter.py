"""公開版爆擊藥王：由 game/shooter/index.html 產生 shooter/ (不連學習站、不含跨裝置同步)。
遊戲改完後執行：python3 tools/make_public_shooter.py"""
import pathlib, re
R = pathlib.Path(__file__).resolve().parents[1]
src = (R / "game/shooter/index.html").read_text(encoding="utf-8")
old = '<script src="../track.js"></script><script>window.APHAR_SYNC_RELOAD=true</script><script src="../sync.js"></script>'
assert old in src, "script line changed"
html = src.replace(old, '<script src="track.js"></script>').replace("same sheet as 學習站", "same sheet")
og = ('<meta property="og:type" content="website">\n<meta property="og:site_name" content="A\'phar">\n'
      '<meta property="og:title" content="A\'phar｜爆擊藥王">\n'
      '<meta property="og:description" content="藥理藥化射擊小遊戲：開戰機打中符合題目的藥，看你能衝到第幾關！">\n'
      '<meta property="og:image" content="https://pharmacyaday-coder.github.io/a-pharmacy-a-day/shooter/preview.png">\n'
      '<meta property="og:url" content="https://pharmacyaday-coder.github.io/a-pharmacy-a-day/shooter/">\n'
      '<meta name="twitter:card" content="summary_large_image">\n')
html = html.replace("<title>爆擊藥王</title>", "<title>A'phar｜爆擊藥王</title>\n" + og, 1)
for bad in ("../", "game/home", "學習站"):
    for m in re.finditer(re.escape(bad), html):
        line = html[:m.start()].count("\n") + 1
        print("check:", bad, "line", line, html[m.start()-60:m.start()+60].replace("\n", " "))
(R / "shooter/index.html").write_text(html, encoding="utf-8")
t = (R / "game/track.js").read_text(encoding="utf-8")
t = t.replace("function send(r){", "function send(r){r.c=(r.c||'')+'(公開版)';", 1)
assert "(公開版)" in t
(R / "shooter/track.js").write_text(t, encoding="utf-8")
print("ok")
