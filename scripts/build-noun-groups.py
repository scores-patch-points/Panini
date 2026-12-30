#!/usr/bin/env python3
"""build-noun-groups.py: the English nouns whose first WordNet sense is a group (lexicographer file noun.group: company, tribe, team), for tables/noun-groups-eng.json.
noun-class-en.json counts these as "person"; a company is not one (chain/saying-read.mjs sortsAsked).
usage: python3 -I scripts/build-noun-groups.py <nltk corpora/wordnet.zip> tables/noun-groups-eng.json"""
import zipfile, json, sys, hashlib
raw = open(sys.argv[1], 'rb').read(); Z = zipfile.ZipFile(sys.argv[1]); names = Z.read('wordnet/lexnames').decode().splitlines() if 'wordnet/lexnames' in Z.namelist() else []
group = next((int(l.split()[0]) for l in names if l.split()[1:2] == ['noun.group']), 14)  # 14 is noun.group's number in WordNet's own lexnames(5)
file = {l.split(' ', 2)[0]: int(l.split(' ', 2)[1]) for l in Z.read('wordnet/data.noun').decode('latin-1').splitlines() if not l.startswith(' ')}
words = []
for l in Z.read('wordnet/index.noun').decode('latin-1').splitlines():
    if l.startswith(' '): continue
    p = l.split(); n = int(p[2])
    if file[p[-n]] == group: words.append(p[0].replace('_', ' '))
json.dump({"schema": "NounGroups@1", "giver": "Princeton WordNet 3.0 lexicographer files of the first sense", "licence": "WordNet 3.0 licence (Princeton University), permissive", "source_sha256_16": hashlib.sha256(raw).hexdigest()[:16], "builtBy": "scripts/build-noun-groups.py", "words": sorted(words)}, open(sys.argv[2], 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(words))
