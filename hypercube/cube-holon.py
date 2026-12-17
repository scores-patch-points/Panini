#!/usr/bin/env python3
"""cube-holon.py: the experiment registered in PREREG-CUBE-HOLON.md.

  UD_TREEBANKS=<folder> python hypercube/cube-holon.py --eval fresh|heldout --out <dir>

No path has a default. --eval fresh scores dev files (a smoke test). --eval heldout refuses unless this file is committed and unmodified."""
import argparse, importlib.util, json, math, os, subprocess, sys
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
prior = json.load(open(os.path.join(HERE, "RESULT-CUBE-EOT.json")))
split_eval = "dev" if args.eval == "fresh" else "test"
def files_of(d, sp): return sorted(f for f in os.listdir(d) if f.endswith(".conllu") and (sp is None or ("-ud-" + sp) in f))
def read(d, sp):
    sents = []
    for f in files_of(d, sp):
        rows = []
        for line in open(os.path.join(d, f), encoding="utf-8"):
            if not line.strip():
                if rows: sents.append(rows)
                rows = []
            elif not line.startswith("#"):
                c = line.rstrip("\n").split("\t")
                if len(c) == 10 and c[0].isdigit():
                    fe = frozenset() if c[5] == "_" else frozenset(c[5].split("|"))
                    rows.append((c[3], fe, int(c[6]) if c[6].isdigit() else 0, c[7]))
        if rows: sents.append(rows)
    return sents
SKIP = {"cc", "mark", "case", "punct"}
def jac(a, b): return len(a & b) / len(a | b) if a | b else 0.0
def describe(rows, kids, size, i, h):
    a, b = rows[h], rows[i]
    rel = lambda k: {rows[j][3].split(":")[0] for j in kids[k] if j != i} - SKIP
    sa, sb = size[h] - (size[i] if rows[i][2] == h + 1 else 0), size[i]
    return [float(a[0] == b[0]), jac(a[1], b[1]), min(sa, sb) / max(sa, sb, 1), jac(rel(h), rel(i)), math.log1p(abs(i - h)), float(i > h)]
def pairs_in(rows):
    kids = defaultdict(list)
    for k, r in enumerate(rows):
        if 0 < r[2] <= len(rows): kids[r[2] - 1].append(k)
    size = [1] * len(rows)
    for k in range(len(rows)):
        j, hops = rows[k][2], 0
        while 0 < j <= len(rows) and hops < len(rows): size[j - 1] += 1; j = rows[j - 1][2]; hops += 1
    for i, r in enumerate(rows):
        h = r[2] - 1
        if h < 0 or h >= len(rows): continue
        base = r[3].split(":")[0]; hu, du = rows[h][0], r[0]
        kind = None
        if base == "conj" and hu == "VERB" and du == "VERB": kind = ("clause", 1)
        elif base in ("advcl", "ccomp") and hu == "VERB" and du == "VERB": kind = ("clause", 0)
        elif base == "conj" and hu == "NOUN" and du == "NOUN": kind = ("phrase", 1)
        elif base == "nmod" and hu == "NOUN" and du == "NOUN": kind = ("phrase", 0)
        elif base == "compound": kind = ("compound", 1 if ("coord" in r[3].lower() or "dvandva" in r[3].lower()) else 0)
        if kind: yield kind, describe(rows, kids, size, i, h)
def collect(sents, want, cap, key):
    got = defaultdict(list)
    for rows in sents:
        for (name, side), x in pairs_in(rows):
            if name in want: got[(name, side)].append(x)
    r = ea.rng_for(*key)
    return {k: np.array([v[j] for j in r.permutation(len(v))[:cap]]) for k, v in got.items()}
dirs, tests = {}, defaultdict(dict)
for lang, L in prior["languages"].items():
    d = os.path.join(root, L["treebank"])
    tr = collect(read(d, "train"), {"clause"}, 2000, (lang, "fit"))
    P, N = tr.get(("clause", 1), np.zeros((0, 6))), tr.get(("clause", 0), np.zeros((0, 6)))
    if len(P) >= 50 and len(N) >= 50:
        var = (P.var(0) + N.var(0)) / 2; u = (P.mean(0) - N.mean(0)) / np.where(var > 1e-9, var, np.inf)
        dirs[lang] = u / (np.linalg.norm(u) or 1)
    if files_of(d, split_eval):
        ev = collect(read(d, split_eval), {"clause", "phrase"}, 1500, (lang, "eval"))
        for name in ("clause", "phrase"):
            a, b = ev.get((name, 1)), ev.get((name, 0))
            if a is not None and b is not None and len(a) >= 30 and len(b) >= 30: tests[name][lang] = (a, b)
    print(lang, flush=True)
