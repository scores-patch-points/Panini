import hashlib,json,os
D=os.path.dirname(os.path.abspath(__file__))+'/'
part=json.load(open(D+'../translate/items.json'))['part']   # the first test's split
tr=sorted((b for b in part if part[b]=='train'),key=lambda b:hashlib.sha256(('own-1:'+b).encode()).hexdigest())
S={b:'train' for b in part}; S.update({b:'dev' for b in part if part[b]=='dev'}); S.update({b:'test' for b in tr[:9]})
json.dump(S,open(D+'split.json','w'))
for q in('train','dev','test'): print(q,sorted(b for b in S if S[b]==q))
