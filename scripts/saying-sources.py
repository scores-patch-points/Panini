# saying-sources.py <library root> <library index texts.json> <licence-classes.tsv> <licence-doubts.tsv> <out sources.tsv>
# Which texts of the library may be counted for the verbs of saying. A text's licence is the `license` field in its OWN front matter (the block between the first two --- lines);
# a text with none is not permitted, whatever its folder or a manifest says of its collection. Each distinct value of the field was read once and put in a class
# (licence-classes.tsv: class, tab, count, tab, the value as stated); a value that is not in that file is not permitted. Nothing here reads the text itself.
# A label can be wrong. licence-doubts.tsv (text, tab, why) lists the texts whose label was checked and not taken, on 2026-12-25: a text from Project Gutenberg that its own
# catalogue calls copyrighted (saying-gutenberg-rights.py prints those rows), and a text whose own rights notice, read by an agent, claims copyright from 1964 on, reserves all
# rights in a modern text, or names a licence that is not counted here. A listed text is not permitted.
import sys, json, os, collections
root, idx, classes, doubts, out = sys.argv[1:6]
doubted = {l.split("\t")[0] for l in open(doubts, encoding="utf-8").read().split("\n")[1:] if l}
# Share-alike texts (CC BY-SA, CC BY-NC-SA) may be shared, but one table is never counted from both kinds (README: their terms cannot both be kept), and together they are
# under 3% of the sentences: both are left out, so no share-alike text is counted at all.
PERMITTED = ("public domain", "CC0", "CC BY")
cls = {}
for line in open(classes, encoding="utf-8").read().split("\n")[1:]:
    f = line.split("\t")
    if len(f) == 3: cls[f[2]] = f[0]
def stated(p):
    try:
        with open(os.path.join(root, p), encoding="utf-8", errors="replace") as f:
            if f.readline().strip() != "---": return None
            for i, line in enumerate(f):
                if line.strip() == "---" or i > 400: return None
                k, sep, v = line.partition(":")
                if sep and k == "license": return v.strip().strip('"').strip("'").replace("\t", " ")
    except OSError: return None
    return None
count = collections.Counter(); rows = []
for p in sorted(t[0] for t in json.load(open(idx, encoding="utf-8"))["texts"]):
    v = stated(p); c = "not permitted: no licence stated by the text" if not v else cls.get(v, "not permitted: a value not classed")
    if c in PERMITTED and p in doubted: c = "not permitted: its label was checked and not taken (licence-doubts.tsv)"
    count[c] += 1
    if c in PERMITTED: rows.append((p, c, v))
with open(out, "w", encoding="utf-8") as o:
    o.write("text\tclass\tlicence as the text states it\n")
    for r in rows: o.write("\t".join(r) + "\n")
for c, n in sorted(count.items(), key=lambda x: (x[0] not in PERMITTED, -x[1])): print(f"{n:6}  {c}")
print(f"{len(rows):6}  permitted of {sum(count.values())}")
