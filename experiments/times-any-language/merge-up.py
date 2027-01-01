import sys,re
up,ud,out=sys.argv[1:]
U={};sid=None
for l in open(up):
    l=l.rstrip('\n')
    if l.startswith('# sent_id = '): sid=l[12:];U[sid]={}
    elif l[:1].isdigit(): c=l.split('\t');U[sid][c[0]]=c[1:3]
n=0
with open(out,'w') as o:
    for b in open(ud).read().strip().split('\n\n'):
        m=re.search(r'# sent_id = (.*)',b); u=U.get(m.group(1)) if m else None
        if not u: continue
        preds=[i for i,(p,a) in u.items() if a!='_' or p!='_']; lab=[{x.split(':')[1]:x.split(':')[0] for x in u[p][1].split('|') if ':' in x} for p in preds]; L=[]
        for l in b.split('\n'):
            if l[:1].isdigit():
                c=l.split('\t'); i=c[0]; ex=[u.get(i,['_','_'])[0]]
                for p,d in zip(preds,lab): ex.append('V' if i==p else re.sub(r'^A(?=[0-9M])','ARG',d.get(i,'_')))
                l='\t'.join(c+ex)
            L.append(l)
        o.write('\n'.join(L)+'\n\n'); n+=1
print(n)
