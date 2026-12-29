# BSB words -> one text per book, with where each word stands (offset -> word id). Chapters are paragraphs.
import csv,json,collections,os
D=os.path.dirname(os.path.abspath(__file__)); B=collections.defaultdict(list)
for x in csv.DictReader(open(D+'/../keep/align/ot_BSB.tsv',encoding='utf8'),delimiter='\t',quoting=csv.QUOTE_NONE): B[x['id'][:2]].append(x)
for b,W in B.items():
    t='';at=[];ch=None;glue=True
    for w in W:
        c=w['id'][2:5]
        if ch is not None and c!=ch: t=t.rstrip()+'\n\n'
        ch=c; at.append([len(t),len(t)+len(w['text']),w['id']]); t+=w['text']+('' if w['skip_space_after']=='y' else ' ')
    open(f'{D}/text/{b}.txt','w').write(t); json.dump(at,open(f'{D}/text/{b}.at.json','w'))
