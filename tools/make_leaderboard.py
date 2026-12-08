# 接藥小遊戲「本週排行」產生器
# 用法：python3 -I tools/make_leaderboard.py <從 Google 雲端下載的「藥劑闖關學生紀錄」CSV> <輸出 leaderboard.json>
# 排序：本週過關單元數(單元分數 70 分以上，同一單元只算一次；挑戰模式不算單元) → 同分再比本週答對題數
# 本週＝台灣時間週一 00:00 起；沒填暱稱(未命名-xxxx)與老師帳號 aphar 不列入
import csv, json, sys, datetime

src, out = sys.argv[1], sys.argv[2]
tw = datetime.timezone(datetime.timedelta(hours=8))
now = datetime.datetime.now(tw)
mon = (now - datetime.timedelta(days=now.weekday())).date()
sun = mon + datetime.timedelta(days=6)

rows = list(csv.reader(open(src, encoding="utf-8")))
h = rows[0]; I = {k: i for i, k in enumerate(h)}
stat = {}
for r in rows[1:]:
    if len(r) < len(h): continue
    if not r[I["主題"]].startswith("接藥"): continue
    try: d = datetime.date.fromisoformat(r[I["日期"]])
    except ValueError: continue
    if not (mon <= d <= sun): continue
    name = r[I["暱稱"]].strip()
    if not name or name.startswith("未命名") or name.lower() == "aphar": continue
    s = stat.setdefault(name, {"units": set(), "ok": 0})
    t = r[I["類型"]]
    if t == "完成":
        try:
            if int(r[I["分數"]] or 0) >= 70 and "挑戰模式" not in r[I["主題"]]: s["units"].add(r[I["主題"]])
        except ValueError: pass
    elif t == "作答" and r[I["答對"]] == "1":
        s["ok"] += 1

rank = sorted(({"name": n, "units": len(v["units"]), "ok": v["ok"]} for n, v in stat.items() if v["ok"] or v["units"]),
              key=lambda x: (-x["units"], -x["ok"], x["name"]))
prev = None
for i, x in enumerate(rank):
    key = (x["units"], x["ok"])
    x["rank"] = prev[1] if prev and prev[0] == key else i + 1
    prev = (key, x["rank"])
json.dump({"week": f"{mon.month}/{mon.day}–{sun.month}/{sun.day}", "updated": now.strftime("%m/%d %H:%M"), "list": rank},
          open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(f"本週 {mon}~{sun}，上榜 {len(rank)} 人，更新 {now:%m/%d %H:%M}")
for x in rank[:10]: print(x)
