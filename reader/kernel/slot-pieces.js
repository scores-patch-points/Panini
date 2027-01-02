// slot-pieces — A SLOT FILLED PIECE BY PIECE. The meaning record says which slots a sentence has and what each owes: a word, its class, its features. This writes the word a slot owes
// from the dictionary form up, one piece for each step, and stops when nothing is owed any more.
//
//   learnSteps(forms)                        -> the steps a language's own table of forms attests, with how often each was borne out
//   fillSlot(steps, upos, lemma, feats, own) -> { form, sure, pieces: [{ owes, off, on, at }] } | null
//
// A STEP goes from one written form of a word to another of the same word that says one thing more, or one thing else (from the plural to the plural in the dative), and is an exchange of
// letters at one end: what is taken off and what is put on. So a combination of features no word was ever met in is still reached, a piece at a time, through those that were.
// WHICH PIECE is chosen by what is already written: its last letters (its first, where a language changes the start), and, for pieces that turn on a vowel further back (Turkish -lar and -ler),
// its last vowels. Which letters are vowels is worked out from the table (Sukhotin's count: vowels stand beside the others), never typed in. Of all the surroundings that fit, the one
// that bears out its exchange most surely is used (the lower bound of its share, as Albright and Hayes weigh rules), so a surrounding met twice does not outrank one met two hundred times.
// Several ways of reaching the same form add up. Nothing here names a language, and nothing is drawn by chance: the same slot is always filled the same way.
const CTX = 5, WAYS = 10, BEAM = 3, ROUNDS = 3; // caps on size: letters of surrounding, steps tried into one set of features, forms kept for each, pieces beyond the first
const Z2 = 1.0; // one standard error below: the usual adjustment of that method
const lcp = (a, b) => { let i = 0; const n = Math.min(a.length, b.length); while (i < n && a[i] === b[i]) i++; return i; };
const rev = (w) => [...w].reverse().join("");
const named = (f) => String(f ?? "").split("|").filter((x) => x && x !== "_").map((kv) => kv.split("="));
const WAYS_TRIED = Object.freeze({ one: { steps: 0 }, longest: { steps: 0, long: true }, path: { best: true }, paths: {} }); // one piece for everything owed; the same by the longest surrounding; piece by piece by the surest path; by all paths together
const sureOf = (hit, all) => { const p = (hit + 0.5) / (all + 1); return Math.max(0, p - Z2 * Math.sqrt((p * (1 - p)) / (all + 1))); };

/** the vowels of a table's letters (Sukhotin 1962) */
export function vowelsOf(words) {
  const beside = new Map(), sum = new Map(), get = (a) => beside.get(a) ?? beside.set(a, new Map()).get(a);
  for (const w of words) { const L = [...w]; for (let i = 1; i < L.length; i++) { const [a, b] = [L[i - 1], L[i]]; if (a === b) continue; for (const [x, y] of [[a, b], [b, a]]) get(x).set(y, (get(x).get(y) ?? 0) + 1); } }
  for (const [a, m] of beside) sum.set(a, [...m.values()].reduce((x, y) => x + y, 0));
  const V = new Set(); for (;;) { let best = null, n = 0; for (const [a, s] of sum) if (!V.has(a) && (s > n || (s === n && best !== null && a < best))) { best = a; n = s; } if (best === null) return V; V.add(best); for (const [b, c] of beside.get(best)) if (!V.has(b)) sum.set(b, sum.get(b) - 2 * c); }
}
/** what two sets of features differ in: null unless it is one name */
function oneApart(A, B) { let d = null; for (const k of new Set([...A.keys(), ...B.keys()])) if (A.get(k) !== B.get(k)) { if (d) return null; d = `${k}:${A.get(k) ?? ""}>${B.get(k) ?? ""}`; } return d; }

function surroundings(w, V) {
  const out = [], n = Math.min(CTX, w.length); for (let i = 0; i <= n; i++) out.push(w.slice(w.length - i) + (i === w.length ? "#" : ""));
  const L = [...w], vs = L.filter((x) => V.has(x)), last = L.at(-1), kind = V.has(last) ? "v" : "c"; if (vs.length) { out.push(`~${vs.at(-1)}${kind}`, `~${vs.at(-1)}${last}`); if (vs.length > 1) out.push(`~${vs.at(-2)}${vs.at(-1)}${kind}`); out.push(`~n${Math.min(vs.length, 3)}${last}`); } return out;
}
/** the exchange that makes b of a: at the end, or at the start where they share more of the end */
function exchange(a, b) { const e = lcp(a, b), ra = rev(a), rb = rev(b), s = lcp(ra, rb); return s > e ? { at: "^", off: ra.slice(s), on: rb.slice(s) } : { at: "$", off: a.slice(e), on: b.slice(e) }; }

