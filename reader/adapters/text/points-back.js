// points-back.js: WHAT EACH WORD THAT COULD POINT BACK MAY BE ON, one way for every kind: he, who, a subject no word says, the man, this idea, a name said again, there.
//
// Every noun, name, pronoun and unsaid doer is asked the same question against the ones before it and "nobody yet". What is weighed is how such a word is used for such a one: its form (bare, pointing,
// a name, unsaid), what it says of the one meant (number, gender, person, the same word or part of the name), where the two sit (the path between them, how far back, the part each plays) and who is speaking.
// One table (tables/points-back.json) holds one weight for each mark, learned together from marked texts. There is no separate path for any kind and no word of any language is named here.
//
// WHY BESIDE word-links.js: that file answers for pronouns only, from a table learned for pronouns only, and the whole reader leans on it. This one takes its place in chain/entity-read.mjs alone.
//
// GIVERS, AND WHERE THIS DEPARTS. Learning to rank the earlier mentions with "a new one" among them, all the right ones raised together, is Durrett and Klein 2013 ("Easy Victories and Uphill
// Battles in Coreference Resolution"). Kehler and Rohde 2013 hold that who is spoken of NEXT, given how the clause follows the last, is a second belief to multiply in. It was built and tried: with the relation
// between the clauses dealt at random the score was the same, so no relation is weighed here. What each one's place in its clause adds is kept.
//
// A GUESS, NEVER A SETTLED TIE. Beliefs and "nobody" sum to 1. TYPED GAPS: 30 earlier ones are offered, and beyond them only a noun that shares a word (60 at most); both are typed in. A word on a whole doing, on several together,
// or on a part of something is not told apart here: such a word is mostly left on nobody. A word that points forward is met by the later one pointing back.
import { readFileSync } from "node:fs"; import { talkOf } from "./talk.js";

const base = (d) => String(d ?? "").split(":")[0], step = (n, cuts) => { let i = 0; while (i < cuts.length && n >= cuts[i]) i++; return i === 0 ? "<" + cuts[0] : cuts[i - 1] + (i === cuts.length ? "+" : ""); };
const featsOf = (f) => (typeof f === "string" ? Object.fromEntries(f.split("|").filter((x) => x.includes("=")).map((x) => { const i = x.indexOf("="); return [x.slice(0, i), x.slice(i + 1)]; })) : f ?? {});
const CLAUSE = new Set(["root", "ccomp", "xcomp", "advcl", "acl", "csubj", "parataxis"]), verbal = (r) => r.u === "VERB" || r.u === "AUX";
const ROLE = new Set(["nsubj", "obj", "iobj", "obl", "nmod", "appos", "vocative", "expl", "dislocated"]), NEVER = new Set(["ADP", "ADV", "AUX", "CCONJ", "SCONJ", "PART", "INTJ", "PUNCT", "SYM", "X", "_"]);
const INSIDE = new Set(["flat", "fixed", "goeswith", "case", "mark", "cc", "punct", "aux", "cop", "clf", "reparandum"]), HELPER = new Set(["aux", "cop"]), SUBJECT = new Set(["nsubj", "csubj"]);
export const REACH = 30, MOST = 60, FAINT = 5e-4;

let table;
/** the learned table; env PANINI_POINTS_BACK names another file, or "off" for none (a typed gap: no word is weighed) */
export function pointsTable() { const f = process.env.PANINI_POINTS_BACK; if (f === "off") return null; return (table ??= prepared(JSON.parse(readFileSync(f || new URL("../../../tables/points-back.json", import.meta.url), "utf8")))); }
export const prepared = (t) => ({ ...t, of: new Map(t.weights) });

