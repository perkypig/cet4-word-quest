#!/usr/bin/env python3
"""Build assets/data/ielts-words.js from kajweb IELTS zips (JSONL, one word per line).

Input : /tmp/ielts2.zip (IELTS_2.json, ~3427 words), /tmp/ielts3.zip (IELTS_3.json, ~3575 words)
Output: assets/data/ielts-words.js  ->  window.IELTS_WORDS = [[w, phone, meaning, short, ex, exCn, phrase, phraseCn, rank, tier, playable], ...]
        assets/data/ielts-detail.js ->  window.IELTS_DETAIL = {word: {en, memo, syn, ant, rel, exs, phrs}, ...}

11-field row contract same as words.js (CET4_WORDS); meaning = 中文释义 only (英文释义移入 IELTS_DETAIL，
列表不再显示过长的英文解释)。
Dedup by headWord: keep the entry with the smaller wordRank (tie -> more example data wins).
Tier: rank<=1500 -> 1, rank<=3000 -> 2, else 3.
"""
import json
import re
import sys
import zipfile

REPO = "/home/zhoulb/projects/cet4-word-quest"
OUT = f"{REPO}/assets/data/ielts-words.js"
OUT_DETAIL = f"{REPO}/assets/data/ielts-detail.js"

SOURCES = [
    ("/tmp/ielts2.zip", "IELTS_2.json"),
    ("/tmp/ielts3.zip", "IELTS_3.json"),
]

PLAYABLE_RE = re.compile(r"^[A-Za-z][A-Za-z'’\-]*$")

# 数据源记忆法勘误：重跑构建时覆盖 remMethod 原值（改文件无效，会被冲掉）
MEMO_OVERRIDES = {
    # 原: not(知道) + able(可…的) → 可知道的 → 值得注意的
    # 词根实为拉丁 notāre/note(注意、记下)，与否定词 not 无关
    "notable": "not(e)(注意、记下) + able(可…的) → 值得被注意的 → 值得注意的",
}


def load_book(zip_path, name):
    with zipfile.ZipFile(zip_path) as z:
        data = z.read(name).decode("utf-8")
    out = []
    bad = 0
    for i, line in enumerate(data.splitlines()):
        line = line.strip()
        if not line:
            continue
        try:
            obj = json.loads(line)
        except Exception:
            bad += 1
            continue
        out.append(obj)
    return out, bad


def tier_for(rank):
    if not isinstance(rank, int) or rank <= 0:
        rank = 99999
    if rank <= 1500:
        return 1
    if rank <= 3000:
        return 2
    return 3


