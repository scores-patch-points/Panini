# word neighbourhoods -> classes: positive pointwise mutual information, a low-rank squeeze, spherical k-means (the grains and passes of parser-train/clusters.py)
import json, sys, torch, numpy as np
S = sys.argv[1]
meta = json.load(open(S + '/smell-words.json')); words, C = meta['words'], meta['ctx']
X = torch.from_numpy(np.fromfile(S + '/smell-counts.bin', dtype=np.int32).reshape(len(words), 2 * C).astype(np.float32))
tot = X.sum(); r = X.sum(1, keepdim=True).clamp(min=1); c = X.sum(0, keepdim=True).clamp(min=1) ** 0.75
P = torch.log((X * (c.sum())) / (r * c) + 1e-12).clamp(min=0); P[X == 0] = 0
torch.manual_seed(0)
U, s, V = torch.svd_lowrank(P, q=100, niter=6)
E = U * s.sqrt(); E = E / (E.norm(dim=1, keepdim=True) + 1e-9)
def km(K, passes=15):
    Cn = E[torch.randperm(len(E))[:K]].clone()
    for p in range(passes):
        a = (E @ Cn.T).argmax(1); Cn = torch.zeros_like(Cn).index_add_(0, a, E); Cn = Cn / (Cn.norm(dim=1, keepdim=True) + 1e-9)
    return (E @ Cn.T).argmax(1)
a, b = km(64), km(512)
W = {w: [int(a[i]), int(b[i])] for i, w in enumerate(words)}
json.dump({'schema': 'WordClusters@1', 'language': 'eng', 'grains': [64, 512], 'meta': {'source': 'Zenodotus English text, voices first; no court, penal or non-commercial source', 'tokens': meta['tokens'], 'method': 'left and right neighbour counts, PPMI, rank-100 SVD, spherical k-means'}, 'words': W}, open(S + '/smell-clusters-eng.json', 'w'))
for w in ['closes', 'lends', 'repairs', 'checks', 'provides', 'films', 'roads', 'school']:
    if w in W:
        mates = [x for x in words if x != w and W[x][1] == W[w][1]][:8]
        print(f'  {w:9s} keeps company with: {", ".join(mates)}')
    else: print(f'  {w:9s} not in the vocabulary')
