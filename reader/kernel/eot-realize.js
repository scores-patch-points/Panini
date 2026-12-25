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
  return { next, nextForms, joins };
}
export const END = "$"; // what follows the last word of a sentence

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
  for (const [key, form] of forms instanceof Map ? forms : Object.entries(forms ?? {})) {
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
  if (!startFirstGiven && candidates.size) { const all = [...(forms instanceof Map ? forms : Object.entries(forms ?? {}))];
    if (all.length >= 200) { const held = learnMorph(new Map(all.filter((_, i) => i % 10 !== 0)), shared, candidates), endOnly = { ...held, startFirst: new Set() }, score = new Map();
      for (let i = 0; i < all.length; i += 10) { const [key, form] = all[i], a = key.indexOf("|"), b = key.indexOf("|", a + 1), upos = key.slice(0, a), lemma = key.slice(a + 1, b), feats = key.slice(b + 1), bk = `${upos}|${feats}`; if (!candidates.has(bk)) continue;
        const e = score.get(bk) ?? [0, 0], want = String(form).toLowerCase(); if (String(formByAnalogy(held, upos, lemma, feats) ?? "").toLowerCase() === want) e[0]++; if (String(formByAnalogy(endOnly, upos, lemma, feats) ?? "").toLowerCase() === want) e[1]++; score.set(bk, e); }
      startFirst = new Set([...score].filter(([, e]) => e[0] > e[1]).map(([k]) => k)); } }
  return { by, bundles, shared, members, sig, startFirst };
}
/** Which of two ways of choosing among endings this table's own words bear out: every tenth entry (by its place in the table) is held out, the rest are learned, and the held-out
 *  forms are written both ways. The way that writes more of them right is this language's; nothing is typed in. A table too small to hold anything out keeps the shared-pattern way. */
