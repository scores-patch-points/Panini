import os,collections,math,zlib
from multiprocessing import Pool
from scan import SC,CODE
CL={"ccomp","xcomp","advcl","acl","csubj","root","conj","parataxis"}; K={"Mood","VerbForm","Evident","Tense","Aspect","Voice","Case","Polite"}
def one(p):
    n=os.path.basename(p); lang=n.split("-ud-")[0].split("_")[0]; lang=CODE.get(lang,lang); c=collections.Counter(); L=[]
    def sent():
        h=zlib.crc32(" ".join(r[1] for r in L).encode())&1; kids=collections.defaultdict(list)
        for r in L: kids[r[6]].append(r)
        for r in L:
            d=r[7].split(":")[0]
            aux=[k for k in kids[r[0]] if k[7].split(":")[0] in("aux","cop")]
            if d not in CL or not(r[3] in("VERB","AUX") or aux): continue
            m={x for t in [r]+aux for x in t[5].split("|") if x.split("=")[0] in K}|{"word="+k[2] for k in kids[r[0]] if k[7].split(":")[0]=="mark"}
            s=d=="ccomp"; c[(h,s,"*")]+=1
            for x in m: c[(h,s,x)]+=1
    for line in open(p,encoding="utf-8",errors="replace"):
        if line[0].isdigit():
            f=line.rstrip("\n").split("\t")
            if len(f)==10 and f[0].isdigit(): L.append(f)
        elif not line.strip() and L: sent(); L=[]
    return lang,c
if __name__=="__main__":
    seen={}
    for p in open(SC).read().split("\n"):
        n=os.path.basename(p)
        if "-ud-" in n and n not in seen: seen[n]=p
    C=collections.defaultdict(collections.Counter)
    with Pool(5) as pool:
        for l,a in pool.imap_unordered(one,seen.values()): C[l]+=a
    kind=lambda x:{"word":"joining word","Mood":"mood","VerbForm":"verb form","Evident":"evidential","Case":"case"}.get(x.split("=")[0],"other")
    out=[]; ev=[]
    for l,c in C.items():
        if min(c[0,True,"*"],c[1,True,"*"])<100: continue
        def st(h,x):
            a,b,A,B=c[h,True,x],c[h,False,x],c[h,True,"*"],c[h,False,"*"]; d=math.sqrt(A*B*(a+b)*(A+B-a-b)) or 1
            return (a*(B-b)-b*(A-a))/d,(a/A)/(max(b,.5)/B),a/A
        X={k[2] for k in c if k[2]!="*"}; best=max(X,key=lambda x:(st(0,x)[0],x)); f=st(1,best); out.append((l,best,kind(best),f[1]>=2 and f[2]>=.2,f))
        nw=[x for x in X if not x.startswith("word=")]; b2=max(nw,key=lambda x:(st(0,x)[0],x)) if nw else None
        ev.append((l,b2,st(1,b2)) if b2 else (l,None,(0,0,0)))
    ok=[o for o in out if o[3]]; print("languages",len(out),"with a mark",len(ok),"kinds",collections.Counter(o[2] for o in ok).most_common())
    for l,b,k,o,f in sorted(out,key=lambda o:(o[2],-o[4][1])): print(f"  {l:5} {b:18} {k:13} lift {f[1]:.1f} covers {f[2]:.0%} {'' if o else 'NO'}")
    print("best mark on the verb itself:"); print("  "+"; ".join(f"{l} {b} x{f[1]:.1f} {f[2]:.0%}" for l,b,f in sorted(ev,key=lambda e:-e[2][1])[:24]))
