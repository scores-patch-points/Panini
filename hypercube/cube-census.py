#!/usr/bin/env python3
"""cube-census.py: the experiment registered in PREREG-CUBE-CENSUS.md.

  UD_TREEBANKS=<folder> python hypercube/cube-census.py --eval fresh|heldout --out <dir>

No path has a default. --eval heldout refuses unless this file and cube-eot.py are committed and unmodified."""
import argparse, importlib.util, json, os, subprocess, sys
from collections import defaultdict
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--out", required=True); ap.add_argument("--eval", required=True, choices=["fresh", "heldout"]); args = ap.parse_args()
root = os.environ.get("UD_TREEBANKS") or sys.exit("refused: set UD_TREEBANKS to the folder of UD treebanks")
repo = os.path.dirname(HERE)
git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
dirty = git("status", "--porcelain", "--", os.path.abspath(__file__), os.path.join(HERE, "cube-eot.py"))
if args.eval == "heldout" and dirty: sys.exit("refused: the real run is made only by committed, unmodified code")
os.makedirs(args.out, exist_ok=True)
spec = importlib.util.spec_from_file_location("ea", os.path.join(HERE, "embedding-ablation.py")); ea = importlib.util.module_from_spec(spec); spec.loader.exec_module(ea)
src = open(os.path.join(HERE, "cube-eot.py")).read()
body = src[src.index("DRAWS, FIT, EVAL, MIN_FIT"): src.index("# ── choose one treebank per language")]
exec(body)   # the frozen reader, profile and pairing of the EOT experiment
prior = json.load(open(os.path.join(HERE, "RESULT-CUBE-EOT.json")))
split_eval = "dev" if args.eval == "fresh" else "test"
DRAWS = 200

# ── one signature direction per language and contrast, from train
dirs = {}
for lang, L in prior["languages"].items():
    cs = [c for c in ("tense", "mood") if c in L["fit"]]
    if not cs: continue
    tr = read(os.path.join(root, L["treebank"]), "train")
    for c in cs:
        ps = pairs(tr, c, FIT, (L["treebank"], c, "fit"))
        if len(ps) < MIN_FIT: continue
        P = [profile(*tr[p[0]], p[1]) for p, _ in ps]; N = [profile(*tr[n[0]], n[1]) for _, n in ps]
        cnt = defaultdict(lambda: [0, 0])
        for s in P:
            for f in s: cnt[f][0] += 1
        for s in N:
            for f in s: cnt[f][1] += 1
        k = len(ps); u = {}
        for f, (a_, b_) in cnt.items():
            p_ = (a_ + b_) / (2 * k); var = p_ * (1 - p_)
            if var > 0: u[f] = ((b_ - a_) / k) / var      # possible (the minus pole) is positive; divided by the feature's variance
        norm = np.sqrt(sum(x * x for x in u.values())) or 1
        dirs[(lang, c)] = {f: x / norm for f, x in u.items()}
def signature(exclude, structure=True):
    s, use = defaultdict(float), [d for (l, _), d in dirs.items() if l != exclude]
    for d in use:
        for f, x in d.items():
            if not structure and (f.startswith(("rel=", "headupos=", "upos=")) or "mark" in f): continue
            s[f] += x / len(use)
    return dict(s)
def score(sig, feats): return sum(sig.get(f, 0.0) for f in feats)
def auc(a_, b_): return float(ea.aucs(np.array([list(a_) + list(b_)], float), len(a_))[0])

# ── part 1: the four guesses, in English
def english():
    out = []
    for name in ("UD_English-EWT", "UD_English-GUM"):
        d = os.path.join(root, name)
        for sp in (("dev",) if args.eval == "fresh" else ("train", "dev", "test")): out += read(d, sp)
    return out
MODALS = {"can", "could", "will", "would", "may", "might", "should", "must"}
def select(sents):
    got = defaultdict(list)
    for rows, q in sents:
        kids = defaultdict(list)
        for k, r in enumerate(rows):
            if r[3] > 0: kids[r[3] - 1].append(r)
        for i, (lemma, upos, fe, head, rel) in enumerate(rows):
            if not (0 < head <= len(rows)): continue
            h = rows[head - 1][0]; marks = {r[0].lower() for r in kids[i] if r[4] == "mark"}; aux = [r for r in kids[i] if r[4] == "aux"]
            keys = []
            if rel == "xcomp" and upos == "VERB":
                if h in ("want", "hope", "wish", "plan", "intend"): keys.append(("want to leave", 0))
                if h in ("start", "begin", "continue", "manage", "stop"): keys.append(("want to leave", 1))
            if rel == "advcl":
                if "unless" in marks: keys.append(("unless it rains", 0))
                if "because" in marks: keys.append(("unless it rains", 1))
                if "to" in marks: keys.append(("to win the vote", 0))
                if "after" in marks: keys.append(("to win the vote", 1))
            if rel == "ccomp" and h in ("say", "tell", "think"):
                al = {r[0].lower() for r in aux}
                if "would" in al: keys.append(("she said he would go", 0))
                elif not (al & MODALS) and (fe.get("Tense") == "Past" or any(r[2].get("Tense") == "Past" for r in aux)): keys.append(("she said he would go", 1))
            if keys:
                p = profile(rows, q, i)
                for k in keys: got[k].append(p)
    return got
