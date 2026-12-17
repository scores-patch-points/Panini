#!/usr/bin/env python3
"""cube-turkish-pairs.py: material for PREREG-CUBE-TURKISH-AGAIN.md. Pairs of adjacent short verb-final Turkish sentences, each with its conditional form. Run alone, it prints counts and examples and embeds nothing.

  UD_TREEBANKS=<folder> python hypercube/cube-turkish-pairs.py"""
import importlib.util, os
spec = importlib.util.spec_from_file_location("fp", os.path.join(os.path.dirname(os.path.abspath(__file__)), "cube-four-pairs.py")); fp = importlib.util.module_from_spec(spec); spec.loader.exec_module(fp)
def lower(s): return s.replace("İ", "i").replace("I", "ı").lower()
BACK, FRONT = set("aıou"), set("eiöü")
ENDINGS = [("yor", ""), ("acak", ""), ("ecek", ""), ("mış", ""), ("miş", ""), ("muş", ""), ("müş", ""),
           ("dı", "y"), ("di", "y"), ("du", "y"), ("dü", "y"), ("tı", "y"), ("ti", "y"), ("tu", "y"), ("tü", "y"),
           ("ar", ""), ("er", ""), ("ır", ""), ("ir", ""), ("ur", ""), ("ür", "")]
def conditional(word, feats):
    """third-person finite verb + the conditional copula, or None where the rule is not safe"""
    f = set(feats)
    if "Person=3" not in f or "Number=Plur" in f or any(x.startswith(("VerbForm=Part", "VerbForm=Conv", "VerbForm=Vnoun")) for x in f): return None
    if any(x.startswith("Mood=") and x != "Mood=Ind" for x in f): return None
    for end, buf in ENDINGS:
        if word.endswith(end) and len(word) > len(end) + 1:
            v = [c for c in word if c in BACK | FRONT]
            return word + buf + ("sa" if v[-1] in BACK else "se")
    return None
def clause(rows):
    body = [i for i, r in enumerate(rows) if r[1] != "PUNCT"]
    if not 3 <= len(body) <= 15 or body != list(range(body[0], body[-1] + 1)): return None
    last = rows[body[-1]]
    if last[2] != 0 or last[1] != "VERB" or any(rows[i][3] in ("conj", "parataxis", "cc", "mark") for i in body): return None
    a = lower(fp.text(rows, body))
    w = lower(last[0]); c = conditional(w, last[5])
    if not c or not a.endswith(w) or " " not in a: return None
    words = a.split()
    if {"eğer", "gerçi", "madem", "ama", "ve", "çünkü", "fakat"} & set(words): return None
    return a, a[: len(a) - len(w)] + c
def find(root):
    used = set()
    fp.LANGS["used"] = (["UD_Turkish-"], lambda r: fp.coordinated(r, "ve", True))
    for a, b in fp.find(root, "used")[0]: used |= {lower(a), lower(b)}
    out, seen, banks = [], set(), []
    for d in sorted(os.listdir(root)):
        if not d.startswith("UD_Turkish-") or not os.path.isdir(os.path.join(root, d)): continue
        before = len(out)
        for f in sorted(os.listdir(os.path.join(root, d))):
            if not f.endswith(".conllu"): continue
            held = None
            for rows in fp.read(os.path.join(root, d, f)):
                c = clause(rows)
                if c and (c[0] in seen or c[0] in used): c = None
                if c and held and c[0] != held[0]:
                    seen |= {held[0], c[0]}; out.append((held, c)); held = None
                else: held = c
        if len(out) > before: banks.append((d[3:], len(out) - before))
    return out, banks
if __name__ == "__main__":
    out, banks = find(os.environ["UD_TREEBANKS"])
    print(len(out), "pairs", banks)
    for (a, asa), (b, bsa) in out[:: max(1, len(out) // 10)][:10]:
        print(f"  eğer {asa}, {b}\n      gerçi {a}, ama {b}")
