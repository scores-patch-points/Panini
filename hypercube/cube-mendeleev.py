#!/usr/bin/env python3
"""cube-mendeleev.py: the experiment registered in PREREG-CUBE-MENDELEEV.md.

  UD_TREEBANKS=<folder> python hypercube/cube-mendeleev.py --eval fresh|heldout --cache <dir> --out <dir> --ollama <url>

No path has a default. --eval heldout refuses unless this file is committed and unmodified."""
import argparse, base64, hashlib, importlib.util, json, os, subprocess, sys, time, urllib.request
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("ea", os.path.join(HERE, "embedding-ablation.py")); ea = importlib.util.module_from_spec(spec); spec.loader.exec_module(ea)
MODEL, CAP, DRAWS = "bge-m3:latest", 100, 200
TB = {"cat": "UD_Catalan-AnCora", "ita": "UD_Italian-ISDT", "ces": "UD_Czech-CAC", "rus": "UD_Russian-Taiga", "lav": "UD_Latvian-LVTB"}
V = ("VERB", "AUX")
CONTRASTS = {"tense": ("Tense", "Past", "Fut"), "mood": ("Mood", "Ind", "Cnd"), "number": ("Number", "Plur", "Sing"), "person": ("Person", "3", "1")}

class Embedder:
    def __init__(self, url, path):
        self.url, self.path, self.v = url, path, {}
        if os.path.exists(path):
            for line in open(path):
                k, b = line.rstrip("\n").split("\t"); self.v[k] = np.frombuffer(base64.b64decode(b), np.float32)
    def key(self, t): return hashlib.sha256((MODEL + t).encode()).hexdigest()
    def fill(self, texts):
        need = sorted({t for t in texts if self.key(t) not in self.v}, key=len); t0 = time.time()
        for i in range(0, len(need), 32):
            chunk = need[i : i + 32]
            req = urllib.request.Request(self.url + "/api/embed", data=json.dumps({"model": MODEL, "input": chunk, "keep_alive": "30m"}).encode(), headers={"Content-Type": "application/json"})
            vs = json.load(urllib.request.urlopen(req, timeout=300))["embeddings"]
            with open(self.path, "a") as f:
                for t, x in zip(chunk, vs):
                    a = np.asarray(x, np.float32); self.v[self.key(t)] = a; f.write(self.key(t) + "\t" + base64.b64encode(a.tobytes()).decode() + "\n")
            done = i + len(chunk)
            if done % 640 == 0 or done == len(need): print(f"  embedded {done}/{len(need)}  {time.time() - t0:.0f}s", flush=True)
    def get(self, t): return self.v[self.key(t)]

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
for x in ("cache", "out", "ollama"): ap.add_argument("--" + x, required=True)
ap.add_argument("--eval", required=True, choices=["fresh", "heldout"]); args = ap.parse_args()
root = os.environ.get("UD_TREEBANKS") or sys.exit("refused: set UD_TREEBANKS to the folder of UD treebanks")
repo = os.path.dirname(HERE)
git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
dirty = git("status", "--porcelain", "--", os.path.abspath(__file__))
if args.eval == "heldout" and dirty: sys.exit("refused: held-out is read only by committed, unmodified code")
os.makedirs(args.cache, exist_ok=True); os.makedirs(args.out, exist_ok=True)
out = {"split": "held-out (UD test)" if args.eval == "heldout" else "practice (UD dev)", "code_commit": git("rev-parse", "HEAD"), "code_dirty": bool(dirty), "model": MODEL, "files": {}, "n": {}}
pairs = {}
for code, tb in TB.items():
    ea.LANGS[code] = (tb, "", "")
    for side, sp in (("fit", "dev"), ("eval", args.eval)):
        sents = ea.read_split(root, code, sp, out["files"])
        for c, (feat, plus, minus) in CONTRASTS.items():
            use = sents
            if c == "mood":   # Ind only in the present, so no pole is shared with the tense contrast
                use = [{"text": s["text"], "words": [{**w, "feats": ({k: v for k, v in w["feats"].items() if k != "Mood"} if w["feats"].get("Mood") == "Ind" and w["feats"].get("Tense") != "Pres" else w["feats"])} for w in s["words"]]} for s in sents]
            ps = []
            for p, n, _ in ea.pair_up(use, V, feat, plus, minus, CAP, (code, c, sp, "mendeleev")):
                item = []
                for si, wi in (p, n):
                    w = use[si]["words"][wi]; t = use[si]["text"]; hole = " ".join((t[: w["start"]] + " " + t[w["end"] :]).split())
                    item.append((t, hole))
                if all(h.strip() for _, h in item): ps.append(tuple(item))
            pairs[(code, c, side)] = ps; out["n"][f"{code}:{c}:{side}"] = len(ps)
