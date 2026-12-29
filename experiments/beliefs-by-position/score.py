import json,sys,os,random,collections,math
D=os.path.dirname(os.path.abspath(__file__))+'/../'; CC=collections.defaultdict; CO=collections.Counter; S=json.load(open(D+'split.json'))
bel=json.load(open(D+'held/beliefs.json')); base={w:i for w,c,i,n in bel if c is None}; els={(w,c):i for w,c,i,n in bel if c is not None}
def rows(v,q): return [(b,r) for b in sorted(S) if (S[b]=='test')==(q=='test') for r in json.load(open(D+f'js/{v}-{b[:2]}.json'))]
def boot(items,f):   # items: [(book, a, b)] ; f(list of sums) -> number
    bk=sorted({x[0] for x in items}); T=CC(lambda:[0]*8)
    for b,*x in items:
        for i,y in enumerate(x): T[b][i]+=y
    rnd=random.Random(1); z=lambda q:f([sum(T[b][i] for b in q) for i in range(8)]); R=sorted(z([rnd.choice(bk) for _ in bk]) for _ in range(2000)); return round(z(bk),2),[round(R[50],2),round(R[1949],2)]
tr={v:rows(v,'train') for v in('clear','strong')}; te={v:rows(v,'test') for v in('clear','strong')}
tot=CC(CO)
for v in tr:
    for b,r in tr[v]:
        for c in r['by']: tot[r['w'],c][r['is']]+=1
def pickc(w,by,E): 
    c=[(E[w,c],c) for c in by if (w,c) in E]
    return max(c,key=lambda z:(tot[w,z[1]][z[0]]/sum(tot[w,z[1]].values()),tot[w,z[1]][z[0]],z[1]))[0] if c else None
# stands in the Berean voice alone
T=CC(lambda:CC(CO))
for b,r in tr['clear']:
    for c in r['by']: T[r['w'],c][b][r['is']]+=1
def best(m):
    m=[(n,k) for k,n in m.items() if n>0]; m.sort(reverse=True); return None if not m or(len(m)>1 and m[0][0]==m[1][0]) else m[0][1]
def stands(t):
    a=CO(); [a.update(m) for m in t.values()]; x=best(a)
    if x is None: return None
    for m in t.values():
        l=CO(a); l.subtract(m)
        if best(l)!=x: return None
    return x
strongseen=set(); one={}; heldany=set()
con={(w,c) for w,c,_ in json.load(open(D+'held/contested.json'))}
for k,t in T.items():
    if k in els or k in con or k[0] not in base: continue
    x=stands(t)
    if x and x!=base[k[0]]: one[k]=x
print('beliefs: words',len(base),'elsewhere',len(els),'| Berean voice alone',len(one))
g=lambda s:100*(s[0]-s[1])/max(1,s[2])
for v in('strong','clear'):
    A=[];B=[]
    for b,r in te[v]:
        if r['w'] not in base: continue
        x=base[r['w']]; y=pickc(r['w'],r['by'],els)
        if y: A.append((b,int(y==r['is']),int(x==r['is']),1,0,0,0)); continue
        y=pickc(r['w'],r['by'],one)
        if y: B.append((b,0,0,0,int(y==r['is']),int(x==r['is']),1))
    s=lambda I,o:[sum(i[1+o+k] for i in I) for k in range(3)]; a,b_=s(A,0),s(B,3)
    print({'strong':'KING JAMES','clear':'BEREAN (scored before for another question)'}[v]); print('  held by two: places',a[2],'Y right',round(100*a[0]/a[2],2),'X right',round(100*a[1]/a[2],2),'gain',*boot(A,g)); print('  one voice:   places',b_[2],'Y right',round(100*b_[0]/max(1,b_[2]),2),'X right',round(100*b_[1]/max(1,b_[2]),2),'gain',*boot(B,lambda s:g(s[3:6])))
    print('  held gain less one-voice gain',*boot(A+B,lambda s:g(s[:3])-g(s[3:6])))
# 3
n=CC(CO);f=CC(CO)
for b,r in tr['clear']:
    n[r['w']][r['is']]+=1
    for c in r['by']: f[r['w'],c][r['is']]+=1
def guess(k,z,al=.2,w=.25):
    cand=sorted((a,c) for a,c in n[k].items() if c>=3); V=sum(c for _,c in cand); sc={a:math.log(c) for a,c in cand}
    for y in z:
        m=f.get((k,y))
        if m:
            ba=max(sum(m.get(a,0) for a,_ in cand)/V,1e-6)
            for a,c in cand: sc[a]+=w*math.log((m.get(a,0)+al*ba*10)/(c+al*10))
    return max(sc,key=lambda a:sc[a])
I=[]
for b,r in te['strong']:
    k=r['w']
    if k in n and sum(c>=5 for c in n[k].values())>=2: I.append((b,int(guess(k,r['by'])==r['is']),int(guess(k,[])==r['is']),1))
t=[sum(i[1+k] for i in I) for k in range(3)]; print('CARRIES OVER: Berean counts asked of King James: words',t[2],'with clues',round(100*t[0]/t[2],2),'commonest',round(100*t[1]/t[2],2),'gain',*boot(I,g))
