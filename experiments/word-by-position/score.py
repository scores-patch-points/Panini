import json,sys,collections,math,random
d=json.load(open('items.json')); part,X=d['part'],d['X']; CO=collections.Counter; CC=collections.defaultdict
def rows(q,T): 
    k,a,F=(1,2,4) if T=='A' else (2,3,5)
    return [(b,x[k],x[a],x[F]) for b in X if part[b]==q for x in X[b] if x[k] and x[a]]
def fit(tr):
    n=CC(CO); f=CC(CO)
    for b,k,a,(R,N,P) in tr:
        n[k][a]+=1
        for z in R+N+P: f[k,z][a]+=1
    return n,f
def use(arm,F): R,N,P=F; return {'0':[],'R':R,'N':N,'P':P,'NP':sorted(set(N+P))}[arm]
def guess(n,f,k,z,al,w):
    cand=[(a,c) for a,c in n[k].items() if c>=3]; best=None
    for a,c in sorted(cand):
        s=math.log(c)
        for y in z:
            m=f.get((k,y))
            if m: V=sum(n[k][q] for q,_ in cand); base=sum(m.get(q,0) for q,_ in cand)/V; s+=w*math.log((m.get(a,0)+al*max(base,1e-6)*10)/(c+al*10)) 
        if best is None or s>best[0]: best=(s,a)
    return best[1]
def scored(n,k): return sum(c>=5 for c in n[k].values())>=2 if k in n else False
def run(q,T,arms,sets):
    n,f=fit(rows('train',T)); te=[r for r in rows(q,T) if scored(n,r[1])]; out={}
    for arm in arms:
        z=[use('NP' if arm=='S' else arm,r[3]) for r in te]
        if arm=='S':
            g=CC(list); rnd=random.Random(1)
            for i,r in enumerate(te): g[r[1]].append(i)
            z2=z[:]
            for I in g.values(): J=I[:]; rnd.shuffle(J); [z2.__setitem__(i,z[j]) for i,j in zip(I,J)]
            z=z2
        out[arm]={s:[guess(n,f,r[1],y,*s)==r[2] for r,y in zip(te,z)] for s in sets[arm]}
    return te,out
G=[(a,w) for a in (.05,.2,.5) for w in (.25,.5,1)]; A=['0','R','N','P','NP']
if sys.argv[1]=='dev':
    pick={}
    for T in 'AB':
        te,o=run('dev',T,A,{a:G if a!='0' else [(.2,1)] for a in A}); print(T,len(te),'words',len({r[1] for r in te}),'keys')
        for a in A:
            s=max(o[a],key=lambda s:sum(o[a][s])); pick[T+a]=s; print('  ',a,s,round(100*sum(o[a][s])/len(te),2))
    json.dump(pick,open('pick.json','w'))
else:
    pick={k:tuple(v) for k,v in json.load(open('pick.json')).items()}
    for T in 'AB':
        S={a:[pick[T+a]] for a in A}; S['S']=[pick[T+'NP']]; te,o=run('test',T,A+['S'],S); H={a:o[a][S[a][0]] for a in o}; bk=sorted({r[0] for r in te}); print(T,len(te),'words',len({r[1] for r in te}),'keys'); print('  ',{a:round(100*sum(h)/len(te),2) for a,h in H.items()})
        by={b:[i for i,r in enumerate(te) if r[0]==b] for b in bk}; cnt={a:{b:sum(H[a][i] for i in by[b]) for b in bk} for a in H}
        for x,y in (('NP','0'),('NP','N'),('P','0'),('P','N'),('S','0')):
            rnd=random.Random(1); D=[]
            for _ in range(2000): q=[rnd.choice(bk) for _ in bk]; D.append(100*sum(cnt[x][b]-cnt[y][b] for b in q)/sum(len(by[b]) for b in q))
            D.sort(); print('  ',x,'-',y,round(100*(sum(H[x])-sum(H[y]))/len(te),2),[round(D[50],2),round(D[1949],2)])
