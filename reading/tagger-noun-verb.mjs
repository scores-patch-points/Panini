// tagger-noun-verb.mjs — HOW OFTEN A VERB IS READ AS A NOUN, and a sentence loses its every predicate ("The school closes." tagged NOUN NOUN). Scored on a
// treebank's own tokens, so only the tagger is measured. Counts are read from the gold annotation (UPOS, Tense, Person, Number, VerbForm); no word is typed.
// usage: node reading/tagger-noun-verb.mjs --model <ud-parser-….json.gz> [--model <another>…] --lex <unimorph-….json.gz> <held-out .conllu>…
//        a model trained with word clusters finds them beside itself (the name its meta gives); one trained without a lexicon is read without it
import fs from "node:fs"; import path from "node:path";
import { openModelFile, loadLexiconFile, loadClustersFile, tagWith } from "../reader/adapters/text/ud-parser.js";

const args = process.argv.slice(2), models = [], files = []; let lexFile = null;
for (let i = 0; i < args.length; i += 1) { if (args[i] === "--model") models.push(args[++i]); else if (args[i] === "--lex") lexFile = args[++i]; else files.push(args[i]); }
if (!models.length || !files.length) { console.error("usage: node reading/tagger-noun-verb.mjs --model <m.json.gz>… --lex <lexicon> <file.conllu>…"); process.exit(2); }
const lex = lexFile ? await loadLexiconFile(lexFile) : null;
const sents = files.flatMap((f) => fs.readFileSync(f, "utf8").split("\n\n").map((b) => b.split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split("\t"))
  .filter((c) => !c[0].includes("-") && !c[0].includes(".")).map((c) => ({ form: c[1], upos: c[3], feats: c[5] }))).filter((s) => s.length));
const has = (f, kv) => f.split("|").includes(kv);
const third = (t) => t.upos === "VERB" && ["Tense=Pres", "Person=3", "Number=Sing", "VerbForm=Fin"].every((kv) => has(t.feats, kv));
const verbal = (t) => t === "VERB" || t === "AUX", pct = (a, b) => (b ? `${(100 * a / b).toFixed(1)}%` : "-");

console.log(`${sents.length} held-out sentences from ${files.map((f) => path.basename(f)).join(", ")}`);
for (const file of models) {
  const m = await openModelFile(file);
  const clusters = m.meta.clusters ? await loadClustersFile(path.join(path.dirname(file), m.meta.clusters)) : null;
  const model = m.load({ lex: m.meta.lexicon ? lex : null, clusters });
  const c = { tok: 0, ok: 0, third: 0, thirdNoun: 0, after: 0, afterNoun: 0, withVerb: 0, lost: 0, without: 0, invented: 0 };
  for (const s of sents) {
    const tags = tagWith(model.tagger, s.map((t) => t.form), model.lex, model.clusters);
    s.forEach((t, i) => {
      c.tok += 1; c.ok += tags[i] === t.upos; if (!third(t)) return;
      const noun = tags[i] === "NOUN" || tags[i] === "PROPN"; c.third += 1; c.thirdNoun += noun;
      if (i && s[i - 1].upos === "NOUN") { c.after += 1; c.afterNoun += noun; }
    });
    const gold = s.some((t) => verbal(t.upos)), got = tags.some(verbal);
    if (gold) { c.withVerb += 1; c.lost += !got; } else { c.without += 1; c.invented += got; }
  }
  console.log(`${path.basename(file)}: UPOS ${pct(c.ok, c.tok)} | 3rd-sing present read as noun ${pct(c.thirdNoun, c.third)} (${c.thirdNoun}/${c.third}), after a common noun ${pct(c.afterNoun, c.after)} (${c.afterNoun}/${c.after})`
    + ` | every predicate lost ${c.lost}/${c.withVerb} | predicate invented ${c.invented}/${c.without}`);
}
