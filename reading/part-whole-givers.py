"""part-whole-givers.py — THE PART-WHOLE TIES NAMED GIVERS STATE, as one table { parts: { part: { whole: giver } } } (the `ties` janus
parthood.mjs is handed). Two givers: WordNet 3.0's part, member and substance pointers between nouns, and the holonym / meronym relations the hyperlexicon
holds from English Wiktionary. Ties are between lemmas, not senses (a declared limit: "member" is also a part of a body), so a tie may only ever be evidence.
usage: python3 -I reading/part-whole-givers.py <wordnet.zip> <hyperlexicon v2-meanings folder> <out.json>"""
import array, collections, json, os, sys, zipfile

wordnet, hl, out = sys.argv[1:4]
parts, counts = {}, collections.Counter()


def tie(part, whole, giver):
    # the first giver to state a pair keeps it; a word is not listed as a part of itself
    if part != whole and whole not in parts.get(part, {}):
        parts.setdefault(part, {})[whole] = giver
        counts[giver] += 1


words, pointers = {}, []
for line in zipfile.ZipFile(wordnet).read("wordnet/data.noun").decode("latin-1").splitlines():
    if line.startswith(" "):
        continue
    f = line.split()
    n = int(f[3], 16)
    words[f[0]] = [f[4 + 2 * i].replace("_", " ").lower() for i in range(n)]
    at = 4 + 2 * n
    for k in range(int(f[at])):
        symbol, target, pos = f[at + 1 + 4 * k], f[at + 2 + 4 * k], f[at + 3 + 4 * k]
        if symbol in ("%p", "%m", "%s") and pos == "n":   # the synset holds the part named by the target
            pointers.append((target, f[0]))
for part, whole in pointers:
    for a in words.get(part, []):
        for b in words.get(whole, []):
            tie(a, b, "wordnet-3.0")

manifest = json.load(open(os.path.join(hl, "manifest.json")))


def column(name, code):
    a = array.array(code)
    with open(os.path.join(hl, name), "rb") as f:
        a.frombytes(f.read())
    return a


rels, english = manifest["rels"], manifest["langs"].index("en")
kinds = {rels.index("holo"): "holo", rels.index("mero"): "mero"}
frm, to, typ = column("rel.from", "I"), column("rel.to", "I"), column("rel.type", "B")
wanted = [i for i, t in enumerate(typ) if t in kinds]
need = {frm[i] for i in wanted} | {to[i] for i in wanted}
grp, node, lang, kind = column("names.grp", "I"), column("names.node", "I"), column("names.lang", "H"), column("names.kind", "B")
off = column("names.surface.off", "Q")
blob = open(os.path.join(hl, "names.surface.bin"), "rb").read()
name, surface = {}, 0
for row in range(len(node)):
    while row >= grp[surface + 1]:
        surface += 1
    if lang[row] == english and node[row] in need:
        previous = name.get(node[row])
        if previous is None or (kind[row] == 0 and previous[1] != 0):
            name[node[row]] = (blob[off[surface]:off[surface + 1]].decode().lower(), kind[row])
for i in wanted:
    a, b = name.get(frm[i]), name.get(to[i])
    if a and b:   # "from has meronym to" reads to -> from; "from has holonym to" reads from -> to
        part, whole = (b[0], a[0]) if kinds[typ[i]] == "mero" else (a[0], b[0])
        tie(part, whole, "wiktionary-en")

json.dump({"parts": parts}, open(out, "w"))
print({"parts": len(parts), "pairs": sum(len(v) for v in parts.values())}, dict(counts))
