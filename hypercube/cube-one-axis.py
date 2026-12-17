#!/usr/bin/env python3
"""cube-one-axis.py: the experiment registered in PREREG-CUBE-ONE-AXIS.md.

  UD_TREEBANKS=<folder> python hypercube/cube-one-axis.py --data <SaCTI folder> --eval dev|test --out <dir>

No path has a default. --eval test scores UD test files and the SaCTI train file, and refuses unless this file is committed and unmodified. --eval dev is a small check that the code runs."""
import argparse, hashlib, json, os, subprocess, sys, urllib.request
from collections import Counter, defaultdict
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--data", required=True); ap.add_argument("--out", required=True); ap.add_argument("--eval", required=True, choices=["dev", "test"]); args = ap.parse_args()
root = os.environ.get("UD_TREEBANKS") or sys.exit("refused: set UD_TREEBANKS to the folder of UD treebanks")
repo = os.path.dirname(HERE)
git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
dirty = git("status", "--porcelain", "--", os.path.abspath(__file__))
if args.eval == "test" and dirty: sys.exit("refused: the real run is made only by committed, unmodified code")
os.makedirs(args.out, exist_ok=True)
dev = args.eval == "dev"
BANKS = "English-EWT German-GSD Chinese-GSD Turkish-BOUN Hindi-HDTB Finnish-TDT Persian-Seraji Indonesian-GSD Korean-Kaist".split()
if dev: BANKS = ["English-EWT", "Chinese-GSD"]
CAP, MIN = (15, 5) if dev else (200, 60)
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
def text(rows, keep):
    return "".join(rows[i][0] + (" " if rows[i][4] else "") for i in sorted(keep)).strip()
SIZES = {"sentences": ("VERB", {"conj"}, {"advcl", "ccomp"}), "phrases": ("NOUN", {"conj"}, {"nmod"})}
def ud_items(rows):
    n = len(rows)
    if n > 60: return
    kids = defaultdict(list)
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
        if not 0 <= h < n: continue
        for size, (pos, along, within) in SIZES.items():
            if rows[h][1] != pos or r[1] != pos or r[3] not in along | within: continue
            stop = frozenset(c for c in kids[h] if rows[c][3] in along | within)
            B = sub(i); A = sub(h, stop | {i})
            drop = {k for k in range(n) if rows[k][1] == "PUNCT"} | {c for u in (h, i) for c in kids[u] if rows[c][3] in ("cc", "mark", "case")}
            for c in list(drop):
                if rows[c][1] != "PUNCT": drop |= sub(c)
            A -= drop; B -= drop; full = set(range(n)) - drop
            if not A or not B or A & B: continue
            ts = [text(rows, full), text(rows, full - A), text(rows, full - B)]
            if not all(ts): continue
            la, lb = len(text(rows, A).replace(" ", "")), len(text(rows, B).replace(" ", ""))
            yield size, {"pos": r[3] in along, "ratio": min(la, lb) / max(la, lb, 1), "texts": ts}
def emb(t):
    out = []
    for i in range(0, len(t), 64):
        q = urllib.request.Request("http://127.0.0.1:11434/api/embed", json.dumps({"model": "bge-m3", "input": t[i:i + 64]}).encode(), {"Content-Type": "application/json"})
        out += json.load(urllib.request.urlopen(q, timeout=600))["embeddings"]
    v = np.array(out); return v / np.linalg.norm(v, axis=1, keepdims=True)
def measure(items):
    V = emb([t for i in items for t in i["texts"]]).reshape(len(items), 3, -1)
    dA = 1 - (V[:, 0] * V[:, 1]).sum(1); dB = 1 - (V[:, 0] * V[:, 2]).sum(1)
    x = np.minimum(dA, dB) / np.maximum(np.maximum(dA, dB), 1e-12)
    ratio = np.array([i["ratio"] for i in items])
    return {"x": x, "pos": np.array([i["pos"] for i in items]), "ratio": ratio, "b": np.minimum((ratio * 10).astype(int), 9)}
def pairs(x, p, n): return (x[p][:, None] > x[n][None, :]).sum() + 0.5 * (x[p][:, None] == x[n][None, :]).sum()
def auc(x, pos, b=None):
    if b is None: return float(pairs(x, pos, ~pos) / (pos.sum() * (~pos).sum()))
    num = den = 0.0
    for k in np.unique(b):
        p, n = pos & (b == k), ~pos & (b == k)
        if p.any() and n.any(): num += pairs(x, p, n); den += p.sum() * n.sum()
    return float(num / den) if den else 0.5
def shuffled(pos, b, r):
    q = pos.copy()
    for k in np.unique(b):
        w = np.where(b == k)[0]; q[w] = q[r.permutation(w)]
    return q