/** one sentence's rows with what hangs on what: line (the word and all it hangs under), clause (the clause it stands in) */
function treeOf(rows, s) {
  const R = rows.map((r, k) => ({ k, s, id: r.id, form: r.form, low: String(r.form).toLowerCase(), lemma: String(r.lemma || r.form).toLowerCase(), u: r.upos, f: featsOf(r.feats), head: r.head, rel: base(r.deprel), full: String(r.deprel), kids: [] })), by = new Map(R.map((r) => [r.id, r]));
  for (const r of R) { r.up = by.get(r.head) ?? null; if (r.up === r) r.up = null; if (r.up) r.up.kids.push(r); }
  for (const r of R) { r.line = [r]; let x = r.up; while (x && r.line.length < 30 && !r.line.includes(x)) { r.line.push(x); x = x.up; } }
  for (const r of R) { let c = null; for (let i = CLAUSE.has(r.rel) && (verbal(r) || !r.up) ? 0 : 1; i < r.line.length; i++) { const x = r.line[i]; if (CLAUSE.has(x.rel) || !x.up || (x.rel === "conj" && verbal(x))) { c = x; break; } } r.clause = c ?? r.line.at(-1); }
  return R;
}
/** the words that could point or be pointed at, in reading order: { r, kind: "written" | "unwritten" } (a verb no word stands as the subject of carries one unwritten) */
function wordsOf(S) {
  const M = [], under = (x) => !!x && x.kids.some((k) => SUBJECT.has(k.rel));
  for (const R of S) for (const r of R) {
    const fin = r.f.VerbForm === "Fin", type = r.f.PronType ?? "";
    if ((ROLE.has(r.rel) && !NEVER.has(r.u) && !(r.u === "VERB" && fin)) || (["NOUN", "PROPN", "PRON"].includes(r.u) && !INSIDE.has(r.rel)) || (r.u === "DET" && (r.f.Poss === "Yes" || r.f.Person || type.includes("Prs") || type.includes("Rel"))) || (r.u === "X" && ROLE.has(r.rel))
      || (r.u === "ADV" && (type === "Dem" || type === "Rel")) || (["NUM", "ADJ", "DET"].includes(r.u) && ["conj", "root"].includes(r.rel) && r.kids.some((k) => k.u === "DET"))) M.push({ r, kind: "written" });
    if ((fin && r.f.Person && !under(r) && !(HELPER.has(r.rel) && under(r.up))) || (r.u === "VERB" && !r.f.Person && (!r.f.VerbForm || fin) && !under(r) && !HELPER.has(r.rel) && r.f.Mood !== "Imp")) M.push({ r, kind: "unwritten" });
  }
  const key = (m) => (m.kind === "unwritten" ? m.r.k - 0.5 : m.r.k); M.sort((x, y) => x.r.s - y.r.s || key(x) - key(y)); M.forEach((m, i) => { m.i = i; describe(m); }); return M;
}
/** the form of a word, off its class and features: `t` the form, `sort` the coarse one, what it says of the one meant (a possessive speaks of the one who has, not of the thing had), its part, its clause */
function describe(m) {
  const { r } = m, f = r.f, has = (x) => f[x + "[psor]"];
  if (m.kind === "unwritten") { m.t = "unwritten" + (f.Person && f.Person !== "3" ? "12" : ""); m.num = f.Number; m.per = f.Person; m.gen = f.Gender; }
  else if (["PRON", "DET", "ADV"].includes(r.u)) {
    const p = f.PronType ?? "", owner = f.Poss === "Yes" || has("Person") || has("Number"); m.per = has("Person") ?? f.Person; m.num = has("Number") ?? (owner ? undefined : f.Number); m.gen = has("Gender") ?? (owner ? undefined : f.Gender);
    m.t = r.u === "ADV" ? "where" : p.includes("Rel") ? "rel" : f.Reflex === "Yes" ? "self" : m.per === "1" || m.per === "2" ? "I" : p.includes("Int") ? "int" : p.includes("Dem") ? "dem" : p.includes("Ind") || p.includes("Tot") || p.includes("Neg") ? "some" : owner ? "his" : p.includes("Prs") || m.per === "3" ? "he" : "pron";
  } else {
    m.num = f.Number; m.gen = f.Gender; const d = r.kids.filter((k) => k.u === "DET" || k.rel === "det" || (k.u === "PRON" && k.f.Poss === "Yes")), some = (g) => d.some(g);
    const by = !d.length ? (f.Definite === "Def" ? "the" : "bare") : some((k) => (k.f.PronType ?? "").includes("Dem")) ? "this" : some((k) => k.f.Poss === "Yes") ? "my" : some((k) => k.f.Definite === "Ind") ? "a" : some((k) => k.f.Definite === "Def" || (k.f.PronType ?? "").includes("Art")) ? "the" : "other";
    m.t = r.u === "PROPN" ? "name" : (r.u === "NOUN" ? "noun:" : "like:") + by;
  }
  m.role = m.kind === "unwritten" ? (f.Voice === "Pass" ? "nsubjp" : "nsubj") : r.full.startsWith("nsubj:pass") ? "nsubjp" : r.rel === "conj" && r.up ? "conj-" + r.up.rel : r.rel;
  m.sort = m.t.split(":")[0]; m.noun = ["noun", "name", "like"].includes(m.sort); m.cl = m.kind === "unwritten" ? r : r.clause; m.doing = m.kind === "unwritten" ? r : r.up ?? r;
  if (m.noun) { const inn = r.kids.filter((k) => ["flat", "compound", "nmod", "amod", "appos", "nummod"].includes(k.rel)); m.words = new Set([r.lemma, ...inn.map((k) => k.lemma)]); m.lows = [r.low, ...inn.filter((k) => k.u === "PROPN" || k.rel === "flat").map((k) => k.low)]; m.mods = inn.filter((k) => k.rel !== "flat" && k.rel !== "compound").map((k) => k.lemma); }
}
const agree = (x, y) => (x == null || y == null ? "-" : x.split(",").some((v) => y.split(",").includes(v)) ? "=" : "x");
const alike = (a, b) => { if (a === b) return "same"; const n = Math.min(a.length, b.length); let i = 0; while (i < n && a[i] === b[i]) i++; return i === n && n >= 2 ? "starts" : i >= 4 || (i >= 2 && i >= 0.6 * n) ? "near" : "no"; };

