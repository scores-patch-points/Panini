// Handle: Chomsky, reversed — a deep structure is universal; a language
// projects it back into speech. This is that projection, as a pure function,
// with no model anywhere in it.
//
// kernel/eot-realize.js — FROM THE MEANING LAYER BACK TO ENGLISH, WITHOUT A
// MODEL. The mirror of the round trip's forward leg (kernel/eot-rich.js).
//
// The EOT meaning layer holds content nodes, cube-addressed arcs, and
// absorbed function words as markers — deliberately NO word order and NO
// surface form. To write English from it, the LANGUAGE-SPECIFIC GRAMMAR does
// the projection, in three pure moves:
//
//   1. ORDER   linearize() (kernel/eot-rich.js, L3) places every syntactic
//              word from the measured parameters: which side of its head
//              each relation falls on, and how far.
//   2. FORM    each lemma is realized to a surface form by its word class
//              and features: the morphological half of the grammar. The
//              IRREGULAR tail is a measured table learned from held-apart
//              sentences; the regular tail is the inverse of the reader's
//              own stemsOf rules; the closed set of suppletive verbs
//              (be/have/do) has its own table.
//   3. WORDS   absorbed markers are re-realized as English function words.
//
// The result is English text — a projection, measured honestly, never a claim
// that the original is recoverable. Every function is pure; nothing here
// parses text and nothing calls a model.
import { annotationFromMeaning, linearize } from "./eot-rich.js";
import { fill } from "./slot-pieces.js";

/** Normalize a UD feature string to the sorted "Name=Value|..." the meaning
 *  layer's feats also serialize to, so learn and realize key identically. */
export function normFeats(feats) {
  if (!feats || feats === "_") return "";
  return feats.split("|").map((kv) => { const i = kv.indexOf("="); return i < 0 ? [kv, ""] : [kv.slice(0, i), kv.slice(i + 1)]; })
    .sort((a, b) => a[0].toLowerCase().localeCompare(b[0].toLowerCase()) || a[0].localeCompare(b[0]))
    .map(([k, v]) => `${k}=${v}`).join("|");
}

/** learnForms(sents) -> Map "upos|lemma|feats" -> surface form — the measured
 *  morphological half of the grammar: for each (class, lemma, feature set) the
 *  single most attested surface form in the material. */
export function learnForms(sents) {
  // A sentence's FIRST word is written with a capital in many scripts whatever the word is, so it says nothing about how the word is written: it is counted apart and used only
  // for a (class, lemma, feature set) never attested anywhere else.
  const count = new Map(), first = new Map();
  for (const s of sents) {
    let seenWord = false;
    for (const t of s.tokens) {
      const rel = String(t.deprel).split(":")[0];
      if (rel === "punct") continue;
      const key = `${t.upos}|${t.lemma}|${normFeats(t.feats)}`, into = seenWord ? count : first; seenWord = true;
      let e = into.get(key);
      if (!e) { e = new Map(); into.set(key, e); }
      e.set(t.form, (e.get(t.form) ?? 0) + 1);
    }
  }
  for (const [key, byForm] of first) if (!count.has(key)) count.set(key, byForm);
  const forms = new Map();
  for (const [key, byForm] of count) {
    let best = null, bestN = 0;
    for (const [form, n] of byForm) if (n > bestN) { best = form; bestN = n; }
    if (best) forms.set(key, best);
  }
  return forms;
}

/** learnContext(sents, forms) -> { next, joins }: what a form table keyed by class, lemma and features cannot hold, measured from the same sentences.
 *    next   a word whose written form depends on WHAT FOLLOWS IT: "key>lemma of the next word" and "key>^first letter of the next written word" -> the form, kept only where it
 *           is a pattern (more than one attestation), is the usual form there, and differs from the table's form (Japanese 売る before た is 売っ; English a before a vowel is an).
 *    joins  two neighbouring words the language writes as one: "a el" -> "al", from the treebank's own multiword lines, kept where joined is the usual way that pair is written. */
export function learnContext(sents, forms) {
  const seen = new Map(), bump = (k, form) => { let e = seen.get(k); if (!e) { e = new Map(); seen.set(k, e); } e.set(form, (e.get(form) ?? 0) + 1); }, joined = new Map(), apart = new Map();
  for (const s of sents) {
    const toks = s.tokens, inMulti = new Set();
    for (const m of s.multi ?? []) { const [a, b] = String(m.range).split("-").map(Number); if (b !== a + 1) continue; const x = toks.find((t) => t.id === a), y = toks.find((t) => t.id === b); if (!x || !y) continue; inMulti.add(a);
      const k = `${String(x.form).toLowerCase()} ${String(y.form).toLowerCase()}`; let e = joined.get(k); if (!e) { e = new Map(); joined.set(k, e); } const f = String(m.form).toLowerCase(); e.set(f, (e.get(f) ?? 0) + 1); }
    for (let i = 1; i < toks.length; i++) { const t = toks[i], nx = toks[i + 1]; if (t.upos === "PUNCT") continue; // the first word's capital is not a fact about the word
      if (nx && !inMulti.has(t.id)) { const k = `${String(t.form).toLowerCase()} ${String(nx.form).toLowerCase()}`; apart.set(k, (apart.get(k) ?? 0) + 1); }
      const key = `${t.upos}|${t.lemma}|${normFeats(t.feats)}`, end = !nx; bump(key, t.form); bump(`${key}>${end ? END : nx.lemma}`, t.form); if (!end && nx.upos !== "PUNCT") bump(`${key}>^${String(nx.form).toLowerCase()[0]}`, t.form); }
  }
  const next = {}, joins = {}, usual = new Map(), matters = new Set();
  // A form before a following word is kept as that word's doing only where chance does not explain it: the null is how often this (class, lemma, features) is written that way
  // anywhere, and the line is set by the material (over all the contexts tested, fewer than one entry expected by chance), as for word order.
  const tail = (n, k, q) => { let p = 0, c = 1; for (let i = 0; i <= n; i++) { if (i >= k) p += c * q ** i * (1 - q) ** (n - i); c = c * (n - i) / (i + 1); } return p; };
  const tested = [...seen.keys()].filter((k) => k.includes(">")).length || 1;
  for (const [k, byForm] of seen) { const cut = k.lastIndexOf(">"); if (cut < 0) continue; let best = null, n = 0, all = 0; for (const [f, c] of byForm) { all += c; if (c > n) { best = f; n = c; } } usual.set(k, [best, n, all]);
    const key = k.slice(0, cut), base = forms.get(key), over = seen.get(key); if (best === base || n * 2 <= all || !over) continue;
    let tot = 0; for (const c of over.values()) tot += c; const q = Math.min(1 - 1e-9, (over.get(best) ?? 0) / tot);
    if (all < 400 ? tail(all, n, q) * tested < 1 : n / all > q) { next[k] = best; if (k[cut + 1] !== "^") matters.add(k.slice(cut + 1)); } }
  // THE PATTERN BEHIND THEM: for every following word shown above to change a form, every form attested before it is kept (nextForms), so a lemma never met before that word is
  // written by the measured exchange of endings there (learnMorph over this table), not left in the form it has somewhere else.
  const nextForms = {}; for (const [k, [best]] of usual) { const cut = k.lastIndexOf(">"); if (k[cut + 1] !== "^" && matters.has(k.slice(cut + 1))) nextForms[k] = best; }
  for (const [k, byForm] of joined) { let best = null, n = 0, all = 0; for (const [f, c] of byForm) { all += c; if (c > n) { best = f; n = c; } } if (n > 1 && all > (apart.get(k) ?? 0)) joins[k] = best; }
  // WRITTEN ON TO THE WORD THAT FOLLOWS ("n'" in "n'est"): a form that mostly stands so, beyond chance, from the sentences' own spacing (SpaceAfter). Punctuation and words written as one (above) do not tell
  const on = new Map(); for (const s of sents) { const inOne = new Set((s.multi ?? []).flatMap((m) => { const [a, b] = String(m.range).split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); }));
    for (let i = 0; i + 1 < s.tokens.length; i++) { const t = s.tokens[i]; if ([t, s.tokens[i + 1]].some((x) => x.upos === "PUNCT" || x.upos === "SYM" || x.upos === "NUM") || inOne.has(t.id)) continue; const w = String(t.form).toLowerCase(), e = on.get(w) ?? [0, 0]; e[1]++; if (String(t.misc ?? "").split("|").includes("SpaceAfter=No")) e[0]++; on.set(w, e); } }
  const onto = [...on].filter(([, [k, n]]) => k * 2 > n && (n >= 400 || tail(n, k, 0.5) * on.size < 1)).map(([w]) => w).sort();
  return { next, nextForms, joins, ...(onto.length && onto.length * 2 < on.size ? { onto } : {}), ...formsBefore(sents, forms, tail) }; // where most forms stand so, the language puts no space between words at all (spaced: false says that)
}
/** One more thing a form may turn on, measured like `next` and kept beside it (a grammar built before it simply lacks the name):
 *    before  WHAT STANDS BEFORE IT: "key<^last letter of the word before" and "key<$" (nothing before it: the sentence's first word, kept in small letters) -> the form
 *            (a short pronoun that needs a vowel before it and so is not written first in a sentence).
 *  Kept only where it is the usual form there, differs from the table's form, and chance does not explain it (the same line as for `next`). */
