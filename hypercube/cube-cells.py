#!/usr/bin/env python3
"""cube-cells.py: the experiment registered in PREREG-CUBE-CELLS.md.

  UD_TREEBANKS=<folder> python hypercube/cube-cells.py --out <dir>

No path has a default. Refuses unless committed and unmodified."""
import argparse, importlib.util, json, os, subprocess, sys, urllib.request
from collections import defaultdict
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--out", required=True); args = ap.parse_args()
root = os.environ.get("UD_TREEBANKS") or sys.exit("refused: set UD_TREEBANKS to the folder of UD treebanks")
repo = os.path.dirname(HERE)
git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
if git("status", "--porcelain", "--", os.path.abspath(__file__)): sys.exit("refused: the run is made only by committed, unmodified code")
os.makedirs(args.out, exist_ok=True)
def english():
    g = {"os": os, "defaultdict": defaultdict, "root": root}
    s = open(os.path.join(HERE, "cube-swap.py")).read()
    exec(s[s.index("def read(path):"): s.index("rng = np.random.default_rng(20261216)")], g)
    return [(a.lower(), b.lower()) for a, b in g["found"]]
spec = importlib.util.spec_from_file_location("fp", os.path.join(HERE, "cube-four-pairs.py")); fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
CELLS = ["own, asserted", "own, not asserted", "inside, asserted", "inside, not asserted"]
L = {"English": (english, ", ", [["actually", "in fact", "indeed"], ["maybe", "perhaps", "possibly"], ["because", "although", "since"], ["if", "unless", "supposing"]]),
     "Indonesian": (lambda: fp.find(root, "Indonesian")[0], ", ", [["sebenarnya", "memang", "sungguh"], ["mungkin", "barangkali", "agaknya"], ["karena", "meskipun", "sebab"], ["jika", "kalau", "seandainya"]]),
     "Persian": (lambda: fp.find(root, "Persian")[0], "، ", [["در واقع", "واقعاً", "حقیقتاً"], ["شاید", "احتمالاً", "گویا"], ["چون", "اگرچه", "زیرا"], ["اگر", "چنانچه", "مگر اینکه"]])}
def emb(t):
    out = []
    for i in range(0, len(t), 64):
        q = urllib.request.Request("http://127.0.0.1:11434/api/embed", json.dumps({"model": "bge-m3", "input": t[i:i + 64]}).encode(), {"Content-Type": "application/json"})
        out += json.load(urllib.request.urlopen(q, timeout=600))["embeddings"]
    v = np.array(out); return v / np.linalg.norm(v, axis=1, keepdims=True)
out = {"code_commit": git("rev-parse", "HEAD"), "model": "bge-m3", "split": "REUSED pairs", "languages": {}}
for lang, (get, comma, cells) in L.items():
    found = get(); rng = np.random.default_rng(20261217)
    use = [found[j] for j in rng.permutation(len(found))[:400]]
    words = [w for c in cells for w in c]; n = len(words)
    texts = []
    for a, b in use:
        texts += [a, b, f"{a}{comma}{b}", f"{b}{comma}{a}"] + [f"{w} {a}{comma}{b}" for w in words] + [f"{w} {b}{comma}{a}" for w in words]
    V = emb(texts).reshape(len(use), 4 + 2 * n, -1)
    dA = 1 - np.einsum("nd,ncd->nc", V[:, 1], V[:, 2:]); dB = 1 - np.einsum("nd,ncd->nc", V[:, 0], V[:, 2:])
    wA = dA / np.maximum(dA + dB, 1e-12)
    sh = ((wA[:, [0]] - wA[:, 2:2 + n]) + (wA[:, 2 + n:] - wA[:, [1]])) / 2
    cell = sh.reshape(len(use), 4, 3).mean(2)
    def test(i):
        x = cell[:, i] - cell[:, 0]
        bs = x[rng.integers(0, len(x), (5000, len(x)))].mean(1); lo, hi = (float(z) for z in np.percentile(bs, [2.5, 97.5]))
        return {"points": round(100 * float(x.mean()), 2), "interval": [round(100 * lo, 2), round(100 * hi, 2)], "pairsInPredictedDirectionPct": round(100 * float((x > 0).mean()), 1), "outcome": "held" if lo > 0 else "reversed" if hi < 0 else "not shown"}
    t = {"F1 inside, claim kept": test(2), "F2 claim dropped, not inside": test(1)}
    h = [v["outcome"] == "held" for v in t.values()]
    verdict = {(True, True): "two separate things", (True, False): "it is holon", (False, True): "it was possible/actual all along", (False, False): "neither"}[tuple(h)]
    rec = {"pairs": len(use), "verdict": verdict, "tests": t,
           "cells": {c: {"shrinks": round(100 * float(cell[:, i].mean()), 2), "words": {w: round(100 * float(sh[:, 3 * i + j].mean()), 2) for j, w in enumerate(cells[i])}} for i, c in enumerate(CELLS)}}
    out["languages"][lang] = rec
    print(f"== {lang}  {len(use)} pairs  {verdict}", flush=True)
    for c, v in rec["cells"].items(): print(f"   {c:22s} shrinks {v['shrinks']:+6.2f}   " + "  ".join(f"{w} {x:+.2f}" for w, x in v["words"].items()), flush=True)
    for k, v in t.items(): print(f"   {k:30s} {v['points']:+6.2f} {v['interval']}  {v['pairsInPredictedDirectionPct']:5.1f}%  {v['outcome']}", flush=True)
json.dump(out, open(os.path.join(args.out, "RESULT-CUBE-CELLS.json"), "w"), indent=1, ensure_ascii=False)