export function learnSteps(forms, { light = false } = {}) { // light: only the words, for looking up what bears a piece out
  const words = new Map(), sets = new Map(), all = [];
  for (const [key, f0] of forms instanceof Map ? forms : Object.entries(forms ?? {})) { const i = key.indexOf("|"), j = key.indexOf("|", i + 1); if (i < 0 || j < 0) continue; const upos = key.slice(0, i), lemma = key.slice(i + 1, j).toLowerCase(), feats = key.slice(j + 1), f = String(f0).toLowerCase(); if (!lemma || !f) continue;
    const k = `${upos}|${lemma}`; if (!words.has(k)) words.set(k, new Map()); const w = words.get(k); if (!w.has(feats)) { w.set(feats, f); all.push(f); } const c = sets.get(upos) ?? sets.set(upos, new Map()).get(upos); c.set(feats, (c.get(feats) ?? 0) + 1); }
  const V = light ? new Set() : vowelsOf(all.sort()), feat = new Map(), featsOf = (f) => feat.get(f) ?? feat.set(f, new Map(named(f))).get(f);
  const table = new Map(), into = new Map(); // step -> surrounding -> { all, by: exchange -> count }
  const note = (step, a, b) => { const x = exchange(a, b), from = x.at === "^" ? rev(a) : a, rule = `${x.at}\u0000${x.off}\u0000${x.on}`; let t = table.get(step); if (!t) table.set(step, t = new Map());
    for (const [end, w] of [["$", a], ["^", rev(a)]]) for (const c of surroundings(w, V)) { const k = end + c; let e = t.get(k); if (!e) t.set(k, e = { all: 0, by: new Map() }); e.all++; if (x.at === end || (!x.off && !x.on)) e.by.set(rule, (e.by.get(rule) ?? 0) + 1); } void from; };
  const apart = new Map(), diff = (A, B) => { const k = `${A}\u0001${B}`; let d = apart.get(k); if (d === undefined) apart.set(k, d = oneApart(featsOf(A), featsOf(B))); return d; };
  if (!light) for (const [k, w] of [...words].sort((a, b) => (a[0] < b[0] ? -1 : 1))) { const i = k.indexOf("|"), upos = k.slice(0, i), lemma = k.slice(i + 1), F = [...w].sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(0, 60);
    for (const [B, f] of F) { note(`${upos}|=>${B}`, lemma, f);
      for (const [A, g] of F) { if (A === B) continue; const d = diff(A, B); if (!d) continue; note(`${upos}|${A}=>${B}`, g, f); note(`${upos}|${d}`, g, f); const m = into.get(`${upos}|${B}`) ?? into.set(`${upos}|${B}`, new Map()).get(`${upos}|${B}`); m.set(A, (m.get(A) ?? 0) + 1); } } }
  return { table, into, sets, V, featsOf, words };
}
/** the exchanges a step allows on a word as written so far, each as sure as its surest surrounding */
function allowed(S, step, w, V, way = {}) {
  const t = S.table.get(step), got = new Map(); if (!t) return [];
  for (const [end, x] of [["$", w], ["^", rev(w)]]) for (const c of surroundings(x, V)) { const e = t.get(end + c); if (!e) continue; for (const [rule, n] of e.by) { const [at, off] = rule.split("\u0000"); if (at !== end && !(off === "" && rule.endsWith("\u0000"))) continue; if (!x.endsWith(off)) continue; const s = way.long && !c.startsWith("~") ? (n > 1 ? 1 : 0.3) * (1 + c.length) / 8 * (0.5 + n / e.all / 2) : way.long ? 0 : sureOf(n, e.all); if (s > (got.get(rule) ?? 0)) got.set(rule, s); } }
  return [...got].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, BEAM).map(([rule, sure]) => { const [at, off, on] = rule.split("\u0000"), x = at === "^" ? rev(w) : w, y = x.slice(0, x.length - off.length) + on; return { form: at === "^" ? rev(y) : y, sure, at, off: at === "^" ? rev(off) : off, on: at === "^" ? rev(on) : on }; });
}
export function fillSlot(S, upos, lemma, feats, own = null, way = {}) {
  const low = String(lemma ?? "").toLowerCase(), want = S.featsOf(feats), sets = S.sets.get(upos); if (!sets || !low) return null; const known = own ?? S.words.get(`${upos}|${low}`) ?? new Map(), memo = new Map();
  const nearOf = (B) => { const m = S.into.get(`${upos}|${B}`); if (m) return [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, WAYS).map(([A]) => [A, `${upos}|${A}=>${B}`]); const b = S.featsOf(B), out = []; for (const [A, n] of sets) { const d = oneApart(S.featsOf(A), b); if (d && S.table.has(`${upos}|${d}`)) out.push([A, `${upos}|${d}`, n]); } return out.sort((a, b) => b[2] - a[2] || (a[0] < b[0] ? -1 : 1)).slice(0, WAYS); };
  const reach = (B, left, seen) => { const mk = `${B}\u0001${left}`; if (memo.has(mk)) return memo.get(mk); const got = new Map(), put = (form, sure, pieces) => { const e = got.get(form); if (!e) got.set(form, { form, sum: sure, sure, pieces }); else { e.sum += sure; if (sure > e.sure) { e.sure = sure; e.pieces = pieces; } } };
    if (known.has(B) && B !== feats) { const r = [{ form: known.get(B), sum: 1, sure: 1, pieces: [{ owes: B, off: "", on: known.get(B), at: "met" }] }]; memo.set(mk, r); return r; }
    for (const x of allowed(S, `${upos}|=>${B}`, low, S.V, way)) put(x.form, x.sure, [{ owes: "", off: "", on: low, at: "stem" }, { owes: B, off: x.off, on: x.on, at: x.at }]);
    if (left > 0) for (const [A, step] of nearOf(B)) { if (seen.has(A)) continue; for (const from of reach(A, left - 1, new Set([...seen, B])).slice(0, BEAM)) for (const x of allowed(S, step, from.form, S.V, way)) put(x.form, from.sure * x.sure, [...from.pieces, { owes: step.slice(upos.length + 1), off: x.off, on: x.on, at: x.at }]); }
    const r = [...got.values()].sort((a, b) => (way.best ? 0 : b.sum - a.sum) || b.sure - a.sure || (a.form < b.form ? -1 : 1)); memo.set(mk, r); return r; };
  const best = reach(feats, way.steps ?? (sets.has(feats) ? 1 : ROUNDS - 1), new Set())[0]; void want; return best ? { form: best.form, sure: best.sure, pieces: best.pieces } : null;
}

