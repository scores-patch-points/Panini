#!/usr/bin/env python3
# build-noun-places.py <nltk_data dir> <out.json.gz> — the English nouns whose FIRST WordNet sense is a kind of place: it falls under location, structure or geological formation.
# A kitchen is a room, a room an area of a structure; a cake or a key is under none. Counted off WordNet's own hypernym links; no word is picked by hand.
# The first sense is a crude choice, declared: a school (first sense the institution), a station (a facility) and a church (a faith) are not found. Same input, same bytes.
import sys, zipfile, json, gzip
z = zipfile.ZipFile(sys.argv[1] + "/corpora/wordnet.zip")
senses = {}
for line in z.read("wordnet/data.noun").decode().split("\n"):
    if not line or line.startswith(" "): continue
    p = line.split("|")[0].split(); n = int(p[3], 16); j = 4 + 2 * n; k = int(p[j]); j += 1
    senses[p[0]] = ([p[4 + 2 * i] for i in range(n)], [p[j + 4 * i + 1] for i in range(k) if p[j + 4 * i] in ("@", "@i")])
first = {}
for line in z.read("wordnet/index.noun").decode().split("\n"):
    if not line or line.startswith(" "): continue
    p = line.split(); first[p[0]] = p[-int(p[2])]
ROOTS = ["location", "structure", "geological_formation"]
ids = {first[r] for r in ROOTS}
def under(o, seen):
    if o in ids: return True
    for u in senses[o][1]:
        if u not in seen:
            seen.add(u)
            if under(u, seen): return True
    return False
words = sorted(w for w, o in first.items() if "_" not in w and under(o, set()))
table = {"schema": "NounPlaces@1", "giver": "WordNet 3.0 (Princeton University): noun hypernyms of the first sense", "licence": "WordNet 3.0 licence", "roots": ROOTS, "verbClasses": "verbnet-classes-en.json", "words": words}
with open(sys.argv[2], "wb") as f:
    with gzip.GzipFile(filename="", fileobj=f, mode="wb", mtime=0) as g:
        g.write(json.dumps(table, separators=(",", ":")).encode())
print(len(words), "nouns")
