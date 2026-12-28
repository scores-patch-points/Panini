import json,glob,sys
import numpy as np
D=[json.load(open(f)) for f in sorted(glob.glob("out/*.json"))]; D=[d for d in D if len(d["paras"])==50 and all(p["tokens"] for p in d["paras"])]
print("languages",len(D),[d["lang"] for d in D]); rng=np.random.default_rng(20261228); n=50
tok=np.array([[p["tokens"] for p in d["paras"]] for d in D],float); order=np.argsort(np.median(tok/tok.mean(1,keepdims=True),0),kind="stable"); blocks=[order[i:i+5] for i in range(0,n,5)]
def feats(d,arm):
    rows=[{**{("R",k):v for k,v in p["R"].items()}, **({("Q",k):v for k,v in p["Q"].items()} if arm=="P" else {})} if arm in "RP" else {("W",k):v for k,v in p["W"].items()} for p in d["paras"]]
    L=np.log([p["tokens"] for p in d["paras"]]); X=np.c_[np.ones(n),L]; out={}
    for k in set().union(*rows):
        c=np.array([r.get(k,0) for r in rows],float)
        if (c>0).sum()<5: continue
        y=np.log1p(c); y=y-X@np.linalg.lstsq(X,y,rcond=None)[0]; s=y.std()
        if s>1e-9: out[k]=y/s
    return out
def pairs(arm):
    F=[feats(d,arm) for d in D]; S={}
    for i in range(len(D)):
        for j in range(i+1,len(D)):
            ks=sorted(set(F[i])&set(F[j]),key=str); A=np.stack([F[i][k] for k in ks],1); B=np.stack([F[j][k] for k in ks],1)
            z=lambda M:(lambda q:q/np.maximum(np.linalg.norm(q,axis=1,keepdims=True),1e-9))(M-M.mean(1,keepdims=True)); S[i,j]=z(A)@z(B).T
    return S
def rankmats(S):   # R1[a,b] = percentile rank of b among all paragraphs of j, seen from a of i; R2 the other way
    rk=lambda M:(M.argsort(1,kind="stable").argsort(1))/(n-1)
    return {k:(rk(M)+rk(M.T).T)/2 for k,M in S.items()}
def perlang(RK,perm):
    m=np.zeros((len(D),len(D)))
    for (i,j),M in RK.items(): m[i,j]=m[j,i]=M[perm[i],perm[j]].mean()
    return m.sum(1)/(len(D)-1)
idp=[np.arange(n)]*len(D)
def shuffled():
    out=[]
    for _ in D:
        p=np.arange(n)
        for b in blocks: p[b]=rng.permutation(b)
        out.append(p)
    return out
perms=[shuffled() for _ in range(1000)]; T={}
for arm in "RPW":
    RK=rankmats(pairs(arm)); t=perlang(RK,idp); N=np.array([perlang(RK,p) for p in perms]); q=np.quantile(N,.95,axis=0); qa=np.quantile(N.mean(1),.95); T[arm]=(t,N,q,qa)
    print(arm,"mean %.4f"%t.mean(),"null mean %.4f"%N.mean(),"null95 %.4f"%qa,"languages above own null95 %d/%d"%((t>q).sum(),len(D)))
t,N,q,qa=T["R"]; p=T["P"][0]; w=T["W"][0]; k=len(D)
for i,d in enumerate(D): print("  %s R %.3f (null95 %.3f)%s P %.3f W %.3f  %s"%(d["lang"],t[i],q[i],"*" if t[i]>q[i] else " ",p[i],w[i],d["parser"]))
U=k<12
print("1 MEETS","UNDECIDED" if U else "PASS" if t.mean()>qa and (t>q).sum()>=k/2 else "FAIL")
print("2 POSITIONS ADD %+.4f, up in %d/%d"%((p-t).mean(),(p>t).sum(),k),"UNDECIDED" if U else "PASS" if (p-t).mean()>0 and (p>t).sum()>=.8*k else "FAIL")
print("3 ROLES OVER PARTS OF SPEECH %+.4f, up in %d/%d"%((t-w).mean(),(t>w).sum(),k),"UNDECIDED" if U else "PASS" if t.mean()>w.mean() else "FAIL")
