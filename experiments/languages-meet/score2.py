import io,contextlib,json,collections,math
with contextlib.redirect_stdout(io.StringIO()): exec(open("score.py").read())
D2=[json.load(open(f"out2/{d['lang']}.json")) for d in D]; KEEP={"NOUN","PROPN","VERB","ADJ","PRON","NUM","ADV"}; k=len(D)
P=[[[(r[3],r[1],r[2]) for r in p["refs"] if r[1] in KEEP and r[3]] for p in d["paras"]] for d in D2]
def resid(M,X): return M-X@np.linalg.lstsq(X,M,rcond=None)[0]
# K
def kinds(i):
    at=collections.defaultdict(set); ro=collections.defaultdict(lambda:collections.defaultdict(collections.Counter))
    for a,p in enumerate(P[i]):
        for w,u,r in p: at[w].add(a); ro[w][a][r]+=1
    rows=[]
    for a,p in enumerate(P[i]):
        c=collections.Counter()
        for w,u,r in p:
            m=len(at[w]-{a}); b="0" if m==0 else "1-2" if m<3 else "3-9" if m<10 else "10+"; c["K",b]+=1
            if m:
                t=collections.Counter()
                for a2,x in ro[w].items():
                    if a2!=a: t+=x
                c["K",b,str(max(sorted(t,key=str),key=lambda z:t[z]))]+=1
        rows.append(c)
    X=np.c_[np.ones(n),np.log([p["tokens"] for p in D[i]["paras"]])]; out={}
    for q in set().union(*rows):
        c=np.array([r.get(q,0) for r in rows],float)
        if (c>0).sum()<5: continue
        y=resid(np.log1p(c),X); s=y.std()
        if s>1e-9: out[q]=y/s
    return out
KF=[kinds(i) for i in range(k)]; F0=feats; idx={id(d):i for i,d in enumerate(D)}
def feats(d,arm): return KF[idx[id(d)]] if arm=="K" else {**F0(d,"R"),**KF[idx[id(d)]]} if arm=="RK" else F0(d,arm)
# G
def company(i):
    V=sorted({w for p in P[i] for w,_,_ in p}); ix={w:j for j,w in enumerate(V)}; M=np.zeros((n,len(V)))
    for a,p in enumerate(P[i]):
        for w,_,_ in p: M[a,ix[w]]=1
    M*=np.log(n/M.sum(0)); M/=np.maximum(np.linalg.norm(M,axis=1,keepdims=True),1e-9); S=M@M.T
    L=np.log([p["tokens"] for p in D[i]["paras"]]); a,b=np.where(~np.eye(n,dtype=bool)); X=np.c_[np.ones(len(a)),L[a]+L[b],L[a]*L[b]]; y=resid(S[a,b],X); O=np.full((n,n),np.nan); O[a,b]=y/y.std(); return O
C=[company(i) for i in range(k)]
def corr48(A,B):
    out=np.zeros((n,n))
    for a in range(n):
        m=np.ones((n,n),bool); m[:,a]=False; m[np.arange(n),np.arange(n)]=False   # for b: leave out places a and b
        x=np.where(m,A[a][None,:],np.nan); y=np.where(m,B,np.nan); x=x-np.nanmean(x,1,keepdims=True); y=y-np.nanmean(y,1,keepdims=True)
        out[a]=np.nansum(x*y,1)/np.sqrt(np.nansum(x*x,1)*np.nansum(y*y,1))
    return out
GS={(i,j):corr48(C[i],C[j]) for i in range(k) for j in range(i+1,k)}
first=lambda S:np.mean([((M.argmax(1)==np.arange(n)).mean()+(M.argmax(0)==np.arange(n)).mean())/2 for M in S.values()])
w=T["W"][0]; res={}
def null95(RK): return np.quantile([perlang(RK,p).mean() for p in perms],.95)
for name,S in [("W",pairs("W")),("R",pairs("R")),("K",pairs("K")),("R+K",pairs("RK")),("G",GS)]:
    RK=rankmats(S); t=perlang(RK,idp); res[name]=t; print("%-4s mean %.4f null95 %.4f  above W in %d/%d  first of 50, language to language: %.1f%%"%(name,t.mean(),null95(RK),(t>w).sum(),k,100*first(S)))
