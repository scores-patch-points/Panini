#!/usr/bin/env python3
"""cube-subject.py: the experiment registered in PREREG-CUBE-SUBJECT.md.

  UD_TREEBANKS=<folder> python hypercube/cube-subject.py --eval fresh|heldout --out <dir>

No path has a default. --eval heldout refuses unless this file is committed and unmodified."""
import argparse, importlib.util, json, os, subprocess, sys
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
src = open(os.path.join(HERE, "cube-eot.py")).read()
exec(src[src.index("DRAWS, FIT, EVAL, MIN_FIT"): src.index("# ── choose one treebank per language")])
prior = json.load(open(os.path.join(HERE, "RESULT-CUBE-EOT.json")))
split_eval = "dev" if args.eval == "fresh" else "test"
DRAWS, BOOT, MIN_TOK, MIN_LANG = 200, 2000, 30, 3
AXES = {  # axis: (hide, {contrast: (upos, feature, positive, negative, extra filter on either pole)})
    "possible_actual": ((), {"tense": (V, "Tense", "Fut", "Past", None), "mood": (V, "Mood", "Cnd", "Ind", "pres")}),
    "one_many": ((":Number=",), {"number_verb": (V, "Number", "Plur", "Sing", None), "number_noun": (("NOUN",), "Number", "Plur", "Sing", None)}),
    "inside_outside": ((":Person=", ":PronType="), {"person": (V, "Person", "3", "1", None)}),
}
def has_subject(rows, i):
    lemma, upos, fe, head, rel = rows[i]
    a = head - 1 if (upos == "AUX" or rel in ("aux", "cop")) and 0 < head <= len(rows) else i
    if rows[a][1] == "NOUN" and upos == "NOUN": a = rows[a][3] - 1 if rows[a][4] in ("nsubj", "csubj", "obj", "obl", "iobj") and rows[a][3] > 0 else a
    return any(r[3] == a + 1 and r[4] in ("nsubj", "csubj") for r in rows)
def hide(feats, pats): return feats if not pats else {f for f in feats if not any(p in f for p in pats)}
def make_pairs(sents, spec_, cap, key):
    upos_ok, feat, plus, minus, extra = spec_
    cells = defaultdict(lambda: {plus: [], minus: []})
    for si, (rows, q) in enumerate(sents):
        for wi, (lemma, upos, fe, head, rel) in enumerate(rows):
            v = fe.get(feat)
            if upos not in upos_ok or v not in (plus, minus): continue
            if extra == "pres" and v == "Ind" and fe.get("Tense") != "Pres": continue
            if not has_subject(rows, wi): continue
            cells[lemma][v].append((si, wi))
    r = ea.rng_for(*key); out = []
    for lem in sorted(cells):
        P, N = cells[lem][plus], cells[lem][minus]
        for p, n in zip([P[j] for j in r.permutation(len(P))], [N[j] for j in r.permutation(len(N))]): out.append((p, n))
    return [out[j] for j in r.permutation(len(out))[:cap]]

dirs, tests = defaultdict(dict), defaultdict(list)     # dirs[axis][(lang, contrast)] ; tests[axis] = [(lang, contrast, P, N)]
tokens = {}                                            # tokens[lang] = [(profile, feats)] verbs of the evaluation file
for lang, L in prior["languages"].items():
    d = os.path.join(root, L["treebank"])
    tr = read(d, "train"); ev = read(d, split_eval) if files_of(d, split_eval) else []
    for axis, (pats, cs) in AXES.items():
        for c, spec_ in cs.items():
            ps = make_pairs(tr, spec_, FIT, (L["treebank"], c, "map-fit"))
            if len(ps) >= MIN_FIT:
                cnt = defaultdict(lambda: [0, 0])
                for p, n in ps:
                    for f in hide(profile(*tr[p[0]], p[1]), pats): cnt[f][0] += 1
                    for f in hide(profile(*tr[n[0]], n[1]), pats): cnt[f][1] += 1
                k = len(ps); u = {}
                for f, (a_, b_) in cnt.items():
                    p_ = (a_ + b_) / (2 * k); var = p_ * (1 - p_)
                    if var > 0: u[f] = ((a_ - b_) / k) / var
                norm = np.sqrt(sum(x * x for x in u.values())) or 1
                dirs[axis][(lang, c)] = {f: x / norm for f, x in u.items()}
            es = make_pairs(ev, spec_, EVAL, (L["treebank"], c, "map-eval"))
            if len(es) >= MIN_EVAL:
                tests[axis].append((lang, c, [hide(profile(*ev[p[0]], p[1]), pats) for p, _ in es], [hide(profile(*ev[n[0]], n[1]), pats) for _, n in es]))
    tokens[lang] = [(profile(rows, q, wi), r[2]) for rows, q in ev for wi, r in enumerate(rows) if r[1] in V and has_subject(rows, wi)]
    print(lang, {a: sorted(c for (l, c) in dirs[a] if l == lang) for a in AXES}, flush=True)