const START = "$";
function formsBefore(sents, forms, tail) {
  const seen = new Map(), bump = (k, form) => { let e = seen.get(k); if (!e) { e = new Map(); seen.set(k, e); } e.set(form, (e.get(form) ?? 0) + 1); };
  for (const s of sents) { const toks = s.tokens.filter((t) => t.upos !== "PUNCT");
    for (let i = 0; i < toks.length; i++) { const t = toks[i], key = `${t.upos}|${t.lemma}|${normFeats(t.feats)}`, pv = toks[i - 1];
      if (!i) { bump(`${key}<${START}`, String(t.form).toLowerCase()); continue; } // the first word's capital is not a fact about the word: it is counted in small letters, and only here
      bump(key, t.form); const last = [...String(pv.form).toLowerCase()].at(-1); if (last) bump(`${key}<^${last}`, t.form);
      const nx = toks[i + 1]; bump(`${key}\u0000>${nx ? String(nx.form).toLowerCase()[0] : START}`, t.form); } }
  // WHICH NEIGHBOUR A WORD'S FORM TURNS ON is measured per word: how many of its tokens the usual form after each last letter writes right, against the usual form before each
  // first letter. A `before` entry is kept only for a word the letter before explains better (French ne is n' because of the vowel that follows, whatever stood before).
  const right = new Map(); for (const [k, byForm] of seen) { const nextCut = k.indexOf("\u0000>"), cut = nextCut >= 0 ? nextCut : k.lastIndexOf("<^"); if (cut < 0) continue; let n = 0; for (const c of byForm.values()) n = Math.max(n, c);
    const key = k.slice(0, cut), e = right.get(key) ?? [0, 0]; e[nextCut >= 0 ? 1 : 0] += n; right.set(key, e); }
  const before = {}, cutOf = (k) => k.lastIndexOf("<"), isCtx = (k) => !k.includes("\u0000") && /<[^|]*$/.test(k) && cutOf(k) > k.indexOf("|", k.indexOf("|") + 1), tested = [...seen.keys()].filter(isCtx).length || 1; // regex-ok: the shape of this table's own keys
  for (const [k, byForm] of seen) { if (k.includes("\u0000") || !isCtx(k)) continue; const cut = cutOf(k), key = k.slice(0, cut), base = forms.get(key), over = seen.get(key); if (base === undefined || !over) continue;
    if (k[cut] === "<" && k[cut + 1] === "^") { const e = right.get(key); if (!e || e[0] <= e[1]) continue; }
    let best = null, n = 0, all = 0; for (const [f, c] of byForm) { all += c; if (c > n) { best = f; n = c; } } if (String(best).toLowerCase() === String(base).toLowerCase() || n * 2 <= all || n < 2) continue;
    let tot = 0, same = 0; for (const [f, c] of over) { tot += c; if (String(f).toLowerCase() === String(best).toLowerCase()) same += c; } const q = Math.min(1 - 1e-9, Math.max(1e-9, same / tot));
    if (all < 400 ? tail(all, n, q) * tested < 1 : n / all > q) before[k] = best; }
  return { before };
}
export const END = "$"; // what follows the last word of a sentence

/** The entries of a table of forms, always in one order (by key). Ties between patterns and the choice of entries held out both follow the order entries are met in, so without this
 *  the same table written down in another order gave other sentences (150 of 3,978 development sentences, 2027-01-01). What a table says must not hang on how it was written down. */
function inOrder(forms) { return [...(forms instanceof Map ? forms : Object.entries(forms ?? {}))].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)); }
/** learnMorph(forms) -> the PRODUCTIVE half of a form table, measured from the table itself and from nothing else: for each word class and feature set, how a dictionary
 *  form's ending is exchanged for the written form's ending, counted over every attested lemma, and kept with the lemma's own last letters as its condition. No rule is typed in
 *  and none belongs to a language; a language whose forms do not change at the end of the word simply yields few rules and the gap stays a gap.
 *  formByAnalogy(morph, upos, lemma, feats) -> a form | null: the exchange attested for the LONGEST ending this lemma shares with attested lemmas (the most counted one there).
 *  A feature set the table never attested for this class is answered from the attested set that shares the most features and contradicts none; none such is null. */
const MORPH_CTX = 5; // how many letters of the lemma's ending a rule may be conditioned on: a cap on table size, not a line that decides an answer (the longest attested ending wins)
const lcpLen = (a, b) => { let i = 0; const n = Math.min(a.length, b.length); while (i < n && a[i] === b[i]) i++; return i; };
export function learnMorph(forms, shared = null, startFirstGiven = null) {
  if (shared === null) shared = measuredWay(forms);
  const by = new Map(), bundles = new Map(), members = new Map(), sig = new Map(), startCount = new Map(), endCount = new Map();
  for (const [key, form] of inOrder(forms)) {
    const i = key.indexOf("|"), j = key.indexOf("|", i + 1); if (i < 0 || j < 0) continue;
    const upos = key.slice(0, i), lemma = key.slice(i + 1, j).toLowerCase(), feats = key.slice(j + 1), f = String(form).toLowerCase(); if (!lemma || !f) continue;
    // WHICH END CHANGES is read off the pair itself: the exchange is taken at the end the two share less of (a Welsh or Gaelic mutation changes the start; most languages the end).
    // A start-exchange is kept as the same kind of rule on the word turned round, under its own class key, so one table and one way of choosing serve both.
    const kEnd = lcpLen(lemma, f), rl = [...lemma].reverse().join(""), rf = [...f].reverse().join(""), kStart = lcpLen(rl, rf), atStart = kStart > kEnd;
    if (atStart) startCount.set(`${upos}|${feats}`, (startCount.get(`${upos}|${feats}`) ?? 0) + 1); else if (lemma !== f) endCount.set(`${upos}|${feats}`, (endCount.get(`${upos}|${feats}`) ?? 0) + 1);
    const L = atStart ? rl : lemma, F = atStart ? rf : f, k = atStart ? kStart : kEnd, strip = L.slice(k), add = F.slice(k), rule = `${strip.length}\u0000${add}`, bk = `${atStart ? "^" : ""}${upos}|${feats}`, lemmaKey = L;
    { const mk = `${bk}\u0001${rule}`, lk = `${upos}|${lemma}`; let m = members.get(mk); if (!m) { m = new Set(); members.set(mk, m); } m.add(lemma); let g = sig.get(lk); if (!g) { g = []; sig.set(lk, g); } g.push(mk); }
    let t = by.get(bk); if (!t) { t = new Map(); by.set(bk, t); if (!bundles.has(upos)) bundles.set(upos, []); bundles.get(upos).push(feats); }
    for (let n = strip.length; n <= Math.min(lemmaKey.length, strip.length + MORPH_CTX); n++) { const ctx = lemmaKey.slice(lemmaKey.length - n); let e = t.get(ctx); if (!e) { e = new Map(); t.set(ctx, e); } e.set(rule, (e.get(rule) ?? 0) + 1); }
  }
  // WHERE THE START IS TO BE TRUSTED: a class and feature set whose attested pairs more often change at the start is only a candidate. Every tenth entry is held out, the rest
  // learned, and the held-out forms are written both ways; the start answers only where it writes more of them right than the end does. Nothing is typed in.
  const candidates = new Set([...startCount].filter(([k, n]) => n > (endCount.get(k) ?? 0)).map(([k]) => k)); let startFirst = startFirstGiven ?? new Set();
  if (!startFirstGiven && candidates.size) { const all = inOrder(forms);
    if (all.length >= 200) { const held = learnMorph(new Map(all.filter((_, i) => i % 10 !== 0)), shared, candidates), endOnly = { ...held, startFirst: new Set() }, score = new Map();
      for (let i = 0; i < all.length; i += 10) { const [key, form] = all[i], a = key.indexOf("|"), b = key.indexOf("|", a + 1), upos = key.slice(0, a), lemma = key.slice(a + 1, b), feats = key.slice(b + 1), bk = `${upos}|${feats}`; if (!candidates.has(bk)) continue;
        const e = score.get(bk) ?? [0, 0], want = String(form).toLowerCase(); if (String(formByAnalogy(held, upos, lemma, feats) ?? "").toLowerCase() === want) e[0]++; if (String(formByAnalogy(endOnly, upos, lemma, feats) ?? "").toLowerCase() === want) e[1]++; score.set(bk, e); }
      startFirst = new Set([...score].filter(([, e]) => e[0] > e[1]).map(([k]) => k)); } }
  return { by, bundles, shared, members, sig, startFirst };
}
/** Which of two ways of choosing among endings this table's own words bear out: every tenth entry (by its place in the table) is held out, the rest are learned, and the held-out
 *  forms are written both ways. The way that writes more of them right is this language's; nothing is typed in. A table too small to hold anything out keeps the shared-pattern way. */
