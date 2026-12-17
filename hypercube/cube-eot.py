#!/usr/bin/env python3
"""cube-eot.py: the experiment registered in PREREG-CUBE-EOT.md.

  UD_TREEBANKS=<folder> python hypercube/cube-eot.py --eval fresh|heldout --out <dir>

No path has a default. --eval heldout refuses unless this file is committed and unmodified."""
import argparse, importlib.util, json, os, subprocess, sys
from collections import defaultdict
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("ea", os.path.join(HERE, "embedding-ablation.py")); ea = importlib.util.module_from_spec(spec); spec.loader.exec_module(ea)
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--out", required=True); ap.add_argument("--eval", required=True, choices=["fresh", "heldout"]); args = ap.parse_args()
root = os.environ.get("UD_TREEBANKS") or sys.exit("refused: set UD_TREEBANKS to the folder of UD treebanks")
repo = os.path.dirname(HERE)
git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
dirty = git("status", "--porcelain", "--", os.path.abspath(__file__))
if args.eval == "heldout" and dirty: sys.exit("refused: held-out is read only by committed, unmodified code")
os.makedirs(args.out, exist_ok=True)
DRAWS, FIT, EVAL, MIN_FIT, MIN_EVAL = 200, 300, 150, 30, 15
V = ("VERB", "AUX")
CONTRASTS = {"tense": ("Tense", "Past", "Fut"), "mood": ("Mood", "Ind", "Cnd"), "number": ("Number", "Plur", "Sing"), "person": ("Person", "3", "1")}
EVAL_SPLIT = "dev" if args.eval == "fresh" else "test"

def files_of(d, sp): return sorted(f for f in os.listdir(d) if f.endswith(".conllu") and ("-ud-" + sp) in f)
def read(d, sp):
    sents = []
    for f in files_of(d, sp):
        rows, q = [], False
        for line in open(os.path.join(d, f), encoding="utf-8"):
            if line.startswith("# text ="):
                t = line[8:].strip(); q = t.endswith(("?", "؟", "？", ";")) and (not t.endswith(";") or "Greek" in d)
            elif not line.strip():
                if rows: sents.append((rows, q))
                rows, q = [], False
            elif not line.startswith("#"):
                c = line.rstrip("\n").split("\t")
                if len(c) == 10 and c[0].isdigit():
                    fe = {} if c[5] == "_" else dict(x.split("=", 1) for x in c[5].split("|") if "=" in x)
                    rows.append((c[2], c[3], fe, int(c[6]) if c[6].isdigit() else 0, c[7].split(":")[0]))
        if rows: sents.append((rows, q))
    return sents

def profile(rows, q, i):
    lemma, upos, fe, head, rel = rows[i]
    a = head - 1 if (upos == "AUX" or rel in ("aux", "cop")) and 0 < head <= len(rows) else i
    _, au, _, ah, ar = rows[a]
    out = {f"rel={ar}", f"upos={au}", f"headupos={rows[ah - 1][1] if 0 < ah <= len(rows) else 'ROOT'}"}
    if q: out.add("question")
    kids = [k for k, r in enumerate(rows) if r[3] == a + 1 and r[4] not in ("aux", "cop", "punct")]
    for k in kids:
        _, ku, kf, _, kr = rows[k]
        out.add(f"child={kr}:{ku}")
        for name in ("Polarity", "PronType", "Person", "Number"):
            if name in kf: out.add(f"child={kr}:{name}={kf[name]}")
        for r in rows:
            if r[3] == k + 1 and r[4] not in ("aux", "cop", "punct"): out.add(f"grand={kr}>{r[4]}")
    return out

def pairs(sents, c, cap, key):
    feat, plus, minus = CONTRASTS[c]
    cells = defaultdict(lambda: {plus: [], minus: []})
    for si, (rows, q) in enumerate(sents):
        for wi, (lemma, upos, fe, head, rel) in enumerate(rows):
            v = fe.get(feat)
            if upos not in V or v not in (plus, minus): continue
            if c == "mood" and v == "Ind" and fe.get("Tense") != "Pres": continue
            cells[lemma][v].append((si, wi))
    r = ea.rng_for(*key); out = []
    for lem in sorted(cells):
        P, N = cells[lem][plus], cells[lem][minus]
        for p, n in zip([P[j] for j in r.permutation(len(P))], [N[j] for j in r.permutation(len(N))]): out.append((p, n))
    return [out[j] for j in r.permutation(len(out))[:cap]]

# ── choose one treebank per language
best = {}
for name in sorted(os.listdir(root)):
    d = os.path.join(root, name)
    if not name.startswith("UD_") or not os.path.isdir(d) or not files_of(d, "train") or not files_of(d, EVAL_SPLIT): continue
    lang = name[3:].split("-")[0]
    if lang.endswith(("_English", "_German", "_French", "_Dutch")): continue
    has = False
    for f in files_of(d, "train"):
        with open(os.path.join(d, f), encoding="utf-8") as h:
            if any(("Tense=Fut" in l or "Mood=Cnd" in l) for l in h): has = True; break
    if not has: continue
    tr, te = read(d, "train"), read(d, EVAL_SPLIT)
    fit = {c: pairs(tr, c, FIT, (name, c, "fit")) for c in CONTRASTS}; ev = {c: pairs(te, c, EVAL, (name, c, "eval")) for c in CONTRASTS}
    score = sum((len(fit[c]) >= MIN_FIT) + (len(ev[c]) >= MIN_EVAL) for c in ("tense", "mood"))
    if score and (lang not in best or score > best[lang]["score"]):
        prof = lambda S_, ps: [(profile(*S_[p[0]], p[1]), profile(*S_[n[0]], n[1])) for p, n in ps]
        best[lang] = {"score": score, "treebank": name, "fit": {c: prof(tr, fit[c]) for c in CONTRASTS if len(fit[c]) >= MIN_FIT}, "eval": {c: prof(te, ev[c]) for c in CONTRASTS if len(ev[c]) >= MIN_EVAL}}
    print(name, {c: (len(fit[c]), len(ev[c])) for c in ("tense", "mood")}, flush=True)