sigcache = {}
def signature(axis, exclude):
    k = (axis, exclude)
    if k not in sigcache:
        s, use = defaultdict(float), [d for (l, _), d in dirs[axis].items() if l != exclude]
        for d in use:
            for f, x in d.items(): s[f] += x / len(use)
        sigcache[k] = dict(s)
    return sigcache[k]
def score(sig, feats): return sum(sig.get(f, 0.0) for f in feats)
def auc(a_, b_): return float(ea.aucs(np.array([list(a_) + list(b_)], float), len(a_))[0])

# H1: does each axis find itself in a language it has not seen?
calib = {}
for axis in AXES:
    obs, mats = [], []
    for lang, c, P, N in tests[axis]:
        sig = signature(axis, lang)
        obs.append(auc([score(sig, x) for x in P], [score(sig, x) for x in N]))
        vocab_ = {f: i for i, f in enumerate(sorted(set().union(*P, *N)))}
        X = np.zeros((len(P) + len(N), len(vocab_)), np.float32)
        for i, s in enumerate(P + N):
            for f in s: X[i, vocab_[f]] = 1
        mats.append((X, len(P)))
    r = ea.rng_for("map-null", axis); null = []
    for _ in range(DRAWS):
        null.append(float(np.mean([ea.aucs((X @ r.standard_normal(X.shape[1]))[None], k)[0] for X, k in mats]))) if mats else None
    calib[axis] = {"tests": len(obs), "meanAuc": round(float(np.mean(obs)), 3) if obs else None, "randomMax": round(max(null), 3) if null else None, "pass": bool(obs and np.mean(obs) > max(null))}

# coordinates
SINGLE = ("Mood", "VerbForm", "Aspect", "Voice", "Polarity", "Evident", "Person", "Number", "Clusivity")
vals = defaultdict(lambda: defaultdict(dict))
for lang, toks in tokens.items():
    if not toks: continue
    keys = defaultdict(list)
    for i, (_, fe) in enumerate(toks):
        for f in SINGLE:
            if f in fe: keys[f"{f}={fe[f]}"].append(i)
        if all(x in fe for x in ("Person", "Number", "Mood")): keys[f"Person={fe['Person']}|Number={fe['Number']}|Mood={fe['Mood']}"].append(i)
    for axis, (pats, _) in AXES.items():
        sig = signature(axis, lang); sc = np.array([score(sig, hide(p, pats)) for p, _ in toks])
        for k, idx in keys.items():
            if len(idx) < MIN_TOK or len(toks) - len(idx) < MIN_TOK: continue
            m = np.zeros(len(toks), bool); m[idx] = True
            vals[k][axis][lang] = auc(sc[m], sc[~m])
markers = []
for k, by in vals.items():
    rec = {"marker": k, "axes": {}}
    for axis in AXES:
        x = np.array(list(by.get(axis, {}).values()))
        if len(x) < MIN_LANG: continue
        r = ea.rng_for("boot", k, axis); bs = x[r.integers(0, len(x), (BOOT, len(x)))].mean(1); lo, hi = np.percentile(bs, [2.5, 97.5])
        rec["axes"][axis] = {"mean": round(float(x.mean()), 3), "lo": round(float(lo), 3), "hi": round(float(hi), 3), "languages": len(x), "settled": "+" if lo > 0.5 else "-" if hi < 0.5 else "open"}
    if rec["axes"]: markers.append(rec)
M = {m["marker"]: m for m in markers}
NAMES = {"inside_outside": {"+": "outside", "-": "inside"}, "possible_actual": {"+": "possible", "-": "actual"}, "one_many": {"+": "many", "-": "one"}}
ORDER = ("inside_outside", "possible_actual", "one_many")
corners = defaultdict(list)
for m in markers:
    s = [m["axes"].get(a, {}).get("settled") for a in ORDER]
    if all(x in ("+", "-") for x in s): corners[" · ".join(NAMES[a][x] for a, x in zip(ORDER, s))].append(m["marker"])