/** every word that could point back, with its form as this file weighs it ({ r, kind, t, sort, role, num, gen, per, noun }), nothing weighed: for whoever counts or states what such a word is owed (given-owed.mjs) */
export const pointingWords = (sentences) => wordsOf(sentences.map(treeOf));

/** what the word alone says for "nobody yet" */
function aloneMarks(w, l) { return [`o ${w.t}`, `o ${w.t} ${w.role}`, `o ${w.t} ${w.num} ${w.gen}`, `o ${l} ${w.t}`, `o ${w.t} opens ${w.r.k === 0}`, `o ${l} ${w.t} ${w.noun ? "" : w.r.lemma}`, `o ${w.t} mods ${w.mods ? Math.min(2, w.mods.length) : 0}`, `o ${w.t} s ${step(w.r.s, [0, 1, 3, 8, 20])}`]; }
/** the form of the one word against the other: f. How far back: r */
function formMarks(w, c, l) {
  const t = w.t, m = [], d = w.r.s - c.r.s, n = agree(w.num, c.num), g = agree(w.gen, c.gen);
  m.push(`f ${t}|${c.t}`, `f ${w.sort}|${c.sort}|${c.role}`, `f ${t}|n${n}`, `f ${t}|g${g}`, `f ${t}|p${agree(w.per, c.per ?? (c.noun ? "3" : undefined))}`, `f ${t}|n${n}g${g}|${c.sort}`, `r ${t}|b${step(d, [0, 1, 2, 3, 6, 12])}`, `r ${l} ${w.sort}|${c.sort}|b${step(d, [0, 1, 2, 4])}`);
  if (w.noun && c.noun) {
    const h = w.r.lemma === c.r.lemma ? "same" : alike(w.r.low, c.r.low); m.push(`f ${t}|${c.t}|h ${h}`, `f ${w.sort}|${c.sort}|h ${h} ${c.words.has(w.r.lemma)} ${w.words.has(c.r.lemma)}`, `f ${w.sort}${c.sort}|lap ${w.lows.some((x) => c.lows.includes(x))}`);
    if (h === "same") { m.push(`f ${t}|same|new-mods ${Math.min(2, w.mods.filter((x) => !c.mods.includes(x)).length)} dropped ${Math.min(2, c.mods.filter((x) => !w.mods.includes(x)).length)}`, `f ${l} ${t}|same`, `r ${t}|same|b${step(d, [0, 1, 3, 6, 12])}`); if (w.r.form === c.r.form) m.push(`f ${w.sort}|form`); }
  }
  if (!w.noun && !c.noun && w.kind === "written" && c.kind === "written") m.push(`f ${t}|${c.t}|w ${w.r.lemma === c.r.lemma}`);
  if (!w.noun && w.kind === "written") m.push(`f ${l}:${w.r.lemma}|${c.sort}|n${n}`);
  if (d === 0) {
    const L = w.r.line, C = c.r.line, top = L.find((x) => C.includes(x));
    if (top) { const up = L.slice(0, L.indexOf(top)).map((x) => x.rel), dn = C.slice(0, C.indexOf(top)).map((x) => x.rel); m.push(`f ${t}|u${Math.min(up.length, 4)}d${Math.min(dn.length, 4)}`);
      if (up.length + dn.length <= 4) m.push(`f ${w.sort}|${up.join("^")}/${dn.reverse().join("v")}`, `f ${w.sort}|${c.sort}|${up.length <= 3 ? up.join("^") : "far"}/${dn.length}`);
      if (top === c.r && c.kind === "written") m.push(`f ${t}|inside ${up.at(-1)}`); if (top === w.r && w.kind === "written") m.push(`f ${t}|holds ${dn[0]}`); }
    if (w.doing === c.doing) m.push(`f ${t}|one doing ${w.role} ${c.role}`);
  }
  return m;
}
/** where the earlier one stands, whatever form is used now: its part, its clause against this one, how many stand between */
function tieOf(w, c) { const a = w.cl, b = c.cl; if (w.r.s !== c.r.s) { const d = w.r.s - c.r.s; return `${d === 1 ? "last" : d <= 3 ? "near" : "far"}-${b.up ? "sub" : "main"}-${a.up ? "sub" : "main"}`; } return a === b ? "same" : a.line.includes(b) ? "above:" + a.rel : b.line.includes(a) ? "below:" + b.rel : "beside:" + a.rel; }
function placeMarks(w, c, between) { const tie = tieOf(w, c), t0 = tie.split(":")[0], rank = step(between, [0, 1, 2, 3, 5, 9, 17, 30]); return [`n ${c.role}|${tie}`, `n rank ${rank}`, `n ${c.role}|r${rank}`, `n ${w.role}|${c.role}|${t0}`, `n ${w.role === c.role}|${tie}`, `n ${c.kind}|${tie}`, `n opens ${c.r.clause.kids[0] === c.r}|${t0}`]; }
/** who is speaking (talk.js): in one talk or across its edge, the one who says it, the one called to */
function voiceMarks(w, c, T, any) {
  if (!any) return []; const v = T[w.r.s][w.r.k], u = T[c.r.s][c.r.k], rel = v === u ? (v ? "in one talk" : "telling") : v && u ? "other talk" : v ? "talk>telling" : "telling>talk", m = [`v ${w.t}|${c.t}|${rel}`, `v ${w.t}|${w.per}|${c.per}|${rel}`];
  if (v && !u && w.r.s - c.r.s <= 1 && c.role.startsWith("nsubj") && (T[c.r.s].includes(v) || T[c.r.s - 1]?.at(-1) === v) && T[c.doing.s][c.doing.k] === 0) m.push(`v sayer|${w.t}|${w.per}|${c.sort}`);
  if (v && u === v && c.role === "vocative") m.push(`v called|${w.t}|${w.per}`); return m;
}
function offeredTo(M, i) { const w = M[i], C = []; let n = 0; for (let j = i - 1; j >= 0; j--) { const c = M[j]; if (c.r === w.r) continue; n++; const near = n <= REACH; if (near || (w.noun && c.noun && (c.words.has(w.r.lemma) || w.words.has(c.r.lemma)))) C.push({ c, between: n - 1 }); if (!near && C.length >= MOST) break; } return C; }

