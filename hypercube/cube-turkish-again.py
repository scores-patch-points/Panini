#!/usr/bin/env python3
"""cube-turkish-again.py: the experiment registered in PREREG-CUBE-TURKISH-AGAIN.md.

  UD_TREEBANKS=<folder> python hypercube/cube-turkish-again.py --out <dir>

No path has a default. Refuses unless this file and cube-turkish-pairs.py are committed and unmodified."""
import argparse, importlib.util, json, os, subprocess, sys, urllib.request
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--out", required=True); args = ap.parse_args()
root = os.environ.get("UD_TREEBANKS") or sys.exit("refused: set UD_TREEBANKS to the folder of UD treebanks")
repo = os.path.dirname(HERE)
git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
if git("status", "--porcelain", "--", os.path.abspath(__file__), os.path.join(HERE, "cube-turkish-pairs.py")): sys.exit("refused: the run is made only by committed, unmodified code")
os.makedirs(args.out, exist_ok=True)
spec = importlib.util.spec_from_file_location("tp", os.path.join(HERE, "cube-turkish-pairs.py")); tp = importlib.util.module_from_spec(spec); spec.loader.exec_module(tp)
found, banks = tp.find(root)
rng = np.random.default_rng(20261216)
use = [found[j] for j in rng.permutation(len(found))[:400]]
def sentences(a, asa, b, bsa):
    return {"E1": (f"eğer {asa}, {b}", f"ve {a}, {b}"), "E2": (f"eğer {bsa}, {a}", f"ve {b}, {a}"), "E3": (f"{a}, eğer {bsa}", f"{a}, ve {b}"),
            "G1": (f"gerçi {a}, ama {b}", f"{a}, ama {b}"), "G2": (f"gerçi {b}, ama {a}", f"{b}, ama {a}"),
            "S1": (f"{asa}, {b}", f"{a}, {b}"), "S2": (f"{bsa}, {a}", f"{b}, {a}")}
SIGN = {"E1": -1, "E2": +1, "E3": +1, "G1": -1, "G2": +1, "S1": -1, "S2": +1}
NAME = {"E1": "eğer on first clause", "E2": "eğer on second clause, at front", "E3": "eğer on second clause, after", "G1": "gerçi...ama on first", "G2": "gerçi...ama on second, at front", "S1": "suffix alone, on first", "S2": "suffix alone, on second, at front"}
def emb(t):
    out = []
    for i in range(0, len(t), 64):
        q = urllib.request.Request("http://127.0.0.1:11434/api/embed", json.dumps({"model": "bge-m3", "input": t[i:i + 64]}).encode(), {"Content-Type": "application/json"})
        out += json.load(urllib.request.urlopen(q, timeout=600))["embeddings"]
    v = np.array(out); return v / np.linalg.norm(v, axis=1, keepdims=True)
keys = list(SIGN); texts = []
for (a, asa), (b, bsa) in use:
    s = sentences(a, asa, b, bsa); texts += [a, b] + [x for k in keys for x in s[k]]
V = emb(texts).reshape(len(use), 2 + 2 * len(keys), -1)
dA = 1 - np.einsum("nd,ncd->nc", V[:, 1], V[:, 2:]); dB = 1 - np.einsum("nd,ncd->nc", V[:, 0], V[:, 2:])
wA = dA / np.maximum(dA + dB, 1e-12)
res = {}
for i, k in enumerate(keys):
    x = wA[:, 2 * i] - wA[:, 2 * i + 1]; sign = SIGN[k]
    bs = x[rng.integers(0, len(x), (5000, len(x)))].mean(1); lo, hi = (float(z) for z in np.percentile(bs, [2.5, 97.5]))
    slo, shi = (lo, hi) if sign > 0 else (-hi, -lo)
    res[k] = {"what": NAME[k], "predicted": "up" if sign > 0 else "down", "mean": round(float(x.mean()), 4), "interval": [round(lo, 4), round(hi, 4)], "pairsInPredictedDirectionPct": round(100 * float((x * sign > 0).mean()), 1), "outcome": "held" if slo > 0 else "reversed" if shi < 0 else "not shown"}
e = [res[k]["outcome"] == "held" for k in ("E1", "E2")]
verdict = "demotion replicates in Turkish" if all(e) else "partial" if any(e) else "it does not replicate in Turkish, with grammatical sentences"
out = {"code_commit": git("rev-parse", "HEAD"), "model": "bge-m3", "pairs": len(use), "treebanks": banks, "verdict": verdict, "tests": res}
json.dump(out, open(os.path.join(args.out, "RESULT-CUBE-TURKISH-AGAIN.json"), "w"), indent=1, ensure_ascii=False)
print(len(use), "pairs  VERDICT:", verdict)
for k, v in res.items(): print(f"  {k} {v['what']:34s} {v['predicted']:4s} {v['mean']:+.4f} {v['interval']}  {v['pairsInPredictedDirectionPct']:5.1f}%  {v['outcome']}")
