# saying-table.py <learned.json from learn-saying.py> <sources.tsv> <used.tsv> <learned date> <tested_on line> <out folder (tables/)>
# Puts the learned lists with what they were made from: the table (saying-verbs-eng.json), the texts counted with each one's licence class (saying-verbs-eng.sources.tsv: ids and
# licence names only, no text), and the checksums of both (saying-verbs-eng.sha256). Nothing is chosen here; the same inputs give the same bytes.
import sys, json, hashlib, collections, os
learned, sources, used, date, tested, out = sys.argv[1:7]
L = json.load(open(learned, encoding="utf-8"))
cls = {l.split("\t")[0]: l.split("\t")[1] for l in open(sources, encoding="utf-8").read().split("\n")[1:] if l}
rows = [l.split("\t") for l in open(used, encoding="utf-8").read().split("\n")[1:] if l]
by = collections.Counter(cls[p] for p, k in rows); sent = sum(int(k) for p, k in rows)
src = "text\tlicence\n" + "".join(f"{p}\t{cls[p]}\n" for p, k in sorted(rows))
sha = lambda b: hashlib.sha256(b).hexdigest()
share = [c for c in ("CC BY-SA", "CC BY-NC-SA") if by.get(c)]   # none: saying-sources.py leaves both out
T = {"schema": "PaniniSayingVerbs@1",
     "source": f"the saved readings, as the English reader made them, of {len(rows)} library texts ({sent} sentences; about a fifth are from texts in other languages, read the same way), each of which states a permitted licence in its own front matter; Heart of Darkness left out",
     "built_by": "scripts/saying-sources.py, scripts/saying-concordance.py, scripts/learn-saying.py, scripts/saying-table.py",
     "learned": date,
     "method": "a verb standing right after a closing quotation far above the rate of verbs in general (one-sided binomial at 0.001 over all words tested, rate at least 5 times the base); sayers: nouns that are the subject of those verbs, at least 2 times the base",
     "licence": "CC BY-NC-SA 4.0. Counted over texts that state public domain, CC0 or CC BY in their own front matter; no share-alike text was counted, nor any text whose label was checked and not taken (scripts/saying-licence-doubts.tsv: Project Gutenberg's own catalogue, and the texts' own rights notices). It carries the non-commercial share-alike terms because the saved readings were made with an English tagger relearned on UD English EWT (CC BY-SA 4.0), GUM (CC BY-NC-SA 4.0) and CHILDES (CC BY-SA 4.0), over a parser learned on EWT. Lemmas and two rates only, no text. Not a legal review.",
     "noncommercial": True,
     "attribution": "the texts counted are listed, each with its licence, in tables/saying-verbs-eng.sources.tsv; each text's author, source and full licence statement are in its front matter in the library (Zenodotus)",
     "sources": {"file": "tables/saying-verbs-eng.sources.tsv", "sha256": sha(src.encode("utf-8")), "texts": len(rows), "sentences": sent, "by_licence": dict(sorted(by.items())), "share_alike": share},
     "tested_on": tested,
     "base_verb": L["base_verb"], "base_noun": L["base_noun"], "verbs": L["verbs"], "sayers": L["sayers"]}
body = json.dumps(T, ensure_ascii=False).encode("utf-8")
open(os.path.join(out, "saying-verbs-eng.json"), "wb").write(body); open(os.path.join(out, "saying-verbs-eng.sources.tsv"), "w", encoding="utf-8").write(src)
open(os.path.join(out, "saying-verbs-eng.sha256"), "w").write(f"{sha(body)}  saying-verbs-eng.json\n{sha(src.encode('utf-8'))}  saying-verbs-eng.sources.tsv\n")
print(len(L["verbs"]), "verbs,", len(L["sayers"]), "sayers;", len(rows), "texts,", sent, "sentences;", dict(by))