vocab = {}
for L in best.values():
    for ps in L["fit"].values():
        for p, n in ps:
            for f in p | n: vocab.setdefault(f, len(vocab))
def mat(sets):
    X = np.zeros((len(sets), len(vocab)), np.float32)
    for i, s in enumerate(sets):
        for f in s:
            j = vocab.get(f)
            if j is not None: X[i, j] = 1
    return X
dirs, targets = {}, {}
for lang, L in best.items():
    for c, ps in L["fit"].items():
        P, N = mat([p for p, _ in ps]), mat([n for _, n in ps]); sd = np.concatenate([P, N]).std(0)
        u = (P - N).mean(0) / np.where(sd > 0, sd, 1); u[sd == 0] = 0
        dirs[(lang, c)] = u / np.where(sd > 0, sd, 1)
    for c, ps in L["eval"].items(): targets[(lang, c)] = (mat([p for p, _ in ps]), mat([n for _, n in ps]))
def auc(u, t): return float(ea.eval_dir(u, t[0], t[1])[0])
cells = []
for a_, b_ in (("tense", "mood"), ("mood", "tense")):
    for (s, c1), u in sorted(dirs.items()):
        if c1 != a_: continue
        for (t, c2), T in sorted(targets.items()):
            if c2 != b_ or t == s: continue
            ctl = {c: auc(dirs[(s, c)], T) for c in ("number", "person") if (s, c) in dirs}
            x = auc(u, T); top = max((abs(v - 0.5) for v in ctl.values()), default=0.0)
            cells.append({"from": f"{s}:{a_}", "to": f"{t}:{b_}", "auc": x, "controls": ctl, "beatsControls": bool(x - 0.5 > top)})
def summarise(cs):
    if not cs: return {"cells": 0}
    obs = float(np.mean([c["auc"] for c in cs])); r = ea.rng_for("cube-eot", len(cs)); null = []
    for _ in range(DRAWS):
        rd, vals = {}, []
        for c in cs:
            t, b_ = c["to"].split(":"); k = c["from"]
            if k not in rd: rd[k] = r.standard_normal(len(vocab)).astype(np.float32)
            vals.append(auc(rd[k], targets[(t, b_)]))
        null.append(float(np.mean(vals)))
    n = len(cs); sign = sum(c["auc"] > 0.5 for c in cs); beat = sum(c["beatsControls"] for c in cs); wc = [c for c in cs if c["controls"]]
    by = {k: round(float(np.mean(v)), 3) for k, v in (("tense->mood", [c["auc"] for c in cs if c["to"].endswith("mood")]), ("mood->tense", [c["auc"] for c in cs if c["to"].endswith("tense")])) if v}
    return {"cells": n, "signRightPct": round(100 * sign / n, 1), "meanOrientedAuc": round(obs, 3), "randomMax": round(max(null), 3), "meanByDirection": by,
            "controlMean": round(float(np.mean([0.5 + max(abs(v - 0.5) for v in c["controls"].values()) for c in wc])), 3) if wc else None,
            "beatsBothPct": round(100 * beat / n, 1), "H1": bool(sign / n >= 0.7), "H2": bool(obs > max(null)), "H3": bool(beat / n >= 0.5)}
reused = {"Catalan", "Italian", "Czech", "Russian", "Latvian"}
within = {f"{l}:{c}": round(auc(dirs[(l, c)], targets[(l, c)]), 2) for (l, c) in dirs if c in ("tense", "mood") and (l, c) in targets}
out = {"split": "held-out (UD test)" if args.eval == "heldout" else "practice (UD dev)", "code_commit": git("rev-parse", "HEAD"), "code_dirty": bool(dirty),
       "languages": {l: {"treebank": L["treebank"], "fit": {c: len(p) for c, p in L["fit"].items()}, "eval": {c: len(p) for c, p in L["eval"].items()}} for l, L in best.items()},
       "features": len(vocab), "summary": summarise(cells), "summaryUnreadTargets": summarise([c for c in cells if c["to"].split(":")[0] not in reused]), "withinLanguage": within, "cells": cells}
dest = os.path.join(args.out, "RESULT-CUBE-EOT" + ("" if args.eval == "heldout" else "-practice") + ".json")
json.dump(out, open(dest, "w"), indent=1)
print(json.dumps({k: out[k] for k in ("split", "features", "summary", "summaryUnreadTargets", "withinLanguage")}, indent=1, ensure_ascii=False))
print("languages:", {l: L["treebank"] for l, L in best.items()})
