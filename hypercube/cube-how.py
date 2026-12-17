#!/usr/bin/env python3
"""cube-how.py: the experiment registered in PREREG-CUBE-HOW.md.

  python hypercube/cube-how.py --dump <kaikki English .jsonl> --out <dir>

No path has a default. Refuses unless committed and unmodified."""
import argparse, json, os, subprocess, sys
from collections import defaultdict
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--dump", required=True); ap.add_argument("--out", required=True); args = ap.parse_args()
repo = os.path.dirname(HERE)
git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
if git("status", "--porcelain", "--", os.path.abspath(__file__)): sys.exit("refused: the run is made only by committed, unmodified code")
os.makedirs(args.out, exist_ok=True)
SENSES = {"MANNER": ("how", "in what manner"), "KIND": ("what kind of", ""), "PERSON": ("who", "who? (interrogative pronoun)"), "PLACE": ("where", "at what place; to what place; from what place"),
          "TIME": ("when", "at what time, as a direct question"), "REASON": ("why", "(interrogative) for what reason"), "THING": ("what", "what? (interrogative pronoun)")}
keys = ['"word": "%s"' % w for w, _ in SENSES.values()]
T = {k: defaultdict(set) for k in SENSES}; names = {}
def clean(w): return " ".join("".join(ch for ch in w.lower() if ch not in "?？¿!.,;؟‎‏").split())
with open(args.dump, encoding="utf-8") as f:
    for line in f:
        if not any(k in line for k in keys): continue
        d = json.loads(line)
        if d.get("lang_code") != "en": continue
        tr = list(d.get("translations") or [])
        for s in d.get("senses") or []: tr += s.get("translations") or []
        for k, (word, sense) in SENSES.items():
            if d.get("word") != word: continue
            for t in tr:
                code = t.get("code") or t.get("lang_code"); w = clean(t.get("word") or "")
                if code and w and t.get("sense", "").startswith(sense):
                    T[k][code].add(w); names[code] = t.get("lang") or code
def likeness(A, B):
    best = 0.0
    for a in A:
        for b in B:
            n = 0
            for x, y in zip(a, b):
                if x != y: break
                n += 1
            best = max(best, n / max(len(a), len(b)))
    return best
rng = np.random.default_rng(20261217)
def compare(X):
    langs = sorted(set(T["MANNER"]) & set(T["KIND"]) & set(T[X]))
    k = np.array([likeness(T["MANNER"][l], T["KIND"][l]) for l in langs]); x = np.array([likeness(T["MANNER"][l], T[X][l]) for l in langs]); d = k - x
    bs = d[rng.integers(0, len(d), (10000, len(d)))].mean(1); lo, hi = (float(z) for z in np.percentile(bs, [2.5, 97.5]))
    return {"languages": len(langs), "likenessToWhatKind": round(float(k.mean()), 3), "likenessToX": round(float(x.mean()), 3), "difference": round(float(d.mean()), 3), "interval": [round(lo, 3), round(hi, 3)],
            "closerToWhatKind": int((d > 0).sum()), "closerToX": int((d < 0).sum()), "tied": int((d == 0).sum()), "outcome": "held" if lo > 0 else "reversed" if hi < 0 else "not shown"}
tests = {X: compare(X) for X in ("PERSON", "PLACE", "TIME", "REASON")}
held = [X for X, v in tests.items() if v["outcome"] == "held"]
verdict = "how is closer to 'what kind' than to any other question tested" if len(held) == 4 else "partial: holds against " + ", ".join(held) if held else "the idea is not supported"
ident = {}
for X in ("KIND", "THING", "PERSON", "PLACE", "TIME", "REASON"):
    L = set(T["MANNER"]) & set(T[X]); hit = sorted(l for l in L if T["MANNER"][l] & T[X][l]); ident[X] = {"same": len(hit), "of": len(L)}
both = sorted(set(T["MANNER"]) & set(T["KIND"]), key=lambda l: -likeness(T["MANNER"][l], T["KIND"][l]))
examples = [{"language": names.get(l, l), "how": sorted(T["MANNER"][l])[:3], "what kind of": sorted(T["KIND"][l])[:3], "likeness": round(likeness(T["MANNER"][l], T["KIND"][l]), 2)} for l in both]
out = {"code_commit": git("rev-parse", "HEAD"), "source": "kaikki.org English Wiktionary extract, translation tables", "verdict": verdict, "tests": tests, "againstThing": compare("THING"), "identicalWord": ident, "languagesWithBoth": examples}
json.dump(out, open(os.path.join(args.out, "RESULT-CUBE-HOW.json"), "w"), indent=1, ensure_ascii=False)
print(out["code_commit"][:7], "VERDICT:", verdict)
for X, v in {**tests, "THING (description)": out["againstThing"]}.items(): print(f"  vs {X:20s} {v['languages']:3d} langs   what-kind {v['likenessToWhatKind']:.3f}  {X.split()[0].lower():7s} {v['likenessToX']:.3f}   diff {v['difference']:+.3f} {v['interval']}   closer {v['closerToWhatKind']}/{v['closerToX']}/{v['tied']}  {v['outcome']}")
print("  same identical word as how:", {k: f"{v['same']} of {v['of']}" for k, v in ident.items()})
for e in examples[:15]: print(f"   {e['language'][:18]:18s} {e['likeness']:.2f}  how: {', '.join(e['how'])}   |   what kind of: {', '.join(e['what kind of'])}")
