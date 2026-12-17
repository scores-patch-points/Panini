#!/usr/bin/env python3
"""cube-control.py: the experiment registered in PREREG-CUBE-CONTROL.md.

  UD_TREEBANKS=<folder> python hypercube/cube-control.py --out <dir>

No path has a default. Refuses unless committed and unmodified."""
import argparse, importlib.util, json, os, subprocess, sys, urllib.request
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--out", required=True); args = ap.parse_args()
root = os.environ.get("UD_TREEBANKS") or sys.exit("refused: set UD_TREEBANKS to the folder of UD treebanks")
repo = os.path.dirname(HERE)
git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
if git("status", "--porcelain", "--", os.path.abspath(__file__)): sys.exit("refused: the run is made only by committed, unmodified code")
os.makedirs(args.out, exist_ok=True)
spec = importlib.util.spec_from_file_location("tp", os.path.join(HERE, "cube-turkish-pairs.py")); tp = importlib.util.module_from_spec(spec); spec.loader.exec_module(tp)
found, banks = tp.find(root)
MIS = ("mış", "miş", "muş", "müş")
found = [p for p in found if not p[0][0].endswith(MIS) and not p[1][0].endswith(MIS)]
def evidential(s):
    v = [c for c in s if c in "aeıioöuü"][-1]
    h = {"a": "ı", "ı": "ı", "e": "i", "i": "i", "o": "u", "u": "u", "ö": "ü", "ü": "ü"}[v]
    return s + ("y" if s[-1] in "aeıioöuü" else "") + "m" + h + "ş"
rng = np.random.default_rng(20261217)
use = [found[j] for j in rng.permutation(len(found))[:400]]
def marks(plain, sa):
    m = evidential(plain)
    return {"-sA (if)": sa, "-mIş (apparently)": m, "eğer -sA": "eğer " + sa, "belki -mIş": "belki " + m,
            "belki (maybe)": "belki " + plain, "galiba (probably)": "galiba " + plain, "herhalde (presumably)": "herhalde " + plain}
names = list(marks("geldi", "geldiyse"))
texts = []
for (a, asa), (b, bsa) in use:
    ma, mb = marks(a, asa), marks(b, bsa)
    texts += [a, b, f"{a}, {b}", f"{b}, {a}"] + [f"{ma[k]}, {b}" for k in names] + [f"{mb[k]}, {a}" for k in names]
def emb(t):
    out = []
    for i in range(0, len(t), 64):
        q = urllib.request.Request("http://127.0.0.1:11434/api/embed", json.dumps({"model": "bge-m3", "input": t[i:i + 64]}).encode(), {"Content-Type": "application/json"})
        out += json.load(urllib.request.urlopen(q, timeout=600))["embeddings"]
    v = np.array(out); return v / np.linalg.norm(v, axis=1, keepdims=True)
n = len(names)
V = emb(texts).reshape(len(use), 4 + 2 * n, -1)
dA = 1 - np.einsum("nd,ncd->nc", V[:, 1], V[:, 2:]); dB = 1 - np.einsum("nd,ncd->nc", V[:, 0], V[:, 2:])
wA = dA / np.maximum(dA + dB, 1e-12)
first = wA[:, [0]] - wA[:, 2:2 + n]; second = wA[:, 2 + n:] - wA[:, [1]]
shrink = (first + second) / 2; ix = {k: i for i, k in enumerate(names)}
def interval(x):
    bs = x[rng.integers(0, len(x), (5000, len(x)))].mean(1); return [round(float(z), 4) for z in np.percentile(bs, [2.5, 97.5])]
tests = {}
for key, (p, m) in {"C1 -sA beyond -mIş": ("-sA (if)", "-mIş (apparently)"), "C2 eğer -sA beyond belki -mIş": ("eğer -sA", "belki -mIş")}.items():
    x = shrink[:, ix[p]] - shrink[:, ix[m]]; lo, hi = interval(x)
    tests[key] = {"mean": round(float(x.mean()), 4), "interval": [lo, hi], "pairsInPredictedDirectionPct": round(100 * float((x > 0).mean()), 1), "outcome": "held" if lo > 0 else "reversed" if hi < 0 else "not shown"}
h = [v["outcome"] == "held" for v in tests.values()]
verdict = "it is not just touching the clause" if all(h) else "partial" if any(h) else "the demotion result is not supported"
out = {"code_commit": git("rev-parse", "HEAD"), "model": "bge-m3", "split": "REUSED pairs", "pairs": len(use), "verdict": verdict, "tests": tests,
       "shrinkage": {k: {"points": round(100 * float(shrink[:, i].mean()), 2), "interval": [round(100 * z, 2) for z in interval(shrink[:, i])], "firstClause": round(100 * float(first[:, i].mean()), 2), "secondClause": round(100 * float(second[:, i].mean()), 2)} for k, i in ix.items()}}
json.dump(out, open(os.path.join(args.out, "RESULT-CUBE-CONTROL.json"), "w"), indent=1, ensure_ascii=False)
print(len(use), "pairs  VERDICT:", verdict)
for k, v in out["shrinkage"].items(): print(f"  {k:24s} shrinks {v['points']:+6.2f} points  {v['interval']}   first {v['firstClause']:+6.2f}  second {v['secondClause']:+6.2f}")
for k, v in tests.items(): print(f"  {k:30s} {v['mean']:+.4f} {v['interval']}  {v['pairsInPredictedDirectionPct']:5.1f}%  {v['outcome']}")
