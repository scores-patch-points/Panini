# EWT train + a silver set from releasable sources only, in which marginalized and global-south voices outweigh everything else two to one.
import json, os, sys, random
S, W = sys.argv[1:3]
pool = json.load(open(S + '/pool.json'))
new = json.load(open(S + '/voice-new.json'))
blocks = []
for i in range(10):
    p = f'{S}/voice-{i}.conllu'
    if os.path.exists(p): blocks += [b for b in open(p, encoding='utf-8').read().split('\n\n') if b.strip()]
assert len(blocks) == len(new), (len(blocks), len(new))
for s, b in zip(new, blocks): assert b.split('\n', 1)[0] == '# text = ' + ' '.join(s['text'].split()), s['text'][:60]
voices = [b for _, _, b in pool['voices']] + blocks
other = [x for x in pool['other'] if not x[0].startswith(('15-western-canon/ccel/',))]
random.seed(20261214)
other = random.sample(other, len(voices) // 2)
ewt = open(W + '/ctl/en_ewt-ud-train.conllu', encoding='utf-8').read().strip()
open(S + '/voices-train.conllu', 'w', encoding='utf-8').write(ewt + '\n\n' + '\n\n'.join(voices + [b for _, _, b in other]) + '\n\n')
print(f'silver: voices {len(voices)} + other {len(other)} (voices {100 * len(voices) / (len(voices) + len(other)):.0f}%), court records 0; plus EWT train')
