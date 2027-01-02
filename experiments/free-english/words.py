# words.py <counts.tsv> <unimorph pos json.gz> <seed> : draws the fresh words (MARKS.md, F2). Prints json: 150 any sort, 150 that the word list holds as nouns. Words counted 200 to 50,000 times.
import sys, json, gzip, random
DEV = set(open(__file__.replace("words.py", "dev.txt")).read().split())
counts = [l.rstrip("\n").split("\t") for l in open(sys.argv[1]) if not l.startswith("#")]
pos = json.load(gzip.open(sys.argv[2])); r = random.Random(int(sys.argv[3]))
held = pos.get("forms") or pos.get("words") or pos
ok = [w for w, n in counts if w.isascii() and w.isalpha() and len(w) > 2 and 200 <= int(n) <= 50000 and w in held and w not in DEV]
noun = [w for w in ok if "N" in json.dumps(held[w])]
a = r.sample(ok, 150); b = r.sample([w for w in noun if w not in a], 150)
json.dump({"mean": a, "do": b[:75], "matter": b[75:]}, sys.stdout)
