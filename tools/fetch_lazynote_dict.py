#!/usr/bin/env python3
"""抓取 english-exam.lazynote.cn 的「词条详情」页（/exam-words/<slug>/）→ 合并进 cet4-detail/<slug>.js。

在现有 LN_DETAIL[word] 上追加 "dict" 字段：
  dict = {
    cefr, freq,                      # 词条本体页头部信息
    ipa, syll,                       # 发音（如 /ə.ˈbæn.dən/ · 3 个音节 · 重音第二音节）
    senses:  [{no,zh,pos,cefr,per,en,anal}],   # 义项卡片（中文义项+英文定义+用法分析）
    sylls:   [{s,ipa,hint,stress}],   # 逐音节发音表
    derived: [{w,zh,a:[...]}],        # 派生词（含构词/用法分析）
    phrases: [{g,p,zh,a:[...]}],      # 常用短语（按类分组，含用法分析）
    synant:  [{g,t,w,d}],             # 同义/反义辨析（t: 同/反，g: 义项组，d: 差异说明）
    stats:   {CET4:16, CET6:22, KAOGYAN:9}     # 跨考试出现句数
  }

用法: /usr/bin/python3 fetch_lazynote_dict.py [--limit N] [--only SLUG] [--force]
幂等: 已有 "dict" 字段的词跳过（--force 重抓）。
词表来源: assets/data/cet4-detail/ 下已有 .js 文件的 slug。
"""
import json, os, re, sys, time, html as H
import urllib.request

BASE = "https://english-exam.lazynote.cn/exam-words/"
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
                return None
            time.sleep(1.5 * (i + 1))
    raise RuntimeError(f"GET {url} failed: {last}")


def clean(s):
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", H.unescape(s)).strip()


def field(block, cls):
    m = re.search(cls + r'[^>]*>(.*?)</(?:span|p|dt|dd|span|em)>', block, re.S)
    return clean(m.group(1)) if m else ""


def parse_senses(h):
    m = re.search(r'<ol class="def-cards"[^>]*>(.*?)</ol>', h, re.S)
    out = []
    if not m:
        return out
    for card in re.split(r'<li class="def-card"', m.group(1))[1:]:
        s = {
            "no": field(card, r'class="def-card__no num"'),
            "zh": field(card, r'class="def-card__zh"'),
            "pos": field(card, r'class="def-card__pos num"'),
            "cefr": field(card, r'class="def-card__cefr"'),
            "per": field(card, r'class="def-card__per num"'),
            "en": clean(re.search(r'class="def-card__en"[^>]*>(.*?)</p>', card, re.S).group(1)) if re.search(r'class="def-card__en"[^>]*>(.*?)</p>', card, re.S) else "",
            "anal": clean(re.search(r'class="def-card__anal"[^>]*>(.*?)</p>', card, re.S).group(1)) if re.search(r'class="def-card__anal"[^>]*>(.*?)</p>', card, re.S) else "",
        }
        if s["zh"]:
            out.append({k: v for k, v in s.items() if v})
    return out


def parse_sylls(h):
    m = re.search(r'<table class="pron-table"[^>]*>.*?<tbody[^>]*>(.*?)</tbody>', h, re.S)
    out = []
    if not m:
        return out
    for row in re.findall(r'<tr class="pron-row( is-stress)?"[^>]*>(.*?)</tr>', m.group(1), re.S):
        stressed, body = row
        tds = re.findall(r"<td[^>]*>(.*?)</td>", body, re.S)
        if len(tds) < 3:
            continue
        s = {
            "s": clean(tds[0]).replace("主重音", "").strip(),
            "ipa": clean(tds[1]),
            "hint": clean(re.sub(r'<span class="pron-map".*?</span>\s*</span>', "", tds[2], flags=re.S)),
            "stress": 1 if stressed else 0,
        }
        out.append({k: v for k, v in s.items() if v not in ("", 0)})
    return out


def parse_formations(h):
    m = re.search(r'<ul class="formations"[^>]*>(.*)', h, re.S)
    out = []
    if not m:
        return out
    block = m.group(1)
    # 截到该 section 结束
    end = block.find("</section>")
    if end > 0:
        block = block[:end]
    cells = re.split(r'<li class="formations__cell"', block)[1:]
    for c in cells:
        head = re.search(r'<div class="formations__head"[^>]*>(.*?)</div>', c, re.S)
        if not head:
            continue
        w = field(head.group(1), r'class="formations__text"')
        zh = field(head.group(1), r'class="formations__zh"')
        anal = [clean(x) for x in re.findall(r'<li[^>]*>(.*?)</li>', c, re.S) if clean(x)]
        out.append({"w": w, "zh": zh, "a": anal})
    return out


