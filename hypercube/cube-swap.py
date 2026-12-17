#!/usr/bin/env python3
"""cube-swap.py: the experiment registered in PREREG-CUBE-SWAP.md.

  UD_TREEBANKS=<folder> python hypercube/cube-swap.py --eval check|run --out <dir>

No path has a default. --eval run refuses unless this file is committed and unmodified. --eval check embeds 8 pairs and prints no scores."""
import argparse, json, os, subprocess, sys, urllib.request
from collections import defaultdict
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--out", required=True); ap.add_argument("--eval", required=True, choices=["check", "run"]); args = ap.parse_args()
root = os.environ.get("UD_TREEBANKS") or sys.exit("refused: set UD_TREEBANKS to the folder of UD treebanks")
repo = os.path.dirname(HERE)
git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
dirty = git("status", "--porcelain", "--", os.path.abspath(__file__))
if args.eval == "run" and dirty: sys.exit("refused: the real run is made only by committed, unmodified code")
os.makedirs(args.out, exist_ok=True)
def read(path):
    rows = []
    for line in list(open(path, encoding="utf-8")) + ["\n"]:
        if not line.strip():
            if rows: yield rows
            rows = []
        elif not line.startswith("#"):
            c = line.rstrip("\n").split("\t")
            if len(c) == 10 and c[0].isdigit():
                rows.append((c[1], c[3], int(c[6]) if c[6].isdigit() else 0, c[7].split(":")[0], "SpaceAfter=No" not in c[9].split("|")))
def text(rows, idx): return "".join(rows[i][0] + (" " if rows[i][4] else "") for i in idx).strip()
found, seen = [], set()
d = os.path.join(root, "UD_English-EWT")
for f in sorted(os.listdir(d)):
    if not f.endswith(".conllu"): continue
    for rows in read(os.path.join(d, f)):
        n = len(rows); kids = defaultdict(list)
        for k, r in enumerate(rows):
            if 0 < r[2] <= n: kids[r[2] - 1].append(k)
        def sub(i, stop=frozenset()):
            out, todo = set(), [i]
            while todo:
                j = todo.pop()
                if j in out: continue
                out.add(j); todo += [c for c in kids[j] if c not in stop]
            return out
        for i, r in enumerate(rows):
            h = r[2] - 1
            if not 0 <= h < n or r[3] != "conj" or r[1] != "VERB" or rows[h][1] != "VERB": continue
            cc = [c for c in kids[i] if rows[c][3] == "cc"]
            if len(cc) != 1 or rows[cc[0]][0].lower() != "and": continue
            if not all(any(rows[c][3] == "nsubj" for c in kids[u]) for u in (h, i)): continue
            stop = frozenset(c for c in kids[h] if rows[c][3] in ("conj", "cc", "punct", "parataxis", "discourse"))
            strip = {c for c in kids[i] if rows[c][3] in ("cc", "punct")}
            A = sorted(sub(h, stop)); B = sorted(sub(i, frozenset(strip | {c for c in kids[i] if rows[c][3] == "conj"})))
            ok = True
            for u in (A, B):
                if not 3 <= len(u) <= 15 or u[-1] - u[0] + 1 != len(u) or any(rows[j][1] == "PUNCT" for j in u): ok = False
            if not ok or A[-1] >= B[0]: continue
            gap = [j for j in range(A[-1] + 1, B[0]) if rows[j][1] != "PUNCT"]
            if gap != [cc[0]]: continue
            a, b = text(rows, A), text(rows, B)
            if (a.lower(), b.lower()) in seen: continue
            seen.add((a.lower(), b.lower())); found.append((a, b))
rng = np.random.default_rng(20261216)
use = [found[j] for j in rng.permutation(len(found))[:8 if args.eval == "check" else 600]]
COND = ["and", "but", "so", "because", "although", "when", "if", ""]
def emb(t):
    out = []
    for i in range(0, len(t), 64):
        q = urllib.request.Request("http://127.0.0.1:11434/api/embed", json.dumps({"model": "bge-m3", "input": t[i:i + 64]}).encode(), {"Content-Type": "application/json"})
        out += json.load(urllib.request.urlopen(q, timeout=600))["embeddings"]
    v = np.array(out); return v / np.linalg.norm(v, axis=1, keepdims=True)
texts = []
for a, b in use:
    texts += [a, b] + [" ".join(x for x in (a, c, b) if x) for c in COND]
V = emb(texts).reshape(len(use), 2 + len(COND), -1)
dA = 1 - np.einsum("nd,ncd->nc", V[:, 1], V[:, 2:]); dB = 1 - np.einsum("nd,ncd->nc", V[:, 0], V[:, 2:])
bal = np.minimum(dA, dB) / np.maximum(np.maximum(dA, dB), 1e-12); wA = dA / np.maximum(dA + dB, 1e-12)
c = {k: i for i, k in enumerate(COND)}; sub_ = [c[k] for k in ("because", "although", "when", "if")]
g2 = bal[:, c["and"]] - bal[:, sub_].mean(1)
tests = {"H1 and-so": bal[:, c["and"]] - bal[:, c["so"]], "H2 and-subordinators": g2,
         "H3 beyond the and-but swap": g2 - (bal[:, c["and"]] - bal[:, c["but"]]), "H4 weight on A": wA[:, sub_].mean(1) - wA[:, c["and"]]}
res = {}
for k, x in tests.items():
    bs = x[rng.integers(0, len(x), (5000, len(x)))].mean(1); lo, hi = (float(z) for z in np.percentile(bs, [2.5, 97.5]))
    res[k] = {"mean": round(float(x.mean()), 4), "interval": [round(lo, 4), round(hi, 4)], "pairsInPredictedDirectionPct": round(100 * float((x > 0).mean()), 1), "outcome": "held" if lo > 0 else "reversed" if hi < 0 else "not shown"}
h = {k[:2]: v["outcome"] == "held" for k, v in res.items()}
verdict = "the guess survives: the connector makes the clause inside" if h["H2"] and h["H3"] else "the balance moves, but no more than for any swap; not shown" if h["H2"] else "the guess is dead"
out = {"code_commit": git("rev-parse", "HEAD"), "code_dirty": bool(dirty), "model": "bge-m3", "pairsFound": len(found), "pairsUsed": len(use), "tests": res,
       "byConnector": {(k or "(nothing)"): {"balance": round(float(bal[:, i].mean()), 3), "weightOnFirstClause": round(float(wA[:, i].mean()), 3)} for k, i in c.items()}, "verdict": verdict}
if args.eval == "check": print("code check ran;", len(found), "pairs found")
else:
    json.dump(out, open(os.path.join(args.out, "RESULT-CUBE-SWAP.json"), "w"), indent=1); print(json.dumps(out, indent=1))