function measuredWay(forms) {
  const all = inOrder(forms); if (all.length < 200) return true;
  const train = new Map(all.filter((_, i) => i % 10 !== 0)), seen = new Set([...train.keys()].map((k) => k.slice(0, k.indexOf("|", k.indexOf("|") + 1)))), right = [0, 0];
  const A = learnMorph(train, true, new Set()), B = { ...A, shared: false };
  for (let i = 0; i < all.length; i += 10) { const [key, form] = all[i], a = key.indexOf("|"), b = key.indexOf("|", a + 1), upos = key.slice(0, a), lemma = key.slice(a + 1, b), feats = key.slice(b + 1);
    [A, B].forEach((m, w) => { if (String(formByAnalogy(m, upos, lemma, feats) ?? "").toLowerCase() === String(form).toLowerCase()) right[w]++; }); }
  return right[0] >= right[1];
}
function nearestBundle(morph, upos, feats) {
  const want = new Map(String(feats).split("|").filter(Boolean).map((kv) => kv.split("="))); let best = null, bestN = -1;
  for (const b of morph.bundles.get(upos) ?? []) { const has = String(b).split("|").filter(Boolean).map((kv) => kv.split("=")); if (has.some(([k, v]) => want.has(k) && want.get(k) !== v)) continue;
    const shared = has.filter(([k]) => want.has(k)).length, score = shared * 2 - (has.length - shared) - (want.size - shared); if (shared && score > bestN) { best = b; bestN = score; } }
  return best;
}
export function formByAnalogy(morph, upos, lemma, feats, opts = {}) {
  if (!morph) return null;
  if (!opts.turned && morph.startFirst?.has(`${upos}|${feats}`) && morph.by.has(`^${upos}|${feats}`)) { // this class changes at the start here: the same choosing, on the word turned round
    const turned = formByAnalogy(morph, `^${upos}`, [...String(lemma ?? "")].reverse().join(""), feats, { ...opts, exact: true, turned: true }); if (turned !== null) return [...turned].reverse().join(""); }
  return endAnalogy(morph, upos, lemma, feats, opts);
}
function endAnalogy(morph, upos, lemma, feats, { exact = false, evidence = null } = {}) {
  const lem = String(lemma ?? ""), low = lem.toLowerCase();
  const t = morph.by.get(`${upos}|${feats}`) ?? (exact ? null : morph.by.get(`${upos}|${nearestBundle(morph, upos, feats)}`)); if (!t) return null;
  const bk = morph.by.has(`${upos}|${feats}`) ? `${upos}|${feats}` : `${upos}|${nearestBundle(morph, upos, feats)}`;
  // WHICH KIND OF WORD IS THIS: where the ending alone leaves more than one exchange open (Japanese 売る and 食べる both end in る; Latin and Russian nouns of different
  // declensions share endings), the lemma's OTHER attested forms say which lemmas it goes with: each open exchange is scored by how many of the lemmas that make it also make
  // the exchanges this lemma is attested making. Used only when it singles one out; a lemma with no other attested form is decided by its ending, as below.
  const ev = evidence ?? morph, mine = (ev.sig.get(`${upos}|${low}`) ?? []).filter((m) => !(ev === morph && m.startsWith(`${bk}\u0001`)));
  if (mine.length) { const open = new Map();
    for (let n = low.length; n >= 0 && !open.size; n--) { const e = t.get(low.slice(low.length - n)); if (e) for (const [rule, c] of e) if (c > 1 && +rule.split("\u0000")[0] <= low.length) open.set(rule, 0); } // only the exchanges left open at the longest shared ending
    if (open.size > 1) { for (const rule of open.keys()) { const who = morph.members.get(`${bk}\u0001${rule}`); if (!who) continue; let sc = 0; for (const m of mine) { const there = ev.members.get(m); if (!there || there.size < 2) continue; let both = 0; for (const l of who) if (l !== low && there.has(l)) both++; sc += both / there.size; } open.set(rule, sc); }
      const ranked = [...open].sort((a, b) => b[1] - a[1]); if (ranked[0][1] > 0 && ranked[0][1] > ranked[1][1]) { const [len, add] = ranked[0][0].split("\u0000"); return lem.slice(0, lem.length - +len) + add; } } }
  // The longest ending whose exchange more than one lemma attests is a PATTERN; an ending only one lemma attests is that one word (foot, feet) and is used only when nothing shared exists.
  let lone = null;
  for (let n = low.length; n >= 0; n--) { const e = t.get(low.slice(low.length - n)); if (!e) continue; let best = null, bestN = 0; for (const [rule, c] of e) if (c > bestN) { best = rule; bestN = c; }
    const [len, add] = best.split("\u0000"); if (+len > low.length) continue; const made = lem.slice(0, lem.length - +len) + add; if (bestN > 1 || !morph.shared) return made; lone = lone ?? made; }
  return lone;
}
/** This lemma's OWN attested form under the feature set nearest the one asked for that contradicts none of it (a reader trained on one release of a treebank and a table built
 *  from another name the same form with one feature more or less). Asked before any pattern: a word's own attested form outranks an analogy. */
const ownOf = new WeakMap();
function ownList(forms, upos, lemma) {
  let idx = ownOf.get(forms); if (!idx) { idx = new Map(); for (const [key, form] of inOrder(forms)) { const i = key.indexOf("|"), j = key.indexOf("|", i + 1), k = key.slice(0, j).toLowerCase(); if (!idx.has(k)) idx.set(k, []); idx.get(k).push([key.slice(j + 1), form]); } ownOf.set(forms, idx); }
  return idx.get(`${upos}|${lemma}`.toLowerCase()) ?? null;
}
function ownNearest(forms, upos, lemma, feats) {
  const list = ownList(forms, upos, lemma); if (!list) return null;
  const want = new Map(String(feats).split("|").filter(Boolean).map((kv) => kv.split("="))); let best = null, bestN = -Infinity, tie = false;
  for (const [b, form] of list) { const has = String(b).split("|").filter(Boolean).map((kv) => kv.split("=")); if (has.some(([k, v]) => want.has(k) && want.get(k) !== v)) continue;
    const shared = has.filter(([k]) => want.has(k)).length; if ((!shared && want.size) || shared < has.length) continue; const score = shared * 2 - (want.size - shared); // the form may say LESS than was asked, never something that was not asked (a case, a tense)
    if (score > bestN) { best = form; bestN = score; tie = false; } else if (score === bestN && form !== best) tie = true; }
  return tie ? null : best;
}
/** WHAT WAS ASKED SAYS LESS THAN ANY FORM THIS WORD HAS (a finite "have" with no person: every attested "have"/"has" names one). The word's own attested forms that say all that
 *  was asked, contradict none of it, and add the FEWEST names are looked at: where they are one and the same form, that is the form (nothing it adds could have changed it);
 *  where they differ, what was left open decides the form and nobody gave it: { open, forms } says which names, and the caller records it. Never a silent pick of one cell.
 *  A name counts as left open only if this word is attested with two or more values of it (a person, a number): a name it is only ever met with one value of is a mark on
 *  that one form (a slip of the pen, a shortening) and is never added to what was asked. */
function ownCompletion(forms, upos, lemma, feats) {
  const list = ownList(forms, upos, lemma), want = new Map(String(feats).split("|").filter(Boolean).map((kv) => kv.split("="))); if (!list || !want.size) return null;
  let least = Infinity, at = []; const values = new Map(); for (const [b] of list) for (const kv of String(b).split("|").filter(Boolean)) { const [k, v] = kv.split("="); if (!values.has(k)) values.set(k, new Set()); values.get(k).add(v); }
  for (const [b, form] of list) { const has = new Map(String(b).split("|").filter(Boolean).map((kv) => kv.split("="))); if ([...want].some(([k, v]) => has.get(k) !== v)) continue;
    const extra = [...has.keys()].filter((k) => !want.has(k)); if (!extra.length || extra.some((k) => values.get(k).size < 2)) continue; if (extra.length < least) { least = extra.length; at = []; } if (extra.length === least) at.push([extra, form]); }
  if (!at.length) return null; const distinct = [...new Set(at.map(([, f]) => String(f).toLowerCase()))];
  const first = String(lemma)[0], asLemma = at.find(([, f]) => String(f)[0] === first); // the same word met with and without a capital: written as its dictionary form is
  return distinct.length === 1 ? { form: (asLemma ?? at[0])[1] } : { open: [...new Set(at.flatMap(([e]) => e))].sort(), forms: distinct.sort() };
}
/** THE SUBJECT'S PERSON AND NUMBER REACH THE FORM CHOICE. A clause's finite word (its head, or the head's aux or cop) written with fewer features than any attested form of it
 *  takes, from the subject row, the names the subject carries and this word's own forms carry too ("you" + have: Person=2; "we" + be: Number=Plur, Person=1). Which names those
 *  are is read off the table, not typed in; the one label used is UD's own relation for a subject. A row whose features the table attests as they stand is left alone. */
const SUBJECT_REL = "nsubj"; // UD's relation label for a clause's subject: the scheme's own, not a word of any language
const UNSTATED = new Map([["Person", "3"]]); // UD writes Person only on the words that state one (I, you, we); a subject that states none is neither the speaker nor the one spoken to, which is what the scheme's third person is. Its number is never assumed
function subjectsOf(rows) {
  const by = new Map(rows.map((r) => [r.key, r])), kids = new Map(), out = new Map(); for (const r of rows) { if (!kids.has(r.head)) kids.set(r.head, []); kids.get(r.head).push(r); }
  for (const s of rows) { if (relBase(s.deprel ?? "") !== SUBJECT_REL) continue; const h = by.get(s.head); if (!h) continue; if (!out.has(h.key)) out.set(h.key, s);
    for (const f of kids.get(h.key) ?? []) if (FUNCTION_RELS.has(relBase(f.deprel ?? "")) && !out.has(f.key)) out.set(f.key, s); }
  return out;
}
function agreedWithSubject(row, subject, forms) {
  if (!forms || !subject || forms.get(`${row.upos}|${row.lemma}|${row.feats ?? ""}`) !== undefined || forms.get(`${row.upos}|${String(row.lemma).toLowerCase()}|${row.feats ?? ""}`) !== undefined) return row;
  const list = ownList(forms, row.upos, row.lemma); if (!list) return row; const carried = new Set(list.flatMap(([b]) => String(b).split("|").filter(Boolean).map((kv) => kv.split("=")[0])));
  const mine = featMap(row.feats), theirs = featMap(subject.feats); for (const [k, v] of UNSTATED) if (!theirs.has(k)) theirs.set(k, v);
  const add = [...theirs].filter(([k]) => !mine.has(k) && carried.has(k)); if (!add.length) return row;
  if (ownCompletion(forms, row.upos, row.lemma, row.feats ?? "")?.form !== undefined) return row; // whatever the subject would add, this word is written the same ("had", "did"): nothing is added, so a cell the table never met is not asked for
  return { ...row, feats: normFeats([...mine, ...add].map(([k, v]) => `${k}=${v}`).join("|")) };
}
const morphOf = new WeakMap();
/** the morph of a form table, measured once per table */
export function morphFor(forms) { if (!forms || typeof forms !== "object") return null; let m = morphOf.get(forms); if (!m) { m = learnMorph(forms); morphOf.set(forms, m); } return m; }

