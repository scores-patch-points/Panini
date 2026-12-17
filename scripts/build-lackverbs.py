#!/usr/bin/env python3
"""build-lackverbs.py: each language's verbs of wanting and needing, found in parallel text.

  python -I scripts/build-lackverbs.py <folder of UD treebanks> tables/ud-lackverbs.json

The PUD treebanks are the same sentences in many languages, sharing sentence ids. A language's verb for `want` is the verb lemma most associated (log-likelihood) with the sentences whose English has the
verb want; likewise need. A lemma is kept if it co-occurs in 3+ of those sentences, at least one in five of the sentences it is in are such sentences (or a light verb like be or do wins), and G2 > 10.83; the best one for each. The three numbers are typed: declared gaps. Every verb is kept with the sentence ids
it was found in. Nothing is typed in but the two English verbs."""
import json, math, os, sys
from collections import Counter, defaultdict
root, out = sys.argv[1], sys.argv[2]
CODES = {"English": "en", "Arabic": "ar", "Chinese": "zh", "Czech": "cs", "Finnish": "fi", "French": "fr", "Galician": "gl", "German": "de", "Hindi": "hi", "Icelandic": "is", "Indonesian": "id", "Italian": "it", "Japanese": "ja", "Korean": "ko", "Polish": "pl", "Portuguese": "pt", "Russian": "ru", "Spanish": "es", "Swedish": "sv", "Thai": "th", "Turkish": "tr"}
def read(d):
    s, sid, v = {}, None, set()
    for f in sorted(os.listdir(d)):
        if not f.endswith(".conllu"): continue
        for line in list(open(os.path.join(d, f), encoding="utf-8")) + ["\n"]:
            if not line.strip():
                if sid: s[sid] = v
                sid, v = None, set()
            elif line.startswith("# sent_id"):
                sid = line.split("=", 1)[1].strip().split("/")[0]
            elif line[0] != "#":
                c = line.rstrip("\n").split("\t")
                if len(c) == 10 and c[0].isdigit() and c[3] in ("VERB", "AUX") and c[2] != "_": v.add(c[2].lower())
    return s
def g2(k, a, b, n):
    def t(o, e): return o * math.log(o / e) if o else 0.0
    return 2 * (t(k, a * b / n) + t(a - k, a * (n - b) / n) + t(b - k, (n - a) * b / n) + t(n - a - b + k, (n - a) * (n - b) / n))
banks = {}
for tb in sorted(os.listdir(root)):
    if tb.startswith("UD_") and tb.endswith("-PUD") and tb[3:-4] in CODES: banks[CODES[tb[3:-4]]] = (tb, read(os.path.join(root, tb)))
en = banks["en"][1]
table = {"en": {"want": "given: want", "need": "given: need"}}
for code, (tb, s) in banks.items():
    if code == "en": continue
    ids = set(s) & set(en); n = len(ids)
    for word in ("want", "need"):
        target = {i for i in ids if word in en[i]}
        co, tot = Counter(), Counter()
        for i in ids:
            for l in s[i]:
                tot[l] += 1
                if i in target: co[l] += 1
        best = max(((g2(k, tot[l], len(target), n), l, k) for l, k in co.items() if k >= 3 and k * 5 >= tot[l] and k * n > tot[l] * len(target)), default=None)
        if best and best[0] > 10.83:
            where = sorted(i for i in target if best[1] in s[i])[:5]
            table.setdefault(code, {})[best[1]] = f"{tb}: in {best[2]} of the {len(target)} sentences whose English has {word} (G2 {best[0]:.0f}); e.g. {', '.join(where)}"
json.dump({"source": "Universal Dependencies PUD treebanks (parallel)", "verbs": dict(sorted(table.items()))}, open(out, "w"), ensure_ascii=False, indent=1)
print(len(table), "languages")
for c, v in sorted(table.items()):
    for l, why in v.items(): print(f"  {c}  {l:14s} {why[:130]}")
