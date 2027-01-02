// grammar-ud.js — the grammar adapter for ANY language with a UD treebank: text → that treebank's words (ud-tokenize.js) → a UD parse
// (ud-parser.js, trained on the treebank) → EOT claims (EOTClaim@1). It reads UD structure
// only: subjects, objects, obliques, copulas, passives, relative clauses, conjuncts and appositives are UD relations, the same in every
// language. What a language adds is its closed classes (grammar-packs.js) and, for keys shared across languages, a glossary: an injected
// gloss(lang, lemma, upos) → the neutral key (English Wiktionary's gloss of the word), so "descubrir" and "discover" are one relation. With no
// glossary, keys stay the language's own lemmas: two sentences in one language still meet; across languages they do not, and say so.
// English is read here like every other language (2026-11-30: grammar-en.js retired). A reading convention some language needs and another
// does not is a PACK FIELD (grammar-packs.js), declared data with its giver; nothing here names a language to decide how to read it.
//   makeGrammar(lang, { model, tokenizer, glossary }) → { rowsOf(text), rowsOfK(text, k), claimsOf(text, rows) }
import { askingWords } from "./asking-words.js";
import { entryOf } from "../../kernel/entry-of.js";
import { existsSync, readdirSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
import { invertedCondition } from "./inverted-condition.js";
import { homedir } from "node:os";
import { stemOf, iso1Of } from "../../the-fold/language-grammar.js";
import { fusedMood, analyse, analyseMixed, analyseK, marksByLemma, loadModel, openModelFile, loadLexiconFile, loadClustersFile, readJsonMaybeGz } from "./ud-parser.js";
import { tokenizeWith, loadTokenizer } from "./ud-tokenize.js";
import { asSomeoneElse, mendRows, nobodyDid } from "./word-sorts.js"; import { lemmaAndFeats } from "./english-parser.js";
import { nonCommercial, isNonCommercial, treebankLicence } from "../../the-fold/mode.mjs";
let _helperMood; const helperMoodTable = () => { if (_helperMood === undefined) { try { _helperMood = JSON.parse(readFileSync(process.env.FOLD_HELPER_MOOD || new URL("../../../tables/helper-mood.json", import.meta.url), "utf8")); } catch { _helperMood = null; } } return _helperMood; };   // the helpers that never write a mood, and the pack's hedge flag (ud-parser.js helperMoods); FOLD_HELPER_MOOD names another copy, as for janus's clause cutting
let _understood; const understoodTable = () => { if (_understood === undefined) { try { _understood = JSON.parse(readFileSync(new URL("../../../tables/understood-subject.json", import.meta.url), "utf8")); } catch { _understood = null; } } return _understood; };   // where the trees' enhanced layer puts the subject a predicate does not say (ud-parser.js understoodSubjects)
let _short; const shortTable = () => { if (_short === undefined) { try { _short = JSON.parse(readFileSync(new URL("../../../tables/short-sayings.json", import.meta.url), "utf8")); } catch { _short = null; } } return _short; };
let _parts; const numberPartsTable = () => { if (_parts === undefined) try { _parts = JSON.parse(readFileSync(new URL("../../../tables/number-parts.json", import.meta.url), "utf8")); } catch { _parts = null; } return _parts; };   // whether "10 000" is one word, as each language's trees write it (ud-tokenize.js numberPartsOf; scripts/build-number-parts.mjs)
let _longEnd; const longEndTable = () => { if (_longEnd === undefined) { try { _longEnd = JSON.parse(readFileSync(new URL("../../../tables/long-endings.json", import.meta.url), "utf8")); if (nonCommercial()) try { const nc = JSON.parse(readFileSync(new URL("../../../tables/nc/long-endings.json", import.meta.url), "utf8")); _longEnd = { ..._longEnd, languages: { ...nc.languages, ..._longEnd.languages } }; } catch { /* no non-commercial table here: tables/nc/ is kept apart, may be absent, and is not read in commercial mode (the-fold/mode.mjs) */ } } catch { _longEnd = null; } } return _longEnd; };
let _inword; const inwordTable = () => { if (_inword === undefined) { try { _inword = JSON.parse(readFileSync(new URL("../../../tables/inword-denial.json", import.meta.url), "utf8")); if (nonCommercial()) try { const nc = JSON.parse(readFileSync(new URL("../../../tables/nc/inword-denial.json", import.meta.url), "utf8")); _inword = { ..._inword, languages: { ...nc.languages, ..._inword.languages } }; } catch { /* no non-commercial table here: tables/nc/ is kept apart, may be absent, and is not read in commercial mode (the-fold/mode.mjs) */ } } catch { _inword = null; } } return _inword; };
let _asking; const askingTable = () => { if (_asking === undefined) { try { _asking = JSON.parse(readFileSync(new URL("../../../tables/asking-words.json", import.meta.url), "utf8")); } catch { _asking = null; } } return _asking; };   // every word the dictionary defines by an asking word (asking-words.js)
let _first; const firstTable = () => { if (_first === undefined) { try { _first = JSON.parse(readFileSync(new URL("../../../tables/first-word.json", import.meta.url), "utf8")); } catch { _first = null; } } return _first; };
let _lone; const loneTable = () => { if (_lone === undefined) { try { _lone = JSON.parse(readFileSync(new URL("../../../tables/lone-argument.json", import.meta.url), "utf8")); } catch { _lone = null; } } return _lone; };
let _fused; const fusedTable = () => { if (_fused === undefined) { const at = (n) => { try { return JSON.parse(readFileSync(new URL(`../../../tables/${n}`, import.meta.url), "utf8")).languages; } catch { return {}; } }; _fused = { ...(nonCommercial() ? at("nc/fused-mood.json") : {}), ...at("fused-mood.json") }; } return _fused; };   // a pronoun written onto a finite verb's end (ud-parser.js fusedMood); tables/nc/ is kept apart and read in non-commercial mode only
let _predicate; const predicateTable = () => { if (_predicate === undefined) { try { _predicate = JSON.parse(readFileSync(new URL("../../../tables/predicate-witness.json", import.meta.url), "utf8")); } catch { _predicate = null; } } return _predicate; };
import { bindFigures } from "./figure-binding.js";
import { unreadWords } from "./claim-coverage.js";
import { PACKS } from "./grammar-packs.js";
import { PRIORS_HOME, featctxDirs } from "../../the-fold/prior-source.mjs";

const feat = (r, k) => new RegExp(`(^|\\|)${k}(\\||$)`).test(r?.feats ?? "");
const lem = (r) => String(r?.lemma && r.lemma !== "_" ? r.lemma : r?.form ?? "").toLowerCase();
const low = (r) => String(r?.form ?? "").toLowerCase();
const kidsOf = (rows, id) => rows.filter((r) => r.head === id);
// what a head's own span leaves out: its clauses, its obliques, and its appositive (a second statement about it, not part of its name:
// "Jan Ingenhousz, médico … nacido en los Países Bajos")
const SKIP = /^(punct|acl|acl:relcl|advcl|ccomp|parataxis|conj|cc|nsubj|nsubj:pass|csubj|cop|aux|aux:pass|mark|obl|obl:agent|obl:tmod|obl:npmod|obl:arg|advmod|xcomp|nmod|expl|expl:pass|dislocated|appos)$/;
// a short appositive name is part of the name ("Groq, Inc."), not a second statement
const nameAppos = (rows, r) => r.deprel === "appos" && r.upos === "PROPN" && rows.find((h) => h.id === r.head)?.upos === "PROPN" && Math.abs(r.id - r.head) <= 2;
const spanOf = (rows, id) => { const out = [], st = [id]; while (st.length) { const x = st.pop(); out.push(x); for (const r of rows) if (r.head === x && !(x === id && SKIP.test(r.deprel) && !nameAppos(rows, r)) && !/^(punct|acl:relcl|parataxis|cc)$/.test(r.deprel)) st.push(r.id); } return out.map((i) => rows.find((r) => r.id === i)).sort((a, b) => a.id - b.id); };

/** the figure-binding lexicon a pack gives (figure-binding.js reads the tree; these are the language's number and unit words) */
function figureLex(L) {
  const unit = (w) => { const k = String(w).toLowerCase(); return entryOf(L.units, k) ?? entryOf(L.units, k.replace(/\.$/, "")) ?? null; };
  return {
    numberOf(form, next) {
      let f = String(form).replace(/\s/g, "");
      let m;
      // a language that declares its decimal mark "." writes thousands with "," ("1,516" is one thousand five hundred and sixteen, "1.234" is
      // not); it also writes fractions with "/"
      if (L.decimal === ".") {
        if ((m = /^(\d+)\/(\d+)$/.exec(f)) && +m[2]) return { value: +m[1] / +m[2] };
        if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(f)) return { value: +f.replace(/,/g, "") };
        if (/^\d+\.\d+$/.test(f)) return { value: +f };
        // a number written onto its word with a hyphen, where the tokenizer kept them together ("18,000-person")
        if ((m = /^(\d+(?:,\d{3})*(?:\.\d+)?)-(\p{L}+)$/u.exec(f))) return { value: +m[1].replace(/,/g, ""), unit: m[2] };
      }
      if ((m = /^(\d+(?:[.,]\d+)?)[–-](\d+(?:[.,]\d+)?)$/.exec(f))) return { value: +m[1].replace(",", "."), hi: +m[2].replace(",", ".") };
      // "36", "4,0" (a decimal comma), "1.234" / "1,234" (a thousands mark: three digits after it)
      if (/^\d{1,3}([.,]\d{3})+$/.test(f)) return { value: +f.replace(/[.,]/g, "") };
      if (/^\d+([.,]\d+)?$/.test(f)) return { value: +f.replace(",", ".") };
      if ((m = /^(\d+(?:[.,]\d+)?)(\p{L}+|%)$/u.exec(f)) && unit(m[2])) return { value: +m[1].replace(",", "."), unit: m[2] };
      const w = entryOf(L.numbers, f.toLowerCase()); if (w != null) return { value: w, word: true };
      // a tens word and a unit word joined by a hyphen are one number ("twenty-one"), where the pack says its language writes them so
      if (L.hyphenCompounds && (m = /^(\p{L}+)-(\p{L}+)$/u.exec(f))) { const a = entryOf(L.numbers, m[1].toLowerCase()), b = entryOf(L.numbers, m[2].toLowerCase()); if (a >= 20 && a < 100 && a % 10 === 0 && b > 0 && b < 10) return { value: a + b, word: true }; }
      return null;
    },
    scaleOf: (w) => entryOf(L.scale, String(w).toLowerCase()) ?? null,
    dateUnit: (w) => !!L.dateUnits?.has(String(w)),
    unitOf: unit,
    isYear: (v, form, rows, i) => (/^\d{4}$/.test(String(form)) && v >= 1000 && v <= 2100) || [rows[i - 1], rows[i + 1], rows[i - 2]].some((x) => x && L.months.has(low(x))),
    singular: (w) => w,
    isDimension: (w) => !!L.dimensions?.has(w),
    isApprox: (rows, i) => rows.slice(Math.max(0, i - 3), i).some((x) => L.approx.has(low(x))),
  };
}

