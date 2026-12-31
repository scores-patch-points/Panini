// says-word.mjs: WHICH WORDS, IN EVERY LANGUAGE THE DICTIONARY COVERS, ARE EXPLAINED BY A GIVEN ENGLISH WORD. The dictionary read the other way round: not what "enslave" means, but every word whose meaning is told with
// it. One pass over the snapshot (some 15 s), so it is asked once and kept by whoever asked. It finds and does not judge: "to free from slavery" is told with "slavery" too. What an explanation says is for a reading of it.
//   alone(D, { words, codes }) -> Map(word -> [{ c, w, p, g, first, others, told? }])     every word one of whose explanations is that word by itself, between the dictionary's own marks: "to deny; to refuse", "education, instruction". Nothing is left
//     to be read there, so many words can be asked at once. first: it is by the word's first meaning; others: how many further entries of that part of speech the word has;
//     told: something in brackets stands with it, which may say in which of its meanings ("to deny (assert that something is not true)")
//   saysWord(D, { words, bare, codes }) -> Map(word -> [{ c, w, p, g, others }])     D: openSlim(pack); codes: the dictionary's language codes that are wanted
//     only by a word's FIRST meaning (a meaning that only names it a form of another does not count): a tie by an out-of-the-way meaning ties everything to everything
//     others: how many further entries of that part of speech the word has that are not told with it (a word of the same letters with another history)
//     bare: of these words, every word that by ANY of its meanings is explained by it first or by it alone beside others ("state, condition" is both; "state physical property of matter"), as [{ c, w, p }] and no more: which words may stand for "state" at all
// Which forms are a word's ("slaves", "enslaved") is what the dictionary itself lists as forms of it. TYPED GAPS: a form that begins otherwise than its word ("bound", of "bind") is not met, for lines are chosen by their first five letters. the dictionary explains in English, so English stands in the middle between any two languages.
import { TOLD_IN } from "./wikt-slim.js";
const seg = new Intl.Segmenter(TOLD_IN, { granularity: "word" }), tokens = (g) => [...seg.segment(g.toLowerCase())].filter((x) => x.isWordLike).map((x) => x.segment);
/** explained(D, word) -> { own: [{ p, g }], listed: [{ c, w, p }] }: how the dictionary explains an English word, every meaning, and the words it sets down as its translations; no pass over the snapshot */
export function explained(D, word) { const es = D.entries(TOLD_IN, String(word)) ?? []; return { own: es.flatMap((e) => e.senses.filter((s) => s.glosses?.length && !s.form_of).map((s) => ({ p: e.pos, g: s.glosses.at(-1) }))), listed: es.flatMap((e) => e.translations.map((t) => ({ c: t.code, w: t.word, p: e.pos }))) }; }
export function saysWord(D, { words, bare = [], codes }) {
  const low = (w) => String(w).toLowerCase(), want = new Set(codes), all = [...new Set(words.map(low))], alone = [...new Set(bare.map(low))].filter((w) => !all.includes(w)), forms = new Map(all.map((w) => [w, w])), hits = [], first = (g) => { const l = low(g); const beside = new Set(sidesOf(g).map((x) => x.w)); return alone.filter((x) => (l.startsWith(x) && [undefined, " ", ",", ";"].includes(l[x.length])) || beside.has(x)); }, may = [];
  // a line is only opened where the first letters of one of the words stand in it, or an explanation that begins with one of the bare ones; which it is, is settled on the opened line
  const plain = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), starts = [...new Set(all.map((w) => w.slice(0, 5)))], has = (l) => starts.some((x) => l.includes(x)), door = new RegExp([...starts.map(plain), ...(alone.length ? [`"(?:${alone.map(plain).join("|")})[ ",;]`] : [])].join("|"), "i"); // regex-ok: which lines of the file to open, not what they say
  for (const r of D.rows(door)) { const by = new Map();
    for (const e of r.e ?? []) { if (e.c === TOLD_IN) for (const s of e.s ?? []) if (s.of && forms.get(low(s.of)) === low(s.of) && !forms.has(low(r.w))) forms.set(low(r.w), low(s.of));
      if (!want.has(e.c) || e.redirect) continue; for (const x of new Set((e.s ?? []).flatMap((s) => (s.g?.length && !s.of ? first(s.g.at(-1)) : [])))) may.push([x, { c: e.c, w: r.w, p: e.p }]);
      const s = (e.s ?? []).find((x) => x.g?.length && !x.of); if (s) (by.get(`${e.c}|${e.p}`) ?? by.set(`${e.c}|${e.p}`, []).get(`${e.c}|${e.p}`)).push(s.g.at(-1)); }
    for (const [k, list] of by) if (list.some((g) => has(low(g)))) { const [c, p] = k.split("|"); hits.push({ c, p, w: r.w, list }); } }
  const out = new Map([...all, ...alone].map((w) => [w, []])); // settled once every form has been met
  for (const { c, p, w, list } of hits) { const told = list.map((g) => new Set(has(low(g)) ? tokens(g).map((x) => forms.get(x)).filter(Boolean) : []));
    for (const x of new Set(told.flatMap((s) => [...s]))) list.forEach((g, i) => { if (told[i].has(x)) out.get(x).push({ c, w, p, g, others: told.filter((s) => !s.has(x)).length }); }); }
  for (const [x, at] of may) out.get(x).push(at); return out;
}
/** what an explanation sets side by side, each without its "to" and without what stands in brackets after it: "to deny; to refuse (a request)" -> deny, refuse */
const sidesOf = (g) => low1(g).split(/[;,]/).map((x) => ({ x: x.replace(/\([^)]*\)/g, " ").trim().replace(/[.]$/, ""), told: x.includes("(") })).filter(({ x }) => x).map(({ x, told }) => (x.startsWith("to ") ? { verb: true, w: x.slice(3).trim(), told } : { verb: false, w: x, told })), low1 = (g) => String(g).toLowerCase(); // regex-ok: the dictionary's own marks between what it sets side by side
export function alone(D, { words, codes }) {
  const all = new Set(words.map((w) => String(w).toLowerCase())), want = new Set(codes), out = new Map([...all].map((w) => [w, []])); if (!all.size) return out; const plain = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), door = new RegExp(`(?:"|[;,)] ?)(?:to )?(?:${[...all].map(plain).join("|")})[.]?(?: \\(|[;,]|"(?!:))`, "i"); // regex-ok: which lines of the file to open, not what they say; a name with a colon after it is the file's own ("of":), and stands in every line
  for (const r of D.rows(door)) { const by = new Map(); for (const e of r.e ?? []) if (want.has(e.c) && !e.redirect) (by.get(`${e.c}|${e.p}`) ?? by.set(`${e.c}|${e.p}`, []).get(`${e.c}|${e.p}`)).push((e.s ?? []).filter((s) => s.g?.length && !s.of).map((s) => s.g.at(-1)));
    for (const [k, list] of by) { const [c, p] = k.split("|"), met = new Map(), real = list.filter((x) => x.length); real.forEach((gs) => gs.forEach((g, i) => { for (const x of sidesOf(g)) if (all.has(x.w) && x.verb === (p === "verb") && !(met.get(x.w)?.first && i)) met.set(x.w, { c, w: r.w, p, g, first: i === 0, others: real.length - 1, ...(x.told ? { told: true } : {}) }); })); for (const [x, v] of met) out.get(x).push(v); } }
  return out;
}
/** sides(explanation) -> the words it sets side by side, plain */
export const sides = (g) => sidesOf(g).map((x) => x.w);
