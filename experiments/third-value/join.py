import os,math,random
from collections import Counter,defaultdict
from multiprocessing import Pool
HELD={"ccomp","xcomp","advcl","acl","csubj"}; CL=HELD|{"root","conj","parataxis"}
def sents(p,cap=20000):
    n=0; rows=[]
    for l in open(p,encoding="utf8"):
        if l.startswith("#"): continue
        l=l.rstrip("\n")
        if not l:
            if rows: yield rows; n+=1
            rows=[]
            if n>=cap: return
            continue
        c=l.split("\t")
        if c[0].isdigit(): rows.append((int(c[0]),c[3],[] if c[5]=="_" else c[5].split("|"),int(c[6]) if c[6].isdigit() else 0,c[7].split(":")[0]))
    if rows: yield rows
def lo(k,n): return math.log((k+.5)/(n-k+.5))
def run(a):
    lang,p=a; C={}; N={}
    def add(key,half,fs):
        for h in (half,2): C.setdefault((key,h),Counter()).update(fs); N[(key,h)]=N.get((key,h),0)+1
    for i,s in enumerate(sents(p)):
        by={r[0]:r for r in s}; kids=defaultdict(list)
        for r in s: kids[r[3]].append(r)
        isc={r[0] for r in s if r[4] in CL and (r[1] in("VERB","AUX") or any(k[4] in("aux","cop") for k in kids[r[0]]))}
        for r in s:
            if r[0] in isc:
                P=r[4] in HELD; H=any(k[4] in HELD and k[0] in isc for k in kids[r[0]])
                fs={*(f for f in r[2]),"pos="+r[1],*("kid="+k[4] for k in kids[r[0]] if k[4] not in CL and k[4] not in("mark","punct"))}
                add(("pl",P,H),i%2,fs)
            if r[1]=="NOUN":
                v=[f for f in r[2] if f.startswith("Number=")]
                if v and v[0][7:] in("Sing","Dual","Plur"):
                    fs={*(f for f in r[2] if f.split("=")[0] in("Case","Gender","Animacy")),"rel="+r[4],*("kid="+k[4] for k in kids[r[0]] if k[4]!="punct")}
                    add(("nu",v[0][7:]),i%2,fs)
    out={"lang":lang}
    def prof(k,F,h=2): return [lo(C[(k,h)][f],N[(k,h)]) for f in F]
    rms=lambda a,b: math.sqrt(sum((x-y)**2 for x,y in zip(a,b))/len(a))
    ks=[("pl",P,H) for P in(0,1) for H in(0,1)]; ks=[("pl",bool(a),bool(b)) for _,a,b in ks]
    def feats(ks):
        t=Counter(); n=0
        for k in ks: t.update(C[(k,2)]); n+=N[(k,2)]
        return sorted(f for f in t if .01*n<=t[f]<=.99*n)
    if all(N.get((k,2),0)>=200 for k in ks):
        F=feats(ks); al,wh,pa,ho=(prof(k,F) for k in ks)
        kw,kp=ks[1],ks[2]
        mix=[lo(500*(C[(kw,2)][f]/N[(kw,2)]+C[(kp,2)][f]/N[(kp,2)]),1000) for f in F]
        out["place"]=(N[(ks[3],2)],{"sum":rms(ho,[p+w-a for p,w,a in zip(pa,wh,al)]),"mix":rms(ho,mix),"part":rms(ho,pa),"whole":rms(ho,wh),"alone":rms(ho,al)},rms(prof(ks[3],F,0),prof(ks[3],F,1))/2)
    ks=[("nu",x) for x in("Sing","Dual","Plur")]
    if all(N.get((k,2),0)>=200 for k in ks):
        F=feats(ks); S,D,Pl=(prof(k,F) for k in ks); L=[b-a for a,b in zip(S,Pl)]; d=[b-a for a,b in zip(S,D)]; LL=sum(x*x for x in L)
        t=sum(x*y for x,y in zip(L,d))/LL; off=math.sqrt(sum((y-t*x)**2 for x,y in zip(L,d))/LL)
        out["number"]=(N[(ks[1],2)],t,off,(rms(prof(ks[1],F,0),prof(ks[1],F,1))/2)/math.sqrt(LL/len(F)))
    return out
if __name__=="__main__":
    best={}
    for p in open("tb.txt").read().split("\n"):
        if p:
            l=os.path.basename(p).split("_")[0]; z=os.path.getsize(p)
            if l not in best or z>best[l][0]: best[l]=(z,p)
    # a language with a dual uses its largest treebank too: no choosing by result
    with Pool(6) as q: R=q.map(run,[(l,p) for l,(z,p) in sorted(best.items())],1)
    w=Counter(); full=0; n=0
    for r in R:
        if "place" in r:
            k,e,z=r["place"]; b=min(e,key=e.get); w[b]+=1; n+=1; full+=e[b]<1.5*z
            print(r["lang"],k,{a:round(x,2) for a,x in e.items()},"noise",round(z,2),"->",b)
    print("PLACE",n,"languages; lowest error:",dict(w),"; winner within 1.5 noise:",full)
    for r in R:
        if "number" in r:
            k,t,o,z=r["number"]; print("NUMBER",r["lang"],k,"t",round(t,2),"off",round(o,2),"noise",round(z,2),"OWN" if o>=.5 else "BETWEEN" if .1<t<.9 else "AT A POLE")