const EMPTY_PACK = Object.freeze(Object.fromEntries(Object.entries(PACKS.es).map(([k, v]) => [k, v instanceof Set ? new Set() : v instanceof Map ? new Map() : Array.isArray(v) ? [] : typeof v === "boolean" ? false : v && typeof v === "object" ? {} : v])));
/** makeGrammar(lang, { model, tokenizer, glossary }) — model: loadModel(ud-parser JSON); tokenizer: loadTokenizer(ud-tokenize JSON) */
export function makeGrammar(lang, { model, tokenizer, glossary = null }) {
  // a language whose codec is on this machine but whose closed-class pack is not filed still DECODES (its UD rows are the codec's own); what
  // the pack adds (negators, months, units, naming verbs for claims) is empty, and the grammar says so (packGap) — never another language's pack
  const L = PACKS[lang] ?? EMPTY_PACK;
  const LEX = figureLex(L);
  // the neutral key of a word: the glossary's, else the language's own lemma
  // a verb with its reflexive pronoun ("se llama", "sich verlaufen") reads the senses Wiktionary tags reflexive
  const reflexiveIn = (rows, r) => !!rows && kidsOf(rows, r.id).some((k) => /^(expl|expl:pv|expl:pass|expl:impers|obj|iobj)$/.test(k.deprel) && (feat(k, "Reflex=Yes") || L.reflexive?.has(low(k))));
  // a lemma the dictionary does not file under that spelling (UD Japanese writes 居る, 有る, 為る; Wiktionary files いる, ある, する) is read by the
  // word's own form
  const key = (r, rows = null) => { const l = lem(r); if (!glossary || /^(PROPN|NUM|PRON)$/.test(r?.upos)) return l; const ctx = { reflexive: reflexiveIn(rows, r) }; return glossary(lang, l, r?.upos, ctx) ?? (low(r) !== l ? glossary(lang, low(r), r?.upos, ctx) : null) ?? l; };
  // every English key the word's gloss gives ("relier: to connect, link, join"), the key first: any of them meets the other side's key
  const keysOf = (r, rows = null) => { const k = key(r, rows); if (!glossary?.all || /^(PROPN|NUM|PRON)$/.test(r?.upos)) return [k]; const ctx = { reflexive: reflexiveIn(rows, r) }; return [...new Set([k, ...(glossary.all(lang, lem(r), r?.upos, ctx) ?? glossary.all(lang, low(r), r?.upos, ctx) ?? [])])]; };
  const hasCase = (rows, r, words) => kidsOf(rows, r.id).some((c) => /^(case|mark|cc|fixed)$/.test(c.deprel) && (words.has(low(c)) || words.has(lem(c))));

  const known = (form, upos) => `${String(form ?? "").toLowerCase()}|${upos}` in (model.lexicon?.form ?? {});
  const placed = (read, tk) => fusedMood(model.fused, askingWords(read, { table: model.asking, known }).map((r, k) => ({ ...r, lemma: r.upos === "NUM" ? low(r) : r.lemma, start: tk[k].start, end: tk[k].end })));
  // a sentence heard in several languages (the-fold/composed-codec.mjs): mix = { codes, grammars, words: [{ form, shares }] }, this language's among them. Each stretch is cut into words by the language it is
  // heard in, and all of them parse it together (ud-parser.js analyseMixed)
  function rowsOfMixed(text, { grammars, words }) {
    const lead = (s) => s.indexOf(Math.max(...s)), low = text.toLowerCase(), at = []; let from = 0;
    for (const w of words) { const j = low.indexOf(w.form.toLowerCase(), from); if (j < 0) continue; at.push({ at: j, shares: w.shares }); from = j + w.form.length; }
    if (at.length < 1 || low.length !== text.length) return null;
    const cuts = [{ at: 0, l: lead(at[0].shares) }]; for (const w of at) { const l = lead(w.shares); if (l !== cuts.at(-1).l) cuts.push({ at: w.at, l }); }
    const tk = cuts.flatMap((c, i) => grammars[c.l].cut(text.slice(c.at, cuts[i + 1]?.at ?? text.length)).map((t) => ({ ...t, start: t.start + c.at, end: t.end + c.at }))); if (!tk.length) return null;
    let k = 0; const shares = tk.map((t) => { while (k + 1 < at.length && at[k + 1].at < t.end) k++; return at[k].shares; }), rows = analyseMixed(grammars.map((g) => g.model), tk.map((t) => t.form), shares);
    return rows && placed(rows, tk);
  }
  function rowsOf(text, { mix = null, sorts = null } = {}) {   // sorts: this text's own weighing of each word's sort (word-sorts.js), forms -> tags
    if (mix) { const rows = rowsOfMixed(text, mix); if (rows) return rows; }
    const tk = tokenizeWith(tokenizer, text); if (!tk.length) return [];
    const forms = tk.map((t) => t.form); const tags = sorts?.(forms) ?? null;
    // a word the dictionary enters as a form of another, where its place takes that reading (word-sorts.js), is parsed as that other word; its row keeps what was written and says what it was read as
    let rows = analyse(model, tags?.forms ?? forms, tags, false, tags?.base ?? null); if (tags?.readAs?.size) rows = rows.map((r, i) => (tags.readAs.has(i) ? { ...r, form: forms[i], formOf: tags.readAs.get(i), readAs: tags.forms[i], ...(`${tags.forms[i].toLowerCase()}|${r.upos}` in model.lexicon.form ? {} : { lemma: tags.forms[i] }), ...(low(r) === String(r.lemma).toLowerCase() ? marksByLemma(model.lexicon, forms[i], r.lemma, r.upos, { basis: "read as its lemma" }) : {}) } : r));   // the word it is a form of is the lemma, unless the trees know that word as a form itself ("wuz" of "was", of "be")
    // where the place had already given the sort, the word was parsed as written and only its lemma is the dictionary's; if the trees know the other word as a form itself ("wuz" of "was", of "be"), its lemma and marks are taken
    if (tags?.lemmaOf?.size) rows = rows.map((r, i) => { const of = tags.lemmaOf.get(i); if (!of) return r; const known = model.lexicon.form[`${of.toLowerCase()}|${r.upos}`]?.split("\t"); return known && known[0] !== of ? { ...r, lemma: known[0], feats: known[1] || r.feats, formOf: of } : { ...r, ...marksByLemma(model.lexicon, r.form, of, r.upos, { lemma: r.lemma, basis: "dictionary" }), lemma: of, formOf: of }; });
    return placed(nobodyDid(mendRows(tags?.unmet?.size ? rows.map((r, i) => (tags.unmet.has(i) ? asSomeoneElse(r) : r)) : rows, tags?.heldName ?? null), { count: model.firstWord?.unmet, alone: model.firstWord?.alone, may: tags?.may, met: tags?.met, marks: (w, g) => lemmaAndFeats(model.lexicon, w, g) }), tk);   // a tie taken into a name, a doer taken for the one done to: mended (word-sorts.js mendRows)
  }
  /** up to k readings of one sentence, best first: the parser's beam over the same tags (k = 1 is rowsOf) */
  function rowsOfK(text, k = 1) {
    const tk = tokenizeWith(tokenizer, text); if (!tk.length) return [];
    return k > 1 ? analyseK(model, tk.map((t) => t.form), k).map((x) => placed(x.rows, tk)) : [rowsOf(text)];
  }
  // the figures a span says, each with the unit or counted noun right after it (a pack that declares endFigures)
  function figuresIn(rows, ws) {
    const unitAt = (r) => (r ? LEX.unitOf(r.form) : null);
    const approx = (L.approxText ?? []).some((p) => ` ${rows.map(low).join(" ")} `.includes(` ${p} `));
    return ws.flatMap((w) => {
      // one number said by one word: a range or a number glued to a unit is the figure binder's to read, not an end's
      const n = LEX.numberOf(w.form), v = n ? (n.hi == null && !n.unit ? n.value : null) : LEX.scaleOf(w.form); if (v == null) return [];
      const next = rows.find((r) => r.id === w.id + 1), after = rows.find((r) => r.id === w.id + 2);
      // a bare year is a date, not a measure of anything
      if (/^\d{4}$/.test(w.form) && v >= 1000 && v <= 2100 && !unitAt(next)) return [{ v, measure: "date", base: v, approx: false }];
      // "100 degrees Celsius": the scale word after the degree word names the scale
      const U = (L.degree?.has(low(next)) && unitAt(after)) || unitAt(next);
      const counted = !U && next && /^(NOUN|PROPN)$/.test(next.upos) ? lem(next) : null;
      return [{ v, measure: U ? U[0] : counted ? `count:${counted}` : "count", base: U ? (v + (U[2] ?? 0)) * U[1] : v, approx }];
    });
  }
  // the lemma of a superlative a span says ("the hottest planet" → hot): the parser's Degree=Sup, else the pack's regular superlative ending
  // on an adjective whose lemma drops it
  const superlativeIn = (ws) => { const w = ws.find((x) => x.upos === "ADJ" && (feat(x, "Degree=Sup") || (L.superlativeEnding && low(x).endsWith(L.superlativeEnding) && lem(x) !== low(x)))); return w ? lem(w) : null; };
  const endOf = (rows, id, text) => {
    if (!id) return null; const head = rows.find((r) => r.id === id), ws = spanOf(rows, id);
    const agentN = kidsOf(rows, id).find((k) => /^nmod/.test(k.deprel) && hasCase(rows, k, L.agent));
    let d = 0; const inside = new Set(); for (const r of rows) { if (r.form === "(") d++; else if (r.form === ")") d = Math.max(0, d - 1); else if (d > 0) inside.add(r.id); }
    const inBr = ws.map((w) => inside.has(w.id));
    const names = ws.filter((w, k) => w.upos === "PROPN" && !inBr[k]).map(low).filter((n) => !L.titles.has(n.replace(/\.$/, ""))), aliases = ws.filter((w, k) => /^(PROPN|NOUN|X)$/.test(w.upos) && inBr[k]).map(low);
    return { text: ws.map((w) => w.form).join(" "), ids: ws.map((w) => w.id), hid: id, head: head.upos === "PROPN" ? low(head) : key(head), heads: head.upos === "PROPN" ? [low(head)] : keysOf(head, rows), sup: L.superlativeEnds ? superlativeIn(ws) : null, names, aliases,
      keys: ws.filter((w) => /^(NOUN|PROPN|ADJ)$/.test(w.upos) && !L.titles.has(low(w))).map((w) => (w.upos === "PROPN" ? low(w) : key(w))),
      figs: L.endFigures ? figuresIn(rows, ws) : [], quant: ws.map((w) => entryOf(L.quant, low(w))).find(Boolean) ?? null, agent: agentN ? endOf(rows, agentN.id, text) : null,
      nmods: kidsOf(rows, id).filter((k) => (/^nmod(:poss)?$/.test(k.deprel) && k !== agentN) || (k.deprel === "conj" && /^(NOUN|PROPN|ADJ|NUM)$/.test(k.upos))).map((k) => ({ ...endOf(rows, k.id, text), conj: k.deprel === "conj" })) };
  };

  // MEMBERSHIP, a closed shape: "X is one of the Ys" has a number as the copula's head and the kind as its partitive dependent (UD: cop + nmod
  // with case). The claim it states is be(X, Ys), the same as "X is a Y". Read where the pack names its partitive word
  const memberKind = (rows, r) => (L.partitive?.size && r.upos === "NUM" && kidsOf(rows, r.id).some((k) => k.deprel === "cop") ? kidsOf(rows, r.id).find((k) => k.deprel === "nmod" && /^(NOUN|PROPN)$/.test(k.upos) && kidsOf(rows, k.id).some((c) => c.deprel === "case" && L.partitive.has(low(c)))) ?? null : null);
  // TIME, AS A READING STATES IT. A year is a time of the fact only when the whole adjunct is a bare POINT, in the pack's own words ("in 1900",
  // "on March 3, 2010"): "since 2010" opens an interval, "by 2020" is a deadline, "according to the 2008 report" dates the saying. Those stay
  // unstated. The words are the pack's (pointTime: the point prepositions, a lead such as "the year", the ordinal endings; its months)
  function pointYear(text) {
    const P = L.pointTime; if (!P) return null;
    const w = String(text ?? "").toLowerCase().split(/\s+/).filter((x) => x && !/^[.;:,]+$/.test(x)).map((x) => x.replace(/[.;:,]+$/, ""));
    let i = 0; const ordinal = (x) => { const e = P.ordinals.find((o) => x.endsWith(o)); const d = e ? x.slice(0, -e.length) : x; return /^\d{1,2}$/.test(d); };
    if (!P.prepositions.has(w[i++])) return null;
    if (P.lead.every((x, k) => w[i + k] === x)) i += P.lead.length;
    if (i < w.length - 1 && ordinal(w[i])) i++;
    if (i < w.length - 1 && L.months.has(w[i])) i++;
    if (i < w.length - 1 && ordinal(w[i])) i++;
    return i === w.length - 1 && /^(1\d{3}|2[01]\d{2})$/.test(w[i]) ? w[i] : null;
  }
  const yearsOf = (texts) => { const ys = [...new Set(texts.map(pointYear).filter(Boolean))].sort(); return ys.length ? ys : null; };

  // ante: the page's current topic (an end), for a subject the sentence leaves to its page: a third-person pronoun ("Elle se jette …",
  // "Er besteht aus …") or, in a language that drops subjects, none at all ("Se encuentra en los Andes", Japanese topic carried over)
  function propositionsOf(text, rows, ante = null) {
    const framed = new Set(), out = [], byId = (id) => rows.find((r) => r.id === id);
    const ANTE = { id: -1, upos: "PRON", form: "", lemma: "", deprel: "nsubj", head: -2 };
    let anteNow = null;
    const endFor = (x) => (x === ANTE ? anteNow : x ? endOf(rows, x.id, text) : null);
    const personal = (r) => !!r && r.upos === "PRON" && !(feat(r, "PronType=Rel")) && !feat(r, "Person=1") && !feat(r, "Person=2") && (feat(r, "PronType=Prs") || L.pronouns?.has(low(r))) && (L.pronouns?.has(low(r)) ?? true);
    // a pack that names its relative pronouns is believed over position: "the man you saw" has no relative pronoun, and "you" is not one
    const relPron = (r) => r && (feat(r, "PronType=Rel") || (L.relatives?.size ? L.relatives.has(low(r)) : r.upos === "PRON" && /relcl/.test(byId(r.head)?.deprel ?? "")));
    const reported = (v) => { let x = v; for (let i = 0; i < 6 && x; i++) { const h = byId(x.head); if (!h) return false; if (/^(ccomp|parataxis)$/.test(x.deprel) && L.report.has(lem(h))) return true; x = h; } return false; };
    const subjOf = (v, d = 0) => {
      if (!v || d > 4) return null;
      const s0 = kidsOf(rows, v.id).find((k) => /^nsubj/.test(k.deprel));
      if (s0 && relPron(s0)) { let x = v; for (let i = 0; i < 4 && x; i++) { if (/relcl/.test(x.deprel) || x.deprel === "acl") return byId(x.head); if (x.deprel !== "conj") break; x = byId(x.head); } return s0; }
      if (s0) return s0;
      if (v.deprel === "conj" || /^(advcl|xcomp)$/.test(v.deprel)) return subjOf(byId(v.head), d + 1);
      if (/^acl/.test(v.deprel) && !/relcl/.test(v.deprel)) return byId(v.head);
      return null;
    };
    // a negator; one that needs a partner (French "pas", "plus") only beside it; also one fixed under the copula (Japanese "ではない")
    const isNeg = (k, sibs) => (L.neg.has(low(k)) || L.neg.has(lem(k))) && !(L.negNeedsNe?.has(low(k)) && !sibs.some((x) => L.ne?.has(low(x))));
    const negOwn = (x) => { const ks = kidsOf(rows, x.id), all = [...ks, ...ks.filter((k) => /^(cop|case|aux)$/.test(k.deprel)).flatMap((k) => kidsOf(rows, k.id))];
      return all.some((k) => (feat(k, "Polarity=Neg") && !/^(det)$/.test(k.deprel)) || (/^(advmod|aux|neg|discourse|fixed|mark)$/.test(k.deprel) && isNeg(k, all)))
      || kidsOf(rows, x.id).some((k) => /^(nsubj|obj)/.test(k.deprel) && kidsOf(rows, k.id).some((c) => c.deprel === "det" && (L.neg.has(low(c)) || entryOf(L.quant, low(c)) === "none")));
    };
    // the clause's tense. finiteTense (a pack's choice): the FINITE word says it ("has been attacked" is present, "was attacked" past), a
    // participle's own tense only when no word is finite; the pack's future auxiliaries ("will") before either. Else: any word's Tense
    function tenseOf(ws) {
      if (L.finiteTense) {
        if (ws.some((w) => /^aux/.test(w.deprel) && L.future?.has(lem(w)))) return "future";
        const fin = ws.filter((w) => feat(w, "VerbForm=Fin")), said = fin.length ? fin : ws;
        return said.some((w) => feat(w, "Tense=Past")) ? "past" : said.some((w) => feat(w, "Tense=Fut")) ? "future" : "present";
      }
      return ws.some((w) => feat(w, "Tense=Past") || (L === PACKS.ja && /^(た|だっ)$/.test(low(w)))) ? "past" : ws.some((w) => feat(w, "Tense=Fut")) ? "future" : "present";
    }
    function hedged(w) { return feat(w, "Mood=Cnd") || L.modal.has(lem(w)) || L.modal.has(low(w)); }
    for (const v of rows) {
      const kind = memberKind(rows, v);
      if (!/^(VERB|AUX|ADJ|NOUN|PROPN)$/.test(v.upos) && !kind) continue;
      const ks = kidsOf(rows, v.id), cop = ks.find((k) => k.deprel === "cop");
      // a verb: lexical, or an adjective; an auxiliary standing as its clause's own predicate ("I have.") where the pack says it states one
      const verbal = /^(VERB|ADJ)$/.test(v.upos) || (L.auxPredicates && v.upos === "AUX");
      if (!cop && !verbal) continue;
      // a verb that only carries another ("suelen ser más grandes", "pourrait entrer"): the claim is its complement's. A pack with carrierClaims
      // ("They intend to leave") gives the carrying verb its own claim too, and its complement is then neither main nor denied by it
      if (!L.carrierClaims && !cop && ks.some((k) => k.deprel === "xcomp" && (/^(VERB|ADJ)$/.test(byId(k.id)?.upos))) && !ks.some((k) => /^obj/.test(k.deprel))) continue;
      const carrier = !L.carrierClaims && v.deprel === "xcomp" ? byId(v.head) : null;
      const neg = negOwn(v) || (v.deprel === "conj" && !ks.some((k) => /^nsubj/.test(k.deprel)) && negOwn(byId(v.head) ?? { id: -1 })) || (!!carrier && negOwn(carrier));
      const auxes = ks.filter((k) => /^(aux|aux:pass|cop)$/.test(k.deprel));
      // a conjoined verb with no auxiliary of its own shares its head's ("has lost and found", "may rise and fall")
      const shared = L.finiteTense && v.deprel === "conj" && !auxes.length && !feat(v, "VerbForm=Fin") ? kidsOf(rows, v.head).filter((k) => /^(aux|aux:pass)$/.test(k.deprel)) : [];
      const passive = ks.some((k) => /^(aux:pass|nsubj:pass|expl:pass)$/.test(k.deprel)) || (v.deprel === "conj" && kidsOf(rows, v.head).some((k) => k.deprel === "aux:pass")) || (L === PACKS.ja && auxes.some((k) => /^(れる|られる)$/.test(lem(k))));
      const mainClause = v.head === 0 || (v.deprel === "conj" && byId(v.head)?.head === 0);
      const finite = [v, ...auxes].some((w) => feat(w, "VerbForm=Fin")) || !!cop || L === PACKS.ja;
      let subj = subjOf(v);
      // a pronoun stands for the nearest earlier subject; a subject left out stands for the page's own subject (an encyclopedia's sentences
      // are about their article: "Se encuentra en los Andes", Japanese sentences that carry their topic)
      if (ante && personal(subj) && (ante.last ?? ante.title)) { subj = ANTE; anteNow = ante.last ?? ante.title; }
      else if (ante && !subj && mainClause && L.proDrop && finite && /^(VERB|AUX|ADJ|NOUN|PROPN)$/.test(v.upos) && (ante.title ?? ante.last)) { subj = ANTE; anteNow = ante.title ?? ante.last; }
      let obj = ks.find((k) => k.deprel === "obj") ?? null, iobj = ks.find((k) => k.deprel === "iobj") ?? null;
      // a recipient with no thing given is the second end ("she told the council"), where the pack says so
      if (!obj && iobj && L.loneRecipientIsObject) { obj = iobj; iobj = null; }
      if (obj && relPron(obj) && /relcl/.test(v.deprel)) obj = byId(v.head);
      const inClause = (r) => { let x = r; for (let i = 0; i < 4 && x; i++) { if (x.head === v.id) return true; if (/^(acl|acl:relcl|advcl|ccomp|conj)$/.test(x.deprel)) return false; x = byId(x.head); } return false; };
      const agent = rows.find((r) => /^(obl|obl:agent|nmod)$/.test(r.deprel) && inClause(r) && (r.deprel === "obl:agent" || hasCase(rows, r, L.agent)));
      const tense = tenseOf([v, ...auxes, ...shared, ...(carrier ? [carrier, ...kidsOf(rows, carrier.id).filter((k) => /^aux/.test(k.deprel))] : [])]);
      const asserted = !reported(v) && ![v, ...auxes, ...shared, ...(carrier ? [carrier] : [])].some(hedged) && !(L === PACKS.en && invertedCondition(v.id, rows));
      const discourse = (k) => L.discourse.has(spanOf(rows, k.id).map(low).join("_"));
      const than = (k) => hasCase(rows, k, L.than);
      const obls = ks.filter((k) => /^(obl|obl:tmod|obl:npmod|obl:unmarked|obl:arg|nmod|advcl)$/.test(k.deprel) && k !== agent && k !== kind && !discourse(k) && (k.deprel !== "advcl" || than(k)))
        .map((k) => ({ ...endOf(rows, k.id, text), than: than(k), with: hasCase(rows, k, L.with) }));
      for (const k of ks) if (/^(obl|obl:tmod|obl:npmod|obl:unmarked|obl:arg|nmod|advcl)$/.test(k.deprel) && discourse(k)) for (const w of spanOf(rows, k.id)) framed.add(w.id);
      const base = { vid: v.id, polarity: neg ? "-" : "+", tense, asserted, OBL: obls.filter((o) => !o.with && (L.keepThanOblique || !o.than)), main: v.head === 0 || (v.deprel === "conj" && byId(v.head)?.head === 0) || (v.deprel === "xcomp" && carrier?.head === 0) };
      const conjRoot = subj && subj.deprel === "conj" ? byId(subj.head) : subj;
      const subjects = subj ? [...new Set([subj, conjRoot, ...rows.filter((r) => conjRoot && r.head === conjRoot.id && r.deprel === "conj" && /^(NOUN|PROPN)$/.test(r.upos))])].filter(Boolean) : [null];
      for (const S0 of subjects) {
        // the "than" phrase, from the tree; when the parse hung it elsewhere (AnCora's "más grandes que las ballenas …" lands on the final
        // period), from the order every comparison has: a comparative adjective, then the "than" word, then the noun it compares with
        let thanEnd = obls.find((o) => o.than);
        const comparative = v.upos === "ADJ" && (feat(v, "Degree=Cmp") || ks.some((k) => L.more.has(low(k)) || L.less.has(low(k))));
        if (!thanEnd && comparative && !L.comparisonByTree) {
          const t = rows.find((r) => r.id > v.id && (L.than.has(low(r)) || L.than.has(lem(r))));
          const n = t && rows.find((r) => r.id > t.id && /^(NOUN|PROPN|PRON)$/.test(r.upos));
          if (n && !rows.some((r) => r.id > v.id && r.id < t.id && /^(VERB)$/.test(r.upos))) thanEnd = { ...endOf(rows, n.id, text), than: true };
        }
        // a comparison: "X es más grande que Y", "X ist größer als Y", "XはYより大きい" — the adjective's key, the ends in order; "menos" reverses them
        if (v.upos === "ADJ" && thanEnd && S0 && (cop || !L.comparisonByTree)) {
          const less = ks.some((k) => L.less.has(low(k)));
          const A = endFor(S0);
          out.push({ ...base, rel: key(v), rels: keysOf(v), ARG0: less ? thanEnd : A, ARG1: less ? A : thanEnd, asym: true });
        } else if (cop && S0) out.push({ ...base, rel: "be", ARG0: endFor(S0), ARG1: endOf(rows, (kind ?? v).id, text) });
        else if (verbal && (S0 || obj)) {
          const A0 = passive ? agent : S0, A1 = passive ? S0 : obj;
          // a participle as a state, with no agent ("le Kibo est éteint"): its own adjective entry says the state ("extinct"), where the
          // verb's first sense would say an act ("éteindre: to turn off")
          const state = passive && !agent && !obj && glossary ? glossary(lang, low(v), "ADJ") : null;
          if (state && S0) { out.push({ ...base, rel: "be", ARG0: endFor(S0), ARG1: { text: v.form, head: state, names: [], aliases: [], keys: [state], figs: [], quant: null, agent: null } }); continue; }
          // a NAMING verb says the two are one ("X se llama Y", "X heißt Y", "X, denominado Y", "X, conocido como Y", "Yと呼ばれる"): its
          // subject (or, as a participle, the noun it modifies) and each name it gives, as "be" claims, which the check reads as identity
          if (S0 && (L.naming?.has(lem(v)) || L.namingAs?.has(lem(v)))) {
            const named = [...ks.filter((k) => /^(obl|obl:arg|advcl|xcomp|obj|nmod)$/.test(k.deprel) && hasCase(rows, k, L.as ?? new Set())),
              ...(L.naming?.has(lem(v)) ? ks.filter((k) => /^(obj|xcomp)$/.test(k.deprel) && !relPron(k)) : [])];
            const Ys = [...new Set(named.flatMap((y) => [y, ...rows.filter((r) => r.head === y.id && r.deprel === "conj" && /^(NOUN|PROPN)$/.test(r.upos))]))];
            if (Ys.length) { for (const Y of Ys) out.push({ ...base, rel: "be", alias: true, ARG0: endFor(S0), ARG1: endOf(rows, Y.id, text) }); continue; }
          }
          const rel = L.have.has(lem(v)) ? "have" : key(v, rows), rels = L.have.has(lem(v)) ? ["have"] : keysOf(v, rows);
          // one claim per coordinated object, as per coordinated subject
          for (const O of !passive && obj ? [obj, ...rows.filter((r) => r.head === obj.id && r.deprel === "conj" && /^(NOUN|PROPN)$/.test(r.upos))] : [A1]) {
            const B = passive ? A1 : O;
            out.push({ ...base, rel, rels, ARG0: endFor(A0), ARG1: endFor(B ?? ks.find((k) => /^(obl|obl:arg|xcomp)$/.test(k.deprel) && k.id > v.id && k !== agent && !discourse(k))), ARG2: iobj ? endOf(rows, iobj.id, text) : null, voice: passive ? "passive" : "active", asym: !!(A0 && B) });
          }
        }
        for (const w of obls.filter((o) => o.with)) if (S0) out.push({ ...base, OBL: [], rel: "have", ARG0: endFor(S0), ARG1: w, asym: true });
      }
    }
    // a NAMING PARTICIPLE the tagger reads as an adjective (AnCora: "denominado", "conocido"; the pack lists their stems): on a noun that
    // is another's appositive, that noun is the other's name ("El sector, denominado lago Mayor o Chucuito"); on a noun with names hung from
    // it, those are its names ("El sector, conocido como lago Menor o Huiñaymarca")
    const namingPart = (r) => /^(ADJ|VERB)$/.test(r.upos) && /^(amod|acl)$/.test(r.deprel) && [...(L.namingPart ?? []), ...(L.namingPartAs ?? [])].some((p) => low(r).startsWith(p));
    for (const P of rows.filter(namingPart)) {
      const N = byId(P.head); if (!N) continue;
      const conjs = (y) => [y, ...rows.filter((r) => r.head === y.id && /^(conj|appos)$/.test(r.deprel) && /^(NOUN|PROPN)$/.test(r.upos)).flatMap(conjs)];
      const own = kidsOf(rows, P.id).filter((k) => (/^(obl|obl:arg|nmod|xcomp|obj|advcl)$/.test(k.deprel) && (hasCase(rows, k, L.as ?? new Set()) || !(L.namingPartAs ?? []).some((p) => low(P).startsWith(p)))) || (k.deprel === "conj" && /^(NOUN|PROPN)$/.test(k.upos)));
      const pairs = own.length ? own.flatMap(conjs).map((y) => [N, y]) : N.deprel === "appos" && byId(N.head) ? conjs(N).map((y) => [byId(N.head), y]) : [];
      for (const [x, y] of pairs) out.push({ vid: P.id, polarity: "+", tense: "present", asserted: true, OBL: [], rel: "be", alias: true, ARG0: endOf(rows, x.id, text), ARG1: endOf(rows, y.id, text) });
    }
    for (const a of rows.filter((r) => r.deprel === "appos" && !(r.upos === "PROPN" && byId(r.head)?.upos === "PROPN" && Math.abs(r.id - r.head) <= 2))) out.push({ polarity: "+", tense: "present", asserted: true, OBL: [], rel: "be", ARG0: endOf(rows, a.head, text), ARG1: endOf(rows, a.id, text) });
    const kept = out.filter((p) => p.ARG0 || p.ARG1); kept.framed = framed;
    // the sense of a clause, for a figure said in it: the same negators, tense, hedges and reporting verbs the clause's own claim is read with
    kept.senseOf = (predId) => {
      const p = byId(predId); if (!p) return null;
      const auxes = kidsOf(rows, p.id).filter((k) => /^(aux|aux:pass|cop)$/.test(k.deprel));
      return { negated: negOwn(p), tense: tenseOf([p, ...auxes]), asserted: !reported(p) && !auxes.some(hedged), tenseOf, obliques: kidsOf(rows, p.id).filter((k) => /^(obl|obl:tmod|obl:npmod|obl:unmarked|obl:arg|nmod)$/.test(k.deprel)) };
    };
    return kept;
  }
  const keyEnd = (e) => e && { text: e.text, ids: e.ids ?? [], hid: e.hid ?? null, head: e.head, heads: e.heads ?? [e.head], sup: e.sup ?? null, names: e.names, aliases: e.aliases ?? [], keys: e.keys, figs: e.figs, quant: e.quant, agent: keyEnd(e.agent), nmods: (e.nmods ?? []).map(keyEnd), conj: !!e.conj };
  // the page's topic before a sentence: the title, then each earlier sentence's main subject in turn (a sentence whose subject is left to
  // the page keeps the topic it had)
  const topicOf = (context) => {
    if (!context) return null;
    let title = null, last = null;
    if (context.title) { const tr = rowsOf(context.title), root = tr.find((r) => r.head === 0) ?? tr[0]; if (root) title = endOf(tr, root.id, context.title); }
    for (const s of context.previous ?? []) {
      const ps = propositionsOf(s, rowsOf(s), { title, last }), m = ps.find((p) => p.main && (p.voice === "passive" ? p.ARG1 : p.ARG0));
      const subj = m && (m.voice === "passive" ? m.ARG1 : m.ARG0); if (subj && (subj.names?.length || subj.keys?.length)) last = subj;
    }
    return { title, last };
  };
  // THE SENSE A FIGURE IS SAID IN (a pack with figureSense): the clause's polarity, tense and who holds it, read from the predicate the figure
  // sits in (a negator may hang on the number itself), and the years its adjuncts name. A figure with no predicate keeps the default
  function figureSense(rows, text, f, props) {
    const none = { polarity: "+", tense: "present", asserted: true, ...(L.pointTime ? { time: null } : {}) };
    const S = L.figureSense && f.predId != null ? props.senseOf(f.predId) : null; if (!S) return none;
    const own = new Set(f.ids), onNumber = f.ids.flatMap((id) => kidsOf(rows, id)).some((k) => !own.has(k.id) && L.neg.has(low(k)));
    return { polarity: S.negated || onNumber ? "-" : "+", tense: S.tense, asserted: S.asserted, ...(L.pointTime ? { time: yearsOf(S.obliques.filter((k) => !own.has(k.id)).map((k) => endOf(rows, k.id, text)?.text)) } : {}) };
  }
  /** claimsOf(text, rows | { rows, context: { title, previous: [earlier sentences of the page] } }) */
  function claimsOf(text, opt = null) {
    const rows = Array.isArray(opt) ? opt : opt?.rows ?? rowsOf(text), ante = Array.isArray(opt) ? null : topicOf(opt?.context);
    const P = propositionsOf(text, rows, ante), bound = bindFigures(rows, LEX);
    const unread = unreadWords(rows.filter((r) => !P.framed.has(r.id)), P, bound, { isUnit: (f) => !!LEX.unitOf(f), key: (r) => (r.upos === "PROPN" ? low(r) : key(r)) });
    // every claim carries `time`, where the pack reads it: the year its own adjunct names as a point, never a year inside a participant's name
    const props = P.map((p, i) => ({ main: !!p.main, schema: "EOTClaim@1", id: `c${i + 1}`, lang, by: "grammar-ud", rel: p.rel, rels: p.rels ?? [p.rel], alias: !!p.alias, vid: p.vid ?? null, ARG0: keyEnd(p.ARG0), ARG1: keyEnd(p.ARG1), ARG2: keyEnd(p.ARG2 ?? null), OBL: (p.OBL || []).map(keyEnd), polarity: p.polarity, tense: p.tense, asserted: p.asserted, asym: !!p.asym, ...(L.pointTime ? { time: yearsOf((p.OBL ?? []).map((o) => o?.text)) } : {}) }));
    // a number that is a copula's head with a partitive kind ("one of the states") is membership, not a count of anything
    const members = new Set(rows.filter((r) => memberKind(rows, r)).map((r) => r.id));
    const figs = bound.filter((f) => !(f.ids ?? []).some((id) => members.has(id))).map((f, i) => { const ev = f.eventLemma ? rows.find((r) => lem(r) === f.eventLemma) : null; return { schema: "EOTClaim@1", id: `f${i + 1}`, lang, by: "grammar-ud", rel: "fig", main: false, ids: f.ids, ARG0: f.beingId ? keyEnd(endOf(rows, f.beingId, text)) : null, ARG1: null, OBL: [], ...figureSense(rows, text, f, P), asym: false,
      fig: { measure: f.measure.startsWith("count:") ? `count:${key(rows.find((r) => lem(r) === f.measure.slice(6)) ?? { lemma: f.measure.slice(6) })}` : f.measure, attribute: f.attribute, event: ev ? (L.have.has(f.eventLemma) ? "have" : key(ev)) : f.eventLemma, base: f.base, hiBase: f.hiBase, alts: f.alts, approx: f.approx } }; });
    return [...props, ...figs].map((c) => ({ ...c, unread }));
  }
  // recaser: the pack's own restorer of capitals ("<file>#<export>" beside this module), run before the parse by the reader that asks for it
  return { lang, rowsOf, rowsOfK, claimsOf, model, cut: (text) => tokenizeWith(tokenizer, text), recaser: L.recaser ?? null };
}

