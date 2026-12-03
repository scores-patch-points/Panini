# corefud-standin-score.py KEY SYS — UNOFFICIAL stand-in for ufal/corefud-scorer (which needs udapi, not installed): MUC, B-cubed, CEAFe and CoNLL F1,
# mentions matched by HEAD (document, sentence, head word ID), singletons ignored unless -s. Empty nodes count as words.
import sys
from scipy.optimize import linear_sum_assignment
import numpy as np
def read(path):
    ents = {}; doc = -1; sent = -1; stack = {}; ids = []
    for line in open(path, encoding="utf8"):
        line = line.rstrip("\n")
        if line.startswith("# newdoc"): doc += 1; sent = -1; continue
        if line.startswith("# sent_id"): sent += 1; ids = []; continue
        if not line or line.startswith("#"): continue
        c = line.split("\t")
        if "-" in c[0]: continue
        ids.append(c[0]); pos = len(ids)
        misc = c[9] if len(c) > 9 else "_"
        e = [x[7:] for x in misc.split("|") if x.startswith("Entity=")]
        if not e: continue
        s = e[0]; i = 0
        while i < len(s):
            if s[i] == "(":
                j = i + 1
                while j < len(s) and s[j] not in "()": j += 1
                fields = s[i+1:j].split("-"); eid = fields[0]
                try: head = int(fields[2]) if len(fields) > 2 and fields[2] else 1
                except ValueError: head = 1
                if j < len(s) and s[j] == ")": ents.setdefault((doc, eid), set()).add((doc, sent, c[0])); i = j + 1
                else: stack.setdefault((doc, eid), []).append((sent, pos, head, ids)); i = j
            elif s[i] == ")": i += 1
            else:
                j = i
                while j < len(s) and s[j] not in "()": j += 1
                eid = s[i:j]
                if j < len(s) and s[j] == ")" and stack.get((doc, eid)):
                    st, p0, h, seq = stack[(doc, eid)].pop(); ents.setdefault((doc, eid), set()).add((doc, st, seq[p0 + h - 2] if p0 + h - 2 < len(seq) else f"beyond{p0 + h - 1}"))
                i = j + 1
    return [m for m in ents.values()]
def muc(K, R):
    num = den = 0; where = {m: i for i, e in enumerate(R) for m in e}
    for e in K:
        parts = set(where.get(m, ("x", m)) for m in e); num += len(e) - len(parts); den += len(e) - 1
    return num, den
def b3(K, R):
    where = {m: i for i, e in enumerate(R) for m in e}; num = 0; den = 0
    for e in K:
        for m in e:
            den += 1
            if m in where: num += len(e & R[where[m]]) / len(e)
    return num, den
def ceafe(K, R):
    if not K or not R: return 0, len(K), len(R)
    M = np.zeros((len(K), len(R)))
    for i, k in enumerate(K):
        for j, r in enumerate(R):
            ov = len(k & r)
            if ov: M[i, j] = 2 * ov / (len(k) + len(r))
    a, b = linear_sum_assignment(-M); return M[a, b].sum(), len(K), len(R)
f = lambda p, r: 2 * p * r / (p + r) if p + r else 0
key, sysf = read(sys.argv[1]), read(sys.argv[2]); single = "-s" in sys.argv
if not single: key = [e for e in key if len(e) > 1]; sysf = [e for e in sysf if len(e) > 1]
out = {}
n, d = muc(key, sysf); rM = n / d if d else 0; n, d = muc(sysf, key); pM = n / d if d else 0; out["muc"] = (rM, pM, f(pM, rM))
n, d = b3(key, sysf); rB = n / d if d else 0; n, d = b3(sysf, key); pB = n / d if d else 0; out["bcub"] = (rB, pB, f(pB, rB))
s, nk, nr = ceafe(key, sysf); rC = s / nk if nk else 0; pC = s / nr if nr else 0; out["ceafe"] = (rC, pC, f(pC, rC))
for k, (r, p, F) in out.items(): print(f"{k:6s} R {100*r:6.2f} P {100*p:6.2f} F1 {100*F:6.2f}")
print(f"CoNLL F1 {100*sum(v[2] for v in out.values())/3:6.2f}   key entities {len(key)} system entities {len(sysf)}")
