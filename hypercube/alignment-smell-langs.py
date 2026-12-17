#!/usr/bin/env python3
"""alignment-smell-langs.py: the experiment registered in PREREG-ALIGNMENT-SMELL-LANGS.md.

  UD_TREEBANKS=<folder> python hypercube/alignment-smell-langs.py --eval fresh|zenodotus --unimorph <folder with one file per language> --texts <Zenodotus folder> --cache <dir> --out <dir> --ollama <url>

--eval fresh is practice: the UniMorph side is cut from the UD training text and Zenodotus is not read. No path has a default.
--eval zenodotus refuses unless this file is committed and unmodified."""
import argparse, base64, hashlib, importlib.util, json, os, subprocess, sys, time, unicodedata, urllib.request, zlib
from collections import defaultdict
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("ea", os.path.join(HERE, "embedding-ablation.py")); ea = importlib.util.module_from_spec(spec); spec.loader.exec_module(ea)

MODEL, PREFIX, CAP = "bge-m3:latest", "", 100
V = ("VERB", "AUX")
N_ = ("NOUN",)
def num_n(): return (N_, "Number", "Plur", "Sing", {"N","PL"}, {"N","SG"})
def num_v(): return (V, "Number", "Plur", "Sing", {"V","PL"}, {"V","SG"})
def case(ud, um): return (N_, "Case", "Nom", ud, {"N","NOM"}, {"N",um})
def romance():
    return {"tense_pres_fut": (V, "Tense", "Pres", "Fut", {"V","IND","PRS"}, {"V","IND","FUT"}),
            "mood_ind_cnd": (V, "Mood", "Ind", "Cnd", {"V","IND","PRS"}, {"V","COND"}),
            "mood_ind_sub": (V, "Mood", "Ind", "Sub", {"V","IND","PRS"}, {"V","SBJV","PRS"}), "number_verb": num_v()}
def nominal(): return {"number_noun": num_n(), "case_nom_acc": case("Acc", "ACC"), "case_nom_gen": case("Gen", "GEN")}
M = "11-multi-language/"
JOINS = {
  "spa": {"tb": "UD_Spanish-AnCora", "folders": ["24-global-literature/es"], "contrasts": romance()},
  "por": {"tb": "UD_Portuguese-CINTIL", "folders": ["24-global-literature/pt"], "contrasts": romance()},
  "deu": {"tb": "UD_German-GSD", "folders": [M+"gutenberg-non-en", M+"german-originals"], "contrasts": {"number_noun": num_n(), "number_verb": num_v(),
          "tense_past_pres": (V, "Tense", "Past", "Pres", {"V","PST"}, {"V","PRS"})}},
  "rus": {"tb": "UD_Russian-Taiga", "folders": [M+"war-and-peace/ru"], "contrasts": nominal()},
  "lat": {"tb": "UD_Latin-ITTB", "folders": [M+"latin-originals"], "strip": True, "contrasts": nominal()},
  "grc": {"tb": "UD_Ancient_Greek-PROIEL", "folders": [M+"greek-originals"], "strip": True, "contrasts": nominal()},
  "ara": {"tb": "UD_Arabic-PUD", "split": "test", "folders": [M+"arabic-originals"], "strip": True, "contrasts": {"number_noun": num_n(),
          "definite_def_ind": (N_, "Definite", "Def", "Ind", {"N","DEF"}, {"N","NDEF"})}},
  "fas": {"tb": "UD_Persian-Seraji", "folders": [M+"persian-originals"], "contrasts": {"number_verb": num_v(),
          "person_3_1": (V, "Person", "3", "1", {"V","3"}, {"V","1"})}},
}
def norm(word, strip):
    w = word.lower()
    if strip: w = "".join(ch for ch in unicodedata.normalize("NFD", w) if not unicodedata.combining(ch) and ch != "\u0640")
    return w
READINGS = ["ablation", "hole", "spelling"]

def side_of(analyses, plus, minus):
    """+1 or -1 if EVERY analysis of the form carries that pole's tags, else 0."""
    if all(plus <= t for _, t in analyses): return 1
    if all(minus <= t for _, t in analyses): return -1
    return 0

