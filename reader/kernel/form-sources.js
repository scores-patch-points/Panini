// form-sources — WHERE EACH WRITTEN FORM WAS READ. A grammar's table says how a word is written; this says which sentence of which text bears that out, so anyone can open the text and look.
//   traceForms(forms, files) -> { of, sources: [{ treebank, file, commit, sha256, licence, url }], at: { key: [source, sentence, word, times] }, unfound: [key] }
// `files`: [{ treebank, file, commit, sha256, licence, text }], the source files as they were read. `at` names the FIRST place the form stands written that way under that class, dictionary form and
// features, and how many times in all. A form none of them holds is not dropped or excused: it is in `unfound`. Nothing of the text is copied here, only its address.
import { normFeats } from "./eot-realize.js"; import { borneOutBy, asOnePiece, learnSteps, markOf } from "./slot-pieces.js";
export const addressOf = ({ treebank, commit, file }) => `https://github.com/UniversalDependencies/${treebank}/blob/${commit}/${file}`;
/** each word of a CoNLL-U text with the sentence it stands in: a sentence with no name of its own is named by its place, "#12" */
export function* wordsOf(text) {
  let id = null, n = 0, open = false; for (const line of text.split("\n")) {
    if (!line.trim()) { if (open) { id = null; open = false; } continue; }
    if (line[0] === "#") { if (!open) { open = true; n++; } const i = line.indexOf("="); if (i > 0 && line.slice(1, i).trim() === "sent_id") id = line.slice(i + 1).trim(); continue; }
    if (!open) { open = true; n++; } const c = line.split("\t"); if (c.length < 8 || !Number.isInteger(+c[0])) continue; /* "3-4" and "5.1" are no words of their own */ yield { sentence: id ?? `#${n}`, word: +c[0], form: c[1], lemma: c[2], upos: c[3], feats: c[5] }; }
}
export function traceForms(forms, files) {
  const F = forms instanceof Map ? forms : new Map(Object.entries(forms ?? {})), at = new Map(), low = new Map();
  files.forEach((f, s) => { for (const t of wordsOf(f.text)) { const key = `${t.upos}|${t.lemma}|${normFeats(t.feats)}`, want = F.get(key); if (want === undefined) continue; if (t.form === want) { const e = at.get(key); if (e) e[3]++; else at.set(key, [s, t.sentence, t.word, 1]); } else if (t.form.toLowerCase() === String(want).toLowerCase() && !low.has(key)) low.set(key, [s, t.sentence, t.word, 1]); } });
  for (const [k, v] of low) if (!at.has(k)) at.set(k, v); // the same letters, written there with another capital
  return { schema: "form-sources/1", of: markOf(F), sources: files.map(({ text, ...f }) => ({ ...f, url: addressOf(f) })), at: Object.fromEntries([...at].sort((a, b) => (a[0] < b[0] ? -1 : 1))), unfound: [...F.keys()].filter((k) => !at.has(k)).sort() };
}
/** a place as a person can look it up */
export function placeOf(trace, key) { const a = trace?.at?.[key]; if (!a) return null; const s = trace.sources[a[0]]; return { text: `${s.treebank}/${s.file}`, commit: s.commit, sha256: s.sha256, licence: s.licence, url: s.url, sentence: a[1], word: a[2], times: a[3] }; }
/** sourcesOf(written, { forms, filler, trace }) -> for each word a sentence was written with (realizeRecord `sources`), what it rests on, as something a person can open:
 *    { word, by: "told" }                                       the asker's own word, as they wrote it: their saying is the source
 *    { word, by: "table", key, place }                          read in a text, and where
 *    { word, by: "pieces" | "swap", pieces: [{ on, off, count, like: [{ from, to, place }] }] }   made, and the words that bear each piece out, each with where it stands
 *  What is not held is said (`gap`): a table with no trace, a piece no word bears out, a word written as its dictionary form because nothing else was known. No word is passed over. */
const lights = new WeakMap();
export function sourcesOf(written, { forms, filler = null, trace = null, most = 2 } = {}) {
  const by = new Map(); const ownKeys = (w) => { if (!by.size) for (const [k, f] of forms) { const j = k.indexOf("|", k.indexOf("|") + 1), q = k.slice(0, j).toLowerCase(); (by.get(q) ?? by.set(q, []).get(q)).push([k, f]); } return by.get(`${w.upos}|${w.lemma}`.toLowerCase()) ?? []; };
  const place = (key) => { const p = placeOf(trace, key); return p ? { place: p } : { gap: trace ? "form_not_traced" : "no_source_trace" }; };
  return written.map((w) => { const word = { word: w.form, by: w.by }; if (w.by === "told") return word; if (w.by === "as it stands" || w.by === "rule") return { ...word, gap: w.by === "rule" ? "written_by_a_typed_rule" : "form_unattested" };
    if (w.by === "pieces" || w.by === "swap") { const r = w.pieces ? { form: w.form, pieces: w.pieces } : asOnePiece(w.lemma, w.form, w.feats); let S = filler && !filler.gap ? filler.S : null; if (!S) { S = lights.get(forms); if (!S) lights.set(forms, (S = learnSteps(forms, { light: true }))); }
      const P = borneOutBy({ S }, w.upos, r, most).map((p) => (p.stem ? { stem: p.on } : p.met ? { met: p.on, ...place(`${w.upos}|${w.lemma}|${p.owes}`) } : { on: p.on, off: p.off, count: p.count, like: p.words.map((x) => ({ from: x.from, to: x.to, ...place(keyIn(ownKeys, x)) })), ...(p.count ? {} : { gap: "no_word_bears_this_out" }) })); return { ...word, lemma: w.lemma, pieces: P }; }
    const exact = `${w.upos}|${w.lemma}|${w.feats}`, same = (f) => String(f).toLowerCase() === String(w.form).toLowerCase(), key = same(forms.get(exact) ?? "") ? exact : ownKeys(w).find(([, f]) => same(f))?.[0]; return key ? { ...word, key, ...place(key) } : { ...word, gap: "form_from_a_neighbour_table_not_traced" }; });
}
/** a key found while lower-cased, as the table writes it */
const keyIn = (ownKeys, x) => { const i = x.key.indexOf("|"), j = x.key.indexOf("|", i + 1); return ownKeys({ upos: x.key.slice(0, i), lemma: x.key.slice(i + 1, j) }).find(([k]) => k.slice(j + 1) === x.key.slice(j + 1))?.[0] ?? x.key; };
