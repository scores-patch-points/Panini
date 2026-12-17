#!/usr/bin/env python3
"""build-polarity-words.py: how each language spells bare polarity in a reply, from the English Wiktionary.

  python -I scripts/build-polarity-words.py <folder of API answers> tables/polarity-words.json

The folder holds yes.json and no-translations.json as the MediaWiki API returns them (action=query, prop=revisions, rvprop=ids|timestamp|content, rvslots=main, format=json, formatversion=2). Taken: the first three single
words listed for each language under yes "word used to indicate agreement or acceptance" and no "used to show disagreement or negation" (three is typed: a declared gap). Every word keeps the page revision it came from."""
import json, os, re, sys
src, out = sys.argv[1], sys.argv[2]
table, pages = {}, []
for sign, f, sense, own in (("+", "yes.json", "word used to indicate agreement or acceptance", "yes"), ("-", "no-translations.json", "used to show disagreement or negation", "no")):
    p = json.load(open(os.path.join(src, f), encoding="utf-8"))["query"]["pages"][0]; r = p["revisions"][0]; t = r["slots"]["main"]["content"]
    m = re.search(r"\{\{trans-top[^|}]*\|" + re.escape(sense) + r"(?:\|[^\n]*)?\}\}", t)
    body = t[m.end():t.find("{{trans-bottom", m.end())]
    where = f"https://en.wiktionary.org/w/index.php?oldid={r['revid']}"; pages.append({"title": p["title"], "sense": sense, "url": where})
    table.setdefault("en", {}).setdefault(sign, {})[own] = where
    for code, w in re.findall(r"\{\{tt?\+?\|([a-z-]+)\|([^|}]+)", body):
        w = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", w).strip()
        slot = table.setdefault(code, {}).setdefault(sign, {})
        if w and " " not in w and len(slot) < 3 and w not in slot: slot[w] = where
json.dump({"source": "English Wiktionary (CC BY-SA 4.0)", "pages": pages, "words": dict(sorted(table.items()))}, open(out, "w"), ensure_ascii=False, indent=0)
print(len(table), "languages")
for c in "en it pl uk he hi ar hu et bg eu gl ta ur la".split():
    v = table.get(c, {}); print(f"  {c}   +  {', '.join(v.get('+', {})) or '-'}     -  {', '.join(v.get('-', {})) or '-'}")