def to_row(obj):
    head = (obj.get("headWord") or "").strip()
    if not head:
        return None
    wc = ((obj.get("content") or {}).get("word") or {})
    c = wc.get("content") or {}
    rank = obj.get("wordRank") or (wc.get("wordRank")) or 99999
    try:
        rank = int(rank)
    except Exception:
        rank = 99999

    phone = (c.get("ukphone") or c.get("usphone") or "").strip()

    trans = c.get("trans") or []
    parts = []
    en_defs = []
    for t in trans:
        if not isinstance(t, dict):
            continue
        pos = (t.get("pos") or "").strip()
        cn = (t.get("tranCn") or "").strip()
        other = (t.get("tranOther") or "").strip()
        if not cn and not pos:
            continue
        parts.append(f"{pos}. {cn}" if pos and cn else (cn or pos))
        if other:
            en_defs.append({"pos": pos, "t": other})
    meaning = " / ".join(parts)
    short = parts[0] if parts else ""

    sents = ((c.get("sentence") or {}).get("sentences")) or []
    sents = [s for s in sents if isinstance(s, dict)]
    ex = (sents[0].get("sContent") or "").strip() if sents else ""
    exCn = (sents[0].get("sCn") or "").strip() if sents else ""

    phrs = ((c.get("phrase") or {}).get("phrases")) or []
    phrs = [p for p in phrs if isinstance(p, dict)]
    phrase = (phrs[0].get("pContent") or "").strip() if phrs else ""
    phraseCn = (phrs[0].get("pCn") or "").strip() if phrs else ""

    # ---- 详情侧车数据 ----
    detail = {}
    if en_defs:
        detail["en"] = en_defs
    memo = ((c.get("remMethod") or {}).get("val") or "").strip()
    memo = MEMO_OVERRIDES.get(head.lower(), memo) if head else memo
    if memo:
        detail["memo"] = memo
    syno = ((c.get("syno") or {}).get("synos")) or []
    syno = [s for s in syno if isinstance(s, dict)]
    if syno:
        detail["syn"] = [{
            "pos": (s.get("pos") or "").strip(),
            "cn": (s.get("tran") or "").strip(),
            "w": ", ".join((hw.get("w") or "").strip() for hw in (s.get("hwds") or []) if isinstance(hw, dict) and hw.get("w")),
        } for s in syno if (s.get("hwds") or [])]
    antos = ((c.get("antos") or {}).get("anto")) or []
    ant = ", ".join((a.get("hwd") or "").strip() for a in antos if isinstance(a, dict) and a.get("hwd"))
    if ant:
        detail["ant"] = ant
    rels = ((c.get("relWord") or {}).get("rels")) or []
    rel = []
    for r in rels:
        if not isinstance(r, dict):
            continue
        for w in r.get("words") or []:
            if isinstance(w, dict) and w.get("hwd"):
                rel.append({"pos": (r.get("pos") or "").strip(), "w": w["hwd"].strip(), "cn": (w.get("tran") or "").strip()})
    if rel:
        detail["rel"] = rel
    if len(sents) > 1:
        detail["exs"] = [{"en": (s.get("sContent") or "").strip(), "cn": (s.get("sCn") or "").strip()}
                        for s in sents if (s.get("sContent") or "").strip()][:10]
    if len(phrs) > 1:
        detail["phrs"] = [{"p": (p.get("pContent") or "").strip(), "cn": (p.get("pCn") or "").strip()}
                          for p in phrs if (p.get("pContent") or "").strip()][:12]

    playable = 1 if PLAYABLE_RE.match(head) else 0
    return {
        "head": head,
        "row": [head, phone, meaning, short, ex, exCn, phrase, phraseCn, rank, tier_for(rank), playable],
        "rank": rank,
        "detail": detail,
        "rich": len(sents) + len(phrs),
    }


def main():
    merged = {}  # lowercase head -> record
    stats = {"lines": 0, "bad": 0, "nohead": 0}
    for zip_path, name in SOURCES:
        objs, bad = load_book(zip_path, name)
        stats["lines"] += len(objs)
        stats["bad"] += bad
        for obj in objs:
            rec = to_row(obj)
            if rec is None:
                stats["nohead"] += 1
                continue
            key = rec["head"].lower()
            old = merged.get(key)
            if old is None:
                merged[key] = rec
            else:
                # keep smaller rank; tie -> richer
                if (rec["rank"], -rec["rich"]) < (old["rank"], -old["rich"]):
                    merged[key] = rec
    rows = sorted(merged.values(), key=lambda r: (r["rank"], r["head"].lower()))
    arr = [r["row"] for r in rows]

    with open(OUT, "w", encoding="utf-8") as f:
        f.write("/* Generated by tools/build_ielts_words.py from kajweb IELTS_2/IELTS_3 (JSONL). Do not edit by hand. */\n")
        f.write("window.IELTS_WORDS = " + json.dumps(arr, ensure_ascii=False, separators=(",", ":")) + ";\n")

    det = {}
    for r in rows:
        if r["detail"]:
            det[r["head"]] = r["detail"]
    with open(OUT_DETAIL, "w", encoding="utf-8") as f:
        f.write("/* Generated by tools/build_ielts_words.py from kajweb IELTS_2/IELTS_3 (JSONL). Do not edit by hand. */\n")
        f.write("window.IELTS_DETAIL = " + json.dumps(det, ensure_ascii=False, separators=(",", ":")).replace("</script", r"\<\/script") + ";\n")

    import os
    playable = sum(1 for r in arr if r[10] == 1)
    tiers = {1: 0, 2: 0, 3: 0}
    for r in arr:
        tiers[r[9]] += 1
    print(json.dumps({
        "total": len(arr),
        "playable": playable,
        "tiers": tiers,
        "source_lines": stats["lines"],
        "bad_lines": stats["bad"],
        "no_head": stats["nohead"],
        "detail_words": len(det),
        "out_bytes": os.path.getsize(OUT),
        "detail_bytes": os.path.getsize(OUT_DETAIL),
    }, ensure_ascii=False))
    # spot check
    for probe in ("abandon", "cancel", "opportunity"):
        hit = next((r for r in arr if r[0].lower() == probe), None)
        print(probe, "->", None if not hit else json.dumps(hit[:8], ensure_ascii=False))


if __name__ == "__main__":
    sys.exit(main())