// each language's priors (the prior door's home, then what khora ships): ISO 639-3 code and treebank
export const UD_PRIORS = { es: { code: "spa", treebank: "ancora" }, fr: { code: "fra", treebank: "gsd" }, de: { code: "deu", treebank: "gsd" }, ja: { code: "jpn", treebank: "gsd" } };
// ONE DOOR (the-fold/prior-source.mjs): the home it reads (KHORA_PRIORS_DIR, else janus beside the workspace), the vendored copy beside it,
// and the priors khora ships (priors-shipped). This loader had a default of its own (native/priors, a link that dangles in a checkout).
const HOME_DIRS = () => ({ priors: PRIORS_HOME.dir, also: PRIORS_HOME.also, shipped: PRIORS_HOME.shipped });
// A caller that names a `priors` directory other than the door's own reads that directory and the cache only (unless it names `shipped` too):
// its gaps are then that home's own.
const dirsOf = ({ priors, shipped, cache }) => { const h = priors === undefined || priors === PRIORS_HOME.dir ? HOME_DIRS() : { priors, also: null, shipped: null }; return [h.priors, h.also, shipped === undefined ? h.shipped : shipped, cache].filter(Boolean); };
/** loadGrammar(lang, { priors, shipped, cache, glossary }) → the language's grammar from its priors (ud-parser-<code>-<treebank>.json.gz and
 *  ud-tokenizer-<code>.json.gz; with them, when held, unimorph-<code>-pos.json.gz, clusters-<code>.json.gz, morphology-<code>.json), or null
 *  when a parser or a tokenizer is missing: that language is a typed gap (codecStatus says which file) */
