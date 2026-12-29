# One item = one Hebrew content word that a person joined to English words. Same items, same keys, same answers for every arm.
import json,os,re,sys,collections,hashlib,glob
import xml.etree.ElementTree as ET
D=os.path.dirname(os.path.abspath(__file__))+'/'; CC=collections.defaultdict; CO=collections.Counter; C={'noun','verb','adj'}; OC={'NOUN','VERB','ADJ','PROPN'}
XI='{http://www.w3.org/XML/1998/namespace}id'
def hebrew(files):
    out=[]
    for f in files:
        W=[]
        def walk(e,cl,role,np):
            if e.tag=='w':
                a=e.attrib; W.append(dict(id=a.get(XI,''),cls=a.get('class'),h=a.get('stronglemma'),cl=cl,role=a.get('role') or role,np=np,frame=a.get('frame',''))); return
            if e.tag=='wg':
                if e.get('class')=='cl': cl=id(e); role=None; np=None
                if e.get('role'): role=e.get('role')
                if e.get('class')=='np': np=id(e)
            for x in e: walk(x,cl,role,np)
        root=ET.parse(f).getroot(); walk(root,None,None,None)
        for w in W: w['cl']=(f,w['cl'])
        out+=W
    return out
def one(b):
    text=open(D+f'text/{b}.txt').read(); at=json.load(open(D+f'text/{b}.at.json')); R=json.load(open(D+f'read/{b}.json'))
    surf={i:text[s:e].lower() for s,e,i in at}; pos={i:n for n,(s,e,i) in enumerate(at)}; words=[i for _,_,i in at if re.search(r'\w',surf[i])]; wpos={i:n for n,i in enumerate(words)}
    # her parse, laid on the text by walking along it
    ch={}
    for s,e,i in at:
        for k in range(s,e): ch[k]=i
    T={}; cur=0; lost=0; starts={}
    for n,(sid,L) in enumerate(R['lines']):
        base=R['sentences'][n]['offset'] if n<len(R['sentences']) else cur; cur=max(cur,base) if text[base:base+3]==R['sentences'][n]['text'][:3] else cur
        for l in L:
            c=l.split('\t')
            if not c[0].isdigit(): continue
            k=text.find(c[1],cur)
            if k<0 or k-cur>40: lost+=1; continue
            cur=k+len(c[1]); T[n,int(c[0])]=dict(w=c[1].lower(),u=c[3],hd=int(c[6]) if c[6].isdigit() else 0,d=c[7],i=ch.get(k),k=k)
    tok={}
    for q,t in T.items():
        if t['i'] and t['i'] not in tok: tok[t['i']]=q
    link={a[0]:to[0] for w,a,to,tw,bel,g in R['links'] if to}
    bystart={t['k']:q for q,t in T.items()}
    def who(q):   # a pronoun stands for the one she says it points to
        t=T[q]
        if t['u']!='PRON': return t['w'] if t['u'] in OC else None
        z=bystart.get(link.get(t['k'],-1)); return T[z]['w'] if z in T and T[z]['u'] in OC else None
    kids=CC(list)
    for (n,j),t in T.items(): kids[n,t['hd']].append((n,j))
    CL={'root','ccomp','xcomp','advcl','acl','csubj','parataxis','relcl'}
    def clause(q):
        s=0
        while q in T and s<60:
            t=T[q]; dd=t['d'].split(':')[0]
            if dd in CL or 'relcl' in t['d'] or (dd=='conj' and t['u'] in('VERB','AUX')) or t['hd']==0: return q
            q=(q[0],t['hd']); s+=1
        return q
    cl={q:clause(q) for q in T}; mem=CC(list)
    for q in T: mem[cl[q]].append(q)
    prep=lambda q:' '.join(T[k]['w'] for k in kids[q] if T[k]['d'].startswith('case') and T[k]['u']!='PART')
    def own(i):
        q=tok.get(i)
        if q is None: return [],[],[]
        t=T[q]; h=(q[0],t['hd']); r=['r:%s'%t['d'],'u:%s'%t['u']]; pc=prep(q)
        if pc: r.append('c:'+pc)
        N=['n:'+x for x in (who(k) for k in mem[cl[q]] if k!=q) if x]; P=list(r)
        if h in T:
            x=who(h)
            if x: P+=['v:%s:%s'%(t['d'],x)]+(['vc:%s:%s'%(pc,x)] if pc else [])
            if t['d']=='conj':
                hh=(q[0],T[h]['hd']); x=who(hh) if hh in T else None
                if x and t['u']!='VERB': P.append('v:%s:%s'%(T[h]['d'],x))
        sh=[]
        for k in kids[q]:
            x=who(k); dd=T[k]['d']
            if dd in('punct','det'): continue
            sh.append(dd)
            if x: P.append('f:%s:%s'%(dd,x)); 
            if x and prep(k): P.append('fc:%s:%s'%(prep(k),x))
            if dd.startswith('compound:prt') or dd in('case','mark'): P.append('m:%s:%s'%(dd,T[k]['w']))
        P.append('shape:'+' '.join(sorted(set(sh)))); return r,sorted(set(N)),sorted(set(P))
    # people's marks, their neighbours named by the same English words
    H=hebrew(sorted(glob.glob(os.environ['LOWFAT']+f'/{b}-*-lowfat.xml'))); ix={w['id'].lstrip('on'):w for w in H}
    K=json.load(open(D+'cache/count.json')); A=CC(list)
    for S,G in json.load(open(D+f'cache/{b}.json')):
        for s in S:
            w=ix.get(s.lstrip('on'))
            if w is not None: A[id(w)]+=[g for g in G if g in wpos]
    for w in H:
        g=sorted(set(A[id(w)]),key=lambda g:(K.get(surf[g],0),g)); w['e']=surf[g[0]] if g else None; w['ei']=g[0] if g else None
    by=CC(list); slot=CC(list)
    for w in H:
        if w['cls'] in C: by[w['cl']].append(w)
        for a,ids in re.findall(r'(A\w+):([\d;]+)',w['frame']):
            for i in ids.split(';'):
                if i in ix and ix[i]['cls'] in C: slot[i].append((a,w)); w.setdefault('fill',[]).append((a,ix[i]))
    out=[]; both=CO(w['ei'] for w in H if w['cls'] in C and w['e'] and w['h'])   # one written word joined to two Hebrew words has two right answers: left out
    for w in H:
        if w['cls'] not in C or not w['e'] or not w['h'] or both[w['ei']]>1: continue
        Q=by[w['cl']]; sl=slot[w['id'].lstrip('on')]; r=['r:%s'%w['role']]+['s:%s'%a for a,_ in sl]; N=['n:'+x['e'] for x in Q if x is not w and x['e']]; P=r+['p:%s:%s'%(a,v['e']) for a,v in sl if v['e']]
        if w['cls']=='verb': P+=['f:%s:%s'%(x['role'],x['e']) for x in Q if x is not w and x['e']]+['g:%s:%s'%(a,x['e']) for a,x in w.get('fill',[]) if x['e']]+['shape:'+' '.join(sorted({x['role'] or '-' for x in Q if x is not w}))]
        else: P+=['v:%s:%s'%(w['role'],x['e']) for x in Q if x['cls']=='verb' and x is not w and x['e']]
        j=Q.index(w)
        for d in(-1,1):
            if 0<=j+d<len(Q) and Q[j+d]['np']==w['np'] and w['np'] and Q[j+d]['e']: P.append('b%d:%s'%(d,Q[j+d]['e']))
        z=wpos[w['ei']]; near=sorted({'w:'+surf[words[k]] for k in range(max(0,z-5),min(len(words),z+6)) if k!=z})
        out.append((w['cls'],w['e'],w['h'],near,(sorted(set(r)),sorted(set(N)),sorted(set(P))),own(w['ei'])))
    json.dump(out,open(D+f'items/{b}.json','w')); un=sum(1 for x in out if not x[5][2]); return b,len(out),'no parse',un,'tokens not laid',lost,'of',len(T)
if __name__=='__main__':
    os.makedirs(D+'cache',exist_ok=True); os.makedirs(D+'items',exist_ok=True)
    if sys.argv[1]=='prep':
        J=json.load(open(D+'../keep/align/WLCM-BSB-manual.json')); B=CC(list)
        for r in J['records']:
            if r['source'] and r['target']: B[r['target'][0][:2]].append((r['source'],r['target']))
        for b,x in B.items(): json.dump(x,open(D+f'cache/{b}.json','w'))
        n=CO()
        for f in glob.glob(D+'text/*.at.json'):
            t=open(f.replace('.at.json','.txt')).read()
            for s,e,i in json.load(open(f)): n[t[s:e].lower()]+=1
        json.dump(n,open(D+'cache/count.json','w')); print(len(B),n.most_common(5))
    else:
        from multiprocessing import Pool
        with Pool(4) as p:
            for r in p.imap_unordered(one,sys.argv[2:]): print(*r,flush=True)
