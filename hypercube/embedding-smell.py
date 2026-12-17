#!/usr/bin/env python3
"""embedding-smell.py: the experiment registered in PREREG-EMBEDDING-SMELL.md.

  UD_TREEBANKS=<folder> python hypercube/embedding-smell.py --eval fresh|heldout --cache <dir> --out <dir> --ollama <url>

No path has a default. --eval heldout refuses unless this file and embedding-ablation.py are committed and unmodified."""
import argparse, base64, hashlib, importlib.util, json, os, subprocess, sys, time, urllib.request
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("ea", os.path.join(HERE, "embedding-ablation.py")); ea = importlib.util.module_from_spec(spec); spec.loader.exec_module(ea)

MODEL, PREFIX, CAP = "nomic-embed-text:latest", "classification: ", 100
LANGS = ["eng", "cat"]
READINGS = ["ablation", "hole", "sentence", "word"]
CUBE = [("tense_past_fut", "mood_ind_cnd"), ("mood_ind_cnd", "tense_past_fut"), ("tense_pres_fut", "mood_ind_cnd")]
CUBE_CONTROLS = ["number_verb", "person_3_2"]

def texts_of(s, wi):
    w = s["words"][wi]; t = s["text"]
    return {"sentence": t, "hole": " ".join((t[: w["start"]] + " " + t[w["end"] :]).split()), "word": t[w["start"] : w["end"]]}

class Embedder:
    def __init__(self, url, path):
        self.url, self.path, self.v = url, path, {}
        if os.path.exists(path):
            for line in open(path):
                k, b = line.rstrip("\n").split("\t"); self.v[k] = np.frombuffer(base64.b64decode(b), np.float32)
    def key(self, t): return hashlib.sha256((MODEL + PREFIX + t).encode()).hexdigest()
    def fill(self, texts):
        need = sorted({t for t in texts if t.strip() and self.key(t) not in self.v}, key=len); t0 = time.time()
        for i in range(0, len(need), 32):
            chunk = need[i : i + 32]
            req = urllib.request.Request(self.url + "/api/embed", data=json.dumps({"model": MODEL, "input": [PREFIX + t for t in chunk], "keep_alive": "30m"}).encode(), headers={"Content-Type": "application/json"})
            vs = json.load(urllib.request.urlopen(req, timeout=300))["embeddings"]
            with open(self.path, "a") as f:
                for t, x in zip(chunk, vs):
                    a = np.asarray(x, np.float32); self.v[self.key(t)] = a; f.write(self.key(t) + "\t" + base64.b64encode(a.tobytes()).decode() + "\n")
            done = i + len(chunk)
            if done % 640 == 0 or done == len(need): print(f"  embedded {done}/{len(need)}  {time.time() - t0:.0f}s", flush=True)
    def get(self, t): return self.v[self.key(t)]

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
for x in ("cache", "out", "ollama"): ap.add_argument("--" + x, required=True)
ap.add_argument("--eval", required=True, choices=["fresh", "heldout"]); a = ap.parse_args()
root = os.environ.get("UD_TREEBANKS") or sys.exit("refused: set UD_TREEBANKS to the folder of UD treebanks")
repo = os.path.dirname(HERE)
git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
dirty = git("status", "--porcelain", "--", os.path.abspath(__file__), os.path.join(HERE, "embedding-ablation.py"))
if a.eval == "heldout" and dirty: sys.exit("refused: held-out is read only by committed, unmodified code")
os.makedirs(a.cache, exist_ok=True); os.makedirs(a.out, exist_ok=True)
E = Embedder(a.ollama, os.path.join(a.cache, "nomic.tsv"))
out = {"split": a.eval, "code_commit": git("rev-parse", "HEAD"), "code_dirty": bool(dirty), "model": MODEL, "cap": CAP, "files": {}, "cells": [], "cube": []}

