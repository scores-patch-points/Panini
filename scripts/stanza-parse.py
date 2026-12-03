# stanza-parse.py <models-dir> <in.json> <out.conllu> — parse sentences (a JSON list of texts, each one sentence) with Stanza's English GUM
# models, from local files only (nothing is fetched). Writes CoNLL-U, one sentence per input, "# text =" first. Run: python -I stanza-parse.py ...
import json, sys
import stanza

models, inp, out = sys.argv[1:4]
texts = [" ".join(t.split()) for t in json.load(open(inp, encoding="utf-8"))]
nlp = stanza.Pipeline("en", dir=models, package="gum", processors="tokenize,mwt,pos,lemma,depparse",
                      tokenize_no_ssplit=True, download_method=None, use_gpu=False, verbose=False)
doc = nlp("\n\n".join(texts))
if len(doc.sentences) != len(texts):
    sys.exit(f"{len(doc.sentences)} sentences came back for {len(texts)} texts")
with open(out, "w", encoding="utf-8") as f:
    for text, s in zip(texts, doc.sentences):
        f.write(f"# text = {text}\n")
        for w in s.words:
            f.write("\t".join(str(x) for x in (w.id, w.text, w.lemma or w.text, w.upos, "_", w.feats or "_", w.head, w.deprel, "_", "_")) + "\n")
        f.write("\n")
print(f"parsed {len(texts)} sentences with stanza {stanza.__version__}")