def parse_phrases(h):
    m = re.search(r'<section[^>]*id="phrases"[^>]*>(.*)', h, re.S)
    out = []
    if not m:
        return out
    block = m.group(1)
    end = block.find("</section>")
    if end > 0:
        block = block[:end]
    # 按 phrase-group 切分
    groups = re.split(r'<div class="phrase-group"', block)[1:]
    for g in groups:
        gt = field(g, r'class="phrase-group__title"')
        for c in re.split(r'<li class="phrase-cell"', g)[1:]:
            head = re.search(r'<header class="phrase-cell__head"[^>]*>(.*?)</header>', c, re.S)
            if not head:
                continue
            p = field(head.group(1), r'class="phrase-cell__text"')
            zh = field(head.group(1), r'class="phrase-cell__zh"')
            anal = [clean(x) for x in re.findall(r'<li[^>]*>(.*?)</li>', c, re.S) if clean(x)]
            out.append({"g": gt, "p": p, "zh": zh, "a": anal})
    return out


def parse_synant(h):
    m = re.search(r'<section[^>]*id="synonyms"[^>]*>(.*)', h, re.S)
    out = []
    if not m:
        return out
    block = m.group(1)
    end = block.find("</section>")
    if end > 0:
        block = block[:end]
    for g in re.split(r'<div class="synonyms-group"', block)[1:]:
        gnum = field(g, r'class="num"')
        gzh = field(g, r'class="synonyms-group__zh"')
        gtitle = " ".join(filter(None, [gnum, gzh]))
        rows = re.findall(r'<div class="synonym-row( synonym-row--ant)?"[^>]*>(.*?)(?=<div class="synonym-row|$)', g, re.S)
        for cls, body in rows:
            w = field(body, r'class="synonym-row__term"')
            d = field(body, r'class="synonym-row__diff"')
            out.append({"g": gtitle, "t": "反" if cls else "同", "w": w, "d": d})
    return out


def parse_stats(h):
    m = re.search(r'<ul class="cross-exam-hub"[^>]*>(.*?)</ul>', h, re.S)
    out = {}
    if not m:
        return out
    for card in re.split(r'<li class="cross-exam-hub__card"', m.group(1))[1:]:
        exam = field(card, r'class="cross-exam-hub__short"')
        num = field(card, r'class="cross-exam-hub__num num"')
        if exam and num:
            out[exam.upper()] = int(num)
    return out


def parse_hero(h):
    d = {}
    m = re.search(r'CEFR\s+([A-C]\d)', h)
    if m:
        d["cefr"] = m.group(1)
    m = re.search(r'词频榜[^#]*#(\d+)', h)
    if m:
        d["freq"] = int(m.group(1))
    m = re.search(r'<h2 id="pronunciation-title"[^>]*>(.*?)</h2>', h, re.S)
    if m:
        d["ipa_syll"] = clean(m.group(1))
    return d


def parse_page(h):
    d = parse_hero(h)
    senses = parse_senses(h)
    if not senses:
        return None
    d["senses"] = senses
    d["sylls"] = parse_sylls(h)
    d["derived"] = parse_formations(h)
    d["phrases"] = parse_phrases(h)
    d["synant"] = parse_synant(h)
    d["stats"] = parse_stats(h)
    return d


def js_escape(s):
    return s.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n")


def write_word(slug, data):
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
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

    if only:
        words = [only]
    else:
        words = sorted(f[:-3] for f in os.listdir(OUT) if f.endswith(".js") and f != "index.js")
    if limit:
        words = words[:limit]
    print(f"word list: {len(words)}", flush=True)

    ok = skip = fail = 0
    fails = []
    for n, slug in enumerate(words, 1):
        fn = os.path.join(OUT, slug + ".js")
        data = None
        if not force:
            try:
                raw = open(fn, encoding="utf-8").read()
                mm = re.search(r'LN_DETAIL\[[^\]]*\]\s*=\s*(\{.*\})\s*;\s*$', raw, re.S)
                if mm:
                    data = json.loads(mm.group(1))
                    if "dict" in data:
                        skip += 1
                        continue
            except Exception:
                data = None
        if not force and not os.path.exists(fn):
            # 新 slug（不该发生）：没有旧数据就不覆盖
            fail += 1; fails.append((slug, "no-base-file"))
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
            d = parse_page(h)
        except Exception as e:
            fail += 1; fails.append((slug, f"parse: {e}"))
            print(f"[{n}/{len(words)}] PARSE {slug}: {e}", flush=True)
            continue
        if d is None:
            fail += 1; fails.append((slug, "no-senses"))
            print(f"[{n}/{len(words)}] NOSENS {slug}", flush=True)
            continue
        if data is None:
            # 旧文件损坏：不能覆盖（会丢 sents），跳过并报错
            fail += 1; fails.append((slug, "base-unparseable"))
            print(f"[{n}/{len(words)}] BASEBAD {slug}", flush=True)
            continue
        data["dict"] = d
        write_word(slug, data)
        ok += 1
        if n % 25 == 0 or n == len(words):
            print(f"[{n}/{len(words)}] ok={ok} skip={skip} fail={fail}", flush=True)
        time.sleep(DELAY)

    print(f"DONE ok={ok} skip={skip} fail={fail}", flush=True)
    if fails:
        print("FAILS:", json.dumps(fails[:30], ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
