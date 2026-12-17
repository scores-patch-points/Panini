#!/usr/bin/env python3
"""cube-questions.py: the experiment registered in PREREG-CUBE-QUESTIONS.md.

  UD_TREEBANKS=<folder> python hypercube/cube-questions.py --out <dir>

No path has a default. Refuses unless committed and unmodified."""
import argparse, json, os, re, subprocess, sys
from collections import Counter, defaultdict
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--out", required=True); args = ap.parse_args()
root = os.environ.get("UD_TREEBANKS") or sys.exit("refused: set UD_TREEBANKS to the folder of UD treebanks")
repo = os.path.dirname(HERE)
git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
if git("status", "--porcelain", "--", os.path.abspath(__file__)): sys.exit("refused: the run is made only by committed, unmodified code")
os.makedirs(args.out, exist_ok=True)
MIN, DRAWS = 8, 2000
GRADABLE = {"old", "long", "far", "big", "often", "tall", "late", "early"}
def classes(en):
    w = re.findall(r"[a-z]+", en.lower())  # regex-ok: tokenising the English gloss of a treebank sentence, in experiment code off the reader's path
    out = []; i = 0
    while i < len(w):
        t, n1, n2 = w[i], (w[i + 1] if i + 1 < len(w) else ""), (w[i + 2] if i + 2 < len(w) else "")
        if t == "what" and n1 in ("kind", "sort", "type"): out.append("KIND"); i += 2; continue
        if t == "what" and n1 == "time": out.append("TIME"); i += 2; continue
        if t == "what" and n1 == "for": out.append("REASON"); i += 2; continue
        if t == "how" and n1 == "come": out.append("REASON"); i += 2; continue
        if t == "how" and n1 in ("many", "much"): out.append("QUANTITY"); i += 2; continue
        if t == "how" and n1 in GRADABLE: out.append("DEGREE"); i += 2; continue
        c = {"who": "PERSON", "whom": "PERSON", "whose": "POSSESSOR", "what": "THING", "which": "SELECTION", "where": "PLACE", "when": "TIME", "why": "REASON", "how": "MANNER"}.get(t)
        if c: out.append(c)
        i += 1
    return out
HAVE = {"PERSON", "THING", "POSSESSOR", "PLACE", "TIME", "REASON", "KIND", "SELECTION", "QUANTITY"}
rng = np.random.default_rng(20261217)
lemmas, used = [], {}
for tb in sorted(os.listdir(root)):
    d = os.path.join(root, tb)
    if not tb.startswith("UD_") or not os.path.isdir(d): continue
    obs = []
    for f in sorted(os.listdir(d)):
        if not f.endswith(".conllu"): continue
        en, ints = None, []
        for line in list(open(os.path.join(d, f), encoding="utf-8", errors="replace")) + ["\n"]:
            if not line.strip():
                if en and "?" in en and len(ints) == 1:
                    c = set(classes(en))
                    if len(c) == 1: obs.append((ints[0], c.pop()))
                en, ints = None, []
            elif line.startswith("#"):
                for k in ("# text_en", "# text[en]", "# text[eng]"):
                    if line.startswith(k) and "=" in line: en = line.split("=", 1)[1].strip(); break
            elif "PronType=Int" in line:
                x = line.rstrip("\n").split("\t")
                if len(x) == 10 and x[0].isdigit() and any(kv.startswith("PronType=") and "Int" in kv[9:].split(",") for kv in x[5].split("|")): ints.append(x[2].lower())
    if not obs: continue
    used[tb] = len(obs)
    pool = np.array([c for _, c in obs]); by = defaultdict(list)
    for l, c in obs: by[l].append(c)
    for l, cs in sorted(by.items()):
        if len(cs) < MIN: continue
        top, k = Counter(cs).most_common(1)[0]; purity = k / len(cs)
        null = [Counter(rng.permutation(pool)[: len(cs)].tolist()).most_common(1)[0][1] / len(cs) for _ in range(DRAWS)]
        p99 = float(np.percentile(null, 99))
        lemmas.append({"treebank": tb[3:], "lemma": l, "n": len(cs), "asks": top, "purity": round(purity, 3), "null99": round(p99, 3), "stable": bool(purity > p99), "classes": dict(Counter(cs))})
stable = [x for x in lemmas if x["stable"]]
q1 = len(stable) / len(lemmas) if lemmas else 0.0
have = [x for x in stable if x["asks"] in HAVE]
q2 = len(have) / len(stable) if stable else 0.0
tb_stable = {x["treebank"] for x in stable}; tb_manner = {x["treebank"] for x in stable if x["asks"] == "MANNER"}
out = {"code_commit": git("rev-parse", "HEAD"), "split": "all splits of every treebank with translated questions; first comparison of lemmas with translations", "treebanksUsed": used, "sentences": sum(used.values()),
       "lemmasTested": len(lemmas), "stable": len(stable), "stablePct": round(100 * q1, 1), "stableWithACoordinatePct": round(100 * q2, 1),
       "stableByClass": dict(Counter(x["asks"] for x in stable).most_common()), "treebanksWithAStableLemma": len(tb_stable), "treebanksWithAStableMannerLemma": len(tb_manner),
       "summary": {"Q1": bool(q1 >= 0.7), "Q2": bool(q2 >= 0.9)}, "lemmas": lemmas}
json.dump(out, open(os.path.join(args.out, "RESULT-CUBE-QUESTIONS.json"), "w"), indent=1, ensure_ascii=False)
print(out["code_commit"][:7], out["summary"])
for k in ("sentences", "lemmasTested", "stable", "stablePct", "stableWithACoordinatePct", "stableByClass", "treebanksWithAStableLemma", "treebanksWithAStableMannerLemma"): print(f"  {k}: {out[k]}")
for x in sorted(lemmas, key=lambda x: (not x["stable"], x["asks"], -x["purity"])):
    other = {k: v for k, v in x["classes"].items() if k != x["asks"]}
    print(f"  {'  ' if x['stable'] else 'no'} {x['asks']:10s} {100*x['purity']:5.1f}%  n={x['n']:<4d} {x['treebank'][:30]:30s} {x['lemma']}   {other or ''}")
