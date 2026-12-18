#!/usr/bin/env python3 -I
"""Standalone per-token scorer for "they" against a frontier key. No pipeline code in it.
usage: python3 -I score_they.py KEY_parse.json SENTENCES_gfp.json ANSWERS.json
ANSWERS.json: [{"sentence": i, "at": char offset of the they/them/their in sentence i, "head": {"sentence": j, "at": char offset of the nominal head word} | null}, ...]
  (head = the noun or name your reading ends on for that they, e.g. the nearest noun/name along the chain it holds; null = no answer)
RULE. The key maps nominal mentions to entities: a key mention {s, text, n, head} is at sentence s, char offset = (start of the n-th occurrence of `text` in that sentence) + (offset of `head` inside `text`).
An answer's head is matched to a key mention by (sentence, char offset). The token is
  right   iff the matched mention's entity is the key's entity for that they, or one of its stated alternatives ("also")
  strict  iff it is the key's primary entity only
  wrong   otherwise, including head = null or a head that is not a key mention.
Tokens are matched to the key by order of they-forms (they|them|their|theirs|they're|they've, case-insensitive) in the sentence order; the answers list must be in the same order and count.
Prints per-token results as JSON on --json and totals always."""
import json,re,sys
key=json.load(open(sys.argv[1])); sents=[x['text'] for x in json.load(open(sys.argv[2]))]; ans=json.load(open(sys.argv[3]))
ent={}
for x in key['mentions']:
    t=sents[x['s']]; i=-1
    for _ in range(x['n']+1): i=t.find(x['text'],i+1)
    h=re.search(r'(?<!\w)'+re.escape(x['head'])+r'(?!\w)',x['text']); ent[(x['s'],i+h.start())]=x['entity']
T=key['they']; assert len(T)==len(ans),(len(T),len(ans))
right=strict=0; per=[]
for t,a in zip(T,ans):
    h=a.get('head'); e=ent.get((h['sentence'],h['at'])) if h else None
    r=e in {t['entity'],*t['also']}; s=e==t['entity']; right+=r; strict+=s; per.append({'id':t['id'],'right':r,'strict':s,'got':e,'key':t['entity']})
print(f'{right}/{len(T)} right (lenient), {strict}/{len(T)} strict')
if '--json' in sys.argv: print(json.dumps(per))
