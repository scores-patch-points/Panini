#!/usr/bin/env python3
"""cube-word.py: the experiment registered in PREREG-CUBE-WORD.md.

  UD_TREEBANKS=<folder> python hypercube/cube-word.py --out <dir>

No path has a default. Refuses unless this file is committed and unmodified."""
import argparse, importlib.util, json, math, os, subprocess, sys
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
spec = importlib.util.spec_from_file_location("ea", os.path.join(HERE, "embedding-ablation.py")); ea = importlib.util.module_from_spec(spec); spec.loader.exec_module(ea)
prior = json.load(open(os.path.join(HERE, "RESULT-CUBE-EOT.json")))
src = open(os.path.join(HERE, "cube-holon.py")).read()
exec(src[src.index("def files_of(d, sp):"): src.index("dirs, tests = {}, defaultdict(dict)")])
dirs = {}
for lang, L in prior["languages"].items():
    tr = collect(read(os.path.join(root, L["treebank"]), "train"), {"clause"}, 2000, (lang, "fit"))
    P, N = tr.get(("clause", 1), np.zeros((0, 6))), tr.get(("clause", 0), np.zeros((0, 6)))
    if len(P) >= 50 and len(N) >= 50:
        P[:, 5] = 0; N[:, 5] = 0
        var = (P.var(0) + N.var(0)) / 2; u = (P.mean(0) - N.mean(0)) / np.where(var > 1e-9, var, np.inf)
        dirs[lang] = u / (np.linalg.norm(u) or 1)
def axis(exclude): return np.mean([u for l, u in dirs.items() if l != exclude], 0)
ALONG = {"coord", "redup", "svc", "conj", "dvandva"}
def compounds(d):
    out = []
    for f in files_of(d, None):
        rows = []
        for line in list(open(os.path.join(d, f), encoding="utf-8", errors="replace")) + ["\n"]:
            if not line.strip():
                for i, r in enumerate(rows):
                    h = r[3] - 1
                    if r[4].split(":")[0] == "compound" and 0 <= h < len(rows):
                        a, b = rows[h], r; la, lb = len(a[0]), len(b[0])
                        out.append((set(r[4].split(":")[1:]) & ALONG, [float(a[1] == b[1]), jac(a[2], b[2]), min(la, lb) / max(la, lb, 1), 0.0, math.log1p(abs(i - h)), 0.0], bool(a[2]) and bool(b[2]), i, h, rows))
                rows = []
            elif not line.startswith("#"):
                c = line.rstrip("\n").split("\t")
                if len(c) == 10 and c[0].isdigit():
                    rows.append((c[1], c[3], frozenset() if c[5] == "_" else frozenset(c[5].split("|")), int(c[6]) if c[6].isdigit() else 0, c[7]))
    res = []
    for sub, x, both, i, h, rows in out:
        rel = lambda k, o: {rr[4].split(":")[0] for j, rr in enumerate(rows) if rr[3] == k + 1 and j != o} - SKIP
        x[3] = jac(rel(h, i), rel(i, h)); res.append((sub, x, both))
    return res
def auc(u, a, b): return float(ea.aucs(np.concatenate([a @ u, b @ u])[None], len(a))[0])
banks = {}
for name in sorted(os.listdir(root)):
    d = os.path.join(root, name)
    if not name.startswith("UD_") or not os.path.isdir(d): continue
    hit = False
    for f in files_of(d, None):
        with open(os.path.join(d, f), encoding="utf-8", errors="replace") as h_:
            if any(any(("compound:" + t) in l for t in ALONG) for l in h_): hit = True; break
    if not hit: continue
    cs = compounds(d); r = ea.rng_for(name, "word")
    cs = [cs[j] for j in r.permutation(len(cs))]
    within = np.array([x for s, x, _ in cs if not s][:1500])
    if len(within) < 15: continue
    lang = name[3:].split("-")[0]; rec = {"language": lang, "both_marked": round(float(np.mean([b for _, _, b in cs])), 3), "kinds": {}}
    for kind, want in (("all", ALONG), ("redup", {"redup"}), ("svc", {"svc"})):
        al = np.array([x for s, x, _ in cs if s & want][:1500])
        if len(al) >= 15: rec["kinds"][kind] = {"n": [len(al), len(within)], "auc": round(auc(axis(lang), al, within), 3), "_a": al, "_b": within, "_u": axis(lang)}
    if rec["kinds"]: banks[name] = rec
main = {k: v for k, v in banks.items() if "Sanskrit" not in k}
def summary(kind):
    T = [v["kinds"][kind] for v in main.values() if kind in v["kinds"]]
    if len(T) < 3: return {"treebanks": len(T), "unreached": True}
    x = np.array([t["auc"] for t in T]); r = ea.rng_for("word", kind)
    bs = x[r.integers(0, len(x), (2000, len(x)))].mean(1); lo, hi = (float(v) for v in np.percentile(bs, [2.5, 97.5]))
    null = [float(np.mean([auc(r.standard_normal(6), t["_a"], t["_b"]) for t in T])) for _ in range(200)]
    return {"treebanks": len(x), "mean": round(float(x.mean()), 3), "interval": [round(lo, 3), round(hi, 3)], "randomMax": round(max(null), 3), "above": int((x > 0.5).sum()), "abovePct": round(100 * float((x > 0.5).mean()), 1)}
S_ = {k: summary(k) for k in ("all", "redup", "svc")}
xs = np.array([v["both_marked"] for v in main.values() if "all" in v["kinds"]]); ys = np.array([v["kinds"]["all"]["auc"] for v in main.values() if "all" in v["kinds"]])
rho = float(np.corrcoef(xs, ys)[0, 1]) if len(xs) > 3 and xs.std() > 0 else None; r = ea.rng_for("word-h4")
rmax = max(float(np.corrcoef(xs, r.permutation(ys))[0, 1]) for _ in range(200)) if rho is not None else None
h1 = bool(not S_["all"].get("unreached") and S_["all"]["interval"][0] > 0.5 and S_["all"]["abovePct"] >= 70)
h2 = bool(not S_["all"].get("unreached") and S_["all"]["mean"] > S_["all"]["randomMax"])
h3 = bool(not S_["svc"].get("unreached") and S_["svc"]["interval"][0] > 0.5)
h4 = bool(rho is not None and rho > rmax)
verdict = "it stops at the word" if not h1 else "it goes inside the word" if h2 and h3 else "it reaches reduplication and no further is shown" if h2 else "partial"
table = {k: {"both_marked": v["both_marked"], **{kk: {"n": z["n"], "auc": z["auc"]} for kk, z in v["kinds"].items()}} for k, v in banks.items()}
out = {"code_commit": git("rev-parse", "HEAD"), "summaries": S_, "endings": {"correlation": rho, "shuffledMax": rmax}, "verdict": verdict, "summary": {"H1": h1, "H2": h2, "H3": h3, "H4": h4}, "treebanks": table}
json.dump(out, open(os.path.join(args.out, "RESULT-CUBE-WORD.json"), "w"), indent=1)
print(out["code_commit"][:7], "VERDICT:", verdict, out["summary"])
for k, v in S_.items(): print(f"  {k:6s}", v)
print("  endings:", out["endings"])
for k, v in sorted(table.items(), key=lambda z: -z[1].get("all", {}).get("auc", 0)):
    print(f"  {k[3:]:34s} endings {v['both_marked']:.2f}  " + "  ".join(f"{kk} {z['auc']:.2f}" for kk, z in v.items() if isinstance(z, dict)))
