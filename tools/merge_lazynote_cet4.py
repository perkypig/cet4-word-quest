#!/usr/bin/env python3
"""把 Lazynote 四级总榜中本应用缺的单词补进 assets/js/words.js。

用法: python3 tools/merge_lazynote_cet4.py [lazynote词表txt]
  默认词表: ~/.hermes/lazynote_cet4_1616.txt（榜单频率序，一行一词）
数据来源: 本地 assets/data/cet4-detail/<word>.js（Lazynote 详解，已全量抓取）
规则:
  - 只追加缺失词，不改动既有行（既有行顺序=rank序，战斗词池按 tier 头部 slice 取词，追加在尾部不影响既有战斗池）
  - meaning = gloss 的 " | " 换成 " / "（多词性，与词性徽章 / 分段渲染兼容）
  - short   = meaning 第一段去掉词性前缀
  - phone   = dict.ipa_syll 取 " · " 前的 IPA，去掉两侧斜杠（渲染层再包 /…/）
  - ex/exCn = 第一条真题句
  - phrase/phraseCn = 第一条短语
  - rank = 99999（词频不详，图鉴显示 —；Lazynote 榜单序与我方词频口径不同，不混用）
  - tier  = dict.cefr: A1/A2/B1→1, B2→2, C1/C2→3
  - playable = 1（均为纯字母词）
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORDS_JS = os.path.join(ROOT, "assets", "js", "words.js")
DETAIL_DIR = os.path.join(ROOT, "assets", "data", "cet4-detail")
DEFAULT_LIST = os.path.expanduser("~/.hermes/lazynote_cet4_1616.txt")

TIER_BY_CEFR = {"A1": 1, "A2": 1, "B1": 1, "B2": 2, "C1": 3, "C2": 3}
POS_PREFIX_RE = re.compile(r"^(?:[a-z]+(?:&[a-z]+)*\.|aux\.)\s*")


def load_detail(word):
    path = os.path.join(DETAIL_DIR, word + ".js")
    raw = open(path, encoding="utf-8").read()
    m = re.search(
        r'window\.LN_DETAIL\["%s"\]\s*=\s*(\{.*\})\s*;?\s*$' % re.escape(word), raw, re.S
    )
    if not m:
        raise ValueError("detail parse fail: %s" % word)
    return json.loads(m.group(1))


def build_row(word, d):
    dk = d.get("dict") or {}
    gloss = (d.get("gloss") or "").strip()
    meaning = gloss.replace(" | ", " / ").strip()
    first_seg = meaning.split(" / ")[0]
    short = POS_PREFIX_RE.sub("", first_seg, count=1).strip() or first_seg.strip()

    ipa_syll = dk.get("ipa_syll") or ""
    ipa = ipa_syll.split("·")[0].strip().strip("/").strip()

    sents = d.get("sents") or []
    s0 = sents[0] if sents else {}
    ex = (s0.get("en") or "").strip()
    excn = (s0.get("zh") or "").strip()

    phrases = dk.get("phrases") or []
    p0 = phrases[0] if phrases else {}
    phrase = (p0.get("p") or "").strip()
    phrase_cn = (p0.get("zh") or "").strip()

    tier = TIER_BY_CEFR.get(dk.get("cefr") or "", 3)
    return [word, ipa, meaning, short, ex, excn, phrase, phrase_cn, 99999, tier, 1]


def main():
    list_path = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_LIST
    words = [w for w in dict.fromkeys(open(list_path, encoding="utf-8").read().split())]

    code = open(WORDS_JS, encoding="utf-8").read()
    m = re.search(r"window\.CET4_WORDS\s*=\s*(\[.*\]);\s*$", code, re.S)
    if not m:
        raise SystemExit("CET4_WORDS not found in words.js")
    rows = json.loads(m.group(1))
    ours = {r[0].lower() for r in rows}

    missing = [w for w in words if w.lower() not in ours]
    print("lazynote=%d existing=%d missing=%d" % (len(words), len(rows), len(missing)))

    added, skipped = [], []
    for w in missing:
        try:
            added.append(build_row(w, load_detail(w)))
        except Exception as e:
            skipped.append((w, str(e)))

    if skipped:
        print("skipped:")
        for w, e in skipped:
            print("  %s: %s" % (w, e))

    header = code[: m.start()].rstrip() + "\n"
    out = header + "window.CET4_WORDS = " + json.dumps(rows + added, ensure_ascii=False) + ";\n"
    open(WORDS_JS, "w", encoding="utf-8").write(out)
    print("added=%d total=%d" % (len(added), len(rows) + len(added)))


if __name__ == "__main__":
    main()
