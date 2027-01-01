import sys,collections
def sents(f):
    s=[]
    for l in open(f,encoding='utf8'):
        l=l.rstrip('\n')
        if not l:
            if s: yield s
            s=[];continue
        if l[0]=='#': continue
        c=l.split('\t')
        if c[0].isdigit(): s.append(c)
    if s: yield s
C=collections.Counter();ex={}
b=lambda r:r.split(':')[0]
for s in sents(sys.argv[1]):
    R={c[0]:c for c in s}
    for a in s:
        if a[3]!='AUX' or b(a[7]) not in('aux','cop') or a[6]=='0' or 'VerbForm=Fin' not in a[5]: continue
        d=R[a[6]]; v=R.get(d[6]); ownsub=any(c[6]==d[0] and b(c[7]) in('nsubj','csubj','expl') for c in s)
        if v and v[3]=='VERB' and not ownsub and b(d[7]) in('advmod','nsubj','det','obl','obj','nmod','compound','amod') :
            vs=any(c[6]==v[0] and b(c[7])=='nsubj' for c in s); vh=any(c[6]==v[0] and c[3]=='AUX' for c in s)
            k=(b(a[7]),d[3],b(d[7]),'between' if int(d[0])<int(a[0])<int(v[0]) else 'other','verb has subj' if vs else 'no subj','helped' if vh else 'bare'); C[k]+=1; ex.setdefault(k,' '.join(c[1] for c in s)[:100])
print(sys.argv[1].split('/')[-1],sum(C.values()));[print('  ',k,n,ex[k]) for k,n in C.most_common(8)]