// THE WAYS ARE WEIGHED, NOT CHOSEN BY HAND. No one way is best in every language (2027-01-02: pieces helped Turkish, Hungarian and Welsh and hurt Finnish, Hindi and Spanish). So one word in ten of the
// language's own table is kept back, whole, the rest learned, the kept words written each way, and each way's word counts for as much as it was then borne out, for that class and that degree of sureness.
const band = (x) => (x == null ? "-" : Math.min(4, Math.floor(x * 5)));
const hash = (w) => { let h = 2166136261; for (let i = 0; i < w.length; i++) h = Math.imul(h ^ w.charCodeAt(i), 16777619) >>> 0; h ^= h >>> 15; return Math.imul(h, 2246822507) >>> 0; };
const KEPT = 10, TRIED = 1500; // one word in ten kept back; at most this many of its forms written to weigh by
/** learnFiller(forms, { also }) -> what fill() needs. `also`: { name: { learn(forms), form(learned, upos, lemma, feats) } }, other ways of making a form, weighed beside these */
export function learnFiller(forms, { also = {} } = {}) {
  const all = [...(forms instanceof Map ? forms : Object.entries(forms ?? {}))].filter(([, f]) => typeof f === "string").sort((a, b) => (a[0] < b[0] ? -1 : 1)), word = (k) => k.slice(0, k.indexOf("|", k.indexOf("|") + 1)).toLowerCase(), kept = (k) => hash(word(k)) % KEPT === 0;
  const learned = (list) => { const o = Object.fromEntries(list); return { S: learnSteps(o), other: Object.fromEntries(Object.entries(also).map(([n, w]) => [n, w.learn(o)])) }; };
  const part = learned(all.filter(([k]) => !kept(k))), count = new Map();
  const parts = ([k, f]) => { const i = k.indexOf("|"), j = k.indexOf("|", i + 1); return [k.slice(0, i), k.slice(i + 1, j), k.slice(j + 1), f.toLowerCase()]; };
  const tried = all.filter(([k]) => kept(k)).map(parts).filter(([, l, , f]) => l.toLowerCase() !== f).sort((a, b) => hash(a.join("|")) - hash(b.join("|"))).slice(0, TRIED);
  // IS IT WORTH IT HERE: the kept words are halved, each half written by what the other half bore out, and set against the first of the `also` ways (what the writer did before). Only where more of them
  // come right than chance would move (one standard error of the words that changed) does this answer; elsewhere that other way does, and nothing is lost by having tried
  const base = Object.keys(also)[0] ?? null, put = tried.map(([u, l, B, f]) => ({ u, f, V: said(part, also, u, l, B, new Map()) })), half = [new Map(), new Map()], note = (m, { u, f, V }) => { for (const c of sides(V)) for (const k of c.keys(u)) { const e = m.get(k) ?? m.set(k, [0, 0]).get(k); e[0] += c.form === f ? 1 : 0; e[1]++; } };
  put.forEach((x, i) => { note(count, x); note(half[i % 2], x); }); let gained = 0, lost = 0;
  if (base) put.forEach((x, i) => { const a = choose(x.V, half[1 - (i % 2)], x.u)?.form === x.f, b = x.V.find(([n]) => n === base)?.[1].form === x.f; if (a && !b) gained++; if (b && !a) lost++; });
  const only = base && gained - lost <= Math.sqrt(gained + lost) ? base : null;
  return { ...learned(all), also, count, only, gained, lost, tried: tried.length };
}
function said({ S, other }, also, upos, lemma, feats, own) {
  const out = []; for (const [n, way] of Object.entries(WAYS_TRIED)) { const r = fillSlot(S, upos, lemma, feats, own, way); if (r) out.push([n, r]); }
  for (const [n, w] of Object.entries(also)) { const form = w.form(other[n], upos, lemma, feats); if (form != null) out.push([n, { form: String(form).toLowerCase(), sure: null, pieces: null }]); } return out;
}
/** the forms put forward, each with who stands behind it. The ways are kin and go wrong together, so their words are not added up: what is counted is the whole PATTERN, who agrees on this form and how the
 *  rest divide. Each finer count leans on the coarser one before it: who is behind it, then how the others stand, then how sure the surest of them was, then the class of word */
