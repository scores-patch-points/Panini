import csv,json,collections,os,re,glob,importlib.util
D=os.path.dirname(os.path.abspath(__file__))+'/'; B=collections.defaultdict(list)
for x in csv.DictReader(open(D+'../../keep/align/nt_BSB.tsv',encoding='utf8'),delimiter='\t',quoting=csv.QUOTE_NONE): B[x['id'][:2]].append(x)
for b,W in B.items():
    t='';at=[];ch=None
    for w in W:
        c=w['id'][2:5]
        if ch is not None and c!=ch: t=t.rstrip()+'\n\n'
        ch=c; at.append([len(t),len(t)+len(w['text']),w['id']]); t+=w['text']+('' if w['skip_space_after']=='y' else ' ')
    open(D+f'bsb/text/{b}.txt','w').write(t); json.dump(at,open(D+f'bsb/text/{b}.at.json','w'))
s=open(D+'../kjv/text.py').read()   # the same cutting as for the Old Testament, other books
s=s.replace("int(os.path.basename(f)[:2])-1","int(os.path.basename(f)[:2])-30").replace("if not 1<=n<=39","if not 40<=n<=66").replace("D=os.path.dirname(os.path.abspath(__file__))+'/'","D=NT").replace("D+'../../keep","D+'../../../keep").replace("if n==8","if n==57")
exec(compile(s,'kjv','exec'),{'NT':D+'kjv/'}); print(len(B))
