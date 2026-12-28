import os,collections,math
SC=os.environ["TREEBANK_LIST"]  # a file naming one .conllu per line, absolute paths
HELD={"ccomp","xcomp","advcl","acl","csubj"}; seen=set(); T=collections.defaultdict(collections.Counter); G=collections.Counter(); GX=[]
OP="“«„"; CL="”»"
def sent(L,lang):
    at={r[0]:r for r in L}; q=set(); o=False
    for r in L:
        f=r[1]
        if f in('"',"''","``"): o=not o; continue
        if f in CL or (f=="“" and o): o=False; continue
        if f in OP: o=True; continue
        if o: q.add(r[0])
    done=set()
    for r in L:
        ev="H" if "Evident=Nfh" in r[5] else "W" if "Evident=Fh" in r[5] else None
        if not ev: continue
        h=r
        while h[7].split(":")[0] in("aux","cop") and h[6] in at: h=at[h[6]]
        if h[0] in done: continue
        done.add(h[0]); t=h; n=0
        while t[7].split(":")[0]=="conj" and t[6] in at and n<50: t=at[t[6]]; n+=1
        rel=t[7].split(":")[0]
        T[lang][("clause",ev,rel in HELD)]+=1; T[lang][("words",ev,h[0] in q or rel=="ccomp")]+=1
for p in open(SC).read().split("\n"):
    n=os.path.basename(p); 
    if "-ud-" not in n or n in seen: continue
    lang=n.split("-ud-")[0].split("_")[0]
    if lang not in("tr","lv","kk","ug","kpv","ja"): continue
    seen.add(n); p=p; L=[]; prev=None
    for line in open(p,encoding="utf-8",errors="replace"):
        f=line.rstrip("\n").split("\t")
        if len(f)==10 and f[0].isdigit():
            L.append(f)
            if lang=="ja" and f[2]=="がる" and prev: G[prev[1]+"+"+f[1]]+=1
            prev=f
        elif not line.strip() and L: sent(L,lang); L=[]
for lang,c in T.items():
    for what in("clause","words"):
        a,b,d,e=(c[(what,x,y)] for x,y in(("H",True),("H",False),("W",True),("W",False)))
        den=math.sqrt((a+b)*(d+e)*(a+d)*(b+e)) or 1
        print(f"{lang:4} {what:7} heard in/out {a}/{b}  witnessed in/out {d}/{e}  phi {(a*e-b*d)/den:+.3f}  heard share inside {a/max(1,a+d):.1%} outside {b/max(1,b+e):.1%}")
print("ja -garu:",sum(G.values()),G.most_common(12))