// THE ISTHMUS (native/docs/THE-ISTHMUS.md): any language whose codec is on this machine is read, not only the four above. A codec is committed
// to the priors when its treebank's licence allows it; one that does not is POINTED AT by janus's manifest (priors/ud-codecs.json) and vendored
// on the machine that uses it into the local codec cache ($FOLD_UD_CODECS, else ~/.fold/ud-codecs) — janus scripts/vendor-ud-codec.mjs, run by
// janus nl-eot.mjs on first use. This module reads both places as data; it never runs the vendoring (khora imports janus nowhere).
export const codecCache = () => process.env.FOLD_UD_CODECS || join(homedir(), ".fold", "ud-codecs");
// A STEM THE LANGUAGE GATE PLACES THAT IS NOT THE CODEC'S OWN CODE (found 2026-11-29, gǔ: the chat said "no reader" for both, and the codecs were on disk): the gate's Persian stem is the macrolanguage `fas` and its codec is
// filed under `pes` (ud-parser-pes-persian-perdt); its Simplified Chinese stem is `cmn-hans` and the codec is `cmn` (ud-parser-cmn-chinese-gsdsimp, trained on the simplified treebank). Each alias is a file that exists.
const CODE_ALIAS = Object.freeze({ fas: "pes", "cmn-hans": "cmn" });
const codeOf = (lang) => {
  const s = String(lang ?? "").toLowerCase();
  const base = UD_PRIORS[s] ? UD_PRIORS[s].code : /^[a-z]{3}$/.test(s) || s === "cmn-hans" ? s : stemOf(s) ?? null;   // regex-ok: an ISO 639-3 code shape, not language
  return base ? CODE_ALIAS[base] ?? base : null;
};
const findCodecFile = (dirs, pred) => { for (const d of dirs) { try { const f = readdirSync(d).find(pred); if (f) return join(d, f); } catch { /* an absent dir holds nothing */ } } return null; };
const _codecManifests = new Map();
/** heldCodecs() → every code this machine can read: a parser AND a tokenizer in one of the codec directories */
export function heldCodecs({ priors, shipped, cache = codecCache() } = {}) {
  const parsers = new Set(), tokenizers = new Set();
  for (const d of dirsOf({ priors, shipped, cache })) {
    let names = []; try { names = readdirSync(d); } catch { continue; }
    for (const f of names) {
      if (f.startsWith("ud-parser-") && f.endsWith(".json.gz")) parsers.add(f.slice("ud-parser-".length).split("-")[0]);
      else if (f.startsWith("ud-tokenizer-") && f.endsWith(".json.gz")) tokenizers.add(f.slice("ud-tokenizer-".length, -".json.gz".length));
    }
  }
  return [...parsers].filter((c) => tokenizers.has(c)).sort();
}
/** codecStatus(lang) → what this machine holds for the language's codec, which file is missing, and where its source is when it is pointed at
 *  (never fetched here). Held means it can read: a parser AND a tokenizer. */