def words_of(text):
    out, i, n = [], 0, len(text)
    while i < n:
        if text[i].isalpha():
            j = i
            while j < n and (text[j].isalpha() or unicodedata.combining(text[j]) or text[j] in "'’·-\u0640"): j += 1
            out.append((i, j)); i = j
        else: i += 1
    return out

def sentences_in(root):
    files = []
    for d, _, fs in os.walk(root):
        files += [os.path.join(d, f) for f in fs if f.endswith(".txt")]
    for path in sorted(files, key=lambda p: zlib.crc32(os.path.basename(p).encode())):
        raw = open(path, encoding="utf-8", errors="ignore").read()
        raw = raw[len(raw) // 20 : len(raw) - len(raw) // 20]   # skip front and back matter
        cur = []
        for ch in " ".join(raw.split()):
            cur.append(ch)
            if ch in ".!?؟۔·;":
                s = "".join(cur).strip(); cur = []
                if 6 <= len(s.split()) <= 40: yield s

def item(text, a, b):
    return {"sentence": text, "hole": " ".join((text[:a] + " " + text[b:]).split()), "word": text[a:b]}

def unimorph_pairs(sentences, lex, contrasts, code, strip):
    want = {c: defaultdict(lambda: {1: [], -1: []}) for c in contrasts}
    per_file_cap, seen = 40 * CAP, 0
    for s in sentences:
        seen += 1
        if seen > 400000: break
        for a, b in words_of(s):
            an = lex.get(norm(s[a:b], strip))
            if not an: continue
            for c, spec_ in contrasts.items():
                sd = side_of(an, spec_[4], spec_[5])
                if sd:
                    lst = want[c][an[0][0]][sd]
                    if len(lst) < 6: lst.append(item(s, a, b))
        if seen % 5000 == 0 and all(sum(min(len(v[1]), len(v[-1])) for v in w.values()) >= 3 * CAP for w in want.values()): break
    out = {}
    for c, w in want.items():
        pairs = [(p, n) for lem in sorted(w) for p, n in zip(w[lem][1], w[lem][-1]) if p["hole"].strip() and n["hole"].strip()]
        r = ea.rng_for(code, c, "unimorph"); out[c] = [pairs[i] for i in r.permutation(len(pairs))[:CAP]]
    return out, seen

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

def spelling(word):
    v = np.zeros(4096, np.float32); w = "^" + word.lower() + "$"
    for i in range(len(w) - 2): v[zlib.crc32(w[i : i + 3].encode()) % 4096] += 1
    n = np.linalg.norm(v); return v / n if n else v

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
for x in ("unimorph", "texts", "cache", "out", "ollama"): ap.add_argument("--" + x, required=True)
ap.add_argument("--eval", required=True, choices=["fresh", "zenodotus"]); ap.add_argument("--count-only", action="store_true"); args = ap.parse_args()
root = os.environ.get("UD_TREEBANKS") or sys.exit("refused: set UD_TREEBANKS to the folder of UD treebanks")
repo = os.path.dirname(HERE)
git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
dirty = git("status", "--porcelain", "--", os.path.abspath(__file__), os.path.join(HERE, "embedding-ablation.py"))
if args.eval == "zenodotus" and dirty: sys.exit("refused: Zenodotus is read only by committed, unmodified code")
os.makedirs(args.cache, exist_ok=True); os.makedirs(args.out, exist_ok=True)
E = Embedder(args.ollama, os.path.join(args.cache, "nomic.tsv"))
out = {"eval": args.eval, "code_commit": git("rev-parse", "HEAD"), "code_dirty": bool(dirty), "model": MODEL, "cap": CAP, "files": {}, "joins": []}

data = {}
for code, J in JOINS.items():
    strip = J.get("strip", False)
    raw = open(os.path.join(args.unimorph, code), "rb").read()
    out["files"]["unimorph/" + code] = hashlib.sha256(raw).hexdigest()
    lex = defaultdict(list)
    for line in raw.decode("utf-8").split("\n"):
        c = line.split("\t")
        if len(c) < 3: continue
        form = c[1].split(" ")[-1] if code == "grc" else c[1]
        if form and " " not in form: lex[norm(form, strip)].append((c[0], frozenset(c[2].strip().split(";"))))
    ea.LANGS[code] = (J["tb"], "", ""); ea.UD_SPLIT["dev"] = J.get("split", "train")
    train = ea.read_split(root, code, "dev", out["files"])
    ud, agree = {}, {}
    for c, (upos, feat, plus, minus, up, um) in J["contrasts"].items():
        pairs = ea.pair_up(train, upos, feat, plus, minus, CAP, (code, c, "align"))
        def it(t):
            s = train[t[0]]; w = s["words"][t[1]]; return item(s["text"], w["start"], w["end"])
        ud[c] = [(it(p), it(n)) for p, n, _ in pairs]
        ud[c] = [(p, n) for p, n in ud[c] if p["hole"].strip() and n["hole"].strip() and p["word"].strip() and n["word"].strip()]
        same = tot = 0
        for s in train:
            for w in s["words"]:
                v = w["feats"].get(feat)
                if v not in (plus, minus) or w["upos"] not in upos: continue
                an = lex.get(norm(w["form"], strip)); sd = side_of(an, up, um) if an else 0
                if sd: tot += 1; same += (sd == 1) == (v == plus)
        agree[c] = [same, tot]
    if args.eval == "fresh": src = (s["text"] for s in train)
    else: src = (x for f in J["folders"] for x in sentences_in(os.path.join(args.texts, f)))
    uni, seen = unimorph_pairs(src, lex, J["contrasts"], code, strip)
    del lex, raw
    print(code, "sentences scanned", seen, {c: (len(ud[c]), len(uni[c])) for c in ud}, flush=True)
    data[code] = (ud, uni, agree)

if args.count_only: sys.exit(0)
need = []
for ud, uni, _ in data.values():
    for side in (ud, uni):
        for pairs in side.values():
            for p, n in pairs:
                for x in (p, n): need += [x["sentence"], x["hole"]]
print(f"texts to embed: {len(set(need))}", flush=True)
E.fill(need)

def vec(x, r):
    if r == "spelling": return spelling(x["word"])
    return E.get(x["sentence"]) - E.get(x["hole"]) if r == "ablation" else E.get(x["hole"])
def arrays(pairs, r): return np.stack([vec(p, r) for p, _ in pairs]), np.stack([vec(n, r) for _, n in pairs])

for code, (ud, uni, agree) in data.items():
    for c in ud:
        rec = {"lang": code, "join": c, "n_ud": len(ud[c]), "n_unimorph": len(uni[c]), "dictionary_agree": agree[c], "readings": {}}
        for r in READINGS:
            if min(len(ud[c]), len(uni[c])) < ea.MIN_N: rec["readings"][r] = {"verdict": "unreached"}; continue
            P, N = arrays(uni[c], r)
            res, scores = None, {}
            for d in ud:
                if len(ud[d]) < ea.MIN_N: continue
                A, B = arrays(ud[d], r); j = ea.amended((A - B).mean(0), P, N, (code, c, d, r, args.eval))
                scores[d] = j["auc"]
                if d == c: res = j
            rivals = {d: v for d, v in scores.items() if d != c}
            top = max(rivals, key=rivals.get) if rivals else None
            verdict = "no smell" if not res["pass"] else "holds" if top is None or res["auc"] > rivals[top] else "smells of something else"
            rec["readings"][r] = {**res, "verdict": verdict, "scores": scores, "closest_other": top}
        out["joins"].append(rec)
dest = os.path.join(args.out, "RESULT-ALIGNMENT-SMELL-LANGS" + ("" if args.eval == "zenodotus" else "-fresh") + ".json")
json.dump(out, open(dest, "w"), indent=1)
for j in out["joins"]:
    s, t = j["dictionary_agree"]
    print(j["lang"], j["join"], f"pairs {j['n_ud']}/{j['n_unimorph']}", f"dict {100 * s / t:.0f}% of {t}" if t else "dict -")
    for r, x in j["readings"].items():
        if "auc" in x: print(f"    {r:9s} {x['auc']:.2f}  {x['verdict']}" + (f"  (closest other: {x['closest_other']} {x['scores'][x['closest_other']]:.2f})" if x["closest_other"] else ""))
        else: print(f"    {r:9s} {x['verdict']}")
