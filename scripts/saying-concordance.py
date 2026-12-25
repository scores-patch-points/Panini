# saying-concordance.py <saved readings folder> <sources.tsv> <out folder> [parts]
# The saved readings (one file per text, a line per sentence: key, tab, the rows as JSON; kept by tekne modules/research/reads.mjs under sha1 of the text's path) of the PERMITTED texts only,
# written as the concordance scripts/learn-saying.py counts: a `# at = <text>` line, then one row a token (id, form, lemma, upos, _, feats, head, deprel), a blank line after each sentence.
# Only the order of things is fixed here (texts sorted, sentences as saved); nothing is chosen, so two runs give the same bytes. The concordance holds text: it is never committed.
import sys, os, json, gzip, hashlib
reads, sources, out = sys.argv[1:4]; parts = int(sys.argv[4]) if len(sys.argv) > 4 else 2
texts = sorted(l.split("\t")[0] for l in open(sources, encoding="utf-8").read().split("\n")[1:] if l)
os.makedirs(out, exist_ok=True); clean = lambda s: str(s if s is not None else "_").replace("\t", " ").replace("\n", " ") or "_"
used = []; sentences = 0
outs = [gzip.GzipFile(os.path.join(out, f"part-{i}.conllu.gz"), "wb", mtime=0) for i in range(parts)]
for n, p in enumerate(texts):
    h = hashlib.sha1(p.encode("utf-8")).hexdigest(); f = os.path.join(reads, h[:2], h + ".gz")
    if not os.path.exists(f): continue
    lines = []; k = 0
    for line in gzip.open(f, "rt", encoding="utf-8"):
        key, tab, rows = line.rstrip("\n").partition("\t")
        if not tab: continue
        lines.append(f"# at = {p}"); k += 1
        for r in json.loads(rows): lines.append("\t".join([clean(r.get("id")), clean(r.get("form")), clean(r.get("lemma")), clean(r.get("upos")), "_", clean(r.get("feats")), clean(r.get("head")), clean(r.get("deprel"))]))
        lines.append("")
    if k:
        outs[n % parts].write(("\n".join(lines) + "\n").encode("utf-8")); used.append((p, k)); sentences += k
for o in outs: o.close()
with open(os.path.join(out, "used.tsv"), "w", encoding="utf-8") as o:
    o.write("text\tsentences\n")
    for p, k in used: o.write(f"{p}\t{k}\n")
print(f"{len(used)} texts with saved sentences of {len(texts)} permitted; {sentences} sentences")