got = select(english()); guesses = {}
for g in ("want to leave", "unless it rains", "to win the vote", "she said he would go"):
    a_, b_ = got[(g, 0)], got[(g, 1)]; rec = {"n": [len(a_), len(b_)]}
    if min(len(a_), len(b_)) < 15: rec["unreached"] = True
    else:
        for label, st in (("full", True), ("withoutStructure", False)):
            sig = signature("English", st); sa = [score(sig, x) for x in a_]; sb = [score(sig, x) for x in b_]
            obs = auc(sa, sb); allv = np.array(sa + sb); r = ea.rng_for("census", g, label)
            null = [auc(*(lambda z: (z[: len(sa)], z[len(sa):]))(allv[r.permutation(len(allv))])) for _ in range(DRAWS)]
            rec[label] = {"auc": round(obs, 3), "shuffledMax": round(max(null), 3), "found": bool(obs > max(null))}
    guesses[g] = rec

# ── parts 2 and 3: every value, scored by the other languages' signature
FEATS = ("Mood", "VerbForm", "Aspect", "Voice", "Polarity", "Evident")
vals = defaultdict(dict)
for lang, L in prior["languages"].items():
    d = os.path.join(root, L["treebank"])
    if not files_of(d, split_eval): continue
    sents = read(d, split_eval); sig = signature(lang); by = defaultdict(list); allt = []
    for si, (rows, q) in enumerate(sents):
        for wi, r in enumerate(rows):
            if r[1] not in V: continue
            sc = score(sig, profile(rows, q, wi)); allt.append((sc, r[2]))
    keys = {(f, fe[f]) for _, fe in allt for f in FEATS if f in fe}
    for f, v in keys:
        a_ = [s for s, fe in allt if fe.get(f) == v]; b_ = [s for s, fe in allt if fe.get(f) != v]
        if len(a_) >= 30 and len(b_) >= 30: vals[f"{f}={v}"][lang] = auc(a_, b_)
table = sorted(({"value": k, "languages": len(x), "meanAuc": round(float(np.mean(list(x.values()))), 3), "above": sum(v > 0.5 for v in x.values())} for k, x in vals.items() if len(x) >= 3), key=lambda t: -t["meanAuc"])
get = {t["value"]: t["meanAuc"] for t in table}
POS = [v for v in ("Mood=Sub", "Mood=Pot", "Mood=Imp", "Mood=Irr", "Aspect=Prosp") if v in get]
ACT = [v for v in ("Aspect=Perf", "Aspect=Prog") if v in get]
part2 = {"possible": {v: get[v] for v in POS}, "actual": {v: get[v] for v in ACT}}
h3 = bool(POS and ACT and np.mean([get[v] for v in POS]) > np.mean([get[v] for v in ACT]) and all(get[v] < np.median([get[x] for x in POS]) for v in ACT))
found = sum(1 for x in guesses.values() if x.get("full", {}).get("found")); bare = sum(1 for x in guesses.values() if x.get("withoutStructure", {}).get("found"))
out = {"split": "held-out" if args.eval == "heldout" else "practice", "code_commit": git("rev-parse", "HEAD"), "code_dirty": bool(dirty), "signatureFrom": len(dirs),
       "guesses": guesses, "known": part2, "census": table, "summary": {"found": found, "foundWithoutStructure": bare, "H1": found >= 3, "H2": bare >= 2, "H3": h3}}
dest = os.path.join(args.out, "RESULT-CUBE-CENSUS" + ("" if args.eval == "heldout" else "-practice") + ".json")
json.dump(out, open(dest, "w"), indent=1)
print(out["split"], out["summary"])
for g, x in guesses.items(): print(f"  {g:22s}", x)
print("  known:", part2)
for t in table: print(f"  {t['value']:18s} {t['meanAuc']:.3f}  {t['above']}/{t['languages']} languages above chance")