print({k: v for k, v in out["n"].items()}, flush=True)
E = Embedder(args.ollama, os.path.join(args.cache, "bge.tsv"))
E.fill([t for ps in pairs.values() for p in ps for x in p for t in x])
def arrays(k):
    P = np.stack([E.get(p[0][0]) - E.get(p[0][1]) for p in pairs[k]]); N = np.stack([E.get(p[1][0]) - E.get(p[1][1]) for p in pairs[k]]); return P, N
ok = lambda k: len(pairs[k]) >= ea.MIN_N
dirs, targets = {}, {}
for code in TB:
    for c in CONTRASTS:
        if ok((code, c, "fit")): P, N = arrays((code, c, "fit")); dirs[(code, c)] = (P - N).mean(0)
        if ok((code, c, "eval")): targets[(code, c)] = arrays((code, c, "eval"))
def auc(u, t): return float(ea.eval_dir(u, t[0], t[1])[0])
cells = []
for a_, b_ in (("tense", "mood"), ("mood", "tense")):
    for s in TB:
        for t in TB:
            if s == t or (s, a_) not in dirs or (t, b_) not in targets: continue
            x = auc(dirs[(s, a_)], targets[(t, b_)])
            ctl = {c: auc(dirs[(s, c)], targets[(t, b_)]) for c in ("number", "person") if (s, c) in dirs}
            best = max((abs(v - 0.5) for v in ctl.values()), default=0.0)
            cells.append({"from": f"{s}:{a_}", "to": f"{t}:{b_}", "auc": x, "controls": ctl, "beatsControls": bool(x - 0.5 > best)})
obs = float(np.mean([c["auc"] for c in cells])) if cells else None
r = ea.rng_for("mendeleev", "random"); null = []
for _ in range(DRAWS):
    rd = {}
    vals = []
    for c in cells:
        t, b_ = c["to"].split(":"); k = c["from"]
        if k not in rd: rd[k] = ea.unit(r.standard_normal(targets[(t, b_)][0].shape[1]).astype(np.float32))
        vals.append(auc(rd[k], targets[(t, b_)]))
    null.append(float(np.mean(vals)))
n = len(cells); sign = sum(c["auc"] > 0.5 for c in cells); beat = sum(c["beatsControls"] for c in cells)
out.update(cells=cells, summary={"cells": n, "signRight": sign, "signRightPct": round(100 * sign / n, 1) if n else None, "meanOrientedAuc": obs, "randomMax": max(null) if null else None,
  "meanByDirection": {f"{a_}->{b_}": float(np.mean([c["auc"] for c in cells if c["from"].endswith(a_) and c["to"].endswith(b_)] or [np.nan])) for a_, b_ in (("tense","mood"),("mood","tense"))},
  "controlMeanAbs": float(np.mean([0.5 + max(abs(v - 0.5) for v in c["controls"].values()) for c in cells if c["controls"]])) if cells else None,
  "beatsBothControls": beat, "beatsBothPct": round(100 * beat / n, 1) if n else None,
  "H1": bool(n and sign / n >= 0.7), "H2": bool(n and obs > max(null)), "H3": bool(n and beat / n >= 0.5)})
dest = os.path.join(args.out, "RESULT-CUBE-MENDELEEV" + ("" if args.eval == "heldout" else "-practice") + ".json")
json.dump(out, open(dest, "w"), indent=1)
print(json.dumps(out["summary"], indent=1))
for c in cells: print(f"{c['from']:11s} -> {c['to']:11s} {c['auc']:.2f}  controls {({k: round(v, 2) for k, v in c['controls'].items()})}")
