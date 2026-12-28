import json,glob,collections
import numpy as np, io, contextlib
with contextlib.redirect_stdout(io.StringIO()): exec(open("score.py").read())
print("share of a claim's arcs that carry a role, and role labels used")
for d in D:
    n_=r=0; c=collections.Counter()
    for l in open(f"out/{d['lang']}.claims.jsonl"):
        for a in json.loads(l)[1]["arcs"]:
            if a.get("from"): n_+=1; x=a.get("panini") or a.get("karaka"); r+=bool(x); c[x]+=1
    print(" ",d["lang"],f"{r}/{n_} = {r/n_:.2f}",dict(c.most_common(6)))
old=feats
def feats(d,arm): return {**old(d,"R"),**old(d,"W")} if arm=="RW" else old(d,arm)
t=perlang(rankmats(pairs("RW")),idp); print("R+W mean %.4f, above W in %d/%d"%(t.mean(),(t>T["W"][0]).sum(),len(D)))
# one language against the average shape of the other sixteen: how often is the true paragraph first, or in the first five?
for arm in ["R","P","W"]:
    F=[feats(d,arm) for d in D]; top1=top5=0
    for i in range(len(D)):
        ks=[k for k in F[i] if sum(k in F[j] for j in range(len(D)) if j!=i)>=8]
        A=np.stack([F[i][k] for k in ks],1); B=np.stack([np.mean([F[j][k] for j in range(len(D)) if j!=i and k in F[j]],0) for k in ks],1)
        z=lambda M:(M-M.mean(1,keepdims=True))/np.linalg.norm(M-M.mean(1,keepdims=True),axis=1,keepdims=True)
        rk=(-(z(A)@z(B).T)).argsort(1).argsort(1).diagonal(); top1+=(rk==0).sum(); top5+=(rk<5).sum()
    N=50*len(D); print(arm,"against the shared shape: first %d/%d = %.1f%% (chance 2%%), in five %.1f%% (chance 10%%)"%(top1,N,100*top1/N,100*top5/N))