export function codecStatus(lang, { priors, shipped, cache = codecCache() } = {}) {
  const code = codeOf(lang);
  if (!code) return { code: null, held: false, why: `no ISO 639-3 code for ${lang}` };
  const dirs = dirsOf({ priors, shipped, cache });
  const parser = findCodecFile(dirs, (f) => f.startsWith(`ud-parser-${code}-`) && f.endsWith(".json.gz")), tokenizer = findCodecFile(dirs, (f) => f === `ud-tokenizer-${code}.json.gz`);
  const held = Boolean(parser && tokenizer), home = priors ?? PRIORS_HOME.dir;
  if (!_codecManifests.has(home)) { let m = null; try { m = JSON.parse(readFileSync(join(home, "ud-codecs.json"), "utf8")); } catch { /* no manifest: nothing is pointed at */ } _codecManifests.set(home, m); }
  const row = _codecManifests.get(home)?.codecs?.[code] ?? null;
  const why = held ? null
    : parser ? `${code} has a UD parser but no tokenizer (ud-tokenizer-${code}.json.gz): its text is not cut into words, so it is read bare; native/scripts/train-ud-tokenizer.mjs builds one from the treebank`
    : row && !row.redistribute ? `${code}'s codec is pointed at (${row.licence}, not redistributed): vendor it with janus scripts/vendor-ud-codec.mjs ${code} (janus nl-eot.mjs does on first use)` : `no UD codec is filed for ${code}`;
  return { code, held, pointed: row ? !row.redistribute : null, licence: row?.licence ?? null, source: row?.source?.repo ?? null, why };
}

