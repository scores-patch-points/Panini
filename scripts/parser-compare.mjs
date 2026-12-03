// parser-compare.mjs <gold.conllu> <out-dir> — two English parsers on the same sentences, text only (gold sentence breaks, each parser cuts its own
// words), scored by ONE scorer against the gold trees. UNOFFICIAL: a system word counts when it covers the same span of the sentence as a gold word;
// head must be the word covering the gold head's span, the relation is compared without its subtype. Share of GOLD words, punctuation included.
//   texts   writes <out-dir>/texts.json for the neural parser to read        (parser-compare.mjs <gold> <out-dir> texts)
//   score   needs <out-dir>/stanza.conllu                                     (parser-compare.mjs <gold> <out-dir> score)
// env: ZENODOTUS, FOLD_UD_CODECS (the codec folder holding eng-gum).
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
import { readConllu } from "./conllu.mjs";
const [GOLD, OUT, mode = "score"] = process.argv.slice(2);
const gold = readConllu(GOLD), norm = (t) => t.split(" ").filter(Boolean).join(" ");
if (mode === "texts") { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, "texts.json"), JSON.stringify(gold.map((s) => s.text))); console.log(`${gold.length} sentences`); process.exit(0); }
const spans = (text, rows) => { let at = 0; const m = new Map(); for (const r of rows) { const i = text.indexOf(r.form, at); if (i >= 0) { m.set(r.id, `${i}-${i + r.form.length}`); at = i + r.form.length; } } return m; };
const base = (r) => String(r).split(":")[0], has = (r, f) => String(r.feats).split("|").includes(f);
function score(sysOf) {
  const c = { sentences: 0, words: 0, found: 0, upos: 0, uas: 0, las: 0, whole: 0, pastFinite: 0, pastFiniteReadPassive: 0, pastFiniteRight: 0 };
  gold.forEach((g, i) => {
    const sys = sysOf(i), text = norm(g.text), gs = spans(text, g.rows), ss = spans(text, sys), bySpan = new Map(sys.filter((r) => ss.has(r.id)).map((r) => [ss.get(r.id), r]));
    let all = true; c.sentences++;
    for (const w of g.rows) {
      c.words++; const r = bySpan.get(gs.get(w.id)); const past = (w.upos === "VERB") && has(w, "Tense=Past") && has(w, "VerbForm=Fin"); if (past) c.pastFinite++;
      if (!r) { all = false; continue; }
      c.found++; if (r.upos === w.upos) c.upos++;
      if (past) { if (has(r, "Voice=Pass")) c.pastFiniteReadPassive++; if (has(r, "VerbForm=Fin") && has(r, "Tense=Past")) c.pastFiniteRight++; }
      const head = w.head ? gs.get(w.head) : "root", shead = r.head ? ss.get(r.head) : "root";
      if (head && head === shead) { c.uas++; if (base(r.deprel) === base(w.deprel)) c.las++; else all = false; } else all = false;
    }
    if (all) c.whole++;
  });
  return c;
}
const { loadGrammar } = await import(pathToFileURL(path.join(process.env.ZENODOTUS, "native/adapters/text/grammar-ud.js")).href);
const G = await loadGrammar("eng", { priors: path.join(process.env.FOLD_UD_CODECS, "eng-gum") });
const neural = readConllu(path.join(OUT, "stanza.conllu"));
if (neural.length !== gold.length) throw new Error(`stanza has ${neural.length} sentences, gold ${gold.length}`);
const t0 = Date.now(), ours = gold.map((s) => G.rowsOf(norm(s.text))), ms = Date.now() - t0;
const results = { ours: score((i) => ours[i]), stanza: score((i) => neural[i].rows) };
const pct = (a, b) => (b ? (100 * a / b).toFixed(2) : "-");
console.log(`gold ${path.basename(GOLD)}: ${gold.length} sentences, ${results.ours.words} words; our parser took ${(ms / 1000).toFixed(1)}s`);
for (const [name, c] of Object.entries(results)) console.log(`${name.padEnd(7)} words found ${pct(c.found, c.words)}  UPOS ${pct(c.upos, c.words)}  UAS ${pct(c.uas, c.words)}  LAS ${pct(c.las, c.words)}  whole sentence ${c.whole}/${c.sentences}  past finite verbs right ${c.pastFiniteRight}/${c.pastFinite}, read as passive ${c.pastFiniteReadPassive}`);
fs.writeFileSync(path.join(OUT, "scores.json"), JSON.stringify(results, null, 1));
process.exit(0);
