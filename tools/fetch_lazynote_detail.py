#!/usr/bin/env python3
"""抓取 english-exam.lazynote.cn 英语四级单词详解页 → 按词 JS 文件（游戏懒加载用）。

用法: /usr/bin/python3 fetch_lazynote_detail.py [--limit N] [--only WORD]
输出: assets/data/cet4-detail/<slug>.js  每词一个: window.LN_DETAIL["word"] = {...}
      assets/data/cet4-detail/index.js   词表 manifest（已抓成功的词）
幂等: 已有 <slug>.js 的词跳过（--force 重抓）。
"""
import json, os, re, sys, time, html as H
import urllib.request

BASE = "https://english-exam.lazynote.cn/cet4/words/"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "assets", "data", "cet4-detail"))
DELAY = 0.15
RETRY = 3

def get(url, tries=RETRY):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read().decode("utf-8", "ignore")
        except Exception as e:
            last = e
            code = getattr(e, "code", None)
            if code == 404:
                return None  # 词页不存在
            time.sleep(1.5 * (i + 1))
    raise RuntimeError(f"GET {url} failed: {last}")

def txt(h, pattern):
    m = re.search(pattern, h, re.S)
    return H.unescape(re.sub(r"<[^>]+>", "", m.group(1))).strip() if m else ""

def clean(s):
    return re.sub(r"\s+", " ", H.unescape(s)).strip()

def parse_card(block):
    """解析一个 sentence-card <li> 块。"""
    d = {
        "src": " · ".join(filter(None, [
            re.sub(r"\s+", "", txt(block, r'sentence-card__year[^>]*>(.*?)</span>')),
            txt(block, r'sentence-card__badge[^>]*>(.*?)</span>'),
            txt(block, r'sentence-card__module[^>]*>(.*?)</span>'),
            txt(block, r'sentence-card__position[^>]*>(.*?)</span>'),
        ])),
        "cefr": (re.search(r"CEFR\s+([A-C]\d)", block) or [None, ""])[1],
        "en": clean(re.sub(r"<[^>]+>", "", txt(block, r'sentence-card__text[^>]*>(.*?)</p>'))),
        "zh": clean(re.sub(r"<[^>]+>", "", txt(block, r'sentence-card__translation[^>]*>(.*?)</p>'))),
        "sense": txt(block, r'sentence-card__zh[^>]*>(.*?)</span>'),
        "pos": txt(block, r'sentence-card__pos[^>]*>(.*?)</span>'),
        "note": clean(re.sub(r"<[^>]+>", "", txt(block, r'sentence-card__analysis-text[^>]*>(.*?)</p>'))),
    }
    # 紧凑: 空字段删掉
    return {k: v for k, v in d.items() if v}

def parse_page(h):
    pos = txt(h, r'word-hero__pos[^>]*>(.*?)</span>')
    gloss = txt(h, r'word-hero__gloss[^>]*>(.*?)</span>')
    cards = re.findall(r'<li class="sentence-card"[^>]*>(.*?)(?=<li class="sentence-card"|$)', h, re.S)
    sents = []
    for c in cards:
        d = parse_card(c)
        if d.get("en"):
            sents.append(d)
    return {"pos": pos, "gloss": gloss, "n": len(sents), "sents": sents}

def js_escape(s):
    return s.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n")

def write_word(slug, data):
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    # 内联安全: 去掉 </script> 序列
    body = body.replace("</script", r"\<\/script")
    fn = os.path.join(OUT, slug + ".js")
    with open(fn, "w", encoding="utf-8") as f:
        f.write(f'window.LN_DETAIL = window.LN_DETAIL || {{}};\nwindow.LN_DETAIL["{js_escape(slug)}"] = {body};\n')

def main():
    limit = 0
    only = ""
    force = False
    args = sys.argv[1:]
    i = 0
    while i < len(args):
        if args[i] == "--limit":
            limit = int(args[i + 1]); i += 2
        elif args[i] == "--only":
            only = args[i + 1]; i += 2
        elif args[i] == "--force":
            force = True; i += 1
        else:
            i += 1

    os.makedirs(OUT, exist_ok=True)
    if only:
        words = [only]
    else:
        # 词表 = 高频词总榜页里全部 /cet4/words/<slug>/ 链接
        listpage = get("https://english-exam.lazynote.cn/cet4/words/stats/frequency/")
        if listpage is None:
            raise RuntimeError("word list page 404")
        words = re.findall(r'href="/cet4/words/([^/]+)/"', listpage)
        words = list(dict.fromkeys(words))  # 去重保序
    if limit:
        words = words[:limit]
    print(f"word list: {len(words)}", flush=True)

    ok = skip = fail = 0
    fails = []
    for n, slug in enumerate(words, 1):
        fn = os.path.join(OUT, slug + ".js")
        if os.path.exists(fn) and not force:
            skip += 1
            continue
        try:
            h = get(BASE + slug + "/")
        except Exception as e:
            fail += 1; fails.append((slug, str(e)[:80]))
            print(f"[{n}/{len(words)}] FAIL {slug}: {e}", flush=True)
            time.sleep(1)
            continue
        if h is None:
            fail += 1; fails.append((slug, "404"))
            print(f"[{n}/{len(words)}] 404  {slug}", flush=True)
            continue
        try:
            data = parse_page(h)
        except Exception as e:
            fail += 1; fails.append((slug, f"parse: {e}"))
            print(f"[{n}/{len(words)}] PARSE {slug}: {e}", flush=True)
            continue
        if not data["sents"]:
            fail += 1; fails.append((slug, "no-sentences"))
            print(f"[{n}/{len(words)}] NOSENT {slug}", flush=True)
            continue
        write_word(slug, data)
        ok += 1
        if n % 25 == 0 or n == len(words):
            print(f"[{n}/{len(words)}] ok={ok} skip={skip} fail={fail}", flush=True)
        time.sleep(DELAY)

    # manifest: 目录里所有已抓词
    have = sorted(f[:-3] for f in os.listdir(OUT) if f.endswith(".js") and f != "index.js")
    with open(os.path.join(OUT, "index.js"), "w", encoding="utf-8") as f:
        f.write("window.LN_DETAIL_WORDS = " + json.dumps(have, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(f"DONE ok={ok} skip={skip} fail={fail} total_files={len(have)}", flush=True)
    if fails:
        print("FAILS:", json.dumps(fails[:30], ensure_ascii=False), flush=True)

if __name__ == "__main__":
    main()
