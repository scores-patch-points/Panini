import os,collections,random,math,zlib
from multiprocessing import Pool
SC=os.environ["TREEBANK_LIST"]  # a file naming one .conllu per line, absolute paths
HELD={"ccomp","xcomp","advcl","acl","csubj"}; UN={"Sub","Cnd","Pot","Opt","Des","Nec","Jus"}; CODE={"fra":"fr","deu":"de","spa":"es","ita":"it","lav":"lv","lat":"la","glg":"gl","rus":"ru","hrv":"hr","bul":"bg","eng":"en","fin":"fi","fas":"fa","tur":"tr"}
def F(s,k):
    for x in s.split("|"):
        if x.startswith(k+"="): return x[len(k)+1:]
def one(p):
    n=os.path.basename(p); lang=n.split("-ud-")[0].split("_")[0]; lang=CODE.get(lang,lang); per=collections.Counter(); pl=collections.Counter(); L=[]
    def sent():
        q=any(c in r[1] for r in L for c in "?？؟;") if lang in("grc","el") else any(c in r[1] for r in L for c in "?？؟")
        half=zlib.crc32(" ".join(r[1] for r in L).encode())&1; aux=collections.defaultdict(list); at={r[0]:r for r in L}
        for r in L:
            if r[7].split(":")[0] in("aux","cop"): aux[r[6]].append(r)
        for r in L:
            if r[3]!="VERB" and not aux[r[0]]: continue
            said=[r]+aux[r[0]]
            per_=next((F(x[5],"Person") for x in said if x[3] in("VERB","AUX") and F(x[5],"Person")),None)
            if r[3]=="VERB" and per_ in("1","2"): per[(r[2],half,q,per_)]+=1
            m=[F(x[5],"Mood") for x in said]; v="p" if any(x in UN for x in m) else "a" if "Ind" in m else None
            if v:
                t=r; k=0
                while t[7].split(":")[0]=="conj" and t[6] in at and k<50: t=at[t[6]]; k+=1
                pl[(v,t[7].split(":")[0] in HELD)]+=1
    for line in open(p,encoding="utf-8",errors="replace"):
        if line[0].isdigit():
            f=line.rstrip("\n").split("\t")
            if len(f)==10 and f[0].isdigit(): L.append(f)
        elif not line.strip() and L: sent(); L=[]
    return lang,per,pl
if __name__=="__main__":
    seen={}; 
    for p in open(SC).read().split("\n"):
        n=os.path.basename(p)
        if "-ud-" in n and n not in seen: seen[n]=p
    P=collections.defaultdict(collections.Counter); C=collections.defaultdict(collections.Counter)
    with Pool(5) as pool:
        for l,a,b in pool.imap_unordered(one,seen.values()): P[l]+=a; C[l]+=b
    rng=random.Random(1); langs={}
    for l,c in sorted(P.items()):
        s=collections.defaultdict(lambda:[0,0]); q=collections.defaultdict(lambda:[0,0])
        for (w,h,qq,pp),n in c.items():
            if h==0 and not qq: s[w][pp=="2"]+=n
            if h==1 and qq: q[w][pp=="2"]+=n
        V=sorted((w for w in s if sum(s[w])>=8),key=lambda w:(s[w][0]/sum(s[w]),w)); k=len(V)//3
        if k<3: continue
        def D(o,q=q,k=k):
            r=[]
            for g in(o[-k:],o[:k]):
                a=sum(q[w][0] for w in g); b=sum(q[w][1] for w in g); r.append((a,a+b))
            return r
        r=D(V)
        if min(r[0][1],r[1][1])<30: continue
        langs[l]=(V,D,r,k)
    dif=lambda r:r[0][0]/r[0][1]-r[1][0]/r[1][1] if r[0][1] and r[1][1] else 0
    obs={l:dif(x[2]) for l,x in langs.items()}; null=[]
    for _ in range(1000):
        t=0
        for l,(V,Df,_,_) in langs.items(): o=V[:]; rng.shuffle(o); t+=dif(Df(o))
        null.append(t/max(1,len(langs)))
    null.sort(); m=sum(obs.values())/max(1,len(obs))
    print("TEST 1 languages",len(obs),"mean D %+.3f"%m,"shuffle 5th %+.3f 95th %+.3f"%(null[49],null[949]),"below 0:",sum(v<0 for v in obs.values()))
    for l,(V,_,r,k) in langs.items(): print("  ",l,"D %+.2f"%obs[l],"I-verbs %d/%d"%r[0],"others %d/%d"%r[1],"| top:"," ".join(V[-6:]))
    ph={}
    for l,c in C.items():
        a,b,d,e=c["p",True],c["p",False],c["a",True],c["a",False]
        if a+b>=200: ph[l]=(a*e-b*d)/(math.sqrt((a+b)*(d+e)*(a+d)*(b+e)) or 1)
    s=sorted(ph.items(),key=lambda x:-x[1]); print("TEST 2 languages",len(ph),"|phi|<0.3:",sum(abs(v)<.3 for v in ph.values()),">=0.5:",sum(abs(v)>=.5 for v in ph.values())); print("  "," ".join("%s %+.2f"%x for x in s))
