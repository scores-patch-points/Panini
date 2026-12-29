import json,re,os,csv,collections,bisect
D=os.path.dirname(os.path.abspath(__file__))+'/'; C={'noun','verb','adj'}; T=list(csv.DictReader(open(D+'../../macula-greek/macula-greek-SBLGNT.tsv',encoding='utf8'),delimiter='\t',quoting=csv.QUOTE_NONE)); K=[k for k in T[0] if k.endswith('id')][0]
ix={x[K].lstrip('n'):x for x in T}; num=collections.defaultdict(collections.Counter)
for x in T:
    for q in re.findall(r'\d+',x['strong'] or '')[:1]: num[int(q)][x['lemma'],x['class'] in C]+=1
top={k:max(c.items(),key=lambda z:(z[1],z[0]))[0] for k,c in num.items()}
json.dump({k:x['ln'] for k,x in ix.items() if x['ln'] and x['class'] in C},open(D+'held/senses-for-scoring.json','w'))
P=collections.defaultdict(dict)
for r in json.load(open(D+'../../keep/align/SBLGNT-BSB-manual.json'))['records']:
    for s in r['source']:
        s=s.lstrip('n')
        if r['target'] and s in ix and ix[s]['class'] in C: P[r['target'][0][:2]].setdefault(s,[]).extend(r['target'])
for b,m in P.items(): json.dump([{'is':ix[s]['lemma'],'words':sorted(set(g)),'o':s} for s,g in m.items()],open(D+f'pairs/clear/{b}.json','w'))
cb=collections.Counter(); ck=collections.Counter(); no=tot=0
for n in range(40,67):
    t=open(D+f'bsb/text/{n}.txt').read()
    for a,e,_ in json.load(open(D+f'bsb/text/{n}.at.json')): cb[t[a:e].lower()]+=1
    t=open(D+f'kjv/text/{n}.txt').read(); W=[[m.start(),m.end(),None] for m in re.finditer(r"[^\s.,;:!?()\[\]]+",t)]; S=[w[0] for w in W]; V=collections.Counter(); Q=[]
    for w in W: ck[t[w[0]:w[1]].lower()]+=1
    for a,e,x,v in json.load(open(D+f'kjv/text/{n}.at.json')):
        r=range(bisect.bisect_left(S,a),bisect.bisect_left(S,e))
        for k in r: V[v]+=1; W[k][2]=f'{v}{V[v]:03}'
        tot+=1; hs=[top[int(q)][0] for q in re.findall(r'G0*(\d+)',x) if int(q) in top and top[int(q)][1]]; ws=[W[k][2] for k in r]
        if ws and hs: Q+=[{'is':h,'words':ws} for h in hs]
        else: no+=1
    json.dump([w for w in W if w[2]],open(D+f'kjv/words-{n}.json','w')); json.dump(Q,open(D+f'pairs/strong/{n}.json','w'))
json.dump(cb,open(D+'bsb/count.json','w')); json.dump(ck,open(D+'kjv/count.json','w')); print('KJV stretches',tot,'no content word',no,'BSB pairs',sum(map(len,P.values())))
