#!/usr/bin/env python3
"""cube-seat.py: the experiment registered in PREREG-CUBE-SEAT.md.

  UD_TREEBANKS=<folder> python hypercube/cube-seat.py --eval fresh|heldout --out <dir>

No path has a default. --eval fresh scores dev files in place of test files (a smoke test). --eval heldout refuses unless this file is committed and unmodified."""
import argparse, importlib.util, json, os, subprocess, sys
from collections import Counter, defaultdict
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
CAP, MIN, BOOT, DRAWS = 4000, 30, 2000, 200
def clean(f): return {x for x in f if "Number=" not in x and "Person=" not in x and "PronType=" not in x}
AX = {"possible": [("Tense", "Fut", "Past", None), ("Mood", "Cnd", "Ind", "pres")], "outside": [("Person", "3", "1", None)]}
def make_pairs(sents, c, cap, key):
    feat, plus, minus, extra = c
    cells = defaultdict(lambda: {plus: [], minus: []})
    for si, (rows, q) in enumerate(sents):
        for wi, (lemma, upos, fe, head, rel) in enumerate(rows):
            v = fe.get(feat)
            if upos not in V or v not in (plus, minus): continue
            if extra == "pres" and v == "Ind" and fe.get("Tense") != "Pres": continue
            cells[lemma][v].append((si, wi))
    r = ea.rng_for(*key); out = []
    for lem in sorted(cells):
        P, N = cells[lem][plus], cells[lem][minus]
        for p, n in zip([P[j] for j in r.permutation(len(P))], [N[j] for j in r.permutation(len(N))]): out.append((p, n))
    return [out[j] for j in r.permutation(len(out))[:cap]]
sig_dirs = defaultdict(list); clauses = {}; counts = {}
for lang, L in prior["languages"].items():
    tr = read(os.path.join(root, L["treebank"]), "train")
    for axis, cs in AX.items():
        for c in cs:
            ps = make_pairs(tr, c, FIT, (L["treebank"], c[0], c[1], "seat"))
            if len(ps) < MIN_FIT: continue
            cnt = defaultdict(lambda: [0, 0])
            for p, n in ps:
                for f in clean(profile(*tr[p[0]], p[1])): cnt[f][0] += 1
                for f in clean(profile(*tr[n[0]], n[1])): cnt[f][1] += 1
            k = len(ps); u = {}
            for f, (a_, b_) in cnt.items():
                p_ = (a_ + b_) / (2 * k); var = p_ * (1 - p_)
                if var > 0: u[f] = ((a_ - b_) / k) / var
            norm = np.sqrt(sum(x * x for x in u.values())) or 1
            sig_dirs[axis].append({f: x / norm for f, x in u.items()})
    seen = set(); ps_ = []
    for si, (rows, q) in enumerate(tr):
        for wi, r in enumerate(rows):
            if r[1] not in V: continue
            a = r[3] - 1 if (r[1] == "AUX" or r[4] in ("aux", "cop")) and 0 < r[3] <= len(rows) else wi
            if (si, a) in seen: continue
            seen.add((si, a)); ps_.append((si, wi))
    rr = ea.rng_for("seat-sample", lang); ps_ = [ps_[j] for j in rr.permutation(len(ps_))[:CAP]]
    clauses[lang] = [clean(profile(*tr[si], wi)) for si, wi in ps_]
    c_ = Counter(f for s in clauses[lang] for f in s); counts[lang] = {f for f, n in c_.items() if clauses[lang] and n >= 0.01 * len(clauses[lang])}
    print(lang, len(clauses[lang]), flush=True)
support = Counter(f for s in counts.values() for f in s)
vocab = sorted(f for f, n in support.items() if n >= 5); ix = {f: i for i, f in enumerate(vocab)}
D = len(vocab)
def vec(d):
    v = np.zeros(D)
    for f, x in d.items():
        if f in ix: v[ix[f]] = x
    return v
sigs = []
for axis, ds in sig_dirs.items():
    m = np.mean([vec(d) for d in ds], 0); sigs.append(m / (np.linalg.norm(m) or 1))
