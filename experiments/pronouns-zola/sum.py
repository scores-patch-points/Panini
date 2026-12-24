# sum.py <folder> <base arm>[:key] <arm>[:key] ...   paired over texts. key: links (default) | today | soft | sorts | over | under
import json,sys,glob,os,math
d,base,*arms=sys.argv[1:]; sets=sorted({os.path.basename(f).split(".")[0] for f in glob.glob(d+"/*.json")})
def load(a,key):
    a,_,k=a.partition(":"); k=k or key; r={}
    for s in sets:
        f=f"{d}/{s}.{a}.json"
        if os.path.exists(f): r[s]=[(t[k],t["n"] if k=="links" else t["w"] if k in("today","soft") else t["words"]) for t in json.load(open(f))]
    return r
def z(x): q=sum(v*v for v in x); return sum(x)/math.sqrt(q) if q else 0.
key=base.partition(":")[2] or "links"; B=load(base,key)
for a in arms:
    A=load(a,key); both=[s for s in sets if s in A and s in B]; D={}; tot=[0,0,0]
    for s in both:
        x=[p[0]-q[0] for p,q in zip(A[s],B[s])]; D.setdefault(s.split("_")[0],[]).extend(x); tot[0]+=sum(q[0] for q in B[s]); tot[1]+=sum(p[0] for p in A[s]); tot[2]+=sum(q[1] for q in B[s])
    allx=[v for x in D.values() for v in x]
    print(f"{a} v {base}: {len(both)} sets, {tot[0]} -> {tot[1]} of {tot[2]} ({100*tot[0]/tot[2]:.1f} -> {100*tot[1]/tot[2]:.1f}), {sum(allx):+d}, z {z(allx):.2f} | "+" ".join(f"{l} {sum(x):+d}({z(x):.1f})" for l,x in sorted(D.items())))