rng = np.random.default_rng(20261216)
got = {s: {} for s in SIZES}
for bank in BANKS:
    d = os.path.join(root, "UD_" + bank)
    pool = defaultdict(list)
    for f in sorted(os.listdir(d)):
        if f.endswith(f"-ud-{args.eval}.conllu"):
            for rows in read(os.path.join(d, f)):
                for size, it in ud_items(rows): pool[(size, it["pos"])].append(it)
    for size in SIZES:
        sides = [pool[(size, p)] for p in (True, False)]
        sides = [[s[j] for j in rng.permutation(len(s))[:CAP]] for s in sides]
        if min(map(len, sides)) >= MIN: got[size][bank] = measure(sides[0] + sides[1])
    print(bank, {s: (len(pool[(s, True)]), len(pool[(s, False)])) for s in SIZES}, flush=True)
words, seen = {"Dvandva": [], "Tatpurusha": []}, set()
name = "dev" if dev else "train"
path = os.path.join(args.data, name + ".conll"); sha = hashlib.sha256(open(path, "rb").read()).hexdigest()
if not sha.startswith({"dev": "5ec5d1fc", "train": "9a7aa8cf"}[name]): sys.exit("refused: the file is not the registered one")
for block in open(path, encoding="utf-8").read().split("\n\n"):
    rows = [l.split("\t") for l in block.strip().split("\n") if l.strip()]
    if len(rows) < 2: continue
    ws, target, label = [r[1] for r in rows[:-1]], rows[-1][1], rows[-1][7]
    parts = target.split("-")
    if label not in words or len(parts) != 2 or not all(parts) or target not in ws: continue
    k = ws.index(target); L_ = [w.replace("-", "") for w in ws[:k]]; R_ = [w.replace("-", "") for w in ws[k + 1:]]
    a, b = parts; s = lambda mid: " ".join(L_ + mid + R_)
    if (target, s([a, b])) in seen: continue
    seen.add((target, s([a, b])))
    words[label].append({"pos": label == "Dvandva", "ratio": min(len(a), len(b)) / max(len(a), len(b)), "texts": [s([a, b]), s([b]), s([a])]})
caps = {"Dvandva": 15, "Tatpurusha": 30} if dev else {"Dvandva": 600, "Tatpurusha": 1200}
wi = [w[j] for l, w in words.items() for j in rng.permutation(len(w))[:caps[l]]]
W_ = measure(wi)
def over_languages(T):
    if len(T) < 2: return {"languages": len(T), "unreached": True, "pass": False}
    per = {l: auc(t["x"], t["pos"], t["b"]) for l, t in T.items()}; v = np.array(list(per.values()))
    bs = v[rng.integers(0, len(v), (2000, len(v)))].mean(1); lo, hi = (float(z) for z in np.percentile(bs, [2.5, 97.5]))
    null = [float(np.mean([auc(t["x"], shuffled(t["pos"], t["b"], rng), t["b"]) for t in T.values()])) for _ in range(20 if dev else 1000)]
    return {"languages": len(v), "mean": round(float(v.mean()), 3), "interval": [round(lo, 3), round(hi, 3)], "shuffledMax": round(max(null), 3), "lengthAlone": round(float(np.mean([auc(t["ratio"], t["pos"]) for t in T.values()])), 3),
            "above": int((v > 0.5).sum()), "perLanguage": {l: round(z, 3) for l, z in sorted(per.items(), key=lambda q: -q[1])}, "pass": bool(lo > 0.5 and v.mean() > max(null))}
res = {s: over_languages(got[s]) for s in SIZES}
x, pos, b = W_["x"], W_["pos"], W_["b"]; o = auc(x, pos, b); bs = []
for _ in range(100 if dev else 2000):
    j = rng.integers(0, len(x), len(x)); bs.append(auc(x[j], pos[j], b[j]))
lo, hi = (float(z) for z in np.percentile(bs, [2.5, 97.5]))
null = [auc(x, shuffled(pos, b, rng), b) for _ in range(20 if dev else 1000)]
res["words"] = {"n": [int(pos.sum()), int((~pos).sum())], "mean": round(o, 3), "interval": [round(lo, 3), round(hi, 3)], "shuffledMax": round(max(null), 3), "lengthAlone": round(auc(W_["ratio"], pos), 3), "pass": bool(lo > 0.5 and o > max(null))}
ok = [k for k, v in res.items() if v["pass"]]
verdict = "one measure from the sentence to the inside of the word" if len(ok) == 3 else "holds for: " + (", ".join(ok) or "none")
out = {"split": "UD test + SaCTI train" if not dev else "code check", "code_commit": git("rev-parse", "HEAD"), "code_dirty": bool(dirty), "model": "bge-m3", "sizes": res, "verdict": verdict}
json.dump(out, open(os.path.join(args.out, "RESULT-CUBE-ONE-AXIS" + ("-check" if dev else "") + ".json"), "w"), indent=1)
print(json.dumps(out, indent=1) if not dev else "code check ran")