function sides(V) {
  const by = new Map(); for (const [n, v] of V) { const e = by.get(v.form) ?? by.set(v.form, { form: v.form, who: [], sure: 0, pieces: null }).get(v.form); e.who.push(n); if (v.pieces && (v.sure ?? 0) >= e.sure) { e.sure = v.sure; e.pieces = v.pieces; } }
  const all = [...by.values()], way = (e) => e.who.join("+"); return all.map((e) => { const a = way(e), b = `${a}/${all.filter((x) => x !== e).map(way).sort().join("/")}`, c = `${b}|${band(e.sure)}`; return { ...e, keys: (u) => [a, b, c, `${b}|${u}`] }; });
}
function choose(V, count, upos) { return sides(V).map((e) => { let p = 0.5; for (const k of e.keys(upos)) { const [hit, all] = count.get(k) ?? [0, 0]; p = (hit + 4 * p) / (all + 4); } return { form: e.form, sure: p, pieces: e.pieces, by: e.who }; }).sort((a, b) => b.sure - a.sure || (a.form < b.form ? -1 : 1))[0] ?? null; }
/** fill(F, upos, lemma, feats, own) -> { form, sure, pieces, by } | null */
export function fill(F, upos, lemma, feats, own = null) {
  if (F.only) { const form = F.also[F.only].form(F.other[F.only], upos, lemma, feats); return form == null ? null : { form: String(form).toLowerCase(), sure: null, pieces: null, by: [F.only] }; }
  return choose(said(F, F.also, upos, lemma, feats, own), F.count, upos);
}

/** borneOutBy(F, upos, r, most) -> for each piece of a filled slot, the words of the language's own table that make that same exchange: [{ owes, on, off, words: [{ key, from, to }], count }]. What a piece rests on can so be
 *  looked up word by word (form-sources.js gives the sentence each stands in). Nothing is stored for this: it is found again from the table, by the same exchange the piece was learned as. Words that share
 *  more of their ending with the one written come first. */
