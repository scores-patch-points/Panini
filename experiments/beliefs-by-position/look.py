import sys,io,contextlib
src=open(sys.argv[1]).read().split('# 3\n')[0]; ns={'__file__':sys.argv[1]}
with contextlib.redirect_stdout(io.StringIO()): exec(compile(src,sys.argv[1],'exec'),ns)
CO=ns['CO']; 
for v in('strong','clear'):
    n=CO();g=CO();tot=0
    for b,r in ns['te'][v]:
        if r['w'] in ns['base']:
            tot+=1; y=ns['pickc'](r['w'],r['by'],ns['els'])
            if y: k=(r['w'],ns['base'][r['w']],y); n[k]+=1; g[k]+=(y==r['is'])-(ns['base'][r['w']]==r['is'])
    print(v,'words with a held meaning',tot,'places',sum(n.values()),'different words',len({k[0] for k in n})); 
    for k,c in n.most_common(9): print('  ',*k,c,'net',g[k])
    top=n.most_common(1)[0][0]; print('   without the commonest: places',sum(n.values())-n[top],'gain',round(100*(sum(g.values())-g[top])/(sum(n.values())-n[top]),1))
b=sum(ns['base'][r['w']]==r['is'] for _,r in ns['te']['strong'] if r['w'] in ns['base']); t=sum(r['w'] in ns['base'] for _,r in ns['te']['strong']); print('King James: held meaning right',round(100*b/t,1),'of',t,'of',len(ns['te']['strong']))
