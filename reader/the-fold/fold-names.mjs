// the-fold/fold-names.mjs: THE WHOLE NAME IS THE KEY (2026-11-28; OFF by default: beingsFromRows(rows, { names: "whole" }) in fold-coref.mjs). EXPLORATORY: measured on DEV only (identity/novels/NOTE-ROUND38-WHOLE-NAMES.md).
// WHY. fold-coref.mjs keys a being by the lemmas of the FIRST name it met, and a name is the PROPN run alone. Measured (NOTE-ROUND38-THREE-SHIFTS.md, ADDENDUM 2): across texts that key behaves like the name's
// last word ("States", "University", "President"). Three causes, each read from the rows: (a) the codec tags the first word of "United States", "National Library" ADJ/amod, so the PROPN run is "States"; (b) a name
// continued by a linking particle ("Earl of Clare", "Court of Appeal") is cut at the particle; (c) when a short name is met before the longer one that holds it, the longer one JOINS the short one's being and the ref
// stays the hash of the fragment; and a title ("Professor Eastman") is hashed into the key.
// WHAT THIS DOES, from the rows only (upos, deprel, head, lemma; no text is scanned and no surface form is compared):
//   THE WHOLE NAME of a mention = its PROPN run (the same run fold-coref.mjs finds, handed in), with
//     its leading TITLES left out (a lemma the language's NamePartsPrior@1 lists, folded by name-spans.js foldToken; a name that is all titles keeps them: "the Professor"),
//     the adjectives directly before it that the parse hangs on it (ADJ, amod, head inside the name) and whose LEMMA the codec kept capitalised ("United", "National", "British"; a declared dial: the codec's
//       lemma for an ordinary adjective is lower case, so "ancient Greece" is not widened), and
//     one continuation by a linking particle: an ADP the codec labels `case`, whose lemma is in name-spans.js NAME_PARTICLES, on a PROPN name the parse hangs (nmod) on this one ("Earl of Clare").
//   THE MENTION'S SPAN IS NOT WIDENED: it stays the PROPN run, so what is written where is what it was; only the key (and so the grouping) changes.
//   ONE NAME, ONE BEING, over the whole text and in no order (fold-coref.mjs is causal: which of two names came first decided the key). Names are settled longest first. A name with no continuation whose lemmas are
//     a contiguous run inside the head part of exactly ONE longer name's being joins it; inside two beings it is its own being, held open and counted (`ambiguous`); inside none it is its own being. A name is never
//     joined through a continuation: "Clare" is not "Earl of Clare" (the place is not the earl), "Earl" is.
//     A name that is only a title joins the ONE being of this text that carried that title; two carriers: held open; none: its own being.
//   THE KEY AND THE REF of a being are the lemmas of its LONGEST whole name (the first met of equals), never a contained fragment: ref:name:<sha16 of that key>.
//   `names` holds the being's whole names (lemma arrays, titles left out), so nestedNames() looks a nested name up by what stands on its own.
//   `aliases`: [[refA, refB]] a name the text declares for another in a parenthesis directly after it (janus prior alias-declaration-en.json, shape `parenthetical`, confirm rate 0.4776 on its own corpus: a
//     NOMINATION, never merged here). Read from the rows: the PUNCT row before the second name and the PUNCT row after it carry the bracket lemmas, and the first name is the one the parse makes it an apposition
//     of (deprel appos), else the name that ends directly before the bracket. The prior's own regular expression is not run: it reads a string.
// REUSED: adapters/text/name-spans.js (namePartsFrom over the NamePartsPrior@1, foldToken, NAME_PARTICLES); the-fold/prior-source.mjs (the one door for priors); fold-coref.mjs's own name runs, sha16 and runIn.
// NOT REUSED, AND WHY: name-spans.js nameSpans / nameNesting take a SURFACE and cut it into tokens with a pattern; the rows already are the tokens, and the nesting levels are those of a Western personal name
// (head = last word), which misreads "Cambridge" / "Cambridge Whig Club". organs/cast-identity.js works on the old read's cast and its `scan(text)` of capitals and sentence edges: no step takes rows.
// adapters/text/referents-in-order.mjs is causal and judges a title by lower-case recurrence of the form; its side-by-side splitting is NOT done here (see the note). organs/aliases.js: not row-based.
// A LANGUAGE WITH NO NAME-PARTS PRIOR is a typed gap (`no_name_parts_prior`): no title is left out, and it is said in counts.gaps. Never English by default.
import { namePartsFrom, foldToken, NAME_PARTICLES } from "../adapters/text/name-spans.js"; import { priorJson } from "./prior-source.mjs";
const baseRel = (d) => { const x = String(d ?? ""), i = x.indexOf(":"); return i < 0 ? x : x.slice(0, i); };
const BRACKET_OPEN = new Set(["(", "-LRB-"]), BRACKET_CLOSE = new Set([")", "-RRB-"]);   // the codec's lemmas for a PUNCT row that opens or closes a parenthesis (a mark's lemma, compared as an identifier; not language)
/** namePartsFor(language) -> the NamePartsPrior@1 classes for a language ("en", "eng": the two-letter stem of the prior's file), or null when the home holds none */
export function namePartsFor(language) { const stem = String(language ?? "").slice(0, 2).toLowerCase(); if (!stem) return null; const p = priorJson(`name-parts-${stem}.json`); return p?.schema === "NamePartsPrior@1" ? namePartsFrom(p) : null; }

