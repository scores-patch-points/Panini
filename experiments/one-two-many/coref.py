import json,os,re,random,collections,unicodedata
from concurrent.futures import ProcessPoolExecutor
SC=os.environ["TREEBANK_LIST"]  # a file naming one .conllu per line, absolute paths
W=json.load(open("words3.json")); norm=lambda s:unicodedata.normalize("NFC",unicodedata.normalize("NFD",s).replace("\u0301","")).lower()
def sets(lg):
    cs=[lg]+(["nb","nn"] if lg=="no" else []); b,t=({norm(x) for c in cs for x in W[k].get(c,[])} for k in("both","two")); return b-t,t-b
def one(p):
    name=os.path.basename(p); lg=name.split("_")[0]; B,T=sets(lg); items=[]; seen=set(); split=set(); anysplit=False; sent=[]
    def flush():
        nonlocal sent,anysplit
        if not sent: return
        ids={f[0]:i for i,f in enumerate(sent)}; stack=collections.defaultdict(list); spans=[]
        for i,f in enumerate(sent):
            for a in f[9].split("|"):
                if a.startswith("SplitAnte="):
                    anysplit=True
                    for x in a[10:].split(","): split.add(x.split("<")[-1])
                if a.startswith("Entity="):
                    for m in re.finditer(r"\(([^()]*)\)|\(([^()]*)|([^()]+)\)",a[7:]):
                        full,op,cl=m.groups(); s=full if full is not None else op
                        if s is not None:
                            e=re.sub(r"\[.*","",s.split("-")[0])
                            if full is not None: spans.append((i,i,e))
                            else: stack[e].append(i)
                        else:
                            e=re.sub(r"\[.*","",cl.split("-")[0])
                            if stack[e]: spans.append((stack[e].pop(),i,e))
        heads=collections.defaultdict(list)
        for a,b,e in spans:
            for j in range(a,b+1):
                h=ids.get(sent[j][6]) if sent[j][6] not in("0","_") else None
                if "." not in sent[j][0] and (h is None or not a<=h<=b): heads[j].append((a,e)); break
        spans.sort(); kids=collections.defaultdict(list)
        for f in sent: kids[f[6]].append(f)
        def add(j,both,stratum):
            m=heads.get(j,[]); k=any(e in seen or any(e==e2 and a2<a for a2,_,e2 in spans) for a,e in m); s=any(e in split for a,e in m)
            items.append((stratum,both,int(k or s),int(s),int(bool(m))))
        isB=lambda f:norm(f[2]) in B; isT=lambda f:norm(f[2]) in T and f[3]=="NUM"
        for j,f in enumerate(sent):
            if "." in f[0] or "-" in f[0]: continue
            rel=f[7].split(":")[0]
            if f[3]=="NOUN":
                k=[x for x in kids[f[0]] if x[7].split(":")[0]!="cc"]; b,t=any(map(isB,k)),any(map(isT,k))
                if b!=t: add(j,int(b),"noun")
            elif isB(f) or isT(f):
                h=ids.get(f[6]); 
                if rel=="cc" or (h is not None and sent[h][3]=="NOUN" and rel in("det","nummod","amod","advmod","dep")): continue
                add(j,int(isB(f)),"alone")
        seen.update(e for _,_,e in spans); sent=[]
    for l in open(p,encoding="utf8"):
        if l.startswith("# newdoc"): flush(); seen.clear(); split.clear(); continue
        if l[0]=="\n": flush(); continue
        if l[0]=="#": continue
        f=l.rstrip("\n").split("\t")
        if "-" not in f[0]: sent.append(f)
    flush(); return lg,name,items,anysplit
def demean(it,v,key):
    g=collections.defaultdict(list)
    for i,x in enumerate(it): g[key(x)].append(i)
    s=[0]*len(it)
    for ix in g.values():
        m=sum(it[i][v] for i in ix)/len(ix)
        for i in ix: s[i]=it[i][v]-m
    return s,list(g.values())
def test(it,v,key,lab):
    s,gr=demean(it,v,key); L=[lab(x) for x in it]; nb=sum(L); nt=len(L)-nb
    D=lambda L:sum(x for x,b in zip(s,L) if b)/nb-sum(x for x,b in zip(s,L) if not b)/nt
    d=D(L); rnd=random.Random(20261228); null=[]
    for _ in range(1000):
        for ix in gr:
            x=[L[i] for i in ix]; rnd.shuffle(x)
            for i,y in zip(ix,x): L[i]=y
        null.append(D(L))
    null.sort(); return d,null[949]
if __name__=="__main__":
    fs={}
    for p in open(SC).read().split("\n"):
        b=os.path.basename(p)
        if re.search(r"-corefud-(train|dev)\.conllu$",b): fs.setdefault(b,p)
    R=collections.defaultdict(list); S=[]
    with ProcessPoolExecutor(6) as ex:
        for lg,n,it,a in ex.map(one,sorted(fs.values(),key=os.path.getsize,reverse=True)):
            R[lg]+=it
            if a: S+=[(x[0]+n.split("-")[0],)+x[1:] for x in it]
    m=lambda it,b,v:(lambda q:"%3d/%-4d"%(sum(q),len(q)))([x[v] for x in it if x[1]==b]); pos=hi=n=0
    print("lang  known: both, two | D null95 | split: both two | in no labelled mention: both two")
    for lg,it in sorted(R.items()):
        nb=sum(x[1] for x in it); nt=len(it)-nb
        if min(nb,nt)<15: print(lg,"too few",nb,nt); continue
        d,q=test(it,2,lambda x:x[0],lambda x:x[1]); n+=1; pos+=d>0; hi+=d>q
        z=lambda b:sum(1-x[4] for x in it if x[1]==b)
        print(lg,m(it,1,2),m(it,0,2),"%+.3f %.3f"%(d,q),"*" if d>q else " ","split",m(it,1,3),m(it,0,3),"unlabelled",z(1),z(0))
    print("KNOWN",f"positive {pos}/{n} above null {hi}/{n}","UNDECIDED" if n<6 else "PASS" if pos>=.8*n and hi>=.5*n else "FAIL")
    k=sum(x[3] for x in S)
    if S: d,q=test(S,3,lambda x:x[0],lambda x:x[1]); print("SPLIT items",k,"both",m(S,1,3),"two",m(S,0,3),"D %+.4f null95 %.4f"%(d,q),"UNDECIDED" if k<30 else "PASS" if d>q and d>0 else "FAIL")