const endsY = (w) => /[^aeiou]y$/.test(w);
const sib = (w) => /(?:s|x|z|ch|sh)$/.test(w);

/** The regular English tail — the inverse of the reader's own stemsOf rules. */
export function regularForm(upos, lemma, feats) {
  const f = feats ?? "";
  switch (upos) {
    case "NOUN":
      if (f.includes("Number=Plur")) {
        if (sib(lemma)) return lemma + "es";
        if (endsY(lemma)) return lemma.slice(0, -1) + "ies";
        return lemma + "s";
      }
      return lemma;
    case "VERB":
      if (f.includes("VerbForm=Part")) {
        if (endsY(lemma)) return lemma.slice(0, -1) + "ied";
        return lemma.endsWith("e") ? lemma + "d" : lemma + "ed";
      }
      if (f.includes("VerbForm=Ger") || f.includes("VerbForm=Conv")) {
        if (lemma.endsWith("e") && !lemma.endsWith("ee")) return lemma.slice(0, -1) + "ing";
        return lemma + "ing";
      }
      if (f.includes("Tense=Past") && f.includes("VerbForm=Fin")) {
        if (endsY(lemma)) return lemma.slice(0, -1) + "ied";
        return lemma.endsWith("e") ? lemma + "d" : lemma + "ed";
      }
      if (f.includes("Person=3") && f.includes("Number=Sing") && /Tense=Pres|Tense=Prosp/.test(f)) {
        if (sib(lemma)) return lemma + "es";
        if (endsY(lemma)) return lemma.slice(0, -1) + "ies";
        return lemma + "s";
      }
      return lemma;
    case "ADJ":
      if (f.includes("Degree=Cmp")) return lemma.endsWith("e") ? lemma + "r" : lemma + "er";
      if (f.includes("Degree=Sup")) return lemma.endsWith("e") ? lemma + "st" : lemma + "est";
      return lemma;
    default:
      return lemma;
  }
}

const SUPPLE = {
  be: { "Number=Sing|Person=1|Tense=Pres": "am", "Number=Sing|Person=3|Tense=Pres": "is", "Number=Sing|Tense=Past": "was", "Tense=Pres": "are", "Tense=Past": "were", "VerbForm=Part": "been", "VerbForm=Ger": "being" },
  have: { "Number=Sing|Person=3|Tense=Pres": "has", "Tense=Past": "had", "VerbForm=Part": "had" },
  do: { "Number=Sing|Person=3|Tense=Pres": "does", "Tense=Past": "did", "VerbForm=Part": "done" },
};
function closedForm(lemma, feats) {
  const t = SUPPLE[lemma];
  if (!t) return null;
  const f = feats ?? "";
  for (const [needle, form] of Object.entries(t)) if (needle.split("|").every((kv) => f.includes(kv))) return form;
  return null;
}

/** Realize ONE row into its surface token: the form the table attests; else the form this language's own measured patterns give the lemma (formByAnalogy); and only with NO table
 *  handed in, the English closed set and regular tail kept for callers that write English from nothing. `gaps`, when handed in, is told of every form that had to be made or missed. */
export function realizeToken(row, forms, { gaps = null, filler = null } = {}) { // `filler` (slot-pieces.js openWays): a word the table does not hold is written piece by piece where this language's own kept words bore that out
  const lemma = String(row.lemma ?? "");
  const feats = row.feats ?? "";
  const measured = forms ? forms.get(`${row.upos}|${lemma}|${feats}`) : undefined;
  if (measured !== undefined) return measured;
  if (forms) {
    const low = forms.get(`${row.upos}|${lemma.toLowerCase()}|${feats}`); if (low !== undefined) return low;
    const own = ownNearest(forms, row.upos, lemma, feats); if (own !== null) { gaps?.push({ gap: "form_of_nearest_features", lemma, upos: row.upos, form: own }); return own; }
    const full = ownCompletion(forms, row.upos, lemma, feats); if (full?.form !== undefined) { gaps?.push({ gap: "form_of_nearest_features", lemma, upos: row.upos, form: full.form }); return full.form; }
    if (full) gaps?.push({ gap: "features_left_open", lemma, upos: row.upos, open: full.open, forms: full.forms }); // what follows is a guess among those forms, and is said to be one
    const slot = filler && !filler.gap && !filler.only ? fill(filler, row.upos, lemma, feats) : null; if (slot?.by.length && slot.pieces) { const own = lemma[0], as = own && slot.form.startsWith(own.toLowerCase()) ? own + slot.form.slice(own.toLowerCase().length) : slot.form; /* its first letter as the dictionary form writes it */ gaps?.push({ gap: "form_by_pieces", lemma, upos: row.upos, form: as, sure: +slot.sure.toFixed(2), pieces: slot.pieces }); return as; }
    const made = formByAnalogy(morphFor(forms), row.upos, lemma, feats);
    if (made !== null) { gaps?.push({ gap: "form_by_analogy", lemma, upos: row.upos, form: made }); return made; }
    gaps?.push({ gap: "form_unattested", lemma, upos: row.upos }); return lemma;
  }
  if (row.upos === "AUX" || row.upos === "VERB") {
    const closed = closedForm(lemma.toLowerCase(), feats);
    if (closed !== null) return closed;
  }
  return regularForm(row.upos, lemma, feats);
}

const nextMorphOf = new WeakMap();
/** the patterns of forms before a following word, measured once per grammar from its nextForms table (shared-pattern way: one lemma's own form is not a pattern) */
function nextMorph(context, forms) {
  let m = nextMorphOf.get(context); if (m) return m;
  const all = inOrder(context.nextForms), parts = (k) => { const i = k.indexOf("|"), j = k.indexOf("|", i + 1), c = k.lastIndexOf(">"); return [k.slice(0, i), k.slice(i + 1, j), k.slice(j + 1, c), k.slice(c + 1)]; };
  // WHERE THE PATTERN IS TO BE TRUSTED OVER THE TABLE: every fifth entry is held out, the rest learned; for each (class, features, following word) the held-out forms are written
  // both ways, from the table's one form for the word and from the pattern before that following word. Only where the pattern writes more of them right does it answer.
  const held = learnMorph(new Map(all.filter((_, i) => i % 5 !== 0)), true), score = new Map();
  for (let i = 0; i < all.length; i += 5) { const [k, form] = all[i], [upos, lemma, feats, follows] = parts(k), b = `${upos}|${feats}>${follows}`, e = score.get(b) ?? [0, 0];
    if (forms.get(`${upos}|${lemma}|${feats}`) === form) e[0]++; if (formByAnalogy(held, upos, lemma, `${feats}>${follows}`, { exact: true }) === form) e[1]++; score.set(b, e); }
  m = { morph: learnMorph(new Map(all), true), wins: new Set([...score].filter(([, e]) => e[1] > e[0]).map(([b]) => b)) }; nextMorphOf.set(context, m); return m;
}
const ATTACHED = new Set(["'s", "'", "s", "n't", "'d", "'ve", "'ll", "'re", "'m"]);

/** realizeRecord(record, { forms, params, pairs, context, punct, spaced, gaps }) -> string. `spaced: false` writes a language that puts no space between its words; `context`
 *  (learnContext) gives the forms that depend on the next word and the neighbours written as one. */