/** wholeNameBeings(rows, { nameParts, language, eachSentenceRuns, sha16, runIn }) -> the shape of beingsFromRows, plus `aliases` and counts.gaps / counts.aliases */
export function wholeNameBeings(rows, { nameParts = null, language = null, eachSentenceRuns, sha16, runIn }) {
  const parts = nameParts ?? (language ? namePartsFor(language) : null), titles = parts?.titles ?? new Set(), gaps = parts ? [] : ["no_name_parts_prior"];
  const ments = [], byKey = new Map(), declared = []; let unaddressed = 0;   // ments: one per name run, in fold-coref's own order
  const nameOf = (key, core, tail, titleOnly) => byKey.get(key) ?? byKey.set(key, { key, core, tail, titleOnly, carried: new Set(), order: byKey.size, being: null }).get(key);
  eachSentenceRuns(rows, (sent, runs) => {
    const usable = runs.filter((x) => { if (x.toks.some((t) => t.at == null)) { unaddressed++; return false; } if (x.toks.some((t) => t.lemma == null)) throw new TypeError("beingsFromRows: a name has no lemma: rows unpacked from marks need the text they point into (unpackRows(pack, text))"); return true; });
    const startingAt = new Map(usable.map((x) => [x.lo, x])), runOfId = new Map(); for (const x of usable) for (const t of x.toks) runOfId.set(t.id, x);
    for (const x of usable) {
      const lem = x.toks.map((t) => String(t.lemma)); let nT = 0; while (nT < lem.length && titles.has(foldToken(lem[nT]))) nT++;
      x.titleOnly = nT === lem.length; x.titles = x.titleOnly ? [] : lem.slice(0, nT); x.core = x.titleOnly ? lem : lem.slice(nT); x.tail = [];
      if (!x.titleOnly && nT === 0) { const ids = new Set(x.toks.map((t) => t.id)); let lo = x.lo;                    // the capitalised-lemma adjectives the parse hangs on the name, directly before it
        while (lo > 1) { const p = sent[lo - 2], l = String(p.lemma ?? ""); if (p.upos !== "ADJ" || baseRel(p.deprel) !== "amod" || !ids.has(p.head) || !l || l === l.toLowerCase()) break; x.core.unshift(l); ids.add(p.id); lo--; } }
    }
    for (const x of usable) { if (x.titleOnly) continue;                                                              // one continuation by a linking particle
      const adp = sent[x.hi]; if (!adp || adp.upos !== "ADP" || baseRel(adp.deprel) !== "case" || !NAME_PARTICLES.has(foldToken(adp.lemma))) continue;
      const det = sent[x.hi + 1], y = startingAt.get(x.hi + 2) ?? (det && det.upos === "DET" && baseRel(det.deprel) === "det" ? startingAt.get(x.hi + 3) : null); if (!y || y.titleOnly) continue;
      if (baseRel(y.head.deprel) !== "nmod" || runOfId.get(y.head.head) !== x || runOfId.get(adp.head) !== y) continue;
      x.tail = [String(adp.lemma), ...y.core];
    }
    for (const x of usable) { const key = [...x.core, ...x.tail].join("\u0001"), n = nameOf(x.titleOnly ? `\u0002${key}` : key, x.core, x.tail, x.titleOnly); for (const t of x.titles) n.carried.add(foldToken(t)); x.name = n; ments.push({ name: n, at: x.toks[0].at, end: x.toks.at(-1).end, s: x.head.s, run: x }); }
    for (const y of usable) {                                                                                         // a name declared in a parenthesis directly after another
      const before = sent[y.lo - 2], after = sent[y.hi]; if (!before || !after || before.upos !== "PUNCT" || after.upos !== "PUNCT" || !BRACKET_OPEN.has(String(before.lemma)) || !BRACKET_CLOSE.has(String(after.lemma))) continue;
      const x = baseRel(y.head.deprel) === "appos" ? runOfId.get(y.head.head) : usable.find((z) => z.hi === y.lo - 2); if (x && x !== y) declared.push([x.name, y.name]);
    }
  });
  // ONE NAME, ONE BEING: longest first, in no order of reading
  const names = [...byKey.values()], full = names.filter((n) => !n.titleOnly).sort((a, b) => (b.core.length + b.tail.length) - (a.core.length + a.tail.length) || a.order - b.order), beings = []; let ambiguous = 0;
  const open = (n) => { const b = { names: [n] }; beings.push(b); n.being = b; };
  for (let i = 0; i < full.length; i++) { const a = full[i];
    if (a.tail.length) { open(a); continue; }
    const fits = new Set(); for (let j = 0; j < i; j++) { const x = full[j]; if ((a.core.length < x.core.length || x.tail.length) && runIn(a.core, x.core)) fits.add(x.being); }
    if (fits.size === 1) { const b = [...fits][0]; b.names.push(a); a.being = b; } else { if (fits.size > 1) ambiguous++; open(a); }
  }
  for (const t of names.filter((n) => n.titleOnly)) { const k = t.core.map((l) => foldToken(l)), who = new Set(); if (k.length === 1) for (const n of full) if (n.carried.has(k[0])) who.add(n.being);
    if (who.size === 1) { const b = [...who][0]; b.names.push(t); t.being = b; } else { if (who.size > 1) ambiguous++; open(t); } }
  const first = new Map(); ments.forEach((m, i) => { if (!first.has(m.name.being)) first.set(m.name.being, i); });
  for (const b of beings) { b.names.sort((x, y) => x.order - y.order); const whole = b.names.filter((n) => !n.titleOnly), pick = (whole.length ? whole : b.names).reduce((p, n) => (n.core.length + n.tail.length > p.core.length + p.tail.length ? n : p)); b.key = [...pick.core, ...pick.tail].join("\u0001"); b.ref = `ref:name:${sha16(b.key)}`; b.spans = []; }
  beings.sort((x, y) => first.get(x) - first.get(y)); const mentions = ments.map((m) => { m.name.being.spans.push([m.at, m.end]); return { being: m.name.being.ref, at: m.at, end: m.end, s: m.s }; });
  const seen = new Set(), aliases = []; for (const [x, y] of declared) { const a = x.being.ref, b = y.being.ref, k = `${a}\u0001${b}`; if (a !== b && !seen.has(k)) { seen.add(k); aliases.push([a, b]); } }
  return { beings: beings.map((b) => ({ ref: b.ref, key: b.key, names: b.names.map((n) => [...n.core, ...n.tail]), spans: b.spans })), mentions, aliases, counts: { beings: beings.length, mentions: mentions.length, ambiguous, unaddressed, aliases: aliases.length, gaps } };
}
