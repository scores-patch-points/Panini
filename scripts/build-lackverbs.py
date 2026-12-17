#!/usr/bin/env python3
"""build-lackverbs.py: each language's verbs of wanting and needing, found in parallel text.

  python -I scripts/build-lackverbs.py <folder of UD treebanks> tables/ud-lackverbs.json [folder of Wiktionary API answers]

The PUD treebanks are the same sentences in many languages, sharing sentence ids. A language's verb for `want` is the verb lemma most associated (log-likelihood) with the sentences whose English has the
verb want; likewise need. A lemma is kept if it co-occurs in 3+ of those sentences, at least one in five of the sentences it is in are such sentences (or a light verb like be or do wins), and G2 > 10.83; the best one for each. The three numbers are typed: declared gaps. Every verb is kept with the sentence ids
it was found in. Nothing is typed in but the two English verbs.

Where the parallel text found no verb for a language and a sense, and a folder is given, the gap is filled from the English Wiktionary's translation tables: want "to desire", require "to need" (where Wiktionary files the
translations of need). The folder holds want.json and require.json as the MediaWiki API returns them (action=query, prop=revisions, rvprop=ids|timestamp|content, rvslots=main, format=json, formatversion=2). The first two
listed single words that are a VERB or AUX lemma 5+ times in that language's treebanks are kept, each with the page revision it came from."""
import json, math, os, re, sys, unicodedata
from collections import Counter, defaultdict
root, out = sys.argv[1], sys.argv[2]
wikt = sys.argv[3] if len(sys.argv) > 3 else None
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
def key(x):
    d = unicodedata.normalize("NFD", x.lower())
    return unicodedata.normalize("NFC", "".join(c for c in d if not (ord(c) in (0x300, 0x301, 0x304) or 0x591 <= ord(c) <= 0x5c7 or 0x64b <= ord(c) <= 0x652)))
def lemmas_of(name):
    n = Counter()
    for tb in sorted(os.listdir(root)):
        if not (tb.startswith(f"UD_{name}-") and os.path.isdir(os.path.join(root, tb))): continue
        for f in os.listdir(os.path.join(root, tb)):
            if not f.endswith(".conllu"): continue
            for line in open(os.path.join(root, tb, f), encoding="utf-8"):
                c = line.split("\t")
                if len(c) == 10 and c[3] in ("VERB", "AUX"): n[c[2].lower()] += 1
    by = {}
    for l, k in n.most_common():
        if k >= 5: by.setdefault(key(l), l)
    return by
if wikt:
    FILL = {"uk": "Ukrainian", "he": "Hebrew", "hu": "Hungarian", "et": "Estonian", "bg": "Bulgarian", "eu": "Basque", "ta": "Tamil", "ur": "Urdu", "la": "Latin", "it": "Italian", "pl": "Polish", "hi": "Hindi", "ar": "Arabic", "gl": "Galician"}
    have = {(c, "need" if " has need " in why else "want") for c, v in table.items() for why in v.values()}
    for word, page, sense in (("want", "want", "to desire"), ("need", "require", "to need")):
        p_ = json.load(open(os.path.join(wikt, page + ".json"), encoding="utf-8"))["query"]["pages"][0]; r = p_["revisions"][0]; t = r["slots"]["main"]["content"]
        m = re.search(r"\{\{trans-top[^|}]*\|" + re.escape(sense) + r"(?:\|[^\n]*)?\}\}", t)
        body = t[m.end():t.find("{{trans-bottom", m.end())]
        listed = defaultdict(list)
        for code, w in re.findall(r"\{\{tt?\+?\|([a-z-]+)\|([^|}]+)", body):
            w = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", w).strip()
            if w and " " not in w: listed[code].append(w)
        for code, name in FILL.items():
            if (code, word) in have: continue
            attested = lemmas_of(name); kept = 0
            for w in listed.get(code, []):
                l = attested.get(key(w))
                if not l or l in table.get(code, {}): continue
                table.setdefault(code, {})[l] = f"English Wiktionary, {p_['title']}, sense \"{sense}\", listed as {w}; https://en.wiktionary.org/w/index.php?oldid={r['revid']}"
                kept += 1
                if kept == 2: break
json.dump({"source": "Universal Dependencies PUD treebanks (parallel)" + ("; gaps filled from the English Wiktionary (CC BY-SA 4.0)" if wikt else ""), "verbs": dict(sorted(table.items()))}, open(out, "w"), ensure_ascii=False, indent=1)
print(len(table), "languages")
for c, v in sorted(table.items()):
    for l, why in v.items():
        if why.startswith("English Wiktionary"): print(f"  {c}  {l:14s} {why[:140]}")
