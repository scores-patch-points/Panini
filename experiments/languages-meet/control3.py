# EXPLORATORY, no verdict. (a) can the method match a language to itself across different books at this size? (b) the pairs with looser points
import re,json,collections,itertools
import numpy as np
src=open("score3.py").read(); exec(src.split("rng=np.random")[0]); rng=np.random.default_rng(seed)
def sub(b,works):
    n=object.__new__(Book); n.inn=collections.defaultdict(set); wk=collections.defaultdict(set); c=collections.Counter(); up=collections.defaultdict(collections.Counter)
    for i,(w,_,ns,_) in enumerate(b.sents):
        if w in works:
            for x,u,_ in ns:
                if x: n.inn[x].add(i); wk[x].add(w); c[x]+=1; up[x][u]+=1
    n.c=c; n.V=[x for x in c if c[x]>=10 and len(wk[x])>=3 and up[x].most_common(1)[0][0] in NOUNISH]; return n
print("(a) one language, two halves of different works; the true mate is the same word; percentile (chance .5) by number of points")
for l in L:
    W=sorted({s[0] for s in B[l].sents}); x,y=sub(B[l],set(W[::2])),sub(B[l],set(W[1::2])); com=sorted(set(x.V)&set(y.V)); out=[]
    allp=[p for p in x.inn if p in y.inn and len(x.inn[p])>=5 and len(y.inn[p])>=5]
    for k in (10,30,100,300):
        if len(allp)<k+20: out.append("-"); continue
        r=[]
        for _ in range(5):
            P=list(rng.permutation(allp)[:k]); V=[v for v in com if v not in set(P)]
            if len(V)<20: continue
            S=unit(ppmi(rows(x,V,P)))@unit(ppmi(rows(y,V,P))).T+rng.random((len(V),len(V)))*1e-6; r.append(np.mean((S<S.diagonal()[:,None]).sum(1)/(len(V)-1)))
        out.append("%.2f"%np.mean(r) if r else "-")
    print(" ",l,"common words",len(com),"| points 10/30/100/300:",*out)
