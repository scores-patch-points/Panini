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
            if d=="root" and r[3]=="VERB" and r[0] not in q: R.append((h,"ROOT",frozenset(x for t in [r]+[k for k in kids[r[0]] if k[7].split(":")[0] in("aux","cop")] for x in t[5].split("|") if x.split("=")[0] in K)))
            if not g: continue
            if d in("ccomp","parataxis","obj") and r[0] in q and g[0] not in q and g[3]=="VERB" and(r[3]=="VERB" or d!="obj"): V[h,"q",g[2]]+=1
            elif d=="parataxis" and r[3]=="VERB" and r[0] not in q and g[0] in q: V[h,"q",r[2]]+=1
            if d in("advcl","acl") and r[3]=="VERB" and r[0] not in q: R.append((h,None,frozenset(x for t in [r]+[k for k in kids[r[0]] if k[7].split(":")[0] in("aux","cop")] for x in t[5].split("|") if x.split("=")[0] in K)))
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
        n=collections.Counter(); sc={True:[],False:[]}
        for h,g,m in Rs[l]:
            if g in(None,"ROOT"):
                if h==0:
                    n[g,"*"]+=1
                    for x in m: n[g,x]+=1
            else: c[h,g in S,"*"]+=1
        if min(c[h,s,"*"] for h in(0,1) for s in(True,False))<50: continue
        w={x[1]:math.log((n["ROOT",x[1]]+1)/(n["ROOT","*"]+2))-math.log((n[None,x[1]]+1)/(n[None,"*"]+2)) for x in n if x[1]!="*"}
        for h,g,m in Rs[l]:
            if h==1 and g not in(None,"ROOT"): sc[g in S].append(sum(w.get(x,0) for x in sorted(m) if not x.startswith(("word=","none="))))
        o=collections.Counter(sc[False]); tot=len(sc[False]); ks=sorted(o); import bisect; cum=[0]
        for k in ks: cum.append(cum[-1]+o[k])
        auc=sum(cum[bisect.bisect_left(ks,v)]+.5*o.get(v,0) for v in sc[True])/(len(sc[True])*tot); out.append((l,auc,len(sc[True]),tot))
    print("languages",len(out),"above 0.5:",sum(o[1]>.5 for o in out),"mean %.3f"%(sum(o[1] for o in out)/len(out)))
    print(" ".join(f"{l} {a:.2f}({x}/{y})" for l,a,x,y in sorted(out,key=lambda o:-o[1])))