def axis(exclude): return np.mean([u for l, u in dirs.items() if l != exclude], 0)
def auc(u, a, b): return float(ea.aucs(np.concatenate([a @ u, b @ u])[None], len(a))[0])
def summary(name):
    T = tests[name]
    if len(T) < 3: return {"languages": len(T), "unreached": True}
    per = {l: auc(axis(l), a, b) for l, (a, b) in T.items()}; x = np.array(list(per.values()))
    r = ea.rng_for("holon", name); bs = x[r.integers(0, len(x), (2000, len(x)))].mean(1); lo, hi = (float(v) for v in np.percentile(bs, [2.5, 97.5]))
    null = [float(np.mean([auc(r.standard_normal(6), a, b) for a, b in T.values()])) for _ in range(200)]
    return {"languages": len(x), "mean": round(float(x.mean()), 3), "interval": [round(lo, 3), round(hi, 3)], "randomMax": round(max(null), 3), "above": int((x > 0.5).sum()), "abovePct": round(100 * float((x > 0.5).mean()), 1), "perLanguage": {l: round(v, 3) for l, v in sorted(per.items(), key=lambda z: -z[1])}}
clause, phrase = summary("clause"), summary("phrase")
comp = {}
ua = axis(None)
for name in sorted(os.listdir(root)):
    d = os.path.join(root, name)
    if not name.startswith("UD_") or not os.path.isdir(d): continue
    hit = False
    for f in files_of(d, None):
        with open(os.path.join(d, f), encoding="utf-8") as h:
            if any(("compound:coord" in l or "dvandva" in l) for l in h): hit = True; break
    if not hit: continue
    got = collect(read(d, None), {"compound"}, 3000, (name, "compound"))
    a, b = got.get(("compound", 1)), got.get(("compound", 0))
    if a is not None and b is not None and len(a) >= 15 and len(b) >= 15: comp[name] = {"n": [len(a), len(b)], "auc": round(auc(ua, a, b), 3)}
h0 = bool(not clause.get("unreached") and clause["mean"] > clause["randomMax"])
h1 = bool(not phrase.get("unreached") and phrase["interval"][0] > 0.5 and phrase["abovePct"] >= 70)
h2 = bool(not phrase.get("unreached") and phrase["mean"] > phrase["randomMax"])
h3 = None if not comp else bool(sum(c["auc"] > 0.5 for c in comp.values()) * 2 > len(comp))
verdict = "nothing to read: the gate failed" if not h0 else "a holon axis, to be retested below the word" if h1 and h2 else "a fact about clauses" if not h1 else "partial"
FE = ["same part of speech", "same morphology", "same size", "built the same way", "far apart", "second follows first"]
out = {"split": "test files" if args.eval == "heldout" else "smoke (dev files)", "code_commit": git("rev-parse", "HEAD"), "code_dirty": bool(dirty), "axis": {k: round(float(v), 3) for k, v in zip(FE, ua)},
       "clauses": clause, "phrases": phrase, "compounds": comp, "verdict": verdict, "summary": {"H0": h0, "H1": h1, "H2": h2, "H3": h3}}
dest = os.path.join(args.out, "RESULT-CUBE-HOLON" + ("" if args.eval == "heldout" else "-smoke") + ".json")
json.dump(out, open(dest, "w"), indent=1)
print(out["split"], out["code_commit"][:7], "dirty" if dirty else "clean", "VERDICT:", verdict, out["summary"])
print("  axis (alongside = +):", out["axis"])
for k, v in (("clauses", clause), ("phrases", phrase)): print(f"  {k}:", {a: b for a, b in v.items() if a != "perLanguage"})
print("  phrase languages:", phrase.get("perLanguage"))
print("  compounds:", comp)
