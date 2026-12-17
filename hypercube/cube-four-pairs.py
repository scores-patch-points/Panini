#!/usr/bin/env python3
"""cube-four-pairs.py: finds the clause pairs for PREREG-CUBE-FOUR.md. Run alone, it prints counts and examples and embeds nothing.

  UD_TREEBANKS=<folder> python hypercube/cube-four-pairs.py"""
import os, sys
from collections import defaultdict
def read(path):
    rows = []
    for line in list(open(path, encoding="utf-8")) + ["\n"]:
        if not line.strip():
            if rows: yield rows
            rows = []
        elif not line.startswith("#"):
            c = line.rstrip("\n").split("\t")
            if len(c) == 10 and c[0].isdigit():
                rows.append((c[1], c[3], int(c[6]) if c[6].isdigit() else 0, c[7].split(":")[0], "SpaceAfter=No" not in c[9].split("|"), c[5].split("|"), c[2]))
def text(rows, idx, spaced=True): return "".join(rows[i][0] + (" " if spaced and rows[i][4] else "") for i in idx).strip()
def tree(rows):
    n = len(rows); kids = defaultdict(list)
    for k, r in enumerate(rows):
        if 0 < r[2] <= n: kids[r[2] - 1].append(k)
    def sub(i, stop=frozenset()):
        out, todo = set(), [i]
        while todo:
            j = todo.pop()
            if j in out: continue
            out.add(j); todo += [c for c in kids[j] if c not in stop]
        return out
    return kids, sub
def run_ok(rows, u, lo):
    return lo <= len(u) <= 15 and u[-1] - u[0] + 1 == len(u) and not any(rows[j][1] == "PUNCT" for j in u)
def coordinated(rows, cc_word, spaced):
    kids, sub = tree(rows)
    for i, r in enumerate(rows):
        h = r[2] - 1
        rels = ("conj",) if cc_word else ("conj", "parataxis")
        if not 0 <= h < len(rows) or r[3] not in rels or r[1] != "VERB" or rows[h][1] != "VERB" or h > i: continue
        cc = [c for c in kids[i] if rows[c][3] == "cc"]
        if cc_word:
            if len(cc) != 1 or rows[cc[0]][0] != cc_word and rows[cc[0]][0].lower() != cc_word: continue
        elif cc or any(rows[c][3] == "mark" and c < i and rows[c][1] == "SCONJ" for u in (h, i) for c in kids[u]): continue
        stop = frozenset(c for c in kids[h] if rows[c][3] in ("conj", "cc", "punct", "parataxis", "discourse"))
        strip = frozenset(c for c in kids[i] if rows[c][3] in ("cc", "punct", "conj", "parataxis"))
        A, B = sorted(sub(h, stop)), sorted(sub(i, strip))
        if not (run_ok(rows, A, 3) and run_ok(rows, B, 3)) or A[-1] >= B[0]: continue
        gap = [j for j in range(A[-1] + 1, B[0]) if rows[j][1] != "PUNCT"]
        if gap != (cc if cc_word else []): continue
        yield text(rows, A, spaced), text(rows, B, spaced)
# Turkish: a verb carrying -(y)Ip, its clause first, the main clause after it
IP = {"ıp": "ı", "ip": "i", "up": "u", "üp": "ü"}
def suffixed(form, lemma):
    # the stem comes from the treebank's lemma; a form that does not match it in a known way is skipped
    v = IP.get(form[-2:])
    if not v or len(form) < 4: return None
    base = form[:-2]; low = "a" if v in "ıu" else "e"
    if lemma.endswith(("mak", "mek")): lemma = lemma[:-3]
    soft = lemma[:-1] + "d" if lemma.endswith("t") else None
    raised = {"ye": "yiy", "de": "diy"}.get(lemma)
    if base not in {lemma, lemma + "y", soft, raised} or not lemma: return None
    bare = lemma
    return {"Ip": form, "IncA": base + v + "nc" + low, "sA": bare + "s" + low, "AlI": base + low + "l" + ("ı" if low == "a" else "i"), "bare": bare}
def turkish(rows):
    kids, sub = tree(rows)
    for i, r in enumerate(rows):
        h = r[2] - 1
        if not 0 <= h < len(rows) or "VerbForm=Conv" not in r[5] or not r[0].islower() or h < i or rows[h][1] != "VERB": continue
        forms = suffixed(r[0], r[6])
        if not forms: continue
        A = sorted(sub(i, frozenset(c for c in kids[i] if rows[c][3] in ("punct", "cc", "conj"))))
        rest = sorted(j for j in sub(h, frozenset({i} | {c for c in kids[h] if rows[c][3] in ("punct", "conj", "parataxis", "discourse")})) if j > i)
        if not A or A[-1] != i or not run_ok(rows, A, 2) or not rest or not run_ok(rows, rest, 2): continue
        if [j for j in range(i + 1, rest[0]) if rows[j][1] != "PUNCT"]: continue
        pre = text(rows, A[:-1]); join = lambda f: (pre + " " + f).strip()
        yield {k: join(f) for k, f in forms.items()}, text(rows, rest)
LANGS = {"Indonesian": (["UD_Indonesian-"], lambda r: coordinated(r, "dan", True)),
         "Persian": (["UD_Persian-"], lambda r: coordinated(r, "و", True)),
         "Chinese": (["UD_Chinese-"], lambda r: coordinated(r, None, False)),
         "Turkish": (["UD_Turkish-"], turkish)}
def find(root, lang):
    prefixes, fn = LANGS[lang]; out, seen, banks = [], set(), []
    for d in sorted(os.listdir(root)):
        if not any(d.startswith(p) for p in prefixes) or not os.path.isdir(os.path.join(root, d)): continue
        before = len(out)
        for f in sorted(os.listdir(os.path.join(root, d))):
            if not f.endswith(".conllu"): continue
            for rows in read(os.path.join(root, d, f)):
                for a, b in fn(rows):
                    key = (a["Ip"] if isinstance(a, dict) else a, b)
                    if key not in seen: seen.add(key); out.append((a, b))
        if len(out) > before: banks.append((d[3:], len(out) - before))
    return out, banks
if __name__ == "__main__":
    for lang in LANGS:
        out, banks = find(os.environ["UD_TREEBANKS"], lang)
        print(f"== {lang}: {len(out)} pairs  {banks}")
        for j in range(0, min(len(out), 400), max(1, min(len(out), 400) // 4)): print("   ", out[j])
