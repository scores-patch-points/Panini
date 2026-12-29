# who says which Hebrew word an English one is: two hands. Hebrew content words only (their class as MACULA gives it)
import json,re,glob,os,collections,xml.etree.ElementTree as ET
from multiprocessing import Pool
D=os.path.dirname(os.path.abspath(__file__))+'/'; L=D+'../keep/mh/WLC/lowfat/'; C={'noun','verb','adj'}
def heb(b):
    ix={};num=collections.Counter()
    for f in sorted(glob.glob(L+b+'-*-lowfat.xml')):
        for e in ET.parse(f).getroot().iter('w'):
            a=e.attrib; h=a.get('stronglemma'); i=a.get('{http://www.w3.org/XML/1998/namespace}id','').lstrip('on')
            ix[i]=h if a.get('class') in C else None
            n=re.match(r'\d+',a.get('strongnumberx') or '')
            if n and h: num[int(n[0]),h,a.get('class') in C]+=1
    P=[{'is':ix.get(s.lstrip('on')),'words':G} for S,G in json.load(open(D+f'cache/{b}.json')) for s in S if ix.get(s.lstrip('on'))]
    m=collections.defaultdict(set)   # one Hebrew word joined in two records is one pairing, as in the scored test
    return b,[{'is':ix[s.lstrip('on')],'words':sorted(set(g))} for s,g in join(json.load(open(D+f'cache/{b}.json'))) if ix.get(s.lstrip('on'))],list(num.items())
def join(R):
    A={}
    for S,G in R:
        for s in S: A.setdefault(s,[]).extend(G)
    return A.items()
if __name__=='__main__':
    B=[f'{i:02}' for i in range(1,40)]; num=collections.defaultdict(collections.Counter)
    for v in('clear','strong'): os.makedirs(D+'pairs/'+v,exist_ok=True)
    with Pool(4) as p:
        for b,P,n in p.imap(heb,B):
            json.dump(P,open(D+f'pairs/clear/{b}.json','w'))
            for (k,h,c),x in n: num[k][h,c]+=x
    top={k:max(c.items(),key=lambda z:(z[1],z[0]))[0] for k,c in num.items()}; cnt=collections.Counter(); no=0; tot=0
    for b in B:
        t=open(D+f'kjv/text/{b}.txt').read(); at=json.load(open(D+f'kjv/text/{b}.at.json')); W=[[m.start(),m.end(),None] for m in re.finditer(r"[^\s.,;:!?()\[\]]+",t)]; P=[]; j=0; seen=collections.Counter(); cur=''
        for w in W: cnt[t[w[0]:w[1]].lower()]+=1
        import bisect; S=[w[0] for w in W]; V=collections.Counter()
        for a,e,x,v in at:
            for k in range(bisect.bisect_left(S,a),bisect.bisect_left(S,e)): V[v]+=1; W[k][2]=f'{v}{V[v]:03}'
            tot+=1; hs=[top[int(q)] for q in re.findall(r'H0*(\d+)',x) if int(q) in top]; ws=[W[k][2] for k in range(bisect.bisect_left(S,a),bisect.bisect_left(S,e))]
            hs=[h for h,c in hs if c]
            if ws and hs: P+= [{'is':h,'words':ws} for h in hs]
            else: no+=1
        json.dump([w for w in W if w[2]],open(D+f'kjv/words-{b}.json','w')); json.dump(P,open(D+f'pairs/strong/{b}.json','w'))
    json.dump(cnt,open(D+'kjv/count.json','w')); print('KJV stretches',tot,'left out (no content word)',no)
