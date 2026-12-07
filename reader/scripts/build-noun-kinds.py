#!/usr/bin/env python3
# build-noun-kinds.py — WHICH NOUNS OF A LANGUAGE NAME A TIME OR A PLACE, from two givers already on the machine: a language's wordnet in the Open
# Multilingual Wordnet (omw-1.4: which WordNet 3.0 synsets a noun belongs to) and WordNet 3.0's own lexicographer files (noun.time, noun.location).
# A wordnet other than English's does not rank a word's senses, so a noun is a time (or a place) only where that file holds strictly MORE of its synsets than
# any other single file: a plurality, no count line. A tie is neither. No word of the language is typed here. Nothing is scored against gold.
#   python3 -I build-noun-kinds.py <wordnet.zip> <omw-1.4.zip> <member, e.g. omw-1.4/mcr/wn-data-spa.tab> <stem> <out.json>
import sys, json, zipfile, collections, hashlib
wnz, omwz, member, stem, out = sys.argv[1:]
with zipfile.ZipFile(wnz) as z:
    files = {}
    for line in z.read("wordnet/data.noun").decode("utf-8").split("\n"):
        if line[:1].isdigit():
            offset, lexfile = line.split(" ")[:2]
            files[offset] = int(lexfile)
    names = {int(l.split("\t")[0]): l.split("\t")[1] for l in z.read("wordnet/lexnames").decode().split("\n") if l.strip()}
with zipfile.ZipFile(omwz) as z:
    raw = z.read(member)
head = raw.decode("utf-8").split("\n", 1)[0].split("\t")
of = collections.defaultdict(collections.Counter)
for line in raw.decode("utf-8").split("\n")[1:]:
    c = line.split("\t")
    if len(c) < 3 or not c[1].endswith("lemma") or not c[0].endswith("-n") or c[0][:-2] not in files:
        continue
    of[c[2].strip().lower()][names[files[c[0][:-2]]]] += 1
kinds = {}
for word, n in sorted(of.items()):
    top = n.most_common(2)
    if len(top) > 1 and top[0][1] == top[1][1]:
        continue
    if top[0][0] == "noun.time": kinds[word] = "time"
    elif top[0][0] == "noun.location": kinds[word] = "place"
json.dump({"schema": "NounKinds@1", "language": stem, "giver": f"{head[0].lstrip('# ')} (Open Multilingual Wordnet 1.4, licence {head[-1].strip()}) over WordNet 3.0 lexicographer files",
           "rule": "the file holding strictly more of the noun's synsets than any other", "standing": "candidate: not scored against gold", "source": {"member": member, "sha256": hashlib.sha256(raw).hexdigest()}, "kinds": kinds},
          open(out, "w"), ensure_ascii=False, indent=0)
print(len(of), "nouns;", sum(v == "time" for v in kinds.values()), "times;", sum(v == "place" for v in kinds.values()), "places")