Q = np.linalg.qr(np.array(sigs).T)[0]; Pj = np.eye(D) - Q @ Q.T
mats = {}
for lang, cl in clauses.items():
    if len(cl) < 200: continue
    X = np.zeros((len(cl), D)); size = np.array([len(s) for s in cl], float)
    for i, s in enumerate(cl):
        for f in s:
            j = ix.get(f)
            if j is not None: X[i, j] = 1
    A = np.stack([np.ones(len(cl)), size], 1); X = X - A @ np.linalg.lstsq(A, X, rcond=None)[0]
    sd = X.std(0); X = X / np.where(sd > 1e-6, sd, np.inf)
    mats[lang] = Pj @ (X.T @ X / len(cl)) @ Pj
langs = sorted(mats); halves = [langs[0::2], langs[1::2]]
def top3(ls):
    w, v = np.linalg.eigh(np.mean([mats[l] for l in ls], 0)); return v[:, ::-1][:, :3].T, w[::-1][:3]
(Va, _), (Vb, _) = top3(halves[0]), top3(halves[1])
def match(x, Y): return float(np.max(np.abs(Y @ x)))
obs = [match(Va[0], Vb), match(Vb[0], Va)]
r = ea.rng_for("seat-null"); null = []
for _ in range(DRAWS):
    p = r.permutation(D); null.append(max(match(Va[0], Vb[:, p]), match(Vb[0], Va[:, p])))
h1 = bool(min(obs) > max(null))
(Vall, wall) = top3(langs); axis3 = Vall[0]
obj = [i for f, i in ix.items() if f.startswith("child=obj:")]
if axis3[obj].sum() < 0: axis3 = -axis3
order = np.argsort(axis3)
loadings = {"positive": [(vocab[i], round(float(axis3[i]), 3)) for i in order[::-1][:14]], "negative": [(vocab[i], round(float(axis3[i]), 3)) for i in order[:14]]}
def auc(a_, b_): return float(ea.aucs(np.array([list(a_) + list(b_)], float), len(a_))[0])
w3 = {f: float(axis3[i]) for f, i in ix.items()}
voice = {}
for lang, L in prior["languages"].items():
    d = os.path.join(root, L["treebank"])
    if not files_of(d, split_eval): continue
    act, pas = [], []
    for rows, q in read(d, split_eval):
        for wi, row in enumerate(rows):
            if row[1] not in V: continue
            v = row[2].get("Voice")
            if v not in ("Act", "Pass"): continue
            (act if v == "Act" else pas).append(sum(w3.get(f, 0.0) for f in clean(profile(rows, q, wi))))
    if len(act) >= MIN and len(pas) >= MIN: voice[lang] = {"n": [len(act), len(pas)], "auc": round(auc(act, pas), 3)}
x = np.array([v["auc"] for v in voice.values()])
if len(x) >= 3:
    rb = ea.rng_for("seat-boot"); bs = x[rb.integers(0, len(x), (BOOT, len(x)))].mean(1); lo, hi = (float(t) for t in np.percentile(bs, [2.5, 97.5]))
    vs = {"languages": len(x), "mean": round(float(x.mean()), 3), "interval": [round(lo, 3), round(hi, 3)], "asPredicted": int((x > 0.5).sum())}
    h2 = bool(lo > 0.5 and (x > 0.5).mean() >= 0.7)
else: vs, h2 = {"languages": len(x), "unreached": True}, False
verdict = "a third axis, and it looks like acting/being" if h1 and h2 else "something is in the seat and it is not what was guessed" if h1 else "nothing the languages agree on"
out = {"split": "train for discovery, test for the voice check" if args.eval == "heldout" else "smoke (dev files for the voice check)", "code_commit": git("rev-parse", "HEAD"), "code_dirty": bool(dirty),
       "languages": len(langs), "features": D, "replication": {"matches": [round(o, 3) for o in obs], "shuffledMax": round(max(null), 3)}, "eigenvalues": [round(float(t), 3) for t in wall],
       "loadings": loadings, "voice": {"summary": vs, "languages": voice}, "verdict": verdict, "summary": {"H1": h1, "H2": h2}}
dest = os.path.join(args.out, "RESULT-CUBE-SEAT" + ("" if args.eval == "heldout" else "-smoke") + ".json")
json.dump(out, open(dest, "w"), indent=1)
print(out["split"], out["code_commit"][:7], "dirty" if dirty else "clean", "VERDICT:", verdict, out["summary"])
print("  replication:", out["replication"], " languages:", len(langs), " features:", D)
print("  voice:", vs)
for side in ("positive", "negative"):
    print(f"  {side} end:"); [print(f"    {f:34s} {v:+.3f}") for f, v in loadings[side]]
