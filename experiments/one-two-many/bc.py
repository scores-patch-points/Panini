import json,os,re,random,collections,unicodedata,sys
from concurrent.futures import ProcessPoolExecutor
SC=os.environ["TREEBANK_LIST"]  # a file naming one .conllu per line, absolute paths
W=json.load(open("words.json")); W["both"].setdefault("en",[]).append("both"); W["two"].setdefault("en",[]).append("two")
norm=lambda s:unicodedata.normalize("NFC",unicodedata.normalize("NFD",s).replace("\u0301","")).lower()
def sets(lg):
    codes=[lg]+(["cmn"] if lg=="zh" else [])+(["nb","nn"] if lg=="no" else [])
    b,t=({norm(x) for c in codes for x in W[k].get(c,[])} for k in("both","two"))
    return b-t,t-b
def one(p):
    lg=os.path.basename(p).split("_")[0]; B,T=sets(lg)
    rows=[];tot=collections.Counter();giv=collections.Counter();ment=[];last={};n=0;doc=0;desc=collections.Counter();sent=[]
    def flush():
        nonlocal n,sent
        if not sent: return
        n+=1; kids=collections.defaultdict(list)
        for f in sent: kids[f[6]].append(f)
        for i,f in enumerate(sent):
            lem=norm(f[2]); rel=f[7].split(":")[0]
            if lem in B or lem in T:
                k="both" if lem in B else "two"
                if rel!="cc": desc[k+(" with a noun" if rel in("det","nummod","amod") else " alone")]+=1
            if f[3]!="NOUN": continue
            g=lem in last and n-last[lem]<=5
            tot[lem]+=1; giv[lem]+=g
            ls={norm(k[2]) for k in kids[f[0]] if k[7].split(":")[0]!="cc"}
            b,t=bool(ls&B),bool(ls&T)
            if b!=t: rows.append((lem,int(g),int(b)))
            m=re.search(r"(?:^|\|)Number=(\w+)",f[5]); num=m and m.group(1)
            if num=="Dual": desc["dual noun"]+=1; desc["dual noun with both"]+=b; desc["dual noun with two"]+=t
            if num in("Dual","Plur"): ment.append((lem,doc,n,num=="Dual"))
            last[lem]=n
        sent=[]
    for l in open(p,encoding="utf8"):
        if l.startswith("# newdoc"): flush(); last={}; doc+=1; continue
        if l[0]=="\n": flush(); continue
        if l[0]=="#": continue
        f=l.rstrip("\n").split("\t")
        if f[0].isdigit(): sent.append(f)
    flush(); return lg,p,rows,tot,giv,ment,desc
def B_(a):
    lg,rows,tot,giv=a; nb=sum(r[2] for r in rows); nt=len(rows)-nb
    if min(nb,nt)<20: return lg,nb,nt,None
    s=[]
    for lem,g,b in rows:
        o=tot[lem]-1; s.append(g-((giv[lem]-g)/o if o else 0))   # a noun seen once has rate 0
    lab=[r[2] for r in rows]; S=sum(s)
    D=lambda L:(lambda x:x/nb-(S-x)/nt)(sum(v for v,b in zip(s,L) if b))
    d=D(lab); rnd=random.Random(20261228); null=[]
    for _ in range(1000): rnd.shuffle(lab); null.append(D(lab))
    null.sort(); return lg,nb,nt,(d,null[949])
def C_(a):
    lg,ment=a; nd=sum(m[-1] for m in ment)
    if nd<100: return lg,nd,0,None
    v=[m[-1] for m in ment]; by=collections.defaultdict(list); pairs=[]; prev={}
    for i,(lem,f,n,_) in enumerate(ment):
        by[lem].append(i); q=prev.get(lem)
        if q is not None and ment[q][1]==f and n-ment[q][2]<=5: pairs.append((q,i))
        prev[lem]=i
    same=lambda v:sum(v[a]==v[b] for a,b in pairs)/len(pairs)
    s=same(v); rnd=random.Random(20261228); null=[]; mix=[ix for ix in by.values() if len({v[i] for i in ix})>1]
    for _ in range(1000):
        u=v[:]
        for ix in mix:
            x=[u[i] for i in ix]; rnd.shuffle(x)
            for i,y in zip(ix,x): u[i]=y
        null.append(same(u))
    null.sort(); return lg,nd,len(pairs),(s,sum(null)/1000,null[949])
if __name__=="__main__":
    seen={}
    for p in open(SC).read().split("\n"):
        b=os.path.basename(p)
        if re.search(r"-ud-(train|dev|test)[\w-]*\.conllu$",b): seen.setdefault(b,p)
    fs=sorted(seen.values(),key=os.path.getsize,reverse=True)
    R=collections.defaultdict(list);TT=collections.defaultdict(collections.Counter);GG=collections.defaultdict(collections.Counter);M=collections.defaultdict(list);DD=collections.defaultdict(collections.Counter)
    with ProcessPoolExecutor(6) as ex:
        for lg,p,r,t,g,m,d in ex.map(one,fs):
            R[lg]+=r;TT[lg]+=t;GG[lg]+=g;DD[lg]+=d; M[lg]+=[(a,(p,b),c,x) for a,b,c,x in m]
        print("files",len(fs),"languages",len(R))
        rb=sorted(ex.map(B_,[(l,R[l],TT[l],GG[l]) for l in R])); rc=sorted(ex.map(C_,[(l,M[l]) for l in M if sum(x[-1] for x in M[l])>=1]))
    ok=[x for x in rb if x[3]]; pos=sum(x[3][0]>0 for x in ok); hi=sum(x[3][0]>x[3][1] for x in ok)
    print("B lang nBoth nTwo D null95")
    for l,a,b,r in ok: print(" ",l,a,b,"%+.3f %.3f"%r,"*" if r[0]>r[1] else "")
    print("  too few:",[(l,a,b) for l,a,b,r in rb if not r and a+b>0])
    print("B",f"positive {pos}/{len(ok)}, above null {hi}/{len(ok)}","UNDECIDED" if len(ok)<8 else "PASS" if pos>=.8*len(ok) and hi>=.5*len(ok) else "FAIL")
    print("C lang nDual pairs same nullmean null95"); ok=[x for x in rc if x[3]]
    for l,a,b,r in ok: print(" ",l,a,b,"%.3f %.3f %.3f"%r,"*" if r[0]>r[2] else "")
    print("  too few:",[(l,a) for l,a,b,r in rc if not r]); hi=sum(x[3][0]>x[3][2] for x in ok)
    print("C",f"{hi}/{len(ok)}","UNDECIDED" if len(ok)<3 else "PASS" if hi>=2*len(ok)/3 else "FAIL")
    print("descriptive"); 
    for l in sorted(DD):
        d=DD[l]
        if d["dual noun"]>=100 or l in {x[0] for x in rb if x[3]}: print(" ",l,dict(d))