// one grammar per set of files: a model is tens of megabytes of weights, loaded once a process
const _loaded = new Map();
// THE FEATURE TABLES ONLINE. A release (MANIFEST.json + ud-featctx-<code>.json.gz) at $FOLD_FEATCTX_URL is read ONCE per language, checked against the manifest's sha256, and kept in the codec cache; after that
// it is read from disk. Nothing is fetched unless that variable is set (a person's yes to the download), and a failed or mismatched fetch is a typed gap: the language is read without the table.
async function fetchFeatPlace(code, cache) {
  const base = process.env.FOLD_FEATCTX_URL.replace(/\/$/, ""), name = `ud-featctx-${code}.json.gz`, dest = join(cache, name);
  try {
    const m = (await (await fetch(`${base}/MANIFEST.json`)).json()).find((x) => x.code === code && x.status === "released"); if (!m) return null;
    const buf = Buffer.from(await (await fetch(`${base}/${name}`)).arrayBuffer());
    if (createHash("sha256").update(buf).digest("hex") !== m.sha256) return null;
    mkdirSync(cache, { recursive: true }); writeFileSync(dest, buf);
    return JSON.parse(gunzipSync(buf));
  } catch { return null; }
}
export async function loadGrammar(lang, { priors, shipped, cache = codecCache(), glossary = null } = {}) {
  const code = codeOf(lang); if (!code) return null;
  const P = UD_PRIORS[lang] ?? Object.values(UD_PRIORS).find((x) => x.code === code) ?? null;
  const dirs = dirsOf({ priors, shipped, cache });
  const m = findCodecFile(dirs, (f) => (P ? f === `ud-parser-${P.code}-${P.treebank}.json.gz` : f.startsWith(`ud-parser-${code}-`) && f.endsWith(".json.gz")));
  const named = (n) => findCodecFile(dirs, (f) => f === n);
  const t = named(`ud-tokenizer-${code}.json.gz`), lx = named(`unimorph-${code}-pos.json.gz`), cl = named(`clusters-${code}.json.gz`), mo = named(`morphology-${code}.json`);
  if (!m || !t) return null;
  const pack = PACKS[lang] ? lang : iso1Of(code) ?? lang;
  const id = JSON.stringify([pack, m, t, lx, cl, mo, named(`contractions-${code}.json`)]);
  if (!glossary && _loaded.has(id)) return _loaded.get(id);
  // openModelFile keeps the parser's index in a compiled cache; the clusters are read only by a model trained with them
  const file = await openModelFile(m);
  const model = file.load({ lex: lx ? await loadLexiconFile(lx) : null, clusters: file.meta?.clusters && cl ? await loadClustersFile(cl) : null, morphology: mo ? await readJsonMaybeGz(mo) : null });
  // the verbal features this language's treebank gives a word IN ITS PLACE in the parse (feature-place.js), filed beside the parser when it is held; absent, the reading is the lexicon's alone
  const fp = findCodecFile(featctxDirs(), (f) => f === `ud-featctx-${code}.json.gz`);   // the one door's list of table homes (prior-source.mjs), not a lookup of this module's own
  if (fp) model.featPlace = await readJsonMaybeGz(fp);
  // what the forms that are their own lemma took in the same trees (scripts/build-featctx.mjs), filed beside the place table; absent, a lemma is read by its ending as before (feature-place.js weigh)
  const lf = fp ? findCodecFile(featctxDirs(), (f) => f === `ud-lemmaform-${code}.json`) : null; if (lf) model.featPlace = { ...model.featPlace, lemmaForm: (await readJsonMaybeGz(lf)).lemmaForm };
  else if (process.env.FOLD_FEATCTX_URL) model.featPlace = await fetchFeatPlace(code, cache);
  // what the trees count about predicates (ud-parser.js tagSaid; tables/predicate-witness.json): absent for a language, its tagger reads alone and the grammar says so
  model.predicate = predicateTable()?.languages?.[code] ?? null;
  model.understood = understoodTable()?.languages?.[code] ?? null;
  model.short = shortTable()?.languages?.[code] ?? null;   // what the trees count about agreement and short sayings (ud-parser.js subjectAgreement; scripts/build-short-sayings.mjs)
  // the fruit of the poison tree (the-fold/mode.mjs): what non-commercial things a reading by this codec rests on, each with its licence. The codec's own trees are looked up in the repo's
  // inventory of treebank licences; one that is not there is `licenceUnread` (said, not guessed). The tables are added below, where they are loaded.
  { const tb = model.meta?.treebank ?? null, lic = tb ? treebankLicence(tb) : null; model.noncommercial = lic && isNonCommercial(lic) ? [{ what: `codec learned from ${tb}`, licence: lic }] : []; model.licenceUnread = tb && !lic ? [`codec learned from ${tb}`] : [];
    // TERMS (pharos lib/terms.mjs; the owner, 2026-12-29): everything this codec's reading rests on, open or not, each with its licence, where that was read, the hash of the very trees it was
    // learned from, and whom to credit. Attribution carries down like any other term: a belief made of this reading owes the makers of these trees their credit.
    model.terms = tb ? [{ what: `codec learned from ${tb}`, licence: lic ?? "unread", readFrom: lic ? "bank/SOURCES-treebanks.jsonl" : null, sha256: model.meta?.sha256 ?? null, credit: { by: `the makers of ${tb}`, publisher: "Universal Dependencies", title: tb, url: `https://github.com/UniversalDependencies/${tb}` } }] : []; }
  model.longEndings = longEndTable()?.languages?.[code] ?? null;   // endings of four to six letters that nearly always carry the same features (ud-parser.js longEnding; scripts/build-long-endings.mjs)
  model.inwordDenial = inwordTable()?.languages?.[code] ?? null;   // the pieces that stand almost only in words the trees mark as denied (ud-parser.js inwordDenial; scripts/build-inword-denial.mjs)
  if (model.longEndings?.endings && isNonCommercial(model.longEndings.licence)) model.noncommercial.push({ what: "tables/nc/long-endings.json", licence: model.longEndings.licence });
  if ((model.inwordDenial?.pieces || model.inwordDenial?.starts) && isNonCommercial(model.inwordDenial.licence)) model.noncommercial.push({ what: "tables/nc/inword-denial.json", licence: model.inwordDenial.licence });
  for (const [T, name, used] of [[model.longEndings, "long-endings.json", !!model.longEndings?.endings], [model.inwordDenial, "inword-denial.json", !!(model.inwordDenial?.pieces || model.inwordDenial?.starts)]]) if (used) model.terms.push({ what: `tables/${isNonCommercial(T.licence) ? "nc/" : ""}${name}: ${code}`, licence: T.licence ?? "unread", readFrom: "the table's own entry for this language", credit: { by: T.from ?? null, publisher: "Universal Dependencies" } });
  model.asking = askingTable()?.languages?.[code] ?? null;
  model.firstWord = firstTable()?.languages?.[code] ?? null;   // what a first word never met is, straight before its doing (word-sorts.js nobodyDid; scripts/build-first-word.mjs)
  model.lone = loneTable()?.languages?.[code] ?? null;   // whether a verb's only noun is its subject, as the trees count it (ud-parser.js loneDoer; scripts/build-lone-argument.mjs)
  model.fused = fusedTable()[code] ?? null;
  if (model.fused) { const nc = isNonCommercial(model.fused.licence); if (nc) model.noncommercial.push({ what: "tables/nc/fused-mood.json", licence: model.fused.licence }); model.terms.push({ what: `tables/${nc ? "nc/" : ""}fused-mood.json: ${code}`, licence: model.fused.licence ?? "unread", readFrom: "the table's own entry for this language", credit: { by: model.fused.from ?? null, publisher: "Universal Dependencies" } }); }
  model.helperMood = helperMoodTable()?.languages?.[code]?.helpers ?? null;
  const parts = numberPartsTable()?.languages?.[code] ?? null, cutter = loadTokenizer(await readJsonMaybeGz(t), { numberParts: parts });
  if (parts && cutter.numbersWhole) model.terms.push({ what: `tables/number-parts.json: ${code}`, licence: parts.licence ?? "unread", readFrom: "the table's own entry for this language", credit: { by: parts.from ?? null, publisher: "Universal Dependencies" } });
  if (cutter.piecesLicence?.noncommercial) model.noncommercial.push({ what: `cutting pieces for ${code} (tables/nc/)`, licence: cutter.piecesLicence.licence });
  // the endings the trees cut off words of a class (contractions prior), for a word never met whole (ud-tokenize.js cutBound); the classes are those of the words met
  const cn = named(`contractions-${code}.json`), ps = cn ? named(`pos-${code}.json`) : null, bound = ps ? await readJsonMaybeGz(cn) : null;
  const boundLicence = bound?.licenceNotice?.split(", ").find((x) => x.startsWith("CC "))?.split(". ")[0] ?? model.terms[0]?.licence ?? "unread";   // the prior's own notice says it; with none, the licence of the trees both were learned from
  if (bound?.suffixes?.length && (nonCommercial() || !isNonCommercial(boundLicence))) { cutter.bound = { suffixes: [...bound.suffixes].sort((x, y) => y.affix.length - x.affix.length), posPrior: await readJsonMaybeGz(ps) }; const what = `bound endings for ${code} (contractions-${code}.json)`;
    if (isNonCommercial(boundLicence)) model.noncommercial.push({ what, licence: boundLicence }); model.terms.push({ what, licence: boundLicence, readFrom: bound.licenceNotice ? "the prior's own header" : "as the codec's trees" }); }
  if (cutter.piecesLicence) model.terms.push({ what: `cutting pieces for ${code} (tables/${cutter.piecesLicence.noncommercial ? "nc/" : ""})`, licence: cutter.piecesLicence.licence ?? "unread", readFrom: "the table's own header" });
  const g = makeGrammar(pack, { model, tokenizer: cutter, glossary });
  if (!PACKS[pack]) g.packGap = `no closed-class pack is filed for ${lang}: its rows are read, its claims carry no negators, months, units or naming verbs`;
  g.parser = { file: m, treebank: model.meta?.treebank ?? null, tokenizer: t };
  g.setFeatPlace = (table) => { model.featPlace = table; };   // for experiments that compare tables (Panini hypercube/transfer.mjs): null reads without one
  // WHICH WORDS DENY, by this codec's own treebank: the negative feature its lexicon files a form under, per word class, or null. For rows another parser
  // made without the mark (the neural English reader leaves "never" and "nowhere" unmarked). A giver's annotation, never a word list.
  g.negatorMark = (form, upos) => model.lexicon?.form?.[`${String(form ?? "").toLowerCase()}|${upos}`]?.split("\t")[1]?.split("|").find((f) => f === "Polarity=Neg" || f === "PronType=Neg") ?? null;
  // what this reading does without, each a typed gap: an input the parser was TRAINED with and is not held (it still parses, worse), and an
  // unfiled pack. An absent morphology prior is read-core.mjs's own gap (no_morphology), not repeated here
  g.gaps = Object.freeze([
    ...(file.meta?.lexicon && !lx ? [{ gap: "no_parser_lexicon", stem: code, detail: `unimorph-${code}-pos.json.gz absent: the tagger was trained with it and reads without it` }] : []),
    ...(file.meta?.clusters && !cl ? [{ gap: "no_parser_clusters", stem: code, detail: `clusters-${code}.json.gz absent: the parser was trained with it and reads without it` }] : []),
    ...(g.packGap ? [{ gap: "no_pack", stem: code, detail: g.packGap }] : []),
    ...(!model.predicate ? [{ gap: "no_predicate_witness", stem: code, detail: `tables/predicate-witness.json holds nothing for ${code}: a sentence its tagger leaves with no verb stays as the tagger read it (scripts/build-predicate-witness.mjs learns it from the language's trees)` }] : []),
    ...(!model.short ? [{ gap: "no_short_sayings", stem: code, detail: `tables/short-sayings.json holds nothing for ${code}: a finite verb does not take its subject's number and person (scripts/build-short-sayings.mjs counts it from trees)` }] : []),
    ...(!model.helperMood ? [{ gap: "no_helper_mood", stem: code, detail: `tables/helper-mood.json lists no helper for ${code}: a predicate carried by a helper that writes no mood carries no mark of it (reading/helper-mood.mjs counts it from the language's trees)` }] : []),
    ...(!model.understood ? [{ gap: "no_understood_subject", stem: code, detail: `tables/understood-subject.json holds nothing for ${code}: a predicate that shares its subject carries none on its row (scripts/build-understood-subject.mjs counts it from trees that write the enhanced layer)` }] : []),
    ...(!model.featPlace ? [{ gap: "no_feature_place", stem: code, detail: `ud-featctx-${code}.json.gz not found in ${featctxDirs().join(", ")}: a plain past tense may be read as a participle. Panini publishes it where the treebank's licence allows: gh repo clone scores-patch-points/Panini ../Panini, or set FOLD_FEATCTX_DIR / FOLD_FEATCTX_URL` }] : []),
  ]);
  if (!glossary) _loaded.set(id, g);
  return g;
}

