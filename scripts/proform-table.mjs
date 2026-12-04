// proform-table.mjs <out.json> <textdir>... — WHAT HAS BEEN CALLED HE, SHE, IT OR THEY in text read before. EXPLORATORY.
// No new counter: the reader's own genderEvidenceFromRows (gender-from-corpus.js) tallies, off parsed rows, the reflexives and possessives the grammar
// binds to a clause's subject, for names and for common nouns (by lemma). Parsed with our own GUM codec. A table of counts, with its sources named.
// TYPED, named: per text folder at most BYTES of text are read (files in sorted order, spread evenly through the list), so no one folder swamps the rest.
// The texts carry mixed licences: the table is derived data, kept where it is written and not committed.
// env: ZENODOTUS (the reader), ENG_PRIORS (the codec folder), BYTES (default 8000000)
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
const [OUT, ...dirs] = process.argv.slice(2);
const load = (f) => import(pathToFileURL(path.join(process.env.ZENODOTUS, f)).href);
const { loadGrammar } = await load("native/adapters/text/grammar-ud.js"), { splitSentences } = await load("native/adapters/text/spans.js"), { genderEvidenceFromRows, proformKey } = await load("native/adapters/text/gender-from-corpus.js");
const G = await loadGrammar("eng", { priors: process.env.ENG_PRIORS });
const BYTES = +(process.env.BYTES ?? 8000000), table = new Map(), sources = [];
for (const d of dirs) {
  const files = fs.readdirSync(d, { recursive: true }).filter((f) => f.endsWith(".txt")).sort(); // regex-ok: a file name
  const sizes = files.map((f) => fs.statSync(path.join(d, f)).size), total = sizes.reduce((a, b) => a + b, 0), share = Math.min(1, BYTES / (total || 1));
  let read = 0, used = 0, sentences = 0;
  for (const [i, f] of files.entries()) {
    if (read >= BYTES) break;
    // the head of every file, in proportion to the folder's share
    const want = Math.max(20000, Math.ceil(sizes[i] * share)), text = fs.readFileSync(path.join(d, f), "utf8").slice(0, want); read += text.length; used++;
    const rows = []; for (const s of splitSentences(text)) { if (s.text.length > 600) continue; try { rows.push(G.rowsOf(s.text)); } catch { /* a sentence the parser cannot read is left out */ } } sentences += rows.length;
    for (const [k, e] of genderEvidenceFromRows(rows, { keyOf: proformKey })) { const t = table.get(k) ?? table.set(k, {}).get(k); for (const [c, n] of Object.entries(e.classes)) t[c] = (t[c] ?? 0) + n; }
  }
  sources.push({ folder: path.basename(d), files: used, chars: read, sentences }); console.log(`${path.basename(d)}: ${used} files, ${read} characters, ${sentences} sentences; ${table.size} words with a count`);
}
fs.writeFileSync(OUT, JSON.stringify({ schema: "ProformTable@1", language: "eng", provenance: { built: new Date().toISOString(), parser: "ud-parser-eng-english-gum", counter: "gender-from-corpus.js#genderEvidenceFromRows", bytesPerFolder: BYTES, sources }, words: Object.fromEntries(table) }));
console.log(`written ${OUT}: ${table.size} words`);