function measuredWay(forms) {
  const all = [...(forms instanceof Map ? forms : Object.entries(forms ?? {}))]; if (all.length < 200) return true;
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
  let idx = ownOf.get(forms); if (!idx) { idx = new Map(); for (const [key, form] of forms) { const i = key.indexOf("|"), j = key.indexOf("|", i + 1), k = key.slice(0, j).toLowerCase(); if (!idx.has(k)) idx.set(k, []); idx.get(k).push([key.slice(j + 1), form]); } ownOf.set(forms, idx); }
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
export function realizeToken(row, forms, { gaps = null } = {}) {
  const lemma = String(row.lemma ?? "");
  const feats = row.feats ?? "";
  const measured = forms ? forms.get(`${row.upos}|${lemma}|${feats}`) : undefined;
  if (measured !== undefined) return measured;
  if (forms) {
    const low = forms.get(`${row.upos}|${lemma.toLowerCase()}|${feats}`); if (low !== undefined) return low;
    const own = ownNearest(forms, row.upos, lemma, feats); if (own !== null) { gaps?.push({ gap: "form_of_nearest_features", lemma, upos: row.upos, form: own }); return own; }
    const full = ownCompletion(forms, row.upos, lemma, feats); if (full?.form !== undefined) { gaps?.push({ gap: "form_of_nearest_features", lemma, upos: row.upos, form: full.form }); return full.form; }
    if (full) gaps?.push({ gap: "features_left_open", lemma, upos: row.upos, open: full.open, forms: full.forms }); // what follows is a guess among those forms, and is said to be one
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
  const all = [...Object.entries(context.nextForms ?? {})], parts = (k) => { const i = k.indexOf("|"), j = k.indexOf("|", i + 1), c = k.lastIndexOf(">"); return [k.slice(0, i), k.slice(i + 1, j), k.slice(j + 1, c), k.slice(c + 1)]; };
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
export function realizeRecord(record, { forms = null, params = null, pairs = null, context = null, punct = true, spaced = true, gaps = null } = {}) {
  const rows = annotationFromMeaning(record);
  const order = params ? linearize(rows, params, { pairs }) : rows.map((r) => r.key);
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const line = order.map((key) => byKey.get(key)).filter(Boolean), tokens = new Array(line.length);
  const subjects = forms ? subjectsOf(rows) : null;
  const closed = punct && record?.surface?.text ? /[.!?…。！？।۔]["')\]]*$/u.exec(record.surface.text.trim()) : null, closing = closed ? closed[0][0] : null; // regex-ok: the closing punctuation mark of the source text, a character class and not a reading
  for (let i = line.length - 1; i >= 0; i--) { // from the end, so the word that follows is already written when a form depends on it
    const row = agreedWithSubject(line[i].feats === "_" ? { ...line[i], feats: "" } : line[i], subjects?.get(line[i].key), forms), nx = line[i + 1], key = `${row.upos}|${row.lemma}|${row.feats ?? ""}`;
    let byNext;
    if (context?.next) { const follows = nx ? nx.lemma : closing ?? END, k = `${key}>${follows}`;
      byNext = context.next[k] ?? context.nextForms?.[k] ?? (nx ? context.next[`${key}>^${String(tokens[i + 1]).toLowerCase()[0]}`] : undefined);
      if (byNext === undefined && context.nextForms && forms) { const m = nextMorph(context, forms), bundle = `${row.feats ?? ""}>${follows}`; if (m.wins.has(`${row.upos}|${bundle}`)) byNext = formByAnalogy(m.morph, row.upos, row.lemma, bundle, { exact: true, evidence: morphFor(forms) }) ?? undefined; } }
    tokens[i] = byNext ?? realizeToken(row, forms, { gaps });
  }
  const out = [];
  for (let i = 0; i < tokens.length; i++) { const j = context?.joins?.[`${String(tokens[i]).toLowerCase()} ${String(tokens[i + 1] ?? "").toLowerCase()}`]; if (j !== undefined && i + 1 < tokens.length) { out.push(j); i++; } else out.push(tokens[i]); }
  let text = "";
  for (const w of out) {
    if (ATTACHED.has(w.toLowerCase())) { text = text.replace(/\s+$/, "") + w; continue; }
    if (text && spaced) text += " ";
    text += w;
  }
  text = text.trim();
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
  const count = new Map();
  for (const s of sents) for (const [link, c, t] of linksOf(s.tokens)) { const A = names[link]; if (!A) continue; const set = new Set(A), cv = pickFeats(c.feats, set), rest = restFeats(t.feats, set), tv = pickFeats(t.feats, set); bumpIn(count, `${link}|${t.upos}|${rest}|${cv}`, tv); bumpIn(count, `${link}|${t.upos}|${rest}|${cv}|${c.upos}`, tv); if (cv) bumpIn(count, `${link}|${t.upos}|*|${cv}`, tv);
    const cf = featMap(c.feats), tf = featMap(t.feats); for (const f of A) if (!cf.has(f) && tf.has(f)) bumpIn(count, `${link}|${t.upos}|?${f}|${c.upos}`, tf.get(f)); } // and, for a controller that does not carry a name, the value the target usually has beside its class // the controller's class too: a name that carries no number of its own still has a usual agreement
  const table = {}; for (const [k, byVal] of count) { let best = null, n = 0, all = 0; for (const [v, c] of byVal) { all += c; if (c > n) { best = v; n = c; } } if (n > 1 && n * 2 > all) table[k] = best; }
  // denial and bare predicates
  const negSets = new Map(), auxUnder = new Map(), verbUnder = new Map(), det = new Map(); let denied = 0, deniedWithAux = 0;
  for (const s of sents) { const kids = new Map(); for (const t of s.tokens) { if (!kids.has(t.head)) kids.set(t.head, []); kids.get(t.head).push(t); }
    for (const h of s.tokens) { const ks = kids.get(h.id) ?? [], neg = ks.filter((k) => featMap(k.feats).get("Polarity") === "Neg" && k.upos !== "DET" && k.upos !== "PRON"), aux = ks.filter((k) => relBase(k.deprel) === "aux"), cop = ks.some((k) => relBase(k.deprel) === "cop");
      if (h.upos === "VERB" && neg.length && !cop) { denied++; const key = neg.map((k) => `${k.lemma}|${k.upos}|${normFeats(k.feats)}|${k.deprel}`).sort().join("\u0001"); negSets.set(key, (negSets.get(key) ?? 0) + 1);
        const fin = aux.find((a) => featMap(a.feats).get("VerbForm") === "Fin"); if (fin && featMap(h.feats).get("VerbForm") !== "Fin" && aux.length === 1) { deniedWithAux++; auxUnder.set(fin.lemma, (auxUnder.get(fin.lemma) ?? 0) + 1); bumpIn(verbUnder, fin.lemma, normFeats(h.feats)); } }
      if (h.upos === "NOUN" && cop) { const num = featMap(h.feats).get("Number") ?? "", d = ks.find((k) => relBase(k.deprel) === "det"), e = det.get(num) ?? { n: 0, with: 0, which: new Map() }; e.n++; if (d) { e.with++; const dk = `${d.lemma}|${d.upos}|${normFeats(d.feats)}`; e.which.set(dk, (e.which.get(dk) ?? 0) + 1); } det.set(num, e); } } }
  const top = (m) => { let best = null, n = 0; for (const [k, c] of m) if (c > n) { best = k; n = c; } return best; };
  // the auxiliary that carries a denied verb's finiteness is the one that does so far more under denial than its share of auxiliaries elsewhere explains: asked of the plainest case,
  // a denied verb with exactly one auxiliary; kept only if most denied verbs stand that way
  let support = null; if (denied && deniedWithAux * 2 > denied) { const lemma = top(auxUnder); support = { lemma, verbFeats: top(verbUnder.get(lemma)) }; }
  const negKey = top(negSets), deny = negKey ? { words: negKey.split("\u0001").map((x) => { const [lemma, upos, feats, deprel] = x.split("|"); return { lemma, upos, feats: x.split("|").slice(2, -1).join("|"), deprel: x.split("|").at(-1) }; }), support } : null;
  const bare = {}; for (const [num, e] of det) { const w = top(e.which); bare[num] = { rate: e.with / e.n, n: e.n, det: w ? { lemma: w.split("|")[0], upos: w.split("|")[1], feats: w.split("|").slice(2).join("|") } : null }; }
  return { agree: { names, table }, deny, bare };
}
/** agreeFrom(rows, id, C, { skip }) -> the rows, with every word the grammar says agrees with word `id` given the features it usually carries beside it (measured table; a
 *  configuration the table never met is left as it was). A head whose features changed passes the change DOWN to its own dependents, once. Returns what was changed. */
export function agreeFrom(rows, id, C, { passed = new Set() } = {}) {
  const changed = [], c = rows.find((r) => r.id === id); if (!c || !C?.agree) return changed; passed.add(id);
  for (const [link, from, t] of linksOf(rows)) { if (from !== c || passed.has(t.id)) continue; const A = C.agree.names[link]; if (!A) continue; const set = new Set(A), cv = pickFeats(c.feats, set);
    const rest = restFeats(t.feats, set), has = pickFeats(t.feats, set); let want = C.agree.table[`${link}|${t.upos}|${rest}|${cv}|${c.upos}`] ?? (cv ? C.agree.table[`${link}|${t.upos}|${rest}|${cv}`] ?? C.agree.table[`${link}|${t.upos}|*|${cv}`] : undefined);
    const assumed = []; { const cf = featMap(c.feats), m = featMap(want ?? has); for (const f of A) if (!cf.has(f) && m.has(f)) { const usual = C.agree.table[`${link}|${t.upos}|?${f}|${c.upos}`]; if (usual !== undefined) { if (usual !== m.get(f)) m.set(f, usual); assumed.push(f); } else assumed.push(`${f}?`); } if (assumed.length) want = featStr(m); }
    if (want === undefined || want === has) { if (assumed.length) changed.push({ id: t.id, link, assumed }); continue; }
    t.feats = normFeats([rest, want].filter(Boolean).join("|")) || "_"; changed.push({ id: t.id, link, feats: t.feats, ...(assumed.length ? { assumed } : {}) });
    if (link.startsWith("up|")) changed.push(...agreeFrom(rows, t.id, C, { passed })); }
  return changed;
}
