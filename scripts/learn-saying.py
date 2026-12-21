# learn-saying.py <concordance> <out.json> — SAYING-PREREG.md. counts marks only; nothing reads the words.
import sys, glob, subprocess, multiprocessing, json, math, collections
CLOSE = {'"', '\u201d'}; END = {',', '?', '!', '.', '\u2014', ';'}
def part(p):
    verbs = collections.Counter(); after = collections.Counter(); subj = collections.Counter(); subj_after = []; skip = False; rows = []
    z = subprocess.Popen(["gunzip", "-c", p], stdout=subprocess.PIPE, encoding="utf-8", errors="replace")
    pairs = collections.Counter()
    def sentence():
        by = {r[0]: r for r in rows}
        beside = set()
        for i, r in enumerate(rows):
            if r[1] in CLOSE and i > 0 and rows[i-1][1] in END:
                for x in rows[i+1:i+4]:
                    if x[3] == "VERB": beside.add(x[0]); break
        for r in rows:
            if r[3] == "VERB":
                v = r[2].lower(); verbs[v] += 1
                if r[0] in beside: after[v] += 1
            if r[7].startswith("nsubj") and r[3] == "NOUN":
                h = by.get(r[6])
                if h is not None and h[3] == "VERB": pairs[(r[2].lower(), h[2].lower())] += 1
    for line in z.stdout:
        line = line.rstrip("\n")
        if line.startswith("# at = "): skip = "Heart-of-Darkness" in line; continue
        if not line:
            if rows and not skip: sentence()
            rows = []; continue
        f = line.split("\t")
        if len(f) >= 8 and "-" not in f[0]: rows.append(f)
    return verbs, after, pairs
def binom_z(k, n, p): return (k - n*p) / math.sqrt(n*p*(1-p)) if n else 0
def zstar(m):
    lo, hi = 0.0, 40.0
    for _ in range(80):
        mid = (lo+hi)/2
        if 0.5*math.erfc(mid/math.sqrt(2)) > 0.001/max(m,1): lo = mid
        else: hi = mid
    return hi
if __name__ == "__main__":
    V = collections.Counter(); A = collections.Counter(); P = collections.Counter()
    with multiprocessing.get_context("fork").Pool(3) as pool:
        for v, a, p in pool.map(part, sorted(glob.glob(sys.argv[1] + "/part-*.conllu.gz")), chunksize=1): V.update(v); A.update(a); P.update(p)
    base = sum(A.values()) / sum(V.values()); zs = zstar(len(A))
    say = {v for v in A if A[v] >= 2 and A[v]/V[v] >= 5*base and binom_z(A[v], V[v], base) > zs}
    N = collections.Counter(); K = collections.Counter()
    for (noun, verb), c in P.items():
        N[noun] += c
        if verb in say: K[noun] += c
    nbase = sum(K.values()) / sum(N.values()); zn = zstar(len(K))
    sayers = {n for n in K if K[n] >= 2 and K[n]/N[n] >= 2*nbase and binom_z(K[n], N[n], nbase) > zn}
    json.dump({"verbs": sorted(say), "sayers": sorted(sayers), "base_verb": base, "base_noun": nbase}, open(sys.argv[2], "w"))
    top = sorted(say, key=lambda v: -A[v])
    print("verb base rate", round(base, 4), "| verbs of saying learned:", len(say), "| top:", ", ".join(top[:25]))
    for w in ["say","cry","reply","ask","answer","begin","pause","associate"]: print(f"  {w:10} {'LEARNED' if w in say else '-':8} beside {A[w]} of {V[w]}")
    print("sayers learned:", len(sayers), "| sample:", ", ".join(sorted(sayers, key=lambda n: -K[n])[:25]))
    for w in ["manager","man","voice","ebb","glance","game","rumour","stick"]: print(f"  {w:10} {'LEARNED' if w in sayers else '-':8} said {K[w]} of {N[w]} times a subject")
