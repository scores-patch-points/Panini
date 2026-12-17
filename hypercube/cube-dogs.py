#!/usr/bin/env python3
"""cube-dogs.py: the experiment registered in PREREG-CUBE-DOGS.md.

  UD_TREEBANKS=<folder> python hypercube/cube-dogs.py --eval fresh|heldout --out <dir>

No path has a default. --eval fresh reads dev files only (a smoke test). --eval heldout refuses unless this file is committed and unmodified."""
import argparse, importlib.util, json, os, subprocess, sys
from collections import defaultdict
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--out", required=True); ap.add_argument("--eval", required=True, choices=["fresh", "heldout"]); args = ap.parse_args()
root = os.environ.get("UD_TREEBANKS") or sys.exit("refused: set UD_TREEBANKS to the folder of UD treebanks")
repo = os.path.dirname(HERE)
git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
dirty = git("status", "--porcelain", "--", os.path.abspath(__file__))
if args.eval == "heldout" and dirty: sys.exit("refused: the real run is made only by committed, unmodified code")
os.makedirs(args.out, exist_ok=True)
spec = importlib.util.spec_from_file_location("ea", os.path.join(HERE, "embedding-ablation.py")); ea = importlib.util.module_from_spec(spec); spec.loader.exec_module(ea)
src = open(os.path.join(HERE, "cube-eot.py")).read()
exec(src[src.index("DRAWS, FIT, EVAL, MIN_FIT"): src.index("# ── choose one treebank per language")])
prior = json.load(open(os.path.join(HERE, "RESULT-CUBE-EOT.json")))
MIN, BOOT = 30, 2000
dirs = {}
for lang, L in prior["languages"].items():
    cs = [c for c in ("tense", "mood") if c in L["fit"]]
    if not cs: continue
    tr = read(os.path.join(root, L["treebank"]), "train")
    for c in cs:
        ps = pairs(tr, c, FIT, (L["treebank"], c, "fit"))
        if len(ps) < MIN_FIT: continue
        cnt = defaultdict(lambda: [0, 0])
        for p, n in ps:
            for f in profile(*tr[p[0]], p[1]): cnt[f][0] += 1
            for f in profile(*tr[n[0]], n[1]): cnt[f][1] += 1
        k = len(ps); u = {}
        for f, (a_, b_) in cnt.items():
            p_ = (a_ + b_) / (2 * k); var = p_ * (1 - p_)
            if var > 0: u[f] = ((b_ - a_) / k) / var
        norm = np.sqrt(sum(x * x for x in u.values())) or 1
        dirs[(lang, c)] = {f: x / norm for f, x in u.items()}
def signature(exclude):
    s, use = defaultdict(float), [d for (l, _), d in dirs.items() if l != exclude]
    for d in use:
        for f, x in d.items(): s[f] += x / len(use)
    return dict(s)
def kind_of(rows, k):
    kids = [r for r in rows if r[3] == k + 1]
    det = [r for r in kids if r[4] == "det"]; num = any(r[4] == "nummod" and r[1] == "NUM" for r in kids)
    poss = any(r[4] == "nmod" and (r[2].get("Poss") == "Yes" or r[1] == "PRON") for r in kids)
    if num and not det: return "counted"
    if not num and any(r[2].get("Definite") == "Def" for r in det): return "definite"
    if not num and not det and not poss: return "bare"
    return None
def auc(a_, b_): return float(ea.aucs(np.array([list(a_) + list(b_)], float), len(a_))[0])
per = {}
for lang, L in prior["languages"].items():
    d = os.path.join(root, L["treebank"]); sig = signature(lang); got = defaultdict(list)
    for sp in (("dev",) if args.eval == "fresh" else ("train", "dev", "test")):
        if not files_of(d, sp): continue
        for rows, q in read(d, sp):
            for k, (lemma, upos, fe, head, rel) in enumerate(rows):
                if rel != "nsubj" or upos != "NOUN" or fe.get("Number") != "Plur" or not (0 < head <= len(rows)): continue
                kind = kind_of(rows, k)
                if not kind: continue
                feats = {f for f in profile(rows, q, head - 1) if not f.startswith(("grand=nsubj>", "child=nsubj:PronType"))}
                got[kind].append(sum(sig.get(f, 0.0) for f in feats))
    rec = {"n": {k: len(got[k]) for k in ("counted", "bare", "definite")}}
    for other in ("counted", "definite"):
        if len(got["bare"]) >= MIN and len(got[other]) >= MIN: rec[f"bare_vs_{other}"] = round(auc(got["bare"], got[other]), 3)
    per[lang] = rec
def summary(key):
    x = np.array([r[key] for r in per.values() if key in r])
    if len(x) < 3: return {"languages": len(x), "unreached": True}
    r = ea.rng_for("dogs", key); bs = x[r.integers(0, len(x), (BOOT, len(x)))].mean(1); lo, hi = (float(v) for v in np.percentile(bs, [2.5, 97.5]))
    return {"languages": len(x), "mean": round(float(x.mean()), 3), "interval": [round(lo, 3), round(hi, 3)], "asPredicted": int((x > 0.5).sum()), "asPredictedPct": round(100 * float((x > 0.5).mean()), 1)}
c, t = summary("bare_vs_counted"), summary("bare_vs_definite")
lo, hi = c.get("interval", [0, 1])
verdict = "unreached" if c.get("unreached") else "they split" if lo > 0.5 else "the reverse of the prediction" if hi < 0.5 else "no split found"
out = {"split": "all splits of each scored treebank" if args.eval == "heldout" else "smoke (dev files)", "code_commit": git("rev-parse", "HEAD"), "code_dirty": bool(dirty),
       "bare_vs_counted": c, "bare_vs_definite": t, "verdict": verdict,
       "summary": {"H1": bool(not c.get("unreached") and lo > 0.5), "H2": bool(c.get("asPredictedPct", 0) >= 70), "H3": bool(not t.get("unreached") and t["interval"][0] > 0.5)}, "languages": per}
dest = os.path.join(args.out, "RESULT-CUBE-DOGS" + ("" if args.eval == "heldout" else "-smoke") + ".json")
json.dump(out, open(dest, "w"), indent=1)
print(out["split"], out["code_commit"][:7], "dirty" if dirty else "clean", "VERDICT:", verdict, out["summary"])
print("  dogs vs three dogs:", c); print("  dogs vs the dogs:  ", t)
for l, r in sorted(per.items(), key=lambda z: -z[1].get("bare_vs_counted", -1)):
    if "bare_vs_counted" in r or "bare_vs_definite" in r: print(f"  {l:20s} {r}")
