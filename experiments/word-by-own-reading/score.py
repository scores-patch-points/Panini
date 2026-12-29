import json,os,sys,collections,math,random
D=os.path.dirname(os.path.abspath(__file__))+'/'; CO=collections.Counter; CC=collections.defaultdict
S=json.load(open(D+'split.json')); ARMS=['0','W','HN','HP','ON','OP','WHP','WOP']
def rows(q): return [(b,)+tuple(x) for b in sorted(S) if S[b]==q for x in json.load(open(D+f'items/{b[:2]}.json'))]
def use(a,x):
    W,(hr,hn,hp),(r,on,op)=x[4],x[5],x[6]
    return {'0':[],'W':W,'HN':hn,'HP':sorted(set(hn+hp)),'ON':on,'OP':sorted(set(on+op)),'WHP':sorted(set(W+['h'+z for z in hn+hp])),'WOP':sorted(set(W+['o'+z for z in on+op]))}[a]
def fit(tr,a):
    n=CC(CO); f=CC(CO)
    for x in tr:
        n[x[2]][x[3]]+=1
        for z in use(a,x): f[x[2],z][x[3]]+=1
    return n,f
def guess(n,f,k,z,al,w):   # the first test's method, unchanged
    cand=sorted((a,c) for a,c in n[k].items() if c>=3); V=sum(c for _,c in cand); best=None; sc={a:math.log(c) for a,c in cand}
    for y in z:
        m=f.get((k,y))
        if m:
            base=max(sum(m.get(a,0) for a,_ in cand)/V,1e-6)
            for a,c in cand: sc[a]+=w*math.log((m.get(a,0)+al*base*10)/(c+al*10))
    return max(sc,key=lambda a:(sc[a],)) if sc else None
G=[(a,w) for a in(.05,.2,.5) for w in(.25,.5,1)]
def go(arg):
    q,a,sets,shuf=arg; tr=rows('train'); n,f=fit(tr,a); te=[x for x in rows(q) if x[2] in n and sum(c>=5 for c in n[x[2]].values())>=2]; z=[use(a,x) for x in te]
    if shuf:
        g=CC(list); rnd=random.Random(1); y=z[:]
        for i,x in enumerate(te): g[x[2]].append(i)
        for I in g.values():
            J=I[:]; rnd.shuffle(J)
            for i,j in zip(I,J): y[i]=z[j]
        z=y
    return a+('*' if shuf else ''),[(x[0],x[1]) for x in te],{s:[guess(n,f,x[2],y,*s)==x[3] for x,y in zip(te,z)] for s in sets}
if __name__=='__main__':
    from multiprocessing import Pool
    with Pool(4) as p:
        if sys.argv[1]=='dev':
            pick={}
            for a,m,o in p.imap(go,[('dev',a,G if a!='0' else [(.2,1)],0) for a in ARMS]):
                s=max(G if a!='0' else [(.2,1)],key=lambda s:sum(o[s])); pick[a]=s; print(a,s,len(m),round(100*sum(o[s])/len(m),2),flush=True)
            json.dump(pick,open(D+'pick.json','w'))
        else:
            pick={k:tuple(v) for k,v in json.load(open(D+'pick.json')).items()}; H={}
            for a,m,o in p.imap(go,[('test',a,[pick[a]],0) for a in ARMS]+[('test','OP',[pick['OP']],1)]): H[a]=o[pick[a.strip('*')]]; M=m
            bk=sorted({b for b,_ in M})
            for cls in('all','verb','noun','adj'):
                I=[i for i,(b,c) in enumerate(M) if cls in('all',c)]; N=CO(M[i][0] for i in I); c={a:CO(M[i][0] for i in I if H[a][i]) for a in H}
                print(cls,len(I),{a:round(100*sum(c[a].values())/len(I),2) for a in H})
                pairs=[('HP','0'),('OP','0'),('OP','ON'),('OP','W'),('OP','HP'),('HP','HN'),('WOP','W'),('WHP','W'),('OP*','0')]; rnd=random.Random(1); BS=[[rnd.choice(bk) for _ in bk] for _ in range(2000)]
                for x,y in pairs:
                    d=sorted(100*sum(c[x][b]-c[y][b] for b in q)/sum(N[b] for b in q) for q in BS); print('  ',x,'-',y,round(100*(sum(c[x].values())-sum(c[y].values()))/len(I),2),[round(d[50],2),round(d[1949],2)])
                r=sorted(sum(c['OP'][b]-c['0'][b] for b in q)/max(1e-9,sum(c['HP'][b]-c['0'][b] for b in q)) for q in BS); print('   share of the gain kept',round((sum(c['OP'].values())-sum(c['0'].values()))/(sum(c['HP'].values())-sum(c['0'].values())),2),[round(r[50],2),round(r[1949],2)])