cells, need = {}, []
for code in LANGS:
    for sp in ("dev", a.eval):
        sents = ea.read_split(root, code, sp, out["files"])
        for cid, (upos, feat, plus, minus) in ea.CONTRASTS.items():
            pairs = ea.pair_up(sents, upos, feat, plus, minus, CAP, (code, cid, sp, "smell"))
            items = [(texts_of(sents[p[0]], p[1]), texts_of(sents[n[0]], n[1])) for p, n, _ in pairs]
            items = [(p, n) for p, n in items if all(x[k].strip() for x in (p, n) for k in x)]
            cells[(code, cid, sp)] = items
for code in LANGS:
    for cid in ea.CONTRASTS:
        if min(len(cells[(code, cid, "dev")]), len(cells[(code, cid, a.eval)])) >= ea.MIN_N:
            for sp in ("dev", a.eval):
                for p, n in cells[(code, cid, sp)]:
                    for x in (p, n): need += list(x.values())
print(f"texts to embed: {len(set(need))}", flush=True)
E.fill(need)

def vec(x, reading):
    return E.get(x["sentence"]) - E.get(x["hole"]) if reading == "ablation" else E.get(x[reading])
def arrays(code, cid, sp, reading):
    it = cells[(code, cid, sp)]
    return np.stack([vec(p, reading) for p, _ in it]), np.stack([vec(n, reading) for _, n in it])
def direction(code, cid, reading):
    P, N = arrays(code, cid, "dev", reading); return (P - N).mean(0)
reached = []
for code in LANGS:
    for cid in ea.CONTRASTS:
        nd, ne = len(cells[(code, cid, "dev")]), len(cells[(code, cid, a.eval)])
        rec = {"lang": code, "contrast": cid, "n_dev": nd, "n_eval": ne, "reached": min(nd, ne) >= ea.MIN_N}
        if rec["reached"]:
            reached.append((code, cid)); rec["readings"] = {}
            for r in READINGS:
                P, N = arrays(code, cid, a.eval, r)
                rec["readings"][r] = ea.amended(direction(code, cid, r), P, N, (code, cid, r, a.eval))
            R = rec["readings"]
            rec["verdict"] = "smell in the hole" if R["hole"]["pass"] else "smell only with the word present" if R["ablation"]["pass"] else "no smell"
        else: rec["verdict"] = "unreached"
        out["cells"].append(rec)
for src, tgt in CUBE:
    for r in READINGS:
        rec = {"lang": "cat", "from": src, "to": tgt, "reading": r}
        if ("cat", src) in reached and ("cat", tgt) in reached:
            P, N = arrays("cat", tgt, a.eval, r)
            rec.update(ea.amended(direction("cat", src, r), P, N, ("cube", src, tgt, r, a.eval)))
            ctl = {c: ea.amended(direction("cat", c, r), P, N, ("cube", c, tgt, r, a.eval))["auc"] for c in CUBE_CONTROLS if ("cat", c) in reached}
            rec["controls"] = ctl
            best = max((abs(v - 0.5) for v in ctl.values()), default=0.0)
            rec["verdict"] = "for" if rec["pass"] and rec["auc"] - 0.5 > best else "against"
        else: rec["verdict"] = "unreached"
        out["cube"].append(rec)
dest = os.path.join(a.out, "RESULT-EMBEDDING-SMELL" + ("" if a.eval == "heldout" else "-fresh") + ".json")
json.dump(out, open(dest, "w"), indent=1)
for c in out["cells"]:
    if c["reached"]:
        R = c["readings"]; print(c["lang"], c["contrast"], c["n_eval"], " ".join(f"{k}={R[k]['auc']:.2f}{'*' if R[k]['pass'] else ' '}" for k in READINGS), "|", c["verdict"])
for c in out["cube"]:
    print("cube", c["reading"], c["from"], "->", c["to"], c["verdict"], f"auc={c.get('auc', float('nan')):.2f}", {k: round(v, 2) for k, v in c.get("controls", {}).items()})
