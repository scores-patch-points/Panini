// asking-words.js — A WORD THE DICTIONARY DEFINES BY AN ASKING WORD ASKS, wherever its treebank forgot to say so (tables/asking-words.json, scripts/build-asking-words.mjs).
// The trees of many languages write no asking mark on some or all of their asking words (Russian "где", German "wie", every Turkish one), and a form they never held is read by its ending (Spanish "cuántas",
// a pointing word). Nothing downstream could then tell that anything was asked. What is done, for every language alike, by the table, the parse and the marks:
//   the mark     a word of the table with no PronType, standing in the saying's own clause, is marked: Int where the dictionary itself calls it interrogative, else "Int,Rel" (it may do either, as the Spanish and
//                Portuguese trees write it). A mark its trees gave stands, but for a form they never held.
//   two as one   "wie viele", "kuinka monta": two neighbouring words the dictionary holds as one asking word of number. The first hangs on the second, and both carry the mark.
//   no owner     an asking word of place, time or reason that the parse made the determiner of a noun in another case, or the subject, is an adverb of what is asked ("Missä raha on?", "Wo ist das Geld?").
//   who has      in a question of number, a subject whose number the verb denies and an object whose number it has are the other way about ("Wie viele Äpfel hat Tom?").
//   the slot     `askSlot` { slot, sort } goes on the row: karaka-total.mjs reads it where the older question-word table is silent.
const low = (s) => String(s ?? "").normalize("NFC").toLowerCase(), base = (d) => String(d ?? "").split(":")[0], attr = (f, n) => String(f ?? "").split("|").find((x) => x.startsWith(`${n}=`))?.slice(n.length + 1) ?? null;
const put = (feats, n, v) => [...String(feats ?? "").split("|").filter((x) => x && x !== "_" && !x.startsWith(`${n}=`)), `${n}=${v}`].sort().join("|");
const APART = new Set(["advcl", "acl", "csubj"]), PLACED = new Set(["place", "time", "reason", "source", "purpose"]), CLASSES = ["ADV", "DET", "PRON", "PART"];
/** askingWords(rows, { table: the language's entries, known: (form, upos) => did its trees hold it }) -> the rows */
export function askingWords(rows, { table, known = () => true }) {
  if (!table || !rows?.length) return rows; const out = rows.map((r) => ({ ...r })), by = new Map(out.map((r) => [r.id, r]));
  const at = (w, u) => table[`${w}|${u}`] ?? null, own = (r) => { for (let x = r, i = 0; x && i < 40; x = by.get(x.head), i++) if (APART.has(base(x.deprel))) return false; return true; };
  let counted = null;
  for (let i = 0; i + 1 < out.length; i++) { const a = out[i], b = out[i + 1], e = [`${low(a.form)} ${low(b.form)}`, `${low(a.form)} ${low(b.lemma)}`].flatMap((w) => ["DET", "PRON", "ADV"].map((u) => at(w, u))).find((x) => x?.sort === "number");
    if (!e || !["ADV", "PRON", "DET", "ADJ"].includes(a.upos) || !["DET", "PRON", "ADJ", "ADV"].includes(b.upos) || !own(b)) continue;
    if (a.head !== b.id) { for (const r of out) if (r.head === a.id) r.head = r === b ? a.head : b.id; if (b.head === a.head && a.head === 0) b.deprel = "root"; a.head = b.id; a.deprel = "advmod"; } // the first was the head: the second takes its place
    b.feats = put(b.feats, "PronType", "Int"); if (!attr(a.feats, "PronType")) a.feats = put(a.feats, "PronType", "Int"); a.asksWith = b.id; counted = b; }
  for (const r of out) { if (r.asksWith || r === counted) continue;
    const e = at(low(r.form), r.upos) ?? (CLASSES.includes(r.upos) ? CLASSES.map((u) => at(low(r.form), u)).find((x) => x?.slot && PLACED.has(x.sort)) ?? null : null); if (!e || !own(r)) continue;
    const has = attr(r.feats, "PronType"), met = known(r.form, r.upos); if (has === "Exc") r.feats = put(r.feats, "PronType", "Exc,Int"); else if (!has || (!met && e.sure && !/Int|Rel/.test(has))) r.feats = put(r.feats, "PronType", e.sure ? "Int" : "Int,Rel"); // regex-ok: a mark's closed values
    const mark = attr(r.feats, "PronType").split(","); if (!mark.includes("Int") && !mark.includes("Rel")) continue; if (e.sort === "number") counted ??= r;
    if (!e.slot) continue; r.askSlot = { slot: e.slot, sort: e.sort };
    if (!PLACED.has(e.sort)) continue; const up = by.get(r.head), b = base(r.deprel), stray = b === "det" && up && attr(r.feats, "Case") && attr(up.feats, "Case") && attr(r.feats, "Case") !== attr(up.feats, "Case");
    if (stray || (b === "nsubj" && r.upos === "ADV")) { r.deprel = "advmod"; r.upos = "ADV"; } }
  if (counted) { const t = ["det", "amod", "nummod", "advmod"].includes(base(counted.deprel)) ? by.get(counted.head) : null, v = t && base(t.deprel) === "nsubj" ? by.get(t.head) : null, n = (r) => attr(r?.feats, "Number"), o = v ? out.filter((r) => r.head === v.id && ["obj", "iobj"].includes(base(r.deprel))) : [];
    if (v && ["VERB", "AUX"].includes(v.upos) && o.length === 1 && n(v) && n(t) && n(t) !== n(v) && n(o[0]) === n(v)) { t.deprel = "obj"; o[0].deprel = "nsubj"; } }
  return out;
}
