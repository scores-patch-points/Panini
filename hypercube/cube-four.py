#!/usr/bin/env python3
"""cube-four.py: the experiment registered in PREREG-CUBE-FOUR.md.

  UD_TREEBANKS=<folder> python hypercube/cube-four.py --eval check|run --out <dir>

No path has a default. --eval run refuses unless this file and cube-four-pairs.py are committed and unmodified. --eval check prints the sentences for one pair per language and embeds nothing."""
import argparse, importlib.util, json, os, subprocess, sys, urllib.request
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--out", required=True); ap.add_argument("--eval", required=True, choices=["check", "run"]); args = ap.parse_args()
root = os.environ.get("UD_TREEBANKS") or sys.exit("refused: set UD_TREEBANKS to the folder of UD treebanks")
repo = os.path.dirname(HERE)
git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
dirty = git("status", "--porcelain", "--", os.path.abspath(__file__), os.path.join(HERE, "cube-four-pairs.py"))
if args.eval == "run" and dirty: sys.exit("refused: the real run is made only by committed, unmodified code")
os.makedirs(args.out, exist_ok=True)
spec = importlib.util.spec_from_file_location("fp", os.path.join(HERE, "cube-four-pairs.py")); fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
CFG = {"Indonesian": ("dan", ["karena", "meskipun", "ketika", "jika"], " ", ", "),
       "Persian": ("و", ["چون", "اگرچه", "وقتی", "اگر"], " ", "، "),
       "Chinese": ("而且", ["因為", "雖然", "如果"], "", "，")}
def conditions(lang, a, b):
    """texts[0] = without A, texts[1] = without B, then named joined sentences; tests = {name: (plus conditions, minus condition, predicted sign)}"""
    if lang == "Turkish":
        texts = [b, a["bare"]]; S = ["IncA", "sA", "AlI"]
        joined = {k: a[k] + " " + b for k in ["Ip"] + S}
        return texts, joined, {"T1 subordinating suffixes": (S, "Ip", -1), "T2 -sA, same length": (["sA"], "Ip", -1)}
    co, subs, sp, comma = CFG[lang]
    texts = [b, a]; joined = {}
    for c in [co] + subs:
        joined["mid:" + c] = (a + sp + c + sp + b) if lang != "Chinese" else a + comma + c + b
        joined["frontB:" + c] = c + sp + b + comma + a
        joined["frontA:" + c] = c + sp + a + comma + b
    tests = {"H1 second clause wears it": (["mid:" + s for s in subs], "mid:" + co, +1),
             "H2 second clause wears it, moved to front": (["frontB:" + s for s in subs], "frontB:" + co, +1),
             "H3 first clause wears it": (["frontA:" + s for s in subs], "frontA:" + co, -1)}
    if lang == "Chinese":
        joined["both:so"] = "因為" + a + "，所以" + b; joined["both:and"] = "因為" + a + "，而且" + b
        tests["H4 both marked (secondary)"] = (["both:so"], "both:and", -1)
    return texts, joined, tests
def emb(t):
    out = []
    for i in range(0, len(t), 64):
        q = urllib.request.Request("http://127.0.0.1:11434/api/embed", json.dumps({"model": "bge-m3", "input": t[i:i + 64]}).encode(), {"Content-Type": "application/json"})
        out += json.load(urllib.request.urlopen(q, timeout=600))["embeddings"]
    v = np.array(out); return v / np.linalg.norm(v, axis=1, keepdims=True)
out = {"code_commit": git("rev-parse", "HEAD"), "code_dirty": bool(dirty), "model": "bge-m3", "languages": {}}
for lang in fp.LANGS:
    found, banks = fp.find(root, lang)
    rng = np.random.default_rng(20261216)
    use = [found[j] for j in rng.permutation(len(found))[:400]]
    if args.eval == "check":
        texts, joined, _ = conditions(lang, *use[0]); print(f"== {lang}\n   without A: {texts[0]}\n   without B: {texts[1]}")
        for k, v in joined.items(): print(f"   {k:16s} {v}")
        continue
    built = [conditions(lang, a, b) for a, b in use]
    names = list(built[0][1]); tests = built[0][2]
    V = emb([t for texts, joined, _ in built for t in texts + list(joined.values())]).reshape(len(use), 2 + len(names), -1)
    dA = 1 - np.einsum("nd,ncd->nc", V[:, 0], V[:, 2:]); dB = 1 - np.einsum("nd,ncd->nc", V[:, 1], V[:, 2:])
    wA = dA / np.maximum(dA + dB, 1e-12); ix = {k: i for i, k in enumerate(names)}
    res = {}
    for name, (plus, minus, sign) in tests.items():
        x = wA[:, [ix[p] for p in plus]].mean(1) - wA[:, ix[minus]]
        bs = x[rng.integers(0, len(x), (5000, len(x)))].mean(1); lo, hi = (float(z) for z in np.percentile(bs, [2.5, 97.5]))
        slo, shi = (lo, hi) if sign > 0 else (-hi, -lo)
        res[name] = {"predicted": "up" if sign > 0 else "down", "mean": round(float(x.mean()), 4), "interval": [round(lo, 4), round(hi, 4)], "pairsInPredictedDirectionPct": round(100 * float((x * sign > 0).mean()), 1), "outcome": "held" if slo > 0 else "reversed" if shi < 0 else "not shown"}
    main = [v["outcome"] == "held" for k, v in res.items() if not k.startswith("H4")]
    verdict = "replicates" if all(main) else "partial" if any(main) else "does not replicate"
    out["languages"][lang] = {"pairs": len(use), "treebanks": banks, "verdict": verdict, "tests": res, "weightOnA": {k: round(float(wA[:, i].mean()), 3) for k, i in ix.items()}}
    print(f"== {lang}  {len(use)} pairs  {verdict}", flush=True)
    for k, v in res.items(): print(f"   {k:44s} {v['predicted']:4s} {v['mean']:+.4f} {v['interval']}  {v['pairsInPredictedDirectionPct']:5.1f}%  {v['outcome']}", flush=True)
if args.eval == "run": json.dump(out, open(os.path.join(args.out, "RESULT-CUBE-FOUR.json"), "w"), indent=1, ensure_ascii=False)