export function borneOutBy(F, upos, r, most = 3) {
  let w = ""; return (r?.pieces ?? []).map((p) => { if (p.at === "stem" || p.at === "met") { w = p.on; return { owes: p.owes, on: p.on, off: "", words: [], count: 0, [p.at]: true }; }
    const S = F.S, x = p.owes.includes("=>") ? p.owes.slice(p.owes.indexOf("=>") + 2) : p.owes, from = p.owes.includes("=>") ? p.owes.slice(0, p.owes.indexOf("=>")) : null, got = [], start = p.at === "^", now = w, end = (q) => lcp(start ? now : rev(now), start ? q : rev(q));
    const put = (lemma, A, g, B, f) => { const e = exchange(g, f); if (e.at === p.at || (!e.off && !e.on && !p.off && !p.on)) if ((start ? rev(e.off) : e.off) === p.off && (start ? rev(e.on) : e.on) === p.on) got.push({ key: `${upos}|${lemma}|${B}`, from: g, to: f, near: end(g) }); };
    const whole = S.sets.get(upos)?.has(x), direct = whole && from === null; for (const [k, m] of S.words) { if (k.slice(0, k.indexOf("|")) !== upos) continue; const lemma = k.slice(k.indexOf("|") + 1);
      if (direct) { if (m.has(x)) put(lemma, null, lemma, x, m.get(x)); } else if (from !== null) { if (m.has(from) && m.has(x)) put(lemma, from, m.get(from), x, m.get(x)); } else for (const [A, g] of m) for (const [B, f] of m) if (A !== B && oneApart(S.featsOf(A), S.featsOf(B)) === p.owes) put(lemma, A, g, B, f); }
    w = start ? p.on + w.slice(p.off.length) : w.slice(0, w.length - p.off.length) + p.on; got.sort((a, b) => b.near - a.near || (a.key < b.key ? -1 : 1)); return { owes: p.owes, on: p.on, off: p.off, count: got.length, words: got.slice(0, most).map(({ key, from: g, to }) => ({ key, from: g, to })) }; });
}

/** What weighing found, small enough to lie beside a grammar: packWays(F) -> plain data; openWays(forms, data, { also }) -> what fill() needs, learned steps and all, without the weighing (the slow part). The steps are
 *  made on first use, and a language whose kept words did not bear pieces out needs none. `of` is the table's own mark: weights made on another table are refused, never used in silence. */
export const markOf = (forms) => { let a = 2166136261, n = 0; for (const [k, v] of [...(forms instanceof Map ? forms : Object.entries(forms ?? {}))].sort((x, y) => (x[0] < y[0] ? -1 : 1))) { for (const c of `${k}=${v};`) a = Math.imul(a ^ c.codePointAt(0), 16777619) >>> 0; n++; } return `${n}:${a.toString(16)}`; };
export const packWays = (F, forms) => ({ schema: "slot-ways/1", of: markOf(forms), only: F.only, gained: F.gained, lost: F.lost, tried: F.tried, ...(F.only ? {} : { count: Object.fromEntries([...F.count].sort((a, b) => (a[0] < b[0] ? -1 : 1))) }) });
export function openWays(forms, data, { also = {} } = {}) {
  if (data?.schema !== "slot-ways/1") return { gap: "no_slot_ways" }; if (data.of !== markOf(forms)) return { gap: "slot_ways_of_another_table", of: data.of };
  const o = forms instanceof Map ? Object.fromEntries(forms) : forms; let S = null, other = null;
  return { only: data.only, also, count: new Map(Object.entries(data.count ?? {})), get S() { return (S ??= learnSteps(o, { light: !!data.only })); }, get other() { return (other ??= Object.fromEntries(Object.entries(also).map(([n, w]) => [n, w.learn(o)]))); } };
}
/** the one exchange between a dictionary form and a written one, as a filled slot: for a word made by another way, so that what bears it out can be looked up like any other */
export const asOnePiece = (lemma, form, feats) => { const a = String(lemma).toLowerCase(), b = String(form).toLowerCase(), x = exchange(a, b), st = x.at === "^"; return { form: b, pieces: [{ owes: "", off: "", on: a, at: "stem" }, { owes: feats, at: x.at, off: st ? rev(x.off) : x.off, on: st ? rev(x.on) : x.on }] }; };
