#!/usr/bin/env python3
"""cube-flip.py: the experiment registered in PREREG-CUBE-FLIP.md.

  UD_TREEBANKS=<folder> python hypercube/cube-flip.py --out <dir>

No path has a default. Refuses unless this file is committed and unmodified."""
import argparse, json, os, subprocess, sys, urllib.request
from collections import defaultdict
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--out", required=True); args = ap.parse_args()
root = os.environ.get("UD_TREEBANKS") or sys.exit("refused: set UD_TREEBANKS to the folder of UD treebanks")
repo = os.path.dirname(HERE)
git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
dirty = git("status", "--porcelain", "--", os.path.abspath(__file__))
if dirty: sys.exit("refused: the run is made only by committed, unmodified code")
os.makedirs(args.out, exist_ok=True)
src = open(os.path.join(HERE, "cube-swap.py")).read()
exec(src[src.index("def read(path):"): src.index("rng = np.random.default_rng(20261216)")])
rng = np.random.default_rng(20261216)
use = [(a.lower(), b.lower()) for a, b in found]
exec(src[src.index("def emb(t):"): src.index("texts = []\nfor a, b in use:")])
CONN = ["and", "but", "because", "although", "when", "if"]
texts = []
for a, b in use:
    texts += [a, b] + [f"{c} {b}, {a}" for c in CONN] + [f"{c} {a}, {b}" for c in CONN]
V = emb(texts).reshape(len(use), 2 + 2 * len(CONN), -1)
dA = 1 - np.einsum("nd,ncd->nc", V[:, 1], V[:, 2:]); dB = 1 - np.einsum("nd,ncd->nc", V[:, 0], V[:, 2:])
wA = dA / np.maximum(dA + dB, 1e-12)
sub_ = [CONN.index(k) for k in ("because", "although", "when", "if")]; n = len(CONN)
def test(off, sign):
    x = wA[:, [off + i for i in sub_]].mean(1) - wA[:, off + CONN.index("and")]
    bs = x[rng.integers(0, len(x), (5000, len(x)))].mean(1); lo, hi = (float(z) for z in np.percentile(bs, [2.5, 97.5]))
    s = x * sign; slo, shi = (lo, hi) if sign > 0 else (-hi, -lo)
    return {"mean": round(float(x.mean()), 4), "interval": [round(lo, 4), round(hi, 4)], "pairsInPredictedDirectionPct": round(100 * float((s > 0).mean()), 1), "outcome": "held" if slo > 0 else "reversed" if shi < 0 else "not shown"}
t = {"H1 word on second clause, moved to front": test(0, +1), "H2 word on first clause": test(n, -1)}
o = [v["outcome"] for v in t.values()]
verdict = "it follows the word" if o == ["held", "held"] else "it was position" if o == ["reversed", "reversed"] else "partial"
out = {"code_commit": git("rev-parse", "HEAD"), "model": "bge-m3", "pairs": len(use), "tests": t,
       "weightOnA": {"conn b, a": {c: round(float(wA[:, i].mean()), 3) for i, c in enumerate(CONN)}, "conn a, b": {c: round(float(wA[:, n + i].mean()), 3) for i, c in enumerate(CONN)}}, "verdict": verdict}
json.dump(out, open(os.path.join(args.out, "RESULT-CUBE-FLIP.json"), "w"), indent=1); print(json.dumps(out, indent=1))