export function realizeRecord(record, { forms = null, params = null, pairs = null, context = null, punct = true, spaced = true, gaps = null, part = false, met = false, filler = null, sources = null } = {}) { // sources: an array handed in is told, word by word, what each was written from (form-sources.js sourcesOf says where that stands). part: a piece of a clause (what stands in one place of it), not a sentence: no capital is put on it and nothing closes it
  const rows = annotationFromMeaning(record);
  const order = params ? linearize(rows, params, { pairs, asks: /[?？؟]["')\]»”]*$/u.test(String(record?.surface?.text ?? "").trim()) }) : rows.map((r) => r.key); // regex-ok: the closing mark of a question
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const line = order.map((key) => byKey.get(key)).filter(Boolean), tokens = new Array(line.length), keys = new Array(line.length), from = sources ? new Array(line.length) : null;
  const subjects = forms ? subjectsOf(rows) : null;
  // `met`: the clause is given back as it was told, so a word of it whose lemma and features are what they were has the form the teller gave; it is not guessed again ("oyieron", "in she dress"). Asked for only
  // where the rows are the reader's own of what was said: a clause put together or turned about keeps old forms beside new features. A sentence's first word is taken small unless it is a name.
  const told = new Map(), toldToo = new Map() /* said in more than one form ("de", "d'"): all of them */; if (met) for (const [i, l] of (record?.surface?.lines ?? []).entries()) { const c = l.split("\t"); if (c[9] === "Made=Yes") continue; /* put in or changed by whoever built the clause: not the teller's word */ const k = `${c[3]}|${c[2]}|${normFeats(c[5])}`, first = record.surface.opens !== false && i === 0 && c[3] !== "PROPN" && forms?.get(k) !== c[1]; const as = first ? c[1][0].toLowerCase() + c[1].slice(1) : c[1]; if (!told.has(k)) told.set(k, as); toldToo.set(k, (toldToo.get(k) ?? new Set()).add(as)); }
  const closed = punct && record?.surface?.text ? /[.!?…。！？।۔]["')\]]*$/u.exec(record.surface.text.trim()) : null, closing = closed ? closed[0][0] : null; // regex-ok: the closing punctuation mark of the source text, a character class and not a reading
  for (let i = line.length - 1; i >= 0; i--) { // from the end, so the word that follows is already written when a form depends on it
    const row = agreedWithSubject(line[i].feats === "_" ? { ...line[i], feats: "" } : line[i], subjects?.get(line[i].key), forms), nx = line[i + 1], key = `${row.upos}|${row.lemma}|${row.feats ?? ""}`;
    let byNext; const as = `${line[i].upos}|${line[i].lemma}|${normFeats(line[i].feats)}`, asTold = told.get(as); // by the marks it was told with, before any are lent by its subject (a name read as a dative made "warm" into "warmen"). A form met before the word that follows (a, an) comes first, then the one the teller wrote, and only then one guessed from a pattern
    if (context?.next) { const follows = nx ? nx.lemma : closing ?? END, k = `${key}>${follows}`;
      byNext = context.next[k] ?? (asTold === undefined || (toldToo.get(as).size > 1 && toldToo.get(as).has(context.nextForms?.[k])) ? context.nextForms?.[k] : undefined) /* what was merely met there once is no reason to change the teller's word: "Is Karel groen?" was answered "groenen", the party's name before a full stop */ ?? (nx ? context.next[`${key}>^${String(tokens[i + 1]).toLowerCase()[0]}`] : undefined);
      if (byNext === undefined && asTold === undefined && context.nextForms && forms) { const m = nextMorph(context, forms), bundle = `${row.feats ?? ""}>${follows}`; if (m.wins.has(`${row.upos}|${bundle}`)) byNext = formByAnalogy(m.morph, row.upos, row.lemma, bundle, { exact: true, evidence: morphFor(forms) }) ?? undefined; } }
    const made = []; tokens[i] = byNext ?? asTold ?? realizeToken(row, forms, { gaps: made, filler }); gaps?.push(...made); keys[i] = key; if (from) from[i] = { form: tokens[i], upos: row.upos, lemma: row.lemma, feats: row.feats ?? "", by: byNext !== undefined ? "what follows" : asTold !== undefined ? "told" : made.find((g) => g.pieces) ? "pieces" : made.some((g) => g.gap === "form_by_analogy") ? "swap" : made.some((g) => g.gap === "form_unattested") ? "as it stands" : forms ? "table" : "rule", ...(made.find((g) => g.pieces) ? { pieces: made.find((g) => g.pieces).pieces } : {}) };
  }
  if (context?.before) for (let i = 0; i < tokens.length; i++) { const last = i ? [...String(tokens[i - 1]).toLowerCase()].at(-1) : null, f = context.before[i ? `${keys[i]}<^${last}` : `${keys[i]}<$`]; if (f !== undefined) { tokens[i] = f; if (from) { from[i].form = f; from[i].by = "what stands before"; } } } if (from) sources.push(...from); // from the start, so the word before is already written
  const out = [];
  for (let i = 0; i < tokens.length; i++) { const j = context?.joins?.[`${String(tokens[i]).toLowerCase()} ${String(tokens[i + 1] ?? "").toLowerCase()}`]; if (j !== undefined && i + 1 < tokens.length) { out.push(j); i++; } else out.push(tokens[i]); }
  let text = "", open = false; const onto = new Set(context?.onto ?? []);
  for (const w of out) { const held = open; open = onto.has(w.toLowerCase());
    if (ATTACHED.has(w.toLowerCase())) { text = text.replace(/\s+$/, "") + w; continue; }
    if (text && spaced && !held) text += " ";
    text += w;
  }
  text = text.trim();
  if (part) return text;
  if (text) text = text[0].toUpperCase() + text.slice(1);
  let final = spaced ? "." : "";
  if (punct && record?.surface?.text) { const m = /[.!?…。！？।۔]["')\]]*$/u.exec(record.surface.text.trim()); if (m) final = m[0]; } // regex-ok: the closing punctuation mark of the source text, a character class and not a reading
  return text ? text + final : "";
}

// ── CONSTRUCTIONS: what a new clause needs that no single word carries ────────────────────────────────────────────────────────────────────────────────────────────────
// When a clause is put together from parts of others (a rule's predicate said of another clause's subject), three things are decided by the LANGUAGE and not by the meaning:
// which words must agree with the new part, how a clause is denied, and whether a bare noun needs a determiner. Each is measured here from annotated sentences; none is typed in.
const featMap = (f) => new Map(String(f ?? "_").split("|").filter((x) => x && x !== "_").map((kv) => { const i = kv.indexOf("="); return [kv.slice(0, i), kv.slice(i + 1)]; }));
const featStr = (m) => normFeats([...m].map(([k, v]) => `${k}=${v}`).join("|"));
const pickFeats = (f, names) => featStr(new Map([...featMap(f)].filter(([k]) => names.has(k))));
const restFeats = (f, names) => featStr(new Map([...featMap(f)].filter(([k]) => !names.has(k))));
const binTail = (n, k, q) => { let p = 0, c = 1; for (let i = 0; i <= n; i++) { if (i >= k) p += c * q ** i * (1 - q) ** (n - i); c = c * (n - i) / (i + 1); } return p; };
const FUNCTION_RELS = new Set(["aux", "cop"]); // the two UD relations of a clause's finiteness-bearing function words: the scheme's own labels, not words of any language
const relBase = (r) => String(r).split(":")[0];
function linksOf(tokens) {
  const byId = new Map(tokens.map((t) => [t.id, t])), kids = new Map(); for (const t of tokens) { if (!kids.has(t.head)) kids.set(t.head, []); kids.get(t.head).push(t); }
  const out = [];
  for (const d of tokens) { const h = byId.get(d.head); if (!h) continue; const rel = relBase(d.deprel); if (rel === "punct") continue;
    out.push([`up|${rel}`, d, h], [`down|${rel}`, h, d]);
    for (const s of kids.get(h.id) ?? []) if (s !== d && FUNCTION_RELS.has(relBase(s.deprel))) out.push([`side|${rel}|${relBase(s.deprel)}`, d, s]); }
  return out;
}
/** agreeNames(names, link, upos) -> the feature names a word of that class takes over that link: its class's own, or (a grammar built before 2026-12-29, or a class that adds none) the link's */
export const agreeNames = (names, link, upos) => names?.[`${link}|${upos}`] ?? names?.[link];
/** learnConstructions(sents) -> { agree: { names, table }, deny, bare }
 *    agree  for each link (a word up to its head, a head down to its dependent, a word across to its head's aux or cop): the feature names on which the two sides coincide more
 *           than their own frequencies explain (the chance test used throughout: fewer than one name kept by chance), and, for the target's class and remaining features and
 *           the controller's values of those names, the values the target usually carries.
 *    deny   how a finite verb's clause is denied: the usual set of Polarity=Neg dependents; and, where denied verbs usually stand non-finite under an auxiliary that carries the
 *           finiteness (English do), that auxiliary's lemma and the verb's usual features there.
 *    bare   for a noun that is a clause's predicate (it has a cop), by Number: how often it has a determiner, and the usual one. */
export function learnConstructions(sents) {
  const both = new Map(), marg = new Map(), bumpIn = (m, k, v, n = 1) => { let e = m.get(k); if (!e) { e = new Map(); m.set(k, e); } e.set(v, (e.get(v) ?? 0) + n); };
  for (const s of sents) for (const [link, c, t] of linksOf(s.tokens)) { const cf = featMap(c.feats), tf = featMap(t.feats);
    for (const [k, v] of cf) { if (!tf.has(k)) continue; const e = both.get(`${link}\u0001${k}`) ?? [0, 0]; e[0]++; if (tf.get(k) === v) e[1]++; both.set(`${link}\u0001${k}`, e); bumpIn(marg, `${link}\u0001${k}\u0001c`, v); bumpIn(marg, `${link}\u0001${k}\u0001t`, tf.get(k)); } }
  const names = {}, tested = both.size || 1;
  for (const [key, [n, eq]] of both) { const [link, k] = key.split("\u0001"), mc = marg.get(`${key}\u0001c`), mt = marg.get(`${key}\u0001t`); let chance = 0; for (const [v, a] of mc) chance += (a / n) * ((mt.get(v) ?? 0) / n);
    chance = Math.min(1 - 1e-9, Math.max(1e-9, chance)); // agreement is a rule, not a leaning: of the coinciding that chance leaves room for, more than half must be there
    if ((eq / n - chance) / (1 - chance) > 0.5 && (n >= 400 || binTail(n, eq, chance) * tested < 1)) (names[link] ??= []).push(k); }
  // WHAT AGREES IS ASKED OF EACH CLASS OF WORD, NOT OF ALL TOGETHER (2026-12-29). "Todas las serpientes no son rojos": over a subject stand describing words, which take its gender, and naming words, which keep
  // their own; counted in one heap the second drowned the first and gender was no name of the link at all. The same chance test is asked again by the target's class, and what a class adds is kept for that class.
  const bothBy = new Map(), margBy = new Map();
  for (const s of sents) for (const [link, c, t] of linksOf(s.tokens)) { const cf = featMap(c.feats), tf = featMap(t.feats); for (const [k, v] of cf) { if (!tf.has(k)) continue; const key = `${link}|${t.upos}\u0001${k}`, e = bothBy.get(key) ?? [0, 0]; e[0]++; if (tf.get(k) === v) e[1]++; bothBy.set(key, e); bumpIn(margBy, `${key}\u0001c`, v); bumpIn(margBy, `${key}\u0001t`, tf.get(k)); } }
  for (const [key, [n, eq]] of bothBy) { const [at, k] = key.split("\u0001"), link = at.slice(0, at.lastIndexOf("|")); if (names[link]?.includes(k)) continue; let chance = 0; const mc = margBy.get(`${key}\u0001c`), mt = margBy.get(`${key}\u0001t`); for (const [v, a] of mc) chance += (a / n) * ((mt.get(v) ?? 0) / n);
    chance = Math.min(1 - 1e-9, Math.max(1e-9, chance)); if ((eq / n - chance) / (1 - chance) > 0.5 && (n >= 400 || binTail(n, eq, chance) * (bothBy.size || 1) < 1)) (names[at] ??= [...(names[link] ?? [])]).push(k); }
  const count = new Map();
  for (const s of sents) for (const [link, c, t] of linksOf(s.tokens)) { const A = agreeNames(names, link, t.upos); if (!A) continue; const set = new Set(A), cv = pickFeats(c.feats, set), rest = restFeats(t.feats, set), tv = pickFeats(t.feats, set); bumpIn(count, `${link}|${t.upos}|${rest}|${cv}`, tv); bumpIn(count, `${link}|${t.upos}|${rest}|${cv}|${c.upos}`, tv); if (cv) bumpIn(count, `${link}|${t.upos}|*|${cv}`, tv);
    const cf = featMap(c.feats), tf = featMap(t.feats); for (const f of A) if (!cf.has(f) && tf.has(f)) bumpIn(count, `${link}|${t.upos}|?${f}|${c.upos}`, tf.get(f)); } // and, for a controller that does not carry a name, the value the target usually has beside its class // the controller's class too: a name that carries no number of its own still has a usual agreement
  const table = {}; for (const [k, byVal] of count) { let best = null, n = 0, all = 0; for (const [v, c] of byVal) { all += c; if (c > n) { best = v; n = c; } } if (n > 1 && n * 2 > all) table[k] = best; }
  // denial and bare predicates
  const moodTense = (t) => { const f = featMap(t.feats); return `${f.get("Mood") ?? ""}|${f.get("Tense") ?? ""}`; }, under = (t) => { const f = featMap(t.feats); if (!f.has("Mood") && f.has("Number")) f.set("Number", "*"); return featStr(f); }; // a form with no mood (a participle) takes its number from the clause: "*"
  const negSets = new Map(), auxUnder = new Map(), verbUnder = new Map(), bears = { verb: new Map(), cop: new Map() }, plain = { verb: new Map(), cop: new Map() }, caseOf = new Map(), det = new Map(); let denied = 0, deniedWithAux = 0;
  for (const s of sents) { const kids = new Map(); for (const t of s.tokens) { if (!kids.has(t.head)) kids.set(t.head, []); kids.get(t.head).push(t); }
    for (const h of s.tokens) { const ks = kids.get(h.id) ?? [], neg = ks.filter((k) => featMap(k.feats).get("Polarity") === "Neg" && k.upos !== "DET" && k.upos !== "PRON"), aux = ks.filter((k) => relBase(k.deprel) === "aux"), cop = ks.some((k) => relBase(k.deprel) === "cop");
      // where the denying word is itself the auxiliary (Finnish "ei"), it carries the person, and what it denies stands in a form of its own: which, by the tense that form shows
      if (neg.length === 1 && neg[0].upos === "AUX" && relBase(neg[0].deprel) === "aux") { const c = ks.find((k) => relBase(k.deprel) === "cop"), t = c ?? (h.upos === "VERB" && aux.length === 1 ? h : null); if (t) bumpIn(c ? bears.cop : bears.verb, moodTense(t), under(t)); }
      if (!neg.length) { const c = ks.find((k) => relBase(k.deprel) === "cop"), t = c ?? (h.upos === "VERB" ? h : null); if (t) bumpIn(c ? plain.cop : plain.verb, moodTense(t), under(t)); }
      if (h.upos === "VERB" && neg.length && !cop) { denied++; const key = neg.map((k) => `${k.lemma}|${k.upos}|${normFeats(k.feats)}|${k.deprel}`).sort().join("\u0001"); negSets.set(key, (negSets.get(key) ?? 0) + 1);
        const fin = aux.find((a) => featMap(a.feats).get("VerbForm") === "Fin"); if (fin && featMap(h.feats).get("VerbForm") !== "Fin" && aux.length === 1) { deniedWithAux++; auxUnder.set(fin.lemma, (auxUnder.get(fin.lemma) ?? 0) + 1); bumpIn(verbUnder, fin.lemma, normFeats(h.feats)); } }
      if (cop && ks.some((k) => relBase(k.deprel) === SUBJECT_REL)) { const f = featMap(h.feats), num = f.get("Number"), c = f.get("Case"); if (num && c) bumpIn(caseOf, `${h.upos}|${num}`, c); }
      if (h.upos === "NOUN" && cop) { const num = featMap(h.feats).get("Number") ?? "", d = ks.find((k) => relBase(k.deprel) === "det"), e = det.get(num) ?? { n: 0, with: 0, which: new Map() }; e.n++; if (d) { e.with++; const dk = `${d.lemma}|${d.upos}|${normFeats(d.feats)}`; e.which.set(dk, (e.which.get(dk) ?? 0) + 1); } det.set(num, e); } } }
  const top = (m) => { let best = null, n = 0; for (const [k, c] of m) if (c > n) { best = k; n = c; } return best; };
  // the auxiliary that carries a denied verb's finiteness is the one that does so far more under denial than its share of auxiliaries elsewhere explains: asked of the plainest case,
  // a denied verb with exactly one auxiliary; kept only if most denied verbs stand that way
  let support = null; if (denied && deniedWithAux * 2 > denied) { const lemma = top(auxUnder); support = { lemma, verbFeats: top(verbUnder.get(lemma)) }; }
  const negKey = top(negSets), deny = negKey ? { words: negKey.split("\u0001").map((x) => { const [lemma, upos, feats, deprel] = x.split("|"); return { lemma, upos, feats: x.split("|").slice(2, -1).join("|"), deprel: x.split("|").at(-1) }; }), support, } : null;
  // kept only where the denying word the language uses is an auxiliary, and what stands under it is not the form the same mood and tense have undenied: where denial changes nothing, nothing is put in its place. By mood and
  // tense; the form that shows neither (Finnish "ei tehnyt") stands for a tense with none of its own. DECLARED: met three times at least
  if (deny?.words.some((w) => w.upos === "AUX")) { const B = {}; for (const k of ["verb", "cop"]) { const E = [...bears[k]].map(([t, e]) => [t, top(e), e.get(top(e))]).filter(([, , c]) => c >= 3), other = E.filter(([t, f]) => top(plain[k].get(t) ?? new Map()) !== f);
    B[k] = Object.fromEntries(other.some(([t]) => t !== "|") ? E.filter((e) => e[0] === "|" || other.includes(e)).map(([t, f]) => [t, f]) : []); } if (Object.keys(B.verb).length || Object.keys(B.cop).length) deny.bears = B; }
  const bare = {}; for (const [num, e] of det) { const w = top(e.which); bare[num] = { rate: e.with / e.n, n: e.n, det: w ? { lemma: w.split("|")[0], upos: w.split("|")[1], feats: w.split("|").slice(2).join("|") } : null }; }
  // the case a predicate usually stands in may turn on its number (Finnish: one is "uskollinen", several are "uskollisia"). Kept for a class whose usual case is not the same for each number, and only where it is the case most of the time
  const caseBy = {}; for (const u of new Set([...caseOf.keys()].map((k) => k.split("|")[0]))) { const E = [...caseOf].filter(([k]) => k.startsWith(`${u}|`)).map(([k, m]) => { const c = top(m), n = [...m.values()].reduce((a, b) => a + b, 0); return [k, c, m.get(c), n]; }).filter(([, , k, n]) => k * 2 > n && binTail(n, k, 0.5) * caseOf.size < 1); if (new Set(E.map((e) => e[1])).size > 1) for (const [k, c] of E) caseBy[k] = c; }
  return { agree: { names, table }, deny, bare, ...(Object.keys(caseBy).length ? { caseBy } : {}), open: openToSpeaker(sents), ...placeAndSelfDenial(sents) };
}
/** openToSpeaker(sents) -> { verb, n, of, all, forms, speaker } | null: THE WORD FOR "A PLACE IS OPEN IN ME" (owner, 2026-12-29: no reply typed in; she is given the nameless thing meant and finds how it is said).
 *  Nothing names the word. The thing meant is a configuration: a doing the one speaking DENIES OF THEMSELVES whose object is itself a question (it holds an asking word). The doing whose standing there is the most
 *  surprising for how common it is (and beyond the chance test used throughout) is how this language says it: English "know" (21 of 42), Spanish "saber" (5 of 8).
 *    forms    by the Tense the trees mark: the features that doing usually has when the speaker is its doer
 *    speaker  the word for the one speaking as doer, and how often it is said at all: { lemma, upos, feats, said: [said, in all] }
 *  TYPED GAPS: too few such sentences give null (small treebanks); one doing is given, never several to choose among. */
function openToSpeaker(sents) {
  const all = new Map(), at = new Map(), forms = new Map(), who = new Map(), bump = (m, k) => m.set(k, (m.get(k) ?? 0) + 1); let N = 0, n = 0, said = 0, spoken = 0; const asks = (t) => String(featMap(t.feats).get("PronType") ?? "").split(",").includes("Int"), neg = (t) => featMap(t.feats).get("Polarity") === "Neg";
  for (const s of sents) { const kids = new Map(); for (const t of s.tokens) { if (!kids.has(t.head)) kids.set(t.head, []); kids.get(t.head).push(t); } const holds = (t, d = 0) => asks(t) || (d < 40 && (kids.get(t.id) ?? []).some((k) => holds(k, d + 1)));
    for (const v of s.tokens) { if (v.upos !== "VERB") continue; const lemma = String(v.lemma).toLowerCase(), K = kids.get(v.id) ?? [], subj = K.find((k) => relBase(k.deprel) === SUBJECT_REL), helpers = K.filter((k) => relBase(k.deprel) === "aux"); bump(all, lemma); N++;
      const p = [subj, ...helpers, v].filter(Boolean).map((x) => featMap(x.feats).get(PERSON)).find(Boolean); if (p !== "1") continue;
      if (featMap(v.feats).get("VerbForm") === "Fin" && !helpers.length) { const f = `${lemma}\u0001${featMap(v.feats).get("Tense") ?? ""}`; if (!forms.has(f)) forms.set(f, new Map()); bump(forms.get(f), normFeats(v.feats)); }
      if (!subj || (featMap(subj.feats).get(PERSON) === "1" && subj.upos === "PRON")) { spoken++; if (subj) { said++; if (featMap(subj.feats).get("Number") === "Sing") bump(who, `${subj.lemma}\u0001${subj.upos}\u0001${normFeats(subj.feats)}`); } }
      if ((neg(v) || K.some(neg)) && K.some((k) => ["ccomp", "advcl", "obj", "xcomp"].includes(relBase(k.deprel)) && holds(k))) { bump(at, lemma); n++; } } }
  // weighed by surprise: how often it stands there, times how much oftener that is than its own frequency explains. DECLARED: met there three times at least, and twice the surprise of what comes next
  const S = [...at].map(([w, k]) => [w, k, k * Math.log((k / n) / (all.get(w) / N))]).sort((x, y) => y[2] - x[2] || (x[0] < y[0] ? -1 : 1)), [verb, c, much] = S[0] ?? [null, 0, 0];
  if (!verb || c < 3 || much <= 2 * Math.max(0, S[1]?.[2] ?? 0) || binTail(n, c, Math.min(1 - 1e-9, all.get(verb) / N)) * at.size >= 1) return null;
  const top = (m) => [...m].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0]?.[0], F = {}; for (const [k, m] of forms) { const [w, tense] = k.split("\u0001"); if (w === verb) F[tense] = { feats: featStr(new Map([...featMap(top(m))].map(([k, v]) => [k, k === "Number" ? "Sing" : v]))) || "_" /* the one speaking is one */, n: [...m.values()].reduce((x, y) => x + y, 0) }; }
  const w = top(who), [lemma, upos, feats] = w ? w.split("\u0001") : []; return { verb, n: c, of: n, all: [all.get(verb), N], forms: F, speaker: w ? { lemma, upos, feats, said: [said, spoken] } : null };
}
/** Two more things a new clause needs, measured the same way and kept beside the rest (a grammar built before them simply lacks the two names):
 *    place      WHICH WORD STANDS FOR A PERSON AT A PLACE. In some word classes the dictionary form itself goes with one person (I, you; je, tu), in others the same word is
 *               written for every person (a verb). Which classes are of the first kind is counted, not typed: a class where most person-carrying words are of a dictionary form
 *               met with one person only. For those classes, per relation: the dictionary forms and feature sets met there, with their counts.
 *    denySelf   how many denied finite verbs carry the denial on themselves (a feature of the verb) and how many on words hung on them: { self, hung }.
 *    denyBy     the denying words that go with one feature set of the verb, where they are not the language's usual ones. */
const PERSON = "Person", POLARITY = "Polarity"; // the scheme's own feature names, not words of any language
function placeAndSelfDenial(sents) {
  const persons = new Map(), marginal = new Map(), subjected = new Map(), low = (x) => String(x ?? "").toLowerCase(), bump = (m, k, v) => { let e = m.get(k); if (!e) { e = new Map(); m.set(k, e); } e.set(v, (e.get(v) ?? 0) + 1); }; let self = 0, hung = 0;
  const negSets = new Map();
  for (const s of sents) { const negKids = new Map(), subjectPerson = new Map(s.tokens.filter((t) => relBase(t.deprel) === SUBJECT_REL && featMap(t.feats).has(PERSON)).map((t) => [t.head, featMap(t.feats).get(PERSON)]));
    for (const t of s.tokens) { const f = featMap(t.feats), p = f.get(PERSON); if (p) { bump(persons, `${t.upos}|${low(t.lemma)}`, p); bump(marginal, t.upos, p); const ps = subjectPerson.get(FUNCTION_RELS.has(relBase(t.deprel)) ? t.head : t.id); if (ps) { const e = subjected.get(t.upos) ?? { n: 0, eq: 0, mine: new Map(), theirs: new Map() }; e.n++; if (ps === p) e.eq++; e.mine.set(p, (e.mine.get(p) ?? 0) + 1); e.theirs.set(ps, (e.theirs.get(ps) ?? 0) + 1); subjected.set(t.upos, e); } }
      if (f.get(POLARITY) === "Neg" && t.upos !== "DET" && t.upos !== "PRON" && t.head) { if (!negKids.has(t.head)) negKids.set(t.head, []); negKids.get(t.head).push(t); } }
    for (const t of s.tokens) if (t.upos === "VERB" && featMap(t.feats).get("VerbForm") === "Fin") { if (featMap(t.feats).get(POLARITY) === "Neg") self++; else if (negKids.has(t.id)) { hung++;
      if (!s.tokens.some((k) => k.head === t.id && relBase(k.deprel) === "cop")) for (const kv of normFeats(t.feats).split("|").filter(Boolean)) bump(negSets, kv, negKids.get(t.id).map((k) => `${k.lemma}|${k.upos}|${normFeats(k.feats)}|${k.deprel}`).sort().join("\u0001")); } } }
  // A dictionary form GOES WITH ONE PERSON where it is met with that person more than the class's own share of that person explains (the chance test used throughout: over all the
  // forms tested, fewer than one kept by chance). One mislabelled token does not undo "I"; a verb met three times, each time in the third person, is not thereby a word for one.
  // And A CLASS THAT TAKES ITS PERSON FROM ITS SUBJECT is never of this kind ("is", "can": written the same for several persons, or mostly met in one): a class whose words,
  // standing over a subject that names a person (or beside one, as an auxiliary or copula), coincide with it in person beyond chance (the same test as for agreement).
  const tested = persons.size || 1, bound = new Map(), sum = (e) => { let n = 0; for (const v of e.values()) n += v; return n; };
  for (const [k, e] of persons) { const upos = k.slice(0, k.indexOf("|")), n = sum(e), m = marginal.get(upos), all = sum(m); let best = null, c = 0; for (const [p, v] of e) if (v > c) { best = p; c = v; }
    const q = Math.min(1 - 1e-9, Math.max(1e-9, (m.get(best) ?? 0) / all)); if (c * 2 > n && c / n > q && (n >= 400 || binTail(n, c, q) * tested < 1)) bound.set(k, best); }
  const byClass = new Map(); for (const [k, e] of persons) { const upos = k.slice(0, k.indexOf("|")), c = byClass.get(upos) ?? [0, 0], n = sum(e); c[0] += n; if (bound.has(k)) c[1] += n; byClass.set(upos, c); }
  const takesFromSubject = (u) => { const e = subjected.get(u); if (!e) return false; let chance = 0; for (const [v, a] of e.mine) chance += (a / e.n) * ((e.theirs.get(v) ?? 0) / e.n); chance = Math.min(1 - 1e-9, Math.max(1e-9, chance));
    return (e.eq / e.n - chance) / (1 - chance) > 0.5 && (e.n >= 400 || binTail(e.n, e.eq, chance) * tested < 1); }; // one line for everything tested in this measurement: the words above and the classes here
  const classes = [...byClass].filter(([u, [n, one]]) => one * 2 > n && !takesFromSubject(u)).map(([u]) => u).sort(), isClass = new Set(classes), count = new Map();
  for (const s of sents) for (const t of s.tokens) { if (!isClass.has(t.upos)) continue; const p = featMap(t.feats).get(PERSON); if (!p || bound.get(`${t.upos}|${low(t.lemma)}`) !== p) continue; bump(count, `${relBase(t.deprel)}|${t.upos}`, `${t.lemma}\u0001${normFeats(t.feats)}`); }
  const at = {}; for (const [k, e] of [...count].sort((a, b) => (a[0] < b[0] ? -1 : 1))) at[k] = [...e].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([w, n]) => [...w.split("\u0001"), n]);
  // THE DENYING WORDS MAY TURN ON THE VERB'S OWN FEATURES (one word beside a verb in one mood, another beside another): per feature value of the denied verb, its usual set of denying
  // words, kept where it is a pattern there (most of the time, beyond what the language's overall use of that set explains) and is not the set the language uses overall.
  const overall = new Map(); for (const e of negSets.values()) for (const [k, n] of e) overall.set(k, (overall.get(k) ?? 0) + n); let usual = null, un = 0, total = 0; for (const [k, n] of overall) { total += n; if (n > un) { usual = k; un = n; } }
  const denyBy = {}, testedBy = negSets.size || 1; for (const [kv, e] of [...negSets].sort((a, b) => (a[0] < b[0] ? -1 : 1))) { let best = null, n = 0; const all = sum(e); for (const [k, v] of e) if (v > n) { best = k; n = v; }
    const q = Math.min(1 - 1e-9, Math.max(1e-9, (overall.get(best) ?? 0) / total)); if (best !== usual && n > 1 && n * 2 > all && (all >= 400 ? n / all > q : binTail(all, n, q) * testedBy < 1))
      denyBy[kv] = { n, of: all, words: best.split("\u0001").map((x) => { const c = x.split("|"); return { lemma: c[0], upos: c[1], feats: c.slice(2, -1).join("|"), deprel: c.at(-1) }; }) }; }
  return { place: { classes, at }, denySelf: { self, hung }, denyBy };
}
/** agreeFrom(rows, id, C, { skip }) -> the rows, with every word the grammar says agrees with word `id` given the features it usually carries beside it (measured table; a
 *  configuration the table never met is left as it was). A head whose features changed passes the change DOWN to its own dependents, once. Returns what was changed. */
export function agreeFrom(rows, id, C, { passed = new Set() } = {}) {
  const changed = [], c = rows.find((r) => r.id === id); if (!c || !C?.agree) return changed; passed.add(id);
  for (const [link, from, t] of linksOf(rows)) { if (from !== c || passed.has(t.id)) continue; const A = agreeNames(C.agree.names, link, t.upos); if (!A) continue; const set = new Set(A), cv = pickFeats(c.feats, set);
    const rest = restFeats(t.feats, set), has = pickFeats(t.feats, set); let want = C.agree.table[`${link}|${t.upos}|${rest}|${cv}|${c.upos}`] ?? (cv ? C.agree.table[`${link}|${t.upos}|${rest}|${cv}`] ?? C.agree.table[`${link}|${t.upos}|*|${cv}`] : undefined);
    const assumed = []; { const cf = featMap(c.feats), m = featMap(want ?? has); for (const f of A) if (!cf.has(f) && m.has(f)) { const usual = C.agree.table[`${link}|${t.upos}|?${f}|${c.upos}`]; if (usual !== undefined) { if (usual !== m.get(f)) m.set(f, usual); assumed.push(f); } else assumed.push(`${f}?`); } if (assumed.length) want = featStr(m); }
    if (want === undefined || want === has) { if (assumed.length) changed.push({ id: t.id, link, assumed }); continue; }
    t.feats = normFeats([rest, want].filter(Boolean).join("|")) || "_"; changed.push({ id: t.id, link, feats: t.feats, ...(assumed.length ? { assumed } : {}) });
    if (link.startsWith("up|")) changed.push(...agreeFrom(rows, t.id, C, { passed })); }
  return changed;
}

/** turnPersons(rows, C, { place }) -> what was changed. THE ONE SPEAKING AND THE ONE SPOKEN TO CHANGE PLACES ("you hear me" said back is "I hear you"): on every row the person
 *  that was the speaker's becomes the hearer's and the other way round. Three things follow, each from the grammar's measured constructions and none typed in:
 *    a word of a class whose dictionary form goes with one person (C.place.classes) is exchanged for the word this language uses AT THAT PLACE (its relation) for the other
 *      person: of the words met there, the one that contradicts the fewest of the row's other features, then shares the most, then is the most met;
 *    the words that agree with the subject are given what they carry beside the new subject (agreeFrom), and where the table never met that configuration, the subject's own
 *      values of the agreeing names;
 *    any other row that names the speaker or the hearer has the value exchanged and keeps its word.
 *  A grammar with no place table (or place: false) only exchanges the value. Rows are changed in place. */
const TURNED = new Map([["1", "2"], ["2", "1"]]);
export function turnPersons(rows, C, { place = true } = {}) {
  const changed = [], P = place ? C?.place : null, lexical = new Set(P?.classes ?? []), low = (x) => String(x ?? "").toLowerCase();
  const known = new Set(); for (const [k, l] of Object.entries(P?.at ?? {})) for (const [lemma] of l) known.add(`${k.slice(k.indexOf("|") + 1)}|${low(lemma)}`);
  const subjectOfId = new Map(); for (const r of rows) if (relBase(r.deprel ?? "") === SUBJECT_REL) { subjectOfId.set(r.head, r); for (const f of rows) if (f.head === r.head && FUNCTION_RELS.has(relBase(f.deprel ?? ""))) subjectOfId.set(f.id, r); }
  const agreeing = new Set(subjectOfId.keys());
  for (const r of rows) { const f = featMap(r.feats), to = TURNED.get(f.get(PERSON)); if (!to || agreeing.has(r.id)) continue;
    if (lexical.has(r.upos) && known.has(`${r.upos}|${low(r.lemma)}`)) { // the words met AT THIS PLACE for the other person; where none was met there, the words met for it anywhere
      const here = (P.at[`${relBase(r.deprel ?? "")}|${r.upos}`] ?? []).filter(([, feats]) => featMap(feats).get(PERSON) === to);
      const isHere = new Set(here), list = [...here, ...Object.entries(P.at).filter(([k]) => k.endsWith(`|${r.upos}`)).flatMap(([, l]) => l).filter((x) => !isHere.has(x) && featMap(x[1]).get(PERSON) === to)]; let best = null, bestScore = null;
      const meet = (a, b) => a === b || String(a).split(",").some((x) => String(b).split(",").includes(x)); // the scheme writes a form that is one of several values as "Acc,Dat": it does not contradict either
      for (const x of list) { const [lemma, feats, n] = x, g = featMap(feats); let against = 0, shared = 0, more = 0; for (const [k, v] of f) { if (k === PERSON || !g.has(k)) continue; if (meet(g.get(k), v)) shared++; else against++; } for (const k of g.keys()) if (!f.has(k)) more++;
        const score = [-against, -more, shared, isHere.has(x) ? 1 : 0, n]; let better = !bestScore; for (let i = 0; !better && i < score.length; i++) { if (score[i] > bestScore[i]) better = true; else if (score[i] < bestScore[i]) break; } if (better) { best = [lemma, feats]; bestScore = score; } }
      if (best) { f.set(PERSON, to); const feats = bestScore[0] === 0 ? best[1] : featStr(f); // a word that contradicts what the place asks (another case) gives only itself: the features asked stay, so the form is asked for as it should be
        changed.push({ id: r.id, was: r.lemma, lemma: best[0], feats }); r.lemma = best[0]; r.form = best[0]; r.feats = feats || "_"; continue; } }
    f.set(PERSON, to); r.feats = featStr(f) || "_"; changed.push({ id: r.id, feats: r.feats }); }
  // the words that agree with a subject: from the new subject, by the measured agreement; a subject not written leaves only the word's own value to exchange
  const done = new Set();
  for (const [id, subj] of subjectOfId) { const t = rows.find((r) => r.id === id); if (!t) continue; const before = t.feats;
    if (!done.has(subj.id)) { done.add(subj.id); if (C?.agree) agreeFrom(rows, subj.id, C); }
    const sf = featMap(subj.feats), tf = featMap(t.feats), link = id === subj.head ? `up|${SUBJECT_REL}` : `side|${SUBJECT_REL}|${relBase(t.deprel ?? "")}`, names = agreeNames(C?.agree?.names, link, t.upos) ?? [PERSON];
    for (const k of names) if (sf.has(k) && tf.has(k) && tf.get(k) !== sf.get(k)) tf.set(k, sf.get(k));
    if (!sf.has(PERSON) && tf.has(PERSON) && TURNED.has(tf.get(PERSON)) && t.feats === before) tf.set(PERSON, TURNED.get(tf.get(PERSON)));
    t.feats = featStr(tf) || "_"; if (t.feats !== before) changed.push({ id: t.id, feats: t.feats, by: "subject" }); }
  return changed;
}
/** denyClause(rows, C, { pred }) -> { gaps, added }: THE CLAUSE IS DENIED THE WAY THIS LANGUAGE USUALLY DENIES ONE, from the measured constructions: where denied verbs mostly
 *  carry the denial on themselves, the predicate takes the feature and its form follows from the table; else the usual denying words are hung on the predicate, and where a
 *  denied verb usually stands under an auxiliary that carries the finiteness, that auxiliary is added and the verb takes the features it usually has there. Rows are changed in
 *  place. A grammar with no denial measured is the typed gap `no_denial_measured`. */
export function denyClause(rows, C, { pred = null } = {}) {
  const D = C?.deny, S = C?.denySelf, P = pred !== null ? rows.find((r) => r.id === pred) : rows.find((r) => r.head === 0 || r.deprel === "root"); if (!P) return { gaps: [{ gap: "no_predicate" }], added: [] };
  const kids = rows.filter((r) => r.head === P.id), fin = [P, ...kids.filter((k) => FUNCTION_RELS.has(relBase(k.deprel ?? "")))].find((r) => featMap(r.feats).get("VerbForm") === "Fin") ?? P;
  if (S && S.self > S.hung && (featMap(fin.feats).has(POLARITY) || !D)) { const f = featMap(fin.feats); f.set(POLARITY, "Neg"); fin.feats = featStr(f); return { gaps: [], added: [], self: fin.id }; }
  if (!D) return { gaps: [{ gap: "no_denial_measured" }], added: [] };
  const added = [], carried = kids.some((k) => FUNCTION_RELS.has(relBase(k.deprel ?? ""))), next = () => rows.reduce((m, r) => Math.max(m, r.id), 0) + 1;
  if (P.upos === "VERB" && !carried && D.support && featMap(P.feats).get("VerbForm") === "Fin") { const a = { id: next(), form: D.support.lemma, lemma: D.support.lemma, upos: "AUX", xpos: "_", feats: P.feats, head: P.id, deprel: "aux" }; rows.push(a); added.push(a.id); P.feats = D.support.verbFeats || "_"; }
  let words = D.words; { let top = 0; for (const kv of String(fin.feats ?? "").split("|")) { const e = C.denyBy?.[kv]; if (e && e.n / e.of > top) { top = e.n / e.of; words = e.words; } } } // the denying words that go with one of this verb's own features, where the language has such
  for (const w of words) { const a = { id: next(), form: w.lemma, lemma: w.lemma, upos: w.upos, xpos: "_", feats: w.feats || "_", head: P.id, deprel: w.deprel }; rows.push(a); added.push(a.id); }
  return { gaps: [], added };
}
