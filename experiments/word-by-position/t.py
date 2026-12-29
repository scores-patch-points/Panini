import glob,os,re,sys,hashlib,collections,math,random,json
import xml.etree.ElementTree as ET
D=os.environ['LOWFAT']+'/'; C={'noun','verb','adj'}; CO=collections.Counter
def chapter(f):
    root=ET.parse(f).getroot(); W=[]
    def walk(e,cl,role,np):
        if e.tag=='w':
            a=e.attrib; W.append(dict(id=a.get('{http://www.w3.org/XML/1998/namespace}id','')[1:],cls=a.get('class'),h=a.get('stronglemma'),g=a.get('greekstrong'),e=(a.get('english') or '').lower().strip(),cl=cl,role=a.get('role') or role,np=np,frame=a.get('frame',''))); return
        if e.tag=='wg':
            if e.get('class')=='cl': cl=id(e); role=None; np=None
            if e.get('role'): role=e.get('role')
            if e.get('class')=='np': np=id(e)
        for x in e: walk(x,cl,role,np)
    keep=root; walk(root,None,None,None); return W
def items(book):
    out=[]
    for f in book:
        W=chapter(f); by=collections.defaultdict(list); ix={w['id']:w for w in W}
        slot=collections.defaultdict(list)
        for w in W:
            if w['cls'] in C: by[w['cl']].append(w)
            for a,ids in re.findall(r'(A\w+):([\d;]+)',w['frame']):
                for i in ids.split(';'):
                    if i in ix and ix[i]['cls'] in C: slot[i].append((a,w)); w.setdefault('fill',[]).append((a,ix[i]))
        for w in W:
            if w['cls'] not in C: continue
            K=by[w['cl']]
            def feats(n):
                R=['r:%s'%w['role']]+['s:%s'%a for a,_ in slot[w['id']]]; N=['n:%s'%x[n] for x in K if x is not w and x[n]]; P=list(R)
                for a,v in slot[w['id']]:
                    if v[n]: P.append('p:%s:%s'%(a,v[n]))
                if w['cls']=='verb':
                    P+=['f:%s:%s'%(x['role'],x[n]) for x in K if x is not w and x[n]]+['g:%s:%s'%(a,x[n]) for a,x in w.get('fill',[]) if x[n]]+['shape:'+' '.join(sorted({x['role'] or '-' for x in K if x is not w}))]
                else: P+=['v:%s:%s'%(w['role'],x[n]) for x in K if x['cls']=='verb' and x is not w and x[n]]
                j=K.index(w)
                for d in (-1,1):
                    if 0<=j+d<len(K) and K[j+d]['np']==w['np'] and w['np'] and K[j+d][n]: P.append('b%d:%s'%(d,K[j+d][n]))
                return R,sorted(set(N)),sorted(set(P))
            out.append((w['cls'],w['e'],w['h'],w['g'],feats('e'),feats('h')))
    return out
if __name__=='__main__':
    B=collections.defaultdict(list)
    for f in sorted(glob.glob(D+'*-lowfat.xml')):
        m=re.match(r'(\d\d-\w+)-\d+',os.path.basename(f))
        if m: B[m[1]].append(f)
    from multiprocessing import Pool
    k=sorted(B,key=lambda b:hashlib.sha256(('translate-1:'+b).encode()).hexdigest()); n=len(k); part={b:('train' if i<round(.6*n) else 'dev' if i<round(.75*n) else 'test') for i,b in enumerate(k)}
    with Pool(5) as p: X=dict(zip(k,p.map(items,[B[b] for b in k])))
    json.dump({'part':part,'X':X},open('items.json','w'))
    for q in ('train','dev','test'): print(q,sum(part[b]==q for b in k),[b for b in k if part[b]==q],sum(len(X[b]) for b in k if part[b]==q))
    b=k[0]; print(X[b][100]); print('filled e,h,g',[sum(bool(x[i]) for b in k for x in X[b]) for i in (1,2,3)])
