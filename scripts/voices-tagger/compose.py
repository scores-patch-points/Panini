import json, sys, collections, os, hashlib
Z, W, S = sys.argv[1:4]
src = json.load(open(W + '/silver-sentences.json')) + json.load(open(W + '/silver2-sentences.json'))
blocks = []
for f in [f'silver-{i}' for i in range(4)] + [f'silver2-{i}' for i in range(17)]:
    p = f'{W}/{f}.conllu'
    if os.path.exists(p): blocks += [b for b in open(p, encoding='utf-8').read().split('\n\n') if b.strip()]
assert len(blocks) == len(src), (len(blocks), len(src))
for s, b in zip(src, blocks): assert b.split('\n', 1)[0] == '# text = ' + ' '.join(s['text'].split()), s['text'][:60]
def front(f):
    p = os.path.join(Z, f); out = {}
    if not os.path.exists(p): return out
    lines = open(p, encoding='utf-8', errors='replace').read(8000).split('\n')
    if lines and lines[0].strip() == '---':
        for l in lines[1:120]:
            if l.strip() == '---': break
            if ':' in l and not l.startswith((' ', '-')): k, v = l.split(':', 1); out[k.strip().lower()] = v.strip().strip('"')
    return out
meta = {f: front(f) for f in {x['file'] for x in src}}
ENGLISH = lambda m: m.get('language', 'en').lower().split()[0] in ('en', 'english')
# collections that are first-person testimony or writing by the people concerned, by the corpus's own folder names
TESTIMONY = ('20-first-person-voices/slave-narratives-wpa/', '20-first-person-voices/oral-histories/', '20-first-person-voices/written-oral-histories/', '20-first-person-voices/perspectives/')
BARRED = ('20-first-person-voices/old-bailey/', '21-anti-colonial/saho-archive/', '21-anti-colonial/dloc-oral-histories/', '15-western-canon/ccel/')
def barred(f, m):
    return f.startswith(BARRED) or m.get('license_tier') == 'nc' or 'noncommercial' in m.get('license', '').lower().replace('-', '').replace(' ', '')
def voice(f, m):
    who = m.get('perspective_by', 'unknown').lower()
    tags = (m.get('identity', '') + ' ' + m.get('axis', '')).lower()
    root_voice = f.startswith('20-first-person-voices/') and f.count('/') == 1
    return who not in ('unknown', '') or any(t in tags for t in ('poc', 'woman', 'global_south', 'first_person')) or f.startswith(TESTIMONY) or root_voice
groups = collections.defaultdict(list); why_out = collections.Counter(); seen = set()
for s, b in zip(src, blocks):
    f = s['file']; m = meta[f]; t = ' '.join(s['text'].split())
    if t in seen: why_out['duplicate'] += 1; continue
    seen.add(t)
    if barred(f, m): why_out['non-commercial or restricted'] += 1; continue
    if not ENGLISH(m): why_out['declared not English'] += 1; continue
    groups['voices' if voice(f, m) else 'other'].append((f, t, b))
json.dump({k: [(f, t, b) for f, t, b in v] for k, v in groups.items()}, open(S + '/pool.json', 'w'))
print('left out:', dict(why_out))
for g, v in groups.items():
    c = collections.Counter('/'.join(f.split('/')[:2]) if '/' in f else f for f, _, _ in v)
    print(f'{g}: {len(v)}  ', ', '.join(f'{k.split("/")[-1]} {n}' for k, n in c.most_common(9)))
