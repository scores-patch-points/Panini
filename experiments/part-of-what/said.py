import os,collections,math,zlib
from multiprocessing import Pool
from scan import SC,CODE
CODE={**CODE,"hun":"hu","arb":"ar","jpn":"ja","cmn":"zh"}
K={"Mood","VerbForm","Evident","Tense","Aspect","Voice","Case","Polite"}; OP="“«„「『‹"; CLO="”»」』›"
def one(p):
    n=os.path.basename(p); lang=n.split("-ud-")[0].split("_")[0]; lang=CODE.get(lang,lang); V=collections.Counter(); R=[]; L=[]
    def sent():
        h=zlib.crc32(" ".join(r[1] for r in L).encode())&1; q=set(); o=False; kids=collections.defaultdict(list); at={r[0]:r for r in L}
        for r in L:
            f=r[1]; kids[r[6]].append(r)
            if f in('"',"''","``"): o=not o
            elif f in CLO or(f=="“" and o): o=False
            elif f in OP: o=True
            elif o: q.add(r[0])
        for r in L:
            if r[3]=="VERB": V[h,"all",r[2]]+=1
        for r in L:
            d=r[7].split(":")[0]; g=at.get(r[6])
            if not g: continue
            if d in("ccomp","parataxis","obj") and r[0] in q and g[0] not in q and g[3]=="VERB" and(r[3]=="VERB" or d!="obj"): V[h,"q",g[2]]+=1
            elif d=="parataxis" and r[3]=="VERB" and r[0] not in q and g[0] in q: V[h,"q",r[2]]+=1
            if d=="ccomp" and r[0] not in q and g[3]=="VERB":
                aux=[k for k in kids[r[0]] if k[7].split(":")[0] in("aux","cop")]; w={"word="+k[2] for k in kids[r[0]] if k[7].split(":")[0]=="mark"}
                R.append((h,g[2],frozenset({x for t in [r]+aux for x in t[5].split("|") if x.split("=")[0] in K}|(w or {"none="}))))
    for line in open(p,encoding="utf-8",errors="replace"):
        if line[0].isdigit():
            f=line.rstrip("\n").split("\t")
            if len(f)==10 and f[0].isdigit(): L.append(f)
        elif not line.strip() and L: sent(); L=[]
    return lang,V,R
if __name__=="__main__":
    seen={}
    for p in open(SC).read().split("\n"):
        n=os.path.basename(p)
        if "-ud-" in n and n not in seen: seen[n]=p
    Vs=collections.defaultdict(collections.Counter); Rs=collections.defaultdict(list)
    with Pool(5) as pool:
        for l,v,r in pool.imap_unordered(one,seen.values()): Vs[l]+=v; Rs[l]+=r
    kind=lambda x:{"word":"joining word","none":"no joining word","Mood":"mood","VerbForm":"verb form","Evident":"evidential","Case":"case","Tense":"tense"}.get(x.split("=")[0],"other"); out=[]
    for l,V in Vs.items():
        al={k[2]:n for k,n in V.items() if k[:2]==(0,"all")}; q={k[2]:n for k,n in V.items() if k[:2]==(0,"q")}; base=sum(q.values())/max(1,sum(al.values()))
        say=sorted((w for w,n in q.items() if n>=5 and n/max(1,al.get(w,n))>=5*base),key=lambda w:-q[w]); S=set(say); c=collections.Counter()
        for h,g,m in Rs[l]:
            s=g in S; c[h,s,"*"]+=1
            for x in m: c[h,s,x]+=1
        if min(c[h,s,"*"] for h in(0,1) for s in(True,False))<50: continue
        def st(h,x):
            a,b,A,B=c[h,True,x],c[h,False,x],c[h,True,"*"],c[h,False,"*"]; d=math.sqrt(A*B*(a+b)*(A+B-a-b)) or 1; f=(a*(B-b)-b*(A-a))/d
            return f,(a/A)/(max(b,.5)/B),a/A,b/B,f*math.sqrt(A+B)
        X=sorted({k[2] for k in c if k[2]!="*"},key=lambda x:(-st(0,x)[0],x)); b=X[0]; f=st(1,b); out.append((l,b,kind(b),f[4]>3.3 and f[1]>=1.5,f,say[:6],[(x,st(1,x)) for x in X[1:12] if st(1,x)[4]>3.3 and st(1,x)[1]>=1.5 and kind(x)!=kind(b)][:2]))
    ok=[o for o in out if o[3]]; print("languages",len(out),"with a source mark",len(ok),collections.Counter(o[2] for o in ok).most_common())
    for l,b,k,o,f,say,more in sorted(out,key=lambda o:(not o[3],o[2],-o[4][4])): print(f"{'  ' if o else 'NO'} {l:4} {b:16} {k:15} said {f[2]:.0%} other {f[3]:.0%} z {f[4]:.1f} | {' '.join(say)} | also {', '.join(f'{x} {s[2]:.0%}/{s[3]:.0%}' for x,s in more)}")
