import json,glob,collections,itertools,sys
import numpy as np
L=["spa","cmn","epo","cat","tgl","jpn","heb","afr"]; KIN={"spa","cat","epo"}; seed=20261228; NOUNISH={"NOUN","VERB","ADJ","PROPN"}; KEEP=NOUNISH|{"PRON","NUM","ADV"}
G=json.load(open("gloss3.json"))
def decl(l):
    at=collections.defaultdict(set)
    for a,p in enumerate(json.load(open(f"decl/{l}.json"))["paras"]):
        for _,u,_,w in p["refs"]:
            if u in KEEP and w: at[w].add(a)
    V=sorted(w for w in at if 3<=len(at[w])<=25); M=np.zeros((len(V),50))
    for i,w in enumerate(V): M[i,list(at[w])]=1
    M-=M.mean(1,keepdims=True); M/=np.linalg.norm(M,axis=1,keepdims=True); return V,M
DE={l:decl(l) for l in L}
def points(a,b):
    S=DE[a][1]@DE[b][1].T; f=S.argmax(1); g=S.argmax(0); return [(DE[a][0][i],DE[b][0][f[i]]) for i in range(len(f)) if g[f[i]]==i and S[i,f[i]]>=.7]
class Book:
    def __init__(s,l):
        s.sents=[json.loads(x) for x in open(f"books/{l}.jsonl")]; c=collections.Counter(); wk=collections.defaultdict(set); up=collections.defaultdict(collections.Counter)
        for w,_,ns,_ in s.sents:
            for x,u,_ in ns:
                if x: c[x]+=1; wk[x].add(w); up[x][u]+=1
        s.c=c; s.V=sorted(x for x in c if c[x]>=10 and len(wk[x])>=3 and up[x].most_common(1)[0][0] in NOUNISH); s.all=sorted(c); s.ix={x:i for i,x in enumerate(s.all)}; s.inn=collections.defaultdict(set)
        for i,(_,_,ns,_) in enumerate(s.sents):
            for x,_,_ in ns:
                if x: s.inn[x].add(i)
        s.arc=collections.Counter(); s.roles=set()
        for _,_,ns,ar in s.sents:
            for p,q,r in ar:
                a,b=ns[p][0],ns[q][0]
                if a and b: s.arc[a,b,"+"+str(r)]+=1; s.arc[b,a,"-"+str(r)]+=1; s.roles|={"+"+str(r),"-"+str(r)}
        s.N=len(s.sents)
B={l:Book(l) for l in L}
def ppmi(M):
    t=M.sum(); r=M.sum(1,keepdims=True); c=M.sum(0,keepdims=True)
    with np.errstate(divide="ignore",invalid="ignore"): x=np.log(M*t/(r*c))
    x[~np.isfinite(x)]=0; return np.maximum(x,0)
def rows(b,V,P):      # sentence rows: V x points; role rows: V x points x role
    S=np.array([[len(b.inn[v]&b.inn[p]) if p in b.inn else 0 for p in P] for v in V],float)
    return S
