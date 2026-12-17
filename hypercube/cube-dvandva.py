#!/usr/bin/env python3
"""cube-dvandva.py: the experiment registered in PREREG-CUBE-DVANDVA.md.

  python hypercube/cube-dvandva.py --data <folder with train/dev/test .conll> --eval dev|test --out <dir>

No path has a default. --eval test refuses unless this file is committed and unmodified."""
import argparse, hashlib, json, os, subprocess, sys, urllib.request
from collections import Counter
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--data", required=True); ap.add_argument("--out", required=True); ap.add_argument("--eval", required=True, choices=["dev", "test"]); args = ap.parse_args()
repo = os.path.dirname(HERE)
git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
dirty = git("status", "--porcelain", "--", os.path.abspath(__file__))
if args.eval == "test" and dirty: sys.exit("refused: the real run is made only by committed, unmodified code")
path = os.path.join(args.data, args.eval + ".conll")
sha = hashlib.sha256(open(path, "rb").read()).hexdigest()
if not sha.startswith({"dev": "5ec5d1fc", "test": "a5b6b686"}[args.eval]): sys.exit("refused: the file is not the registered one")
os.makedirs(args.out, exist_ok=True)
items, seen, skipped = [], set(), Counter()
for block in open(path, encoding="utf-8").read().split("\n\n"):
    rows = [l.split("\t") for l in block.strip().split("\n") if l.strip()]
    if len(rows) < 2: continue
    words, target, label = [r[1] for r in rows[:-1]], rows[-1][1], rows[-1][7]
    parts = target.split("-")
    if len(parts) != 2 or not all(parts): skipped["not two members"] += 1; continue
    if target not in words: skipped["not found in sentence"] += 1; continue
    k = words.index(target); left = [w.replace("-", "") for w in words[:k]]; right = [w.replace("-", "") for w in words[k + 1:]]
    a, b = parts; s = lambda mid: " ".join(left + mid + right)
    key = (target, s([a, b]))
    if key in seen: skipped["duplicate"] += 1; continue
    seen.add(key)
    items.append({"label": label, "compound": target, "la": len(a), "lb": len(b), "texts": [s([a, b]), s([b]), s([a])]})
rng = np.random.default_rng(20261216)
tat = [i for i in items if i["label"] == "Tatpurusha"]
tat = [tat[j] for j in rng.permutation(len(tat))[:2000]]
def cap(l):
    g = [i for i in items if i["label"] == l]; return [g[j] for j in rng.permutation(len(g))[:2000]]
use = cap("Dvandva") + tat + cap("Bahuvrihi") + cap("Avyayibhava")
def emb(t):
    out = []
    for i in range(0, len(t), 64):
        r = urllib.request.Request("http://127.0.0.1:11434/api/embed", json.dumps({"model": "bge-m3", "input": t[i:i + 64]}).encode(), {"Content-Type": "application/json"})
        out += json.load(urllib.request.urlopen(r, timeout=300))["embeddings"]
    v = np.array(out); return v / np.linalg.norm(v, axis=1, keepdims=True)
V = emb([t for i in use for t in i["texts"]]).reshape(len(use), 3, -1)
dA = 1 - (V[:, 0] * V[:, 1]).sum(1); dB = 1 - (V[:, 0] * V[:, 2]).sum(1)
bal = np.minimum(dA, dB) / np.maximum(np.maximum(dA, dB), 1e-12)
lab = np.array([i["label"] for i in use]); la = np.array([i["la"] for i in use]); lb = np.array([i["lb"] for i in use])
ratio = np.minimum(la, lb) / np.maximum(la, lb); bins = np.minimum((ratio * 10).astype(int), 9)
def pairs(x, p, n): return (x[p][:, None] > x[n][None, :]).sum() + 0.5 * (x[p][:, None] == x[n][None, :]).sum()
def auc(x, pos, b=None):
    if b is None: return float(pairs(x, pos, ~pos) / (pos.sum() * (~pos).sum()))
    num = den = 0.0
    for k in np.unique(b):
        p, n = pos & (b == k), ~pos & (b == k)
        if p.any() and n.any(): num += pairs(x, p, n); den += p.sum() * n.sum()
    return float(num / den)
m = np.isin(lab, ["Dvandva", "Tatpurusha"]); x, pos, b, rt = bal[m], lab[m] == "Dvandva", bins[m], ratio[m]
obs = auc(x, pos, b); bs = []
for _ in range(2000):
    j = rng.integers(0, len(x), len(x))
    if pos[j].any() and (~pos[j]).any(): bs.append(auc(x[j], pos[j], b[j]))
lo, hi = (float(v) for v in np.percentile(bs, [2.5, 97.5]))
null = []
for _ in range(1000):
    q = pos.copy()
    for k in np.unique(b):
        w = np.where(b == k)[0]; q[w] = q[rng.permutation(w)]
    null.append(auc(x, q, b))
t3 = (lab == "Tatpurusha") & (la >= lb); hit = (dB > dA)[t3].astype(float)
hb = [hit[rng.integers(0, len(hit), len(hit))].mean() for _ in range(2000)] if len(hit) else [0]
l3, u3 = (float(v) for v in np.percentile(hb, [2.5, 97.5]))
h1 = bool(lo > 0.5); h2 = bool(obs > max(null)); h3 = bool(len(hit) and l3 > 0.5)
out = {"split": args.eval, "code_commit": git("rev-parse", "HEAD"), "code_dirty": bool(dirty), "data_sha256": sha, "model": "bge-m3",
       "n": dict(Counter(lab.tolist())), "skipped": dict(skipped),
       "balance": {"stratifiedAUC": round(obs, 3), "interval": [round(lo, 3), round(hi, 3)], "shuffledMax": round(max(null), 3), "unstratifiedAUC": round(auc(x, pos), 3), "lengthAloneAUC": round(auc(rt, pos), 3)},
       "headMovesMore": {"n": int(t3.sum()), "share": round(float(hit.mean()), 3) if len(hit) else None, "interval": [round(l3, 3), round(u3, 3)]},
       "medianBalance": {l: round(float(np.median(bal[lab == l])), 3) for l in sorted(set(lab))},
       "verdict": "visible inside the word by ablation" if h1 and h2 else "not shown with this embedder", "summary": {"H1": h1, "H2": h2, "H3": h3}}
json.dump(out, open(os.path.join(args.out, "RESULT-CUBE-DVANDVA" + ("" if args.eval == "test" else "-practice") + ".json"), "w"), indent=1, ensure_ascii=False)
print(json.dumps(out, indent=1, ensure_ascii=False))