KNOWN = [("Mood=Sub", "possible_actual", 1), ("Mood=Imp", "possible_actual", 1), ("Mood=Pot", "possible_actual", 1), ("Mood=Irr", "possible_actual", 1), ("Aspect=Prosp", "possible_actual", 1),
         ("Aspect=Perf", "possible_actual", -1), ("Aspect=Prog", "possible_actual", -1), ("Aspect=Hab", "one_many", 1), ("Aspect=Iter", "one_many", 1),
         ("Evident=Nfh", "inside_outside", 1), ("Evident=Fh", "inside_outside", -1), ("Clusivity=Ex", "inside_outside", 1), ("Clusivity=In", "inside_outside", -1)]
known = []
for k, a, s in KNOWN:
    c = M.get(k, {}).get("axes", {}).get(a)
    if c: known.append({"marker": k, "axis": a, "table": NAMES[a]["+" if s > 0 else "-"], "mean": c["mean"], "right": bool((c["mean"] - 0.5) * s > 0)})
lk = "Person=1|Number=Plur|Mood=Imp"; lets = {"marker": lk, "reached": False}
if lk in M and len(M[lk]["axes"]) == 3:
    ax = M[lk]["axes"]
    lets = {"marker": lk, "reached": True, "axes": ax, "pass": bool(ax["inside_outside"]["mean"] < 0.5 and ax["possible_actual"]["mean"] > 0.5 and ax["one_many"]["mean"] > 0.5)}
full = json.load(open(os.path.join(HERE, "RESULT-CUBE-MAP.json")))
F = {m["marker"]: m for m in full["markers"]}
common = [k for k, m in M.items() if "|" not in k and len(m["axes"]) == 3 and k in F and len(F[k]["axes"]) == 3]
def corr(x, y):
    x, y = np.asarray(x), np.asarray(y)
    return float(np.corrcoef(x, y)[0, 1]) if len(x) > 2 and x.std() > 0 and y.std() > 0 else float("nan")
def col(D_, a_): return np.array([D_[k]["axes"][a_]["mean"] for k in common])
sx_, sy_, fx_, fy_ = col(M, "possible_actual"), col(M, "one_many"), col(F, "possible_actual"), col(F, "one_many")
r_s, r_f = corr(sx_, sy_), corr(fx_, fy_)
rb = ea.rng_for("subject-boot"); drops, rs = [], []
for _ in range(BOOT):
    i = rb.integers(0, len(common), len(common)); a_, b_ = corr(sx_[i], sy_[i]), corr(fx_[i], fy_[i])
    if np.isfinite(a_) and np.isfinite(b_): drops.append(b_ - a_); rs.append(a_)
dlo, dhi = (float(x) for x in np.percentile(drops, [2.5, 97.5])); rlo, rhi = (float(x) for x in np.percentile(rs, [2.5, 97.5]))
h2 = bool(dlo > 0)
verdict_ = "the diagonal survives; reading 1 or 3" if not h2 else "a cube, the subject was faking it" if rlo <= 0 else "partly the subject, and still not independent"
comparison = {"markers": len(common), "correlationOriginal": round(r_f, 3), "correlationSubjectFixed": round(r_s, 3), "subjectFixedInterval": [round(rlo, 3), round(rhi, 3)], "drop": round(r_f - r_s, 3), "dropInterval": [round(dlo, 3), round(dhi, 3)], "verdict": verdict_}
print("COMPARISON", json.dumps(comparison, indent=1))
out = {"split": "test files" if args.eval == "heldout" else "practice (dev files)", "code_commit": git("rev-parse", "HEAD"), "code_dirty": bool(dirty),
       "comparison": comparison, "calibration": calib, "known": known, "lets": lets, "corners": {k: v for k, v in corners.items()},
       "summary": {"H1": {a: c["pass"] for a, c in calib.items()}, "H2": h2, "H3": {"occupied": len(corners), "pass": len(corners) > 2}, "verdict": verdict_},
       "markers": sorted(markers, key=lambda m: m["marker"])}
dest = os.path.join(args.out, "RESULT-CUBE-SUBJECT" + ("" if args.eval == "heldout" else "-practice") + ".json")
json.dump(out, open(dest, "w"), indent=1)
print(out["split"], json.dumps(out["summary"]))
print("calibration", json.dumps(calib, indent=1))
for x in known: print("  known", x)
print("  let's:", json.dumps(lets))
for k, v in corners.items(): print(f"  CORNER {k}: {v}")
for m in out["markers"]:
    cell = lambda a: (lambda c: "     -  " if not c else f"{c['mean']:.2f}{c['settled'] if c['settled'] != 'open' else ' '}  ")(m["axes"].get(a))
    print(f"  {m['marker']:34s} " + " ".join(cell(a) for a in ORDER))