/** marksOf(sentences, { language }) -> one for each word, in order: { w, alone: [mark], offered: [{ c, marks: [mark] }] }. What the learner counts and what the weigher weighs are the same. */
export function* marksOf(sentences, { language = null, from = 0 } = {}) {   // from: only the words that stand in this sentence or later are weighed (each over every earlier one)
  const S = sentences.map(treeOf), M = wordsOf(S), T = talkOf(sentences), any = T.some((r) => r.some(Boolean)), l = language ?? "-";
  for (const w of M) if (w.r.s >= from) yield { w, alone: aloneMarks(w, l), offered: offeredTo(M, w.i).map(({ c, between }) => ({ c, marks: [...formMarks(w, c, l), ...placeMarks(w, c, between), ...voiceMarks(w, c, T, any)] })) };
}
/** pointsBack(sentences, { language, table }) -> [{ s, k, kind, nothing, possible: [{ s, k, kind, belief }] }], every word that could point, in reading order; likeliest first. sentences: arrays of rows { id, form, lemma, upos, feats, head, deprel }.
 *  `nothing` is moved by the table's `dare`: how much more a wrong tie costs than one left open was settled where it was learned. */
export function pointsBack(sentences, { language = null, table = pointsTable(), from = 0 } = {}) {
  if (!table) return []; const out = [], z = (L) => { let a = 0; for (const m of L) a += table.of.get(m) ?? 0; return a; };
  for (const { w, alone, offered } of marksOf(sentences, { language: table.languages?.includes(language) ? language : null, from })) {   // a language the table never met is weighed by what all share
    const none = z(alone) + (table.dare ?? 0), Z = offered.map((o) => z(o.marks)), top = Math.max(none, ...Z), e = Z.map((v) => Math.exp(v - top)), e0 = Math.exp(none - top), all = e.reduce((a, v) => a + v, e0), kept = e.map((v, j) => [v, j]).filter(([v]) => v / all >= FAINT), sum = kept.reduce((a, [v]) => a + v, e0);
    out.push({ s: w.r.s, k: w.r.k, kind: w.kind, nothing: e0 / sum, possible: kept.map(([v, j]) => ({ s: offered[j].c.r.s, k: offered[j].c.r.k, kind: offered[j].c.kind, belief: v / sum })).sort((a, b) => b.belief - a.belief) });
  }
  return out;
}
