// build-featctx.mjs — learn, per language, which morphological features a word takes IN ITS PLACE in the parse, from the language's own treebank TRAIN file.
// The reader's lexicon keeps one reading per form ("watered|VERB" -> participle), so a plain past tense read as a participle and the clause was never finite.
// The place is only the parse: the word's relation and the relations of what hangs from it (no word lists, no language named). Written to $FOLD_FEATCTX_DIR (default ./tables).
// The place key and the grammar loader are Zenodotus's reader (it is the one reader); point $ZENODOTUS at a checkout that has native/adapters/text/feature-place.js, and $KHORA_PRIORS_DIR at the parsers.
// usage: node build-featctx.mjs [codes,comma]
import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
const B = new URL("..", import.meta.url).pathname, ZEN = process.env.ZENODOTUS, TB = process.env.UD_TREEBANKS || join(process.env.HOME, "ud-treebanks"), OUT = process.env.FOLD_FEATCTX_DIR || join(B, "tables");
if (!ZEN) { console.error("refused: set ZENODOTUS to a checkout of the library (no default: nexus rule 15)"); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const { placeKey, VERBAL } = await import("../reader/adapters/text/feature-place.js");
const { loadGrammar } = await import("../reader/adapters/text/grammar-ud.js");
const only = process.argv[2]?.split(",");
const codes = readdirSync(`${process.env.KHORA_PRIORS_DIR}`).filter((f) => /^ud-parser-.*\.json\.gz$/.test(f)).map((f) => f.replace(/^ud-parser-/, "").replace(/\.json\.gz$/, "").split("-")[0]);
for (const code of codes) {
  if (only && !only.includes(code)) continue;
  const g = await loadGrammar(code).catch(() => null); const dir = g?.parser?.treebank; if (!dir || !existsSync(join(TB, dir))) continue;
  const tr = readdirSync(join(TB, dir)).find((f) => /-train\./.test(f)); if (!tr) { console.error(code, "no train file"); continue; }
  const byForm = new Map(), byWord = new Map(), byEnd3 = new Map(), byEnd2 = new Map(), byPlace = new Map(), uposAt = new Map(), byLemmaForm = new Map();   // byLemmaForm: what the forms that are their own lemma took (feature-place.js weigh, ownLemma)
  let sent = [];
  const flush = () => {
    const kids = new Map(); for (const t of sent) (kids.get(t.head) ?? kids.set(t.head, []).get(t.head)).push(t.deprel);
    for (const t of sent) {
      const pk = placeKey(t.deprel, kids.get(t.id) ?? []), u = uposAt.get(pk) ?? uposAt.set(pk, new Map()).get(pk); u.set(t.upos, (u.get(t.upos) ?? 0) + 1);
      if (!/^(VERB|AUX)$/.test(t.upos)) continue;
      const k = placeKey(t.deprel, kids.get(t.id) ?? []), vf = VERBAL.map((n) => t.feats[n] ?? "").join("|"), f1 = `${t.form.toLowerCase()}|${t.upos}|${k}`;
      if (t.lemma && t.form.toLowerCase() === t.lemma.toLowerCase()) { const c = byLemmaForm.get(t.upos) ?? byLemmaForm.set(t.upos, new Map()).get(t.upos); c.set(vf, (c.get(vf) ?? 0) + 1); }
      for (const [m, key] of [[byForm, f1], [byWord, `${t.form.toLowerCase()}|${t.upos}`], [byEnd3, `${t.form.toLowerCase().slice(-3)}|${t.upos}`], [byEnd2, `${t.form.toLowerCase().slice(-2)}|${t.upos}`], [byPlace, `${t.upos}|${k}`]]) { const c = m.get(key) ?? m.set(key, new Map()).get(key); c.set(vf, (c.get(vf) ?? 0) + 1); }
    }
    sent = [];
  };
  for (const line of readFileSync(join(TB, dir, tr), "utf8").split("\n")) {
    if (line === "") { flush(); continue; } if (line[0] === "#") continue; const c = line.split("\t"); if (!/^\d+$/.test(c[0])) continue;
    sent.push({ id: +c[0], form: c[1], lemma: c[2] === "_" ? null : c[2], upos: c[3], feats: Object.fromEntries(c[5] === "_" ? [] : c[5].split("|").map((x) => x.split("="))), head: +c[6], deprel: c[7] });
  }
  flush();
  // HOW OFTEN each ending took each reading: every ending of every length that two or more forms share (one form's ending is the word itself), and the class as a whole under the empty ending
  const byEnd = new Map(), sharers = new Map();
  for (const [w, c] of byWord) { const cut = w.lastIndexOf("|"), chars = [...w.slice(0, cut)], upos = w.slice(cut + 1); for (let k = 0; k <= chars.length; k++) { const key = `${chars.slice(chars.length - k).join("")}|${upos}`, m = byEnd.get(key) ?? byEnd.set(key, new Map()).get(key); for (const [v, n] of c) m.set(v, (m.get(v) ?? 0) + n); sharers.set(key, (sharers.get(key) ?? 0) + 1); } }
  const end = Object.fromEntries([...byEnd].filter(([k]) => k[0] === "|" || sharers.get(k) >= 2).map(([k, c]) => [k, Object.fromEntries(c)]));
  const wordN = Object.fromEntries([...byWord].map(([k, c]) => [k, Object.fromEntries(c)])); // EVERY form's counts: a form met one way is weighed against its place too
  const ambiguous = (m, min = 2) => Object.fromEntries([...m].filter(([, c]) => c.size >= min).map(([k, c]) => [k, Object.keys(Object.fromEntries(c))]));
  const top = (m, min) => Object.fromEntries([...m].map(([k, c]) => [k, [...c].sort((a, b) => b[1] - a[1])[0]]).filter(([, [, n]]) => n >= min).map(([k, [v]]) => [k, v]));
  const table = { code, treebank: dir, train: tr, verbal: VERBAL, form: top(byForm, 1), uposAt: Object.fromEntries([...uposAt].filter(([k]) => /aux/.test(k)).map(([k, c]) => [k, Object.fromEntries(c)])), word: ambiguous(byWord), seen: Object.fromEntries([...byWord.keys()].map((k) => [k, 1])), end3: ambiguous(byEnd3, 1), end2: ambiguous(byEnd2, 1), end, wordN, place: Object.fromEntries([...byPlace].map(([k, c]) => [k, Object.fromEntries(c)])) };
  writeFileSync(join(OUT, `ud-featctx-${code}.json.gz`), gzipSync(JSON.stringify(table)));
  // beside it, never inside it (other tables pin the place table's bytes): what the forms that are their own lemma took. grammar-ud.js lays it on the place table as `lemmaForm`
  writeFileSync(join(OUT, `ud-lemmaform-${code}.json`), JSON.stringify({ schema: "LemmaForm@1", code, treebank: dir, train: tr, verbal: VERBAL, lemmaForm: Object.fromEntries([...byLemmaForm].sort().map(([k, c]) => [k, Object.fromEntries(c)])) }) + "\n");
  console.error(code, Object.keys(table.form).length, "form-places", Object.keys(table.word).length, "ambiguous forms");
}