def shared(F):
    top=0
    for i in range(k):
        q=[x for x in F[i] if sum(x in F[j] for j in range(k) if j!=i)>=8]; A=np.stack([F[i][x] for x in q],1); B=np.stack([np.mean([F[j][x] for j in range(k) if j!=i and x in F[j]],0) for x in q],1)
        z=lambda M:(lambda c:c/np.linalg.norm(c,axis=1,keepdims=True))(M-M.mean(1,keepdims=True)); top+=(( z(A)@z(B).T).argmax(1)==np.arange(n)).sum()
    return 100*top/(n*k)
print("first of 50 against the shared shape: W %.1f%% R %.1f%% K %.1f%% R+K %.1f%%"%tuple(shared([feats(d,a) for d in D]) for a in("W","R","K","RK")),end=" ")
print("G %.1f%%"%(100*np.mean([(corr48(C[i],np.nanmean([C[j] for j in range(k) if j!=i],0)).argmax(1)==np.arange(n)).mean() for i in range(k)])))
print("per language G:"," ".join("%s %.2f"%(d["lang"],x) for d,x in zip(D,res["G"])))
for nme,a in [("4 KINDS","R+K"),("5 COMPANY","G")]: print(nme,"%+.4f over W, up in %d/%d"%((res[a]-w).mean(),(res[a]>w).sum(),k),"PASS" if (res[a]-w).mean()>0 and (res[a]>w).sum()>=.8*k else "FAIL")
# 6
G=json.load(open("gloss.json")); rows=[]
for i in range(k):
    at=collections.defaultdict(set); up=collections.defaultdict(collections.Counter)
    for a,p in enumerate(P[i]):
        for x,u,_ in p: at[x].add(a); up[x][u]+=1
    V=sorted(x for x in at if 3<=len(at[x])<=25); M=np.zeros((len(V),n))
    for j,x in enumerate(V): M[j,list(at[x])]=1
    M-=M.mean(1,keepdims=True); M/=np.linalg.norm(M,axis=1,keepdims=True); rows.append((V,M,[up[x].most_common(1)[0][0] for x in V]))
met=[]; total=0
for i in range(k):
    for j in range(i+1,k):
        S=rows[i][1]@rows[j][1].T; f=S.argmax(1); g=S.argmax(0)
        for a in range(len(f)):
            if g[f[a]]==a:
                total+=1; x,y=rows[i][0][a],rows[j][0][f[a]]; gx,gy=G[D[i]["lang"]].get(x),G[D[j]["lang"]].get(y)
                if gx and gy: met.append((i,j,rows[i][2][a],x,y,set(gx),set(gy),S[a,f[a]]))
ok=[bool(m[5]&m[6]) for m in met]; grp=collections.defaultdict(list)
for q,m in enumerate(met): grp[m[:3]].append(q)
r2=np.random.default_rng(20261228); null=[]
for _ in range(1000):
    c=0
    for ix in grp.values():
        pr=r2.permutation(ix); c+=sum(bool(met[a][5]&met[b][6]) for a,b in zip(ix,pr))
    null.append(c/len(met))
s=np.mean(ok); q=np.quantile(null,.95); mu=np.mean(null)
print("6 REFERENTS MEET: met pairs %d, checkable %d, dictionary agrees %.1f%%, null mean %.1f%% 95th %.1f%%"%(total,len(met),100*s,100*mu,100*q),"UNDECIDED" if len(met)<200 else "PASS" if s>q and s>=3*mu else "FAIL")
for lo,hi in [(0,.5),(.5,.7),(.7,.85),(.85,1.01)]:
    z=[o for o,m in zip(ok,met) if lo<=m[7]<hi]; print("  match %.2f-%.2f: %d pairs, agrees %.0f%%"%(lo,hi,len(z),100*np.mean(z) if z else 0))
json.dump([[D[m[0]]["lang"],D[m[1]]["lang"],m[3],m[4],round(float(m[7]),2),o] for m,o in zip(met,ok)],open("met.json","w"),ensure_ascii=False)
