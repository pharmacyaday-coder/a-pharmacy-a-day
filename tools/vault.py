# 學習站題庫加密工具(通行碼不放在倉庫裡，請另外保管)
# 用法：
#   python3 -I tools/vault.py lock   <通行碼>   把題庫、手冊加密(已加密的會略過)
#   python3 -I tools/vault.py unlock <通行碼>   解回明碼以便修改，改完記得再 lock，明碼不可推上 GitHub
#   python3 -I tools/vault.py check             檢查是否還有沒加密的檔案
# 換通行碼：先用舊碼 unlock，再用新碼 lock，並在進度班社群發新連結 …/game/home/#k=新通行碼
import base64, glob, json, os, re, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
G = os.path.join(ROOT, "game")
JSONS = lambda: sorted(glob.glob(f"{G}/exam/data/*.json") + glob.glob(f"{G}/practice/data/*.json") + [f"{G}/pharmaceutics/bank_all.json"])
MANUALS = lambda: sorted(glob.glob(f"{G}/manual/*/index.html"))
PDFS = lambda: sorted(glob.glob(f"{G}/manual/*/*.pdf") + glob.glob(f"{G}/manual/*/*.pdf.json"))
B = lambda b: base64.b64encode(b).decode()

def key(p):
    return PBKDF2HMAC(hashes.SHA256(), 32, b"aphar-study-v1", 150000).derive(p.encode())

def enc(k, data):
    iv = os.urandom(12)
    return json.dumps({"_ae": 1, "iv": B(iv), "d": B(AESGCM(k).encrypt(iv, data, None))}, separators=(",", ":"))

def dec(k, w):
    return AESGCM(k).decrypt(base64.b64decode(w["iv"]), base64.b64decode(w["d"]), None)

def is_enc(path):
    with open(path, "rb") as f: return f.read(8) == b'{"_ae":1'

START = '<div id="apsec"></div>'
def lock(k):
    n = 0
    for p in JSONS():
        if is_enc(p): continue
        raw = open(p, "rb").read(); json.loads(raw)
        open(p, "w").write(enc(k, raw)); n += 1
    for p in glob.glob(f"{G}/manual/*/*.pdf"):
        open(p + ".json", "w").write(enc(k, open(p, "rb").read())); os.remove(p); n += 1
    for p in MANUALS():
        s = open(p, encoding="utf-8").read()
        if 'id="apenc"' in s: continue
        a = s.index("</nav>") + len("</nav>"); b = s.index("<script>", a)
        body = s[a:b]
        s = s[:a] + START + '<script type="application/json" id="apenc">' + enc(k, body.encode()) + "</script>" + s[b:]
        open(p, "w", encoding="utf-8").write(s); n += 1
    print("加密", n, "個")

def unlock(k):
    n = 0
    for p in JSONS():
        if not is_enc(p): continue
        open(p, "wb").write(dec(k, json.load(open(p)))); n += 1
    for p in glob.glob(f"{G}/manual/*/*.pdf.json"):
        open(p[:-5], "wb").write(dec(k, json.load(open(p)))); os.remove(p); n += 1
    for p in MANUALS():
        s = open(p, encoding="utf-8").read()
        m = re.search(r'<div id="apsec"></div><script type="application/json" id="apenc">(.*?)</script>', s)
        if not m: continue
        s = s[:m.start()] + dec(k, json.loads(m.group(1))).decode() + s[m.end():]
        open(p, "w", encoding="utf-8").write(s); n += 1
    print("解密", n, "個")

def check():
    bad = [p for p in JSONS() if not is_enc(p)] + glob.glob(f"{G}/manual/*/*.pdf") + [p for p in MANUALS() if 'id="apenc"' not in open(p, encoding="utf-8").read()]
    print("全部已加密" if not bad else "還沒加密：\n" + "\n".join(bad)); return not bad

if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "check": sys.exit(0 if check() else 1)
    k = key(sys.argv[2])
    lock(k) if cmd == "lock" else unlock(k)
