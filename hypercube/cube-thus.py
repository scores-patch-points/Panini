#!/usr/bin/env python3
"""cube-thus.py: the experiment registered in PREREG-CUBE-THUS.md.

  python hypercube/cube-thus.py --dump <kaikki English .jsonl> --out <dir>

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
S = {"MANNER": [("thus", "adv", "in this way or manner"), ("so", "adv", "in the same aformentioned manner")],
     "KIND": [("such", "det", "used to make a comparison with something implied by context")],
     "PLACE": [("here", "adv", "in, on, or at this place"), ("here", "adv", "to this place"), ("there", "adv", "in or at that place"), ("there", "adv", "to or into that place")],
     "TIME": [("now", "adv", "at the present time"), ("then", "adv", "at that time")],
     "REASON": [("therefore", "adv", "(archaic) for that or this reason"), ("therefore", "adv", "consequently; by consequence")],
     "THING": [("this", "det", "the (thing) here"), ("this", "pron", "the thing, item"), ("that", "det", "what is being indicated"), ("that", "pron", "that thing")]}
SKIP = {"pl", "eo", "io", "ia", "ie", "vo", "jbo", "nov", "tok", "qya", "sjn", "tlh"}
keys = ['"word": "%s"' % w for w in {e[0] for v in S.values() for e in v}]
T = {k: defaultdict(set) for k in S}; names = {}
def clean(w): return " ".join("".join(ch for ch in w.lower() if ch not in "?？¿!.,;؟‎‏").split())
with open(args.dump, encoding="utf-8") as f:
    for line in f:
        if not any(k in line for k in keys): continue
        d = json.loads(line)
        if d.get("lang_code") != "en": continue
        tr = list(d.get("translations") or [])
        for s in d.get("senses") or []: tr += s.get("translations") or []
        for k, entries in S.items():
            for word, pos, sense in entries:
                if d.get("word") != word or d.get("pos") != pos: continue
                for t in tr:
                    code = t.get("code") or t.get("lang_code"); w = clean(t.get("word") or "")
                    if code and code not in SKIP and w and t.get("sense", "").startswith(sense):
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
def compare(X, exclude_names=frozenset()):
    langs = sorted(l for l in set(T["MANNER"]) & set(T["KIND"]) & set(T[X]) if names.get(l, l) not in exclude_names)
    if len(langs) < 5: return {"languages": len(langs), "outcome": "unreached"}
    k = np.array([likeness(T["MANNER"][l], T["KIND"][l]) for l in langs]); x = np.array([likeness(T["MANNER"][l], T[X][l]) for l in langs]); d = k - x
    bs = d[rng.integers(0, len(d), (10000, len(d)))].mean(1); lo, hi = (float(z) for z in np.percentile(bs, [2.5, 97.5]))
    return {"languages": len(langs), "likenessToSuch": round(float(k.mean()), 3), "likenessToX": round(float(x.mean()), 3), "difference": round(float(d.mean()), 3), "interval": [round(lo, 3), round(hi, 3)],
            "closerToSuch": int((d > 0).sum()), "closerToX": int((d < 0).sum()), "tied": int((d == 0).sum()), "outcome": "held" if lo > 0 else "reversed" if hi < 0 else "not shown"}
XS = ("PLACE", "TIME", "REASON", "THING")
tests = {X: compare(X) for X in XS}
prior = {e["language"] for e in json.load(open(os.path.join(HERE, "RESULT-CUBE-HOW.json")))["languagesWithBoth"]}
fresh = {X: compare(X, prior) for X in XS}
held = [X for X, v in tests.items() if v["outcome"] == "held"]
verdict = "supported" if len(held) == 4 else "partial: holds against " + ", ".join(held) if held else "not supported"
both = sorted(set(T["MANNER"]) & set(T["KIND"]), key=lambda l: -likeness(T["MANNER"][l], T["KIND"][l]))
examples = [{"language": names.get(l, l), "thus": sorted(T["MANNER"][l])[:3], "such": sorted(T["KIND"][l])[:3], "likeness": round(likeness(T["MANNER"][l], T["KIND"][l]), 2)} for l in both]
out = {"code_commit": git("rev-parse", "HEAD"), "source": "kaikki.org English Wiktionary extract, translation tables", "verdict": verdict, "tests": tests, "languagesNotInTheHowRun": fresh, "languagesWithBoth": examples}
json.dump(out, open(os.path.join(args.out, "RESULT-CUBE-THUS.json"), "w"), indent=1, ensure_ascii=False)
def show(label, group):
    print(label)
    for X, v in group.items():
        if v["outcome"] == "unreached": print(f"  vs {X:7s} {v['languages']:3d} langs   too few"); continue
        print(f"  vs {X:7s} {v['languages']:3d} langs   such {v['likenessToSuch']:.3f}  {X.lower():6s} {v['likenessToX']:.3f}   diff {v['difference']:+.3f} {v['interval']}   closer {v['closerToSuch']}/{v['closerToX']}/{v['tied']}  {v['outcome']}")
print(out["code_commit"][:7], "VERDICT:", verdict)
show("all languages:", tests); show("only languages that were not in the how run:", fresh)
for e in examples[:18]: print(f"   {e['language'][:18]:18s} {e['likeness']:.2f}  thus: {', '.join(e['thus'])}   |   such: {', '.join(e['such'])}")