// THE BARE READ, for any language with no codec: the words and where they stand, and nothing a parse would say. lemma = the form exactly (no
// morphology, no lowercasing); upos and deprel "_" (UD's "unspecified"); head null (0 would claim the root). The cut is the language's own
// tokenizer when it is held, else the Unicode word segmenter (giver: ICU), and the reader says which.
/** bareReader(lang, { priors, shipped, cache }) → { rowsOf(text), cut: "ud-tokenizer" | "unicode-words" } */
export async function bareReader(lang, { priors, shipped, cache = codecCache() } = {}) {
  const code = codeOf(lang);
  const file = code ? findCodecFile(dirsOf({ priors, shipped, cache }), (f) => f === `ud-tokenizer-${code}.json.gz`) : null;
  let tok = null; if (file) { try { tok = loadTokenizer(await readJsonMaybeGz(file), { numberParts: numberPartsTable()?.languages?.[code] ?? null }); } catch { tok = null; } }
  const words = tok ? (text) => tokenizeWith(tok, text) : (() => {
    let seg; try { seg = new Intl.Segmenter(iso1Of(code) ?? code ?? "und", { granularity: "word" }); } catch { seg = new Intl.Segmenter("und", { granularity: "word" }); }
    return (text) => [...seg.segment(String(text ?? ""))].filter((x) => x.segment.trim()).map((x) => ({ form: x.segment, start: x.index, end: x.index + x.segment.length }));
  })();
  const rowsOf = (text) => words(text).map((t, k) => ({ id: k + 1, form: t.form, lemma: t.form, upos: "_", feats: "", head: null, deprel: "_", start: t.start, end: t.end }));
  return { rowsOf, cut: tok ? "ud-tokenizer" : "unicode-words" };
}
