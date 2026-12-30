#!/usr/bin/env python3
# build-noun-nature.py <folder of WordNet 3.0's own files (data.noun, index.noun, lexnames)> -> reader/priors-shipped/noun-nature-en.json
# WHICH NOUNS NAME AN ANIMAL, A PLANT, A NATURAL THING (a river, a hill) OR A STUFF (water, air), by the file WordNet itself keeps the noun's first meaning in. noun-class-en.json puts all of these under "thing", which is
# enough to know that a noun names no person, and not enough for a text that speaks for animals and rivers. The words that head those files ("animal", "plant") stand in a file of tops, and are put with their own.
# `nature`: by the noun's first meaning. `also`: by another of its meanings only ("chicken" is first a food, "whale" first a person of note).
import sys, json, hashlib, pathlib
src = pathlib.Path(sys.argv[1]); FILES = ("animal", "plant", "object", "substance"); names = {}
for l in (src / "lexnames").read_text().splitlines(): n, name, _ = l.split(); names[n] = name.split(".")[1]
of = {}
for l in (src / "data.noun").read_text().splitlines():
    if l.startswith("  "): continue
    off, lex, *_ = l.split(" "); of[off] = names[lex]
out, also = {f: [] for f in FILES}, {f: [] for f in FILES}
for l in (src / "index.noun").read_text().splitlines():
    if l.startswith("  "): continue
    w = l.split(); word, first = w[0].replace("_", " "), w[-int(w[2])]; f = of[first]; f = word if f == "Tops" and word in FILES else f
    if f in out: out[f].append(word)
    for o in w[-int(w[2]):][1:]:
        if of[o] in also and of[o] != f and word not in also[of[o]][-1:]: also[of[o]].append(word)
h = hashlib.sha256((src / "data.noun").read_bytes()).hexdigest()
p = pathlib.Path(__file__).parent.parent / "reader/priors-shipped/noun-nature-en.json"
p.write_text(json.dumps({"schema": "NounNaturePrior@1", "giver": "Princeton WordNet 3.0, the lexicographer file of each noun's first meaning", "licence": "WordNet 3.0 licence (Princeton University), permissive; its notice is kept with the data", "source_sha256": h, "builtBy": "scripts/build-noun-nature.py", "nature": {k: "|".join(sorted(v)) for k, v in out.items()}, "also": {k: "|".join(sorted(set(v))) for k, v in also.items()}}, ensure_ascii=False, separators=(",", ":")) + "\n")
print({k: len(v) for k, v in out.items()}, p.stat().st_size)
