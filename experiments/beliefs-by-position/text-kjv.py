# King James with Strong's numbers -> one text per book, and where each numbered stretch stands. Chapters are paragraphs.
import re,glob,json,os
D=os.path.dirname(os.path.abspath(__file__))+'/'; tot=0
for f in sorted(glob.glob(D+'../../keep/kjv/z/eng-kjv2006/*.usfm')):
    n=int(os.path.basename(f)[:2])-1
    if not 1<=n<=39: continue
    s=open(f,encoding='utf-8-sig').read(); s=re.sub(r'\\f .*?\\f\*|\\x .*?\\x\*','',s,flags=re.S); out='';at=[];ch=v=0;par=[]
    for m in re.finditer(r'\\c (\d+)|\\v (\d+)\s|\\\+?w ([^|\\]*)\|strong="([^"]*)"[^\\]*\\\+?w\*|\\(id|h|toc\d|mt\d?|ms\d?|s\d?|d|r|cl|cp|sp|qa|ide|rem)\b[^\n]*|\\[a-z]+\d*\*?|[^\\]+',s):
        if m[1]: ch=int(m[1]); out=out.rstrip()+('\n\n' if out.strip() else ''); continue
        if m[2]: v=int(m[2]); out=out.rstrip(' ')+(' ' if out and not out.endswith('\n') else ''); continue
        if m[3] is not None:
            a=len(out); out+=m[3]; at.append([a,len(out),m[4],f'{n:02}{ch:03}{v:03}']); continue
        if m[5] or m[0].startswith('\\'): continue
        if v==0 and ch==0: continue
        t=re.sub(r'\s+',' ',m[0]).replace('¶ ','').replace('¶','')
        if out.endswith((' ','\n')) or not out: t=t.lstrip()
        out+=t
    open(D+f'text/{n:02}.txt','w').write(out); json.dump(at,open(D+f'text/{n:02}.at.json','w')); tot+=len(at)
    if n==8: print(out[:420]); print([ (out[a:b],x) for a,b,x,_ in at[:8]])
print('stretches',tot, 'books',len(glob.glob(D+'text/*.txt')))