def rolerows(b,V,P,R): return np.array([[[b.arc.get((v,p,r),0) for r in R] for p in P] for v in V],float)
unit=lambda M:M/np.maximum(np.linalg.norm(M,axis=1,keepdims=True),1e-9)
def exp_best(m,n): return 1-(1/(m+1))*(n+1)/n if n else 0   # expected percentile (0..1) of the best of m drawn from n
rng=np.random.default_rng(seed); res=[]
for a,b in itertools.combinations(L,2):
    P=points(a,b); P=[(x,y) for x,y in P if len(B[a].inn.get(x,()))>=5 and len(B[b].inn.get(y,()))>=5]; pa={x for x,_ in P}; pb={y for _,y in P}
    Va=[v for v in B[a].V if v not in pa]; Vb=[v for v in B[b].V if v not in pb]; ga=[set(G[a].get(v,())) for v in Va]; gb=[set(G[b].get(v,())) for v in Vb]
    inv=collections.defaultdict(list)
    for j,g in enumerate(gb):
        for t in g: inv[t].append(j)
    mates=[sorted({j for t in g for j in inv[t]}) for g in ga]; J=[i for i,m in enumerate(mates) if m and len(m)<len(Vb)/2]
    if len(P)<30 or len(J)<50: res.append((a,b,len(P),len(J),None)); continue
    A=ppmi(rows(B[a],Va,[x for x,_ in P])); C=ppmi(rows(B[b],Vb,[y for _,y in P])); R=sorted(B[a].roles&B[b].roles)
    Ar=ppmi(rolerows(B[a],Va,[x for x,_ in P],R).reshape(len(Va),-1)); Cr=ppmi(rolerows(B[b],Vb,[y for _,y in P],R).reshape(len(Vb),-1)); nP,nR=len(P),len(R)
    Mt=np.zeros((len(Va),len(Vb)),bool)
    for i,m in enumerate(mates): Mt[i,m]=True
    ex=np.array([exp_best(len(mates[i]),len(Vb)) for i in J]); jit=rng.random((len(Va),len(Vb)))*1e-6
    def measure(S):
        S=S+jit; best=np.where(Mt[J],S[J],-9).max(1); pct=(S[J]<best[:,None]).sum(1)/(len(Vb)-1); f=S.argmax(1); g=S.argmax(0); mu=[(i,f[i]) for i in range(len(f)) if g[f[i]]==i and ga[i] and gb[f[i]]]
        return (pct-ex).mean(), (np.mean([Mt[i,j] for i,j in mu]) if mu else 0), len(mu)
    Au,Cu=unit(A),unit(C); S0=Au@Cu.T; S1=unit(np.c_[Au,unit(Ar)])@unit(np.c_[Cu,unit(Cr)]).T; m0=measure(S0); m1=measure(S1)
    null=[measure(Au@Cu[:,rng.permutation(nP)].T)[:2] for _ in range(200)]
    res.append((a,b,nP,len(J),m0,m1,[x[0] for x in null],[x[1] for x in null],len(Va),len(Vb)))
ok=[r for r in res if r[4]]; print("pair      points judged cand | best mate's percentile over chance, null95 | with roles | each other's best: mates, null mean (n)")
for r in res:
    if not r[4]: print(r[0],r[1],"undecided: points",r[2],"judged",r[3]); continue
    q=np.quantile(r[6],.95); print(r[0],r[1],"%4d %5d %5d | %+.3f %+.3f %s | %+.3f | %4.1f%% %4.1f%% (%d)"%(r[2],r[3],r[9],r[4][0],q,"*" if r[4][0]>q else " ",r[5][0],100*r[4][1],100*np.mean(r[7]),r[4][2]))
def verdict(name,X):
    m=np.mean([r[4][0] for r in X]); N=np.mean([r[6] for r in X],0); q=np.quantile(N,.95); hi=sum(r[4][0]>np.quantile(r[6],.95) for r in X); print(name,"mean %+.4f null mean %+.4f null95 %+.4f, above own null95 %d/%d"%(m,N.mean(),q,hi,len(X)),"PASS" if m>q and hi>=len(X)/2 else "FAIL")
if len(ok)<len(res)/2: print("UNDECIDED: too few pairs with enough points",len(ok),"/",len(res))
if ok:
    verdict("7 MEET WITHOUT TRANSLATION",ok); nk=[r for r in ok if not {r[0],r[1]}<=KIN]
    if nk: verdict("8 NOT ONLY KIN",nk)
    up=sum(r[5][0]>r[4][0] for r in ok); print("9 ROLES HELP HERE %+.4f, up in %d/%d"%(np.mean([r[5][0]-r[4][0] for r in ok]),up,len(ok)),"PASS" if np.mean([r[5][0]-r[4][0] for r in ok])>0 and up>=.8*len(ok) else "FAIL")
