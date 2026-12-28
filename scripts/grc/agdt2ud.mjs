#!/usr/bin/env node
// agdt2ud.mjs: AGDT/ALDT XML (Pedalion, Perseus) -> CoNLL-U in the conventions of UD Ancient Greek Perseus.
//   node agdt2ud.mjs [--keep-guessed-ellipsis] [--run=N] [--lcs=0.75] [--dump-pairs=tune|held] [--no-write]
//   node agdt2ud.mjs --only-clean --out=FILE   build (b) alone, without ever opening UD Perseus train (a check of provenance)
// Inputs are read as data only. Nothing is written outside <data>/converted/ (or --outdir / --out).
// TWO BUILDS.
//   (a) pedalion-train.conllu: UPOS by (postag letter, lemma), the postag -> FEATS table and the UPOS of Pedalion's 'b'
//       tag are LEARNED from grc_perseus-ud-train.conllu at run time.
//   (b) pedalion-train-clean.conllu: UPOS and FEATS come from the fixed mapping in agdt2ud-clean-map.mjs; no table is learned.
// Both use the same structural and relation rules. Those rules were CHOSEN BY READING the conventions (and counting
// them) in UD Perseus train. No hand-typed word lists. The only lemma-specific rule: the copula (lemma εἰμί with a PNOM
// dependent), required by the UD scheme; counted.
// Sentences carrying a GORMAN| word ref are dropped at read time: no other code ever sees them.
import fs from "node:fs";
import os from "node:os";
import { cleanTagger } from "./agdt2ud-clean-map.mjs";

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
// every input comes from the folder fetch.mjs fills (--data); nothing is read from one machine's own paths
const DATA = arg("data", null); if (!DATA) { console.error("--data=<folder holding pedalion/ euthyphro/ ud/> is required"); process.exit(2); }
const PED = `${DATA}/pedalion`;
const EUTH = `${DATA}/euthyphro/tlg0059.tlg001.perseus-grc1.tb.xml`;
const OUT = arg("outdir", `${DATA}/converted`);
const UD = `${DATA}/ud/UD_Ancient_Greek-Perseus/grc_perseus-ud-`;
const PROIEL = `${DATA}/ud/UD_Ancient_Greek-PROIEL/grc_proiel-ud-`;
const flag = (k) => process.argv.includes(`--${k}`);
const KEEP_GUESSED = flag("keep-guessed-ellipsis"); // default: skip verb ellipsis where one of several arguments would be promoted
const RUN = Number(arg("run", "5")); // shared-run length that excludes a training sentence (see report.json overlap)
const LCS_CUT = Number(arg("lcs", "0.75")); // share of a training sentence found in order in ONE evaluation sentence (counts at other cuts in report.json)
const ONLY_CLEAN = flag("only-clean");
const opened = new Set(); // every input file this run opened
const readText = (p) => { opened.add(p); return fs.readFileSync(p, "utf8"); };

const inc = (o, k, v = 1) => { o[k] = (o[k] || 0) + v; };
const top = (o, n = 25) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n));
const COPULA = "εἰμί".normalize("NFC");

// ── reading ────────────────────────────────────────────────────────────────
function attrs(s) { const o = {}; for (const m of s.matchAll(/([\w:.-]+)\s*=\s*(?:'([^']*)'|"([^"]*)")/g)) o[m[1]] = unescapeXml(m[2] ?? m[3]); return o; }
function unescapeXml(s) { return s.replace(/&(#x?[0-9a-fA-F]+|amp|lt|gt|quot|apos);/g, (_, e) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[e])); }
const dropped = { gorman: 0 };
function readXml(path, file) {
  const x = readText(path).replace(/<!--[\s\S]*?-->/g, "");
  const out = []; const seen = {};
  for (const m of x.matchAll(/<sentence\b([^>]*?)(\/>|>([\s\S]*?)<\/sentence>)/g)) {
    const body = m[3] ?? "";
    if (/ref\s*=\s*["']GORMAN\|/.test(body)) { dropped.gorman++; continue; } // not to be used for anything
    const a = attrs(m[1]); const words = [];
    for (const w of body.matchAll(/<word\b([^>]*?)\/?>/g)) words.push(attrs(w[1]));
    seen[a.id] = (seen[a.id] || 0) + 1;
    out.push({ file, a, words, sid: `${file}@${a.id}${seen[a.id] > 1 ? "." + seen[a.id] : ""}` });
  }
  return out;
}
function readConllu(path) {
  const out = []; let s = null;
  for (const l of readText(path).split("\n")) {
    if (!l.trim()) { if (s && s.t.length) out.push(s); s = null; continue; }
    if (!s) s = { t: [], id: null, doc: null };
    if (l.startsWith("#")) { const m = /^# sent_id = (.*)/.exec(l); if (m) s.id = m[1]; continue; }
    const c = l.split("\t"); if (c.length !== 10 || /[-.]/.test(c[0])) continue;
    s.t.push({ id: +c[0], form: c[1], lemma: c[2], upos: c[3], xpos: c[4], feats: c[5], head: +c[6], rel: c[7] });
  }
  if (s && s.t.length) out.push(s);
  return out;
}

// ── build (a): what is learned from the reference ─────────────────────────
const cleanLemma = (l) => String(l ?? "").normalize("NFC").replace(/\d+$/, "");
const majority = (o) => (o ? Object.entries(o).sort((a, b) => b[1] - a[1])[0][0] : null);
function learnedTagger(udSentences) {
  const byPosLemma = {}, byPos = {}, byLemmaRel = {}, xfeats = {}, unknown = {};
  for (const s of udSentences) for (const t of s.t) {
    const u = t.upos === "AUX" ? "VERB" : t.upos, p = t.xpos[0], l = cleanLemma(t.lemma);
    inc((byPosLemma[p + "|" + l] ??= {}), u); inc((byPos[p] ??= {}), u);
    if ("cdg".includes(p)) inc((byLemmaRel[l + "|" + t.rel] ??= {}), u), inc((byLemmaRel[l] ??= {}), u);
    xfeats[t.xpos] = t.feats;
  }
  // FEATS: a (position, letter) contributes the features present in EVERY reference postag that carries it
  const contrib = {}, carriers = {};
  for (const [x, f] of Object.entries(xfeats)) {
    const set = new Set(f === "_" ? [] : f.split("|"));
    for (let i = 1; i < 9; i++) { if (x[i] === "-") continue; const k = i + x[i]; (carriers[k] ??= []).push(x); contrib[k] = contrib[k] ? new Set([...contrib[k]].filter((v) => set.has(v))) : new Set(set); }
  }
  // a letter carried by ONE reference postag would claim that tag's every feature: it keeps only what no other letter of
  // the tag already accounts for
  const single = Object.keys(carriers).filter((k) => carriers[k].length === 1);
  for (const k of single) { const x = carriers[k][0]; for (let i = 1; i < 9; i++) { const o = i + x[i]; if (x[i] === "-" || o === k || carriers[o].length === 1) continue; for (const v of contrib[o]) contrib[k].delete(v); } }
  const featsOf = (xpos, count) => {
    const out = new Set();
    for (let i = 1; i < 9; i++) { if (xpos[i] === "-") continue; const c = contrib[i + xpos[i]]; if (!c) { if (count) inc(unknown, `pos${i + 1}=${xpos[i]}`); continue; } for (const v of c) out.add(v); }
    return out.size ? [...out].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase())).join("|") : "_";
  };
  const uposFirst = (t) => {
    const p = t.xpos[0];
    if (p === "u") return "PUNCT";
    if (p === "b") {
      const rel = t.role === "cc" ? "cc" : t.role === "mark" ? "mark" : t.role === "case" ? "case" : "advmod";
      return majority(byLemmaRel[t.lemma + "|" + rel]) ?? majority(byLemmaRel[t.lemma]) ?? (rel === "cc" ? "CCONJ" : rel === "mark" ? "SCONJ" : "ADV");
    }
    const known = majority(byPosLemma[p + "|" + t.lemma]);
    if (known) return known;
    if (p === "c") return t.role === "mark" ? "SCONJ" : "CCONJ";
    return majority(byPos[p]) ?? "X";
  };
  const featCheck = { types: 0, reproduced: 0 };
  for (const [x, f] of Object.entries(xfeats)) { featCheck.types++; if (featsOf(x, false) === f) featCheck.reproduced++; }
  return { name: "learned-from-ud-perseus-train", featsOf, uposFirst, unknown, featCheck };
}

// ── tokens ─────────────────────────────────────────────────────────────────
const BASES = new Set(["PRED", "SBJ", "OBJ", "ADV", "ATR", "PNOM", "OCOMP", "ATV", "AtvV", "AuxP", "AuxC", "AuxX", "AuxK", "AuxG", "AuxY", "AuxZ", "AuxV", "COORD", "APOS", "ExD"]);
const AUXPUNCT = new Set(["AuxX", "AuxK", "AuxG"]);
const ALLOWED_REF = new Set(["Leuven", "=E1605Leuven"]); // =E1605Leuven: a typo of Leuven in ez.xml
const isArtificial = (w) => !!(w.artificial || w.insertion_id) || /^\[\d+\]$/.test(w.form ?? "");
const isPunctForm = (f) => /^[^\p{L}\p{N}]+$/u.test(f);
// UD Perseus writes the elision mark as U+0313 after the letter; NFC maps ano teleia and the Greek question mark
const normForm = (f) => f.normalize("NFC").replace(/(?<=[\p{L}\p{M}])[’ʼ᾽᾿']/gu, "\u0313").normalize("NFC"); // NFC again: U+0313 composes with a vowel or rho

class Skip extends Error { constructor(reason, detail) { super(reason); this.reason = reason; this.detail = detail; } }

function borrowedMarker(s) {
  for (const w of s.words) {
    const r = w.ref; if (r === undefined) continue; // Perseus files carry no word refs
    const p = r.includes("|") ? r.split("|")[0] : r;
    if (p === "" || p === '""') { if (!isArtificial(w)) return "unmarked-ref"; continue; }
    if (!ALLOWED_REF.has(p)) return p;
  }
  return null;
}

function buildTree(s, stats) {
  const ids = new Map(); const nodes = [];
  for (const w of s.words) {
    if (ids.has(w.id)) throw new Skip("broken-tree:duplicate-id");
    const art = isArtificial(w);
    const raw = (w.relation ?? "").trim();
    const m = /^([A-Za-z]+?)((?:_(?:CO|AP|PA))*)$/.exec(raw);
    if (!m || !BASES.has(m[1])) throw new Skip("broken-label", raw || "(empty)");
    const n = { xid: w.id, artPos: art && /^[a-z]/.test(w.postag ?? "") ? w.postag[0] : null, art, base: m[1], co: m[2].includes("_CO"), ap: m[2].includes("_AP"), pa: m[2].includes("_PA"), kids: [], headId: w.head, pos: nodes.length };
    if (!art) {
      const form = normForm((w.form ?? "").trim());
      if (!form || /\s/.test(form)) throw new Skip("broken-form:empty-or-spaced");
      if (/G\?|^DEL$|G_L/.test(form) || (w.postag ?? "")[0] === "z" || (/G/.test(form) && /\p{Script=Greek}/u.test(form))) throw new Skip("broken-form:gap-placeholder");
      if (/^G+$/.test(form)) throw new Skip("broken-form:gap-placeholder");
      let x = w.postag ?? "";
      if (isPunctForm(form) && (x[0] === "u" || x === "" || x === '""')) x = "u--------";
      if (!/^[vnadlgcrpmiux]/.test(x) && x[0] !== "b") throw new Skip("broken-postag", x || "(empty)");
      if (x.length !== 9 || x.includes("_")) { stats.repairedPostag++; x = x.replace(/_/g, "-").slice(0, 9).padEnd(9, "-"); }
      if (!/^[a-z][a-z0-9-]{8}$/.test(x)) throw new Skip("broken-postag", w.postag);
      const punct = x[0] === "u";
      if (punct && !isPunctForm(form)) throw new Skip("broken-postag", "u-on-word");
      if (!punct && isPunctForm(form)) throw new Skip("broken-postag", "word-tag-on-punctuation");
      if (!punct && !/\p{Script=Greek}/u.test(form)) { if (!/^[\p{N}ʹ͵'’ʹ]+$/u.test(form)) throw new Skip("broken-form:non-greek"); }
      Object.assign(n, { form, lemma: punct ? form : cleanLemma(w.lemma), xpos: x, punct, origPostag: w.postag, head: null, role: null, via: null, clause: null, fn: n.base, flagPa: false });
    }
    ids.set(w.id, n); nodes.push(n);
  }
  const roots = [];
  for (const n of nodes) {
    if (n.headId === "0") { roots.push(n); continue; }
    const h = ids.get(n.headId);
    if (!h || h === n) throw new Skip("broken-tree:missing-head");
    h.kids.push(n); n.parent = h;
  }
  let reached = 0; const stack = [...roots];
  while (stack.length) { const n = stack.pop(); reached++; stack.push(...n.kids); }
  if (reached !== nodes.length) throw new Skip("broken-tree:cycle");
  if (!nodes.some((n) => !n.art && !n.punct)) throw new Skip("no-words");
  return { nodes, roots };
}

// ── restructuring ──────────────────────────────────────────────────────────
// convert(node) returns a list of results {t: token that now heads the phrase, fn: AGDT function, co, ap, pa, nested}.
const isAux = (r) => r.t.punct || ["AuxX", "AuxK", "AuxG", "AuxY", "AuxZ", "AuxV", "AuxP", "AuxC", "COORD"].includes(r.fn);
const isContent = (r) => !r.t.punct && !["AuxX", "AuxK", "AuxG", "AuxY", "AuxZ", "AuxV"].includes(r.fn) && !((r.fn === "AuxP" || r.fn === "AuxC" || r.fn === "COORD") && r.leaf);
// a result that is only an auxiliary word (particle, negation, a preposition or coordinator with nothing under it)
const auxLike = (r) => AUXPUNCT.has(r.fn) || ["AuxY", "AuxZ", "AuxV"].includes(r.fn) || (!!r.leaf && ["AuxP", "AuxC", "COORD"].includes(r.fn));
// a content-less artificial node passes its _CO flag to the words under it, never to punctuation or punctuation labels
const passCo = (kids, co) => kids.map((r) => ({ ...r, co: r.co || (co && !r.t.punct && !AUXPUNCT.has(r.fn)) }));
function hang(r, head) { r.t.head = head; r.t.fn = r.fn; if (r.pa) r.t.flagPa = true; }
const firstBy = (list) => list.reduce((a, b) => (b.t.pos < a.t.pos ? b : a));
const PROMOTE = ["PNOM", "PRED", "SBJ", "OBJ", "OCOMP", "ADV", "ATV", "AtvV", "ATR", "APOS", "ExD"];
const CLAUSAL_CHILD = new Set(["PRED", "PNOM", "SBJ", "OBJ", "OCOMP", "ADV", "ATV", "AtvV"]);
// UD promotion order for an elided noun: adjective, numeral, determiner, other nominal modifier
const NOMINAL_ORDER = { a: 0.1, m: 0.2, l: 0.3 };
function promoteRank(r) { const i = PROMOTE.indexOf(r.fn); const adverbial = r.fn === "ADV" && /^[dgcb]/.test(r.t.xpos) && !r.t.via; const nom = r.fn === "ATR" ? (r.t.via ? 0.5 : NOMINAL_ORDER[r.t.xpos[0]] ?? 0.4) : 0; return (i < 0 ? 99 : i) + (adverbial ? 0.5 : 0) + nom; }

function convert(n, st, tagger) {
  const kids = []; for (const k of n.kids) kids.push(...convert(k, st, tagger));
  const flags = { co: n.co, ap: n.ap, pa: n.pa };
  const wrap = (r, fn = r.fn) => ({ t: r.t, fn, co: flags.co || r.co, ap: flags.ap || r.ap, pa: flags.pa || r.pa, nested: r.nested });

  // a word or comma labelled AuxY/AuxZ/AuxX/AuxG/AuxK that has _CO content under it is doing the coordinator's work
  const actsAsCoordinator = !n.art && /^Aux[YZXGK]$/.test(n.base) && kids.some((r) => r.co && !r.t.punct && !auxLike(r));
  if (n.base === "COORD" || actsAsCoordinator) {
    if (actsAsCoordinator) st.auxLabelledCoordinator++;
    let members = kids.filter((r) => r.co && !r.t.punct);
    const solid = members.filter((r) => !auxLike(r));
    if (solid.length) {
      // an Aux result is a conjunct if it follows the first real conjunct ("or not"), or precedes it with the
      // coordinating word between the two ("not, but ..."); punctuation labels never are
      const first = firstBy(solid);
      const joinedBefore = (r) => !n.art && !n.punct && r.t.pos < n.pos && n.pos < first.t.pos;
      const out = members.filter((r) => auxLike(r) && (AUXPUNCT.has(r.fn) || (r.t.pos < first.t.pos && !joinedBefore(r))));
      st.auxNotConjunct += out.length; members = members.filter((r) => !out.includes(r));
      // a coordination nested here without _CO, whose function is that of the _CO members, is one of the conjuncts
      const fns = new Set(solid.map((r) => r.fn));
      const nested = kids.filter((r) => !r.co && r.nested && !r.t.punct && fns.has(r.fn));
      st.nestedCoordinationJoined += nested.length; members.push(...nested);
    }
    if (!members.length) members = kids.filter(isContent);
    if (!members.length) {
      if (n.art) return passCo(kids, flags.co);
      for (const r of kids) hang(r, n);
      return [{ t: n, fn: "COORD", leaf: true, ...flags }];
    }
    const head = firstBy(members);
    const wordCoordinator = !n.art && !n.punct;
    const wordCc = wordCoordinator || kids.some((r) => !members.includes(r) && !r.t.punct && /^[cb]/.test(r.t.xpos) && (r.fn === "AuxY" || r.fn === "COORD"));
    for (const r of members) {
      if (r === head) continue;
      hang(r, head.t); r.t.role = "conj"; r.t.asyndetic = !wordCc;
      st.conj++;
    }
    const others = kids.filter((r) => !members.includes(r));
    for (const r of others) {
      hang(r, head.t);
      // only a coordinator (this node, or one nested in it) is cc; AuxY words under it stay adverbial
      if (!r.t.punct && r.fn === "COORD") r.t.role = "cc";
      else if (!r.t.punct && !isAux(r)) st.sharedDependents++;
      if (wordCoordinator && r.fn === "AuxY" && /^[cb]/.test(r.t.xpos)) st.auxyConjunctionLeftAdverbial++;
    }
    // no coordinator word at all (comma or nothing): the first AuxY conjunction after the first conjunct is the cc
    if (!wordCoordinator && !others.some((r) => r.t.role === "cc")) {
      const c = others.filter((r) => !r.t.punct && r.fn === "AuxY" && /^[cb]/.test(r.t.xpos) && r.t.pos > head.t.pos);
      if (c.length) { firstBy(c).t.role = "cc"; st.auxyAsOnlyCoordinator++; }
    }
    if (!n.art) { n.head = head.t; n.fn = "COORD"; n.role = n.punct ? null : "cc"; if (n.punct) n.floating = true; }
    for (const r of kids) if (r.t.punct) r.t.floating = true;
    if (head.pa) head.t.flagPa = true;
    return [{ t: head.t, fn: head.fn, co: flags.co, ap: flags.ap, pa: flags.pa || head.pa, nested: true }];
  }

  if (n.base === "APOS" && kids.some((r) => r.ap && !r.t.punct)) {
    const members = kids.filter((r) => r.ap && !r.t.punct);
    const head = firstBy(members);
    for (const r of kids) { if (r === head) continue; hang(r, head.t); if (members.includes(r)) r.t.role = "appos"; if (r.t.punct) r.t.floating = true; }
    if (!n.art) { n.head = head.t; n.fn = n.punct ? "AuxX" : "AuxY"; if (n.punct) n.floating = true; }
    st.apposition++;
    return [{ t: head.t, fn: head.fn, co: flags.co, ap: false, pa: flags.pa || head.pa }];
  }

  if (!n.art && (n.base === "AuxP" || n.base === "AuxC") && !n.punct) {
    const content = kids.filter(isContent);
    if (!content.length) {
      for (const r of kids) hang(r, n);
      return [{ t: n, fn: n.base, leaf: true, ...flags }];
    }
    const main = firstBy(content);
    for (const r of kids) if (r !== main) hang(r, main.t);
    n.head = main.t; n.role = n.base === "AuxP" ? "case" : "mark";
    // the outermost wrapper decides how the phrase is related to its head
    main.t.via = n.base === "AuxC" ? "C" : main.t.via === "C" ? "C" : "P";
    st[n.base === "AuxP" ? "prepositionsToCase" : "subordinatorsToMark"]++;
    return [wrap(main)];
  }

  if (n.art) {
    const content = kids.filter(isContent);
    if (!content.length) { st.artificialDroppedNoContent++; return passCo(kids, flags.co); }
    const best = content.reduce((a, b) => (promoteRank(b) < promoteRank(a) || (promoteRank(b) === promoteRank(a) && b.t.pos < a.t.pos) ? b : a));
    for (const r of kids) if (r !== best) hang(r, best.t);
    if (n.base === "AuxP" || n.base === "AuxC") { best.t.via = n.base === "AuxC" ? "C" : "P"; st.artificialWrapper++; return [wrap(best)]; }
    // is the missing word a predicate? its own tag says so when it has one; otherwise its dependents do
    const clausal = n.artPos ? n.artPos === "v" : n.base === "PRED" || content.some((r) => CLAUSAL_CHILD.has(r.fn));
    const rivals = content.filter((r) => r.fn !== "ExD" && r.fn !== "APOS");
    if (content.length === 1) st.promotedOnlyChild++;
    else if (best.fn === "PNOM") st.promotedNominalPredicate++;
    else if (!clausal) st.promotedElidedNoun++;
    else if (rivals.length < 2) st.promotedOnlyArgument++;
    else { st.promotedAmongSeveral++; st.sentencePromotionGuess = true; }
    if (clausal) best.t.clause = "Fin";
    best.t.via = null;
    return [{ t: best.t, fn: n.base, ...flags }];
  }

  if (!n.punct && n.lemma === COPULA) {
    const preds = kids.filter((r) => r.fn === "PNOM" && !r.t.punct);
    if (preds.length) {
      const pred = firstBy(preds);
      for (const r of kids) if (r !== pred) hang(r, pred.t);
      n.head = pred.t; n.role = "cop"; n.fn = n.base;
      pred.t.clause = tagger.featsOf(n.xpos, false).match(/VerbForm=(\w+)/)?.[1] ?? "Fin";
      pred.t.predVia = pred.t.via; pred.t.via = null;
      st.copula++;
      return [{ t: pred.t, fn: n.base, ...flags }];
    }
  }

  if (n.punct) { // punctuation never keeps dependents: they pass to its parent
    n.fn = n.base; n.floating = n.base === "COORD" || n.base === "APOS";
    return [...passCo(kids, flags.co), { t: n, fn: AUXPUNCT.has(n.base) ? n.base : "AuxX", leaf: true, co: false, ap: false, pa: false }];
  }

  for (const r of kids) hang(r, n);
  return [{ t: n, fn: n.base, ...flags }];
}

const NOMINAL = new Set(["NOUN", "PRON", "DET", "NUM", "ADJ", "PROPN", "X"]);

// Relation rules follow what UD Perseus train does: ccomp and csubj only on a VERB; advcl and acl only on a VERB or on
// a word that has a cop dependent (one exception: an elided verb whose promoted word keeps a subject); vocative only in the vocative or nominative (or with no case).
function relationOf(t, kidsOf, st) {
  const h = t.head;
  if (t.punct) return "punct";
  if (t.role === "case" || t.role === "mark" || t.role === "cc" || t.role === "cop" || t.role === "appos") return t.role;
  if (t.role === "conj") return t.asyndetic && (t.upos === "VERB" || t.clause) && (h.upos === "VERB" || h.clause) && /VerbForm=Fin/.test(t.feats + (t.clause ? "VerbForm=" + t.clause : "")) ? "parataxis" : "conj";
  if (t.upos === "DET") return "det"; // the reference attaches every article as det, pronominal use included
  if (t.flagPa) return "parataxis";
  const verb = t.upos === "VERB";
  const vf = t.clause ?? t.feats.match(/VerbForm=(\w+)/)?.[1] ?? null;
  const cas = t.feats.match(/Case=(\w+)/)?.[1] ?? null;
  const headVerbal = h.upos === "VERB" || !!h.clause;
  const headNominal = !headVerbal && (h.upos === "NOUN" || h.upos === "PRON" || h.upos === "NUM");
  const deps = kidsOf.get(t) ?? [];
  const hasCop = deps.some((d) => d.role === "cop");
  // an elided verb whose promoted word keeps its own subject is still a clause (counted)
  const elidedClause = !verb && !hasCop && !!t.clause && deps.some((d) => d.fn === "SBJ");
  if (elidedClause) st.elidedClauseWithSubject++;
  const clausal = verb || hasCop || elidedClause;
  const hasDet = deps.some((d) => d.upos === "DET" && d.fn === "ATR");
  const siblings = (kidsOf.get(h) ?? []).filter((d) => d !== t);
  const phrase = () => (t.upos === "INTJ" ? "discourse" : ["ADV", "PART", "CCONJ", "SCONJ"].includes(t.upos) ? "advmod" : headNominal ? "nmod" : "obl");
  // a phrase under a subordinator is an adverbial clause only when it is a clause
  const underSubordinator = () => { if (clausal) return "advcl"; st.subordinatedNonClause++; return phrase(); };
  switch (t.fn) {
    case "AuxP": return "case";
    case "AuxC": return "mark";
    case "COORD": return "cc";
    case "AuxV": return "aux";
    case "AuxY": case "AuxZ": case "AuxG": case "AuxX": case "AuxK":
      if (t.upos === "INTJ") return "discourse";
      if (t.via === "C") return underSubordinator();
      if (t.via === "P") return "obl";
      return "advmod";
    case "PRED": return t.via === "C" ? underSubordinator() : "parataxis";
    case "SBJ":
      if (verb && (t.via === "C" || vf === "Inf" || (vf === "Fin" && !hasDet))) return "csubj";
      return "nsubj";
    case "OBJ":
      if (t.via === "C") { if (verb) return "ccomp"; if (hasCop || elidedClause) return "obj"; st.subordinatedNonClause++; return phrase(); }
      if (t.via === "P") return "obl";
      if (verb) {
        if (vf === "Inf") return deps.some((d) => d.fn === "SBJ") ? "ccomp" : "xcomp";
        if (vf === "Part") return "xcomp";
        return "ccomp";
      }
      if (t.upos === "INTJ") return "discourse";
      // a dative beside another non-dative object, a clause under a subordinator included, is the indirect object
      if (cas === "Dat" && !headNominal && siblings.some((d) => d.fn === "OBJ" && d.via !== "P" && !(d.via !== "C" && /Case=Dat/.test(d.feats)))) return "iobj";
      return "obj";
    case "ADV":
      if (t.via === "C") return underSubordinator();
      if (t.via === "P") return headNominal ? "nmod" : "obl";
      if (clausal) return "advcl";
      if (t.upos === "INTJ") return "discourse";
      if (t.upos === "ADJ") return cas === "Nom" ? "xcomp" : cas === "Acc" ? "advmod" : "obl";
      if (cas === "Nom" && t.upos !== "DET" && NOMINAL.has(t.upos)) { st.nominativeAdverbialToXcomp++; return "xcomp"; }
      if (NOMINAL.has(t.upos)) return "obl";
      return "advmod";
    case "ATR":
      if (t.via === "C") return clausal ? "acl" : "nmod";
      if (verb) return vf === "Part" ? "nmod" : "acl";
      if (hasCop && (t.upos === "NOUN" || t.upos === "PRON")) return "acl";
      if (t.upos === "NUM") return "nummod";
      // the reference calls an attributive adjective amod exactly when it has a dependent other than an article
      if (t.upos === "ADJ") return deps.some((d) => !d.punct && d.upos !== "DET") ? "amod" : "nmod";
      if ((t.upos === "ADV" || t.upos === "PART") && !t.via) return "nmod";
      if (t.upos === "INTJ") return "discourse";
      return "nmod";
    case "PNOM":
      if (t.via === "C" && verb) return "ccomp";
      if (t.upos === "ADV" || t.upos === "PART") return "advmod";
      return "xcomp";
    case "OCOMP": case "ATV": case "AtvV":
      if (t.via === "C") return underSubordinator();
      return "xcomp";
    case "APOS": return "appos";
    case "ExD":
      if (t.via === "C") return underSubordinator();
      if (t.via === "P") return "obl";
      if (t.upos === "INTJ") return "discourse";
      if (verb || t.clause) return "parataxis";
      if (t.upos === "ADV" || t.upos === "PART" || t.upos === "CCONJ") return "advmod";
      if (cas === "Acc" || cas === "Dat" || cas === "Gen") { st.obliqueExD++; return headNominal ? "nmod" : "obl"; }
      return "vocative";
    default: return "dep";
  }
}

// UD apposition runs left to right. An AGDT APOS word that precedes its head changes places with it: the earlier word
// takes the head's attachment and function, the later one becomes appos. Conjuncts, coordinators, a copula, a subject
// and everything standing before the earlier word move with the attachment.
function swapRightAppositions(toks, root, st) {
  const right = (t) => t.head && !t.punct && t.pos < t.head.pos && t.upos !== "DET" && !t.flagPa && (t.role === "appos" || (!t.role && t.fn === "APOS"));
  for (let guard = 0; ; guard++) {
    const a = toks.find(right);
    if (!a) return root;
    if (guard > toks.length * 4) throw new Skip("converter-invalid:appos-loop");
    const h = a.head;
    const moved = toks.filter((d) => d.head === h && d !== a && (d.pos < a.pos || ["conj", "cc", "cop"].includes(d.role) || d.fn === "SBJ"));
    const wrapperMoved = moved.some((d) => d.role === "case" || d.role === "mark");
    if (moved.some((d) => d.role === "cop" || d.fn === "SBJ")) st.rightApposSwappedWithClause++;
    for (const d of moved) d.head = a;
    a.head = h.head; a.fn = h.fn; a.asyndetic = h.asyndetic; a.flagPa = h.flagPa;
    a.clause = a.clause ?? h.clause; a.via = wrapperMoved ? h.via : a.via;
    a.role = h.role;
    h.head = a; h.role = "appos"; h.flagPa = false; if (wrapperMoved) h.via = null;
    if (h === root) root = a;
    st.rightApposSwapped++;
  }
}

const ROOT_ORDER = ["PRED", "PNOM", "SBJ", "OBJ", "ADV", "ATR", "OCOMP", "ATV", "AtvV", "APOS", "ExD"];
const newStats = () => ({ conj: 0, sharedDependents: 0, apposition: 0, prepositionsToCase: 0, subordinatorsToMark: 0, artificialDroppedNoContent: 0, artificialWrapper: 0, promotedOnlyChild: 0, promotedNominalPredicate: 0, promotedElidedNoun: 0, promotedOnlyArgument: 0, promotedAmongSeveral: 0, copula: 0, sentencePromotionGuess: false,
  auxLabelledCoordinator: 0, auxNotConjunct: 0, nestedCoordinationJoined: 0, auxyConjunctionLeftAdverbial: 0, auxyAsOnlyCoordinator: 0, preconjunctionToAdvmod: 0, rootMovedToEarliestVerb: 0, rightApposSwapped: 0, rightApposSwappedWithClause: 0, subordinatedNonClause: 0, nominativeAdverbialToXcomp: 0, obliqueExD: 0, elidedClauseWithSubject: 0, commaOnFollowingFunctionWord: 0, punctNoProjectiveHead: 0 });
function convertSentence(s, stats, tagger, keepGuessed = KEEP_GUESSED) {
  const { nodes, roots } = buildTree(s, stats);
  const st = newStats();
  const tops = []; for (const r of roots) tops.push(...convert(r, st, tagger));
  if (!keepGuessed && st.sentencePromotionGuess) throw new Skip("ellipsis:verb-missing-with-several-arguments");
  const toks = nodes.filter((n) => !n.art);
  let cands = tops.filter(isContent);
  if (!cands.length) cands = tops.filter((r) => !r.t.punct);
  if (!cands.length) throw new Skip("no-root");
  const rank = (r) => { const i = ROOT_ORDER.indexOf(r.fn); return i < 0 ? 99 : i; };
  let root = cands.reduce((a, b) => (rank(b) < rank(a) || (rank(b) === rank(a) && b.t.pos < a.t.pos) ? b : a));
  // among competing main predicates (PRED, or a verb under ExD; not parentheticals) the earliest is the root
  const mains = cands.filter((r) => !r.pa && !r.t.flagPa && r.t.via !== "C" && (r.fn === "PRED" || (r.fn === "ExD" && (r.t.xpos[0] === "v" || !!r.t.clause))));
  if (mains.length && (mains.includes(root) || root.pa)) { const first = firstBy(mains); if (first !== root) { root = first; st.rootMovedToEarliestVerb++; } }
  for (const r of tops) {
    if (r === root) continue;
    hang(r, root.t);
    if (r.t.punct) r.t.floating = true;
  }
  let rootTok = root.t;
  rootTok.head = null; rootTok.role = "root";
  // nothing may depend on punctuation
  for (const t of toks) { let g = 0; while (t.head && t.head.punct) { t.head = t.head.head ?? rootTok; if (++g > toks.length) throw new Skip("converter-invalid:punct-loop"); } if (t !== rootTok && !t.head) throw new Skip("converter-invalid:unheaded"); }
  const tag = () => { for (const t of toks) { t.upos = t.xpos[0] === "u" ? "PUNCT" : tagger.uposFirst(t); if (t.role === "cop") t.upos = "AUX"; t.feats = tagger.featsOf(t.xpos, false); } };
  tag();
  rootTok = swapRightAppositions(toks, rootTok, st);
  tag(); for (const t of toks) tagger.featsOf(t.xpos, true);
  const kidsOf = new Map(); for (const t of toks) if (t.head) (kidsOf.get(t.head) ?? kidsOf.set(t.head, []).get(t.head)).push(t);
  for (const t of toks) { t.deprel = t === rootTok ? "root" : relationOf(t, kidsOf, st); if (t.deprel === "aux") t.upos = "AUX"; }
  // a conjunction standing before the first conjunct ("both ... and") is adverbial in the reference, never cc
  for (const t of toks) if (t.deprel === "cc" && t.head && t.pos < t.head.pos && kidsOf.get(t.head).some((d) => d.deprel === "conj")) { t.deprel = "advmod"; st.preconjunctionToAdvmod++; }
  attachPunct(toks, rootTok, st);
  validate(toks);
  const num = new Map(toks.map((t, i) => [t, i + 1]));
  const rows = toks.map((t, i) => {
    let x = t.xpos; const misc = [];
    if (x[0] === "b") { const letter = { CCONJ: "c", SCONJ: "c", ADV: "d", PART: "g", ADP: "r" }[t.upos]; if (letter) { x = letter + x.slice(1); misc.push("OrigPostag=b"); } }
    const nx = toks[i + 1]; if (nx && /^[,.·;]$/.test(nx.form)) misc.push("SpaceAfter=No");
    return { id: i + 1, form: t.form, lemma: t.lemma || "_", upos: t.upos, xpos: x, feats: t.feats, head: t.head ? num.get(t.head) : 0, deprel: t.deprel, misc: misc.join("|") || "_", srcId: t.xid };
  });
  return { rows, st };
}

// Punctuation, the same rule for every source:
//  (1) punctuation after the last word goes to the root;
//  (2) a comma immediately before a mark, case or cc word goes to that word (what the reference mostly does);
//  (3) otherwise: the AGDT head if it is a content word, else a phrase that begins right after it (largest first), else
//      one that ends right before it, else an ancestor of a neighbouring word; never a mark, case, cop or cc word;
// and in every case the first of those that keeps the tree projective around the punctuation.
function attachPunct(toks, root, st) {
  const words = toks.filter((t) => !t.punct);
  const lo = new Map(), hi = new Map(), size = new Map();
  for (const t of words) { lo.set(t, t.pos); hi.set(t, t.pos); size.set(t, 1); }
  for (const t of words) { let h = t.head, g = 0; while (h) { lo.set(h, Math.min(lo.get(h), t.pos)); hi.set(h, Math.max(hi.get(h), t.pos)); size.set(h, size.get(h) + 1); h = h.head; if (++g > toks.length) throw new Skip("converter-invalid:cycle"); } }
  const at = new Map(toks.map((t, i) => [t, i]));
  const dom = (h, q) => { let g = 0; for (let x = q; x; x = x.head) { if (x === h) return true; if (++g > toks.length) return false; } return false; };
  // own: the punctuation's arc crosses nothing; valid: also, the mark opens no gap in a word arc that spans it
  const own = (i, h) => { const j = at.get(h), a = Math.min(i, j), b = Math.max(i, j); for (let k = a + 1; k < b; k++) if (!toks[k].punct && !dom(h, toks[k])) return false; return true; };
  const valid = (i, h) => {
    if (!own(i, h)) return false;
    for (const d of words) { if (!d.head) continue; const x = at.get(d), y = at.get(d.head); if (Math.min(x, y) < i && i < Math.max(x, y) && !dom(d.head, h)) return false; }
    return true;
  };
  const fw = (t) => ["mark", "case", "cop", "cc"].includes(t.deprel);
  const puncts = toks.filter((t) => t.punct && t !== root);
  for (const p of puncts) {
    const i = at.get(p);
    const after = toks.slice(i + 1).find((t) => !t.punct), before = toks.slice(0, i).reverse().find((t) => !t.punct);
    if (!after) { p.head = root; continue; }
    const next = toks[i + 1];
    if (p.form === "," && next && !next.punct && ["mark", "case", "cc"].includes(next.deprel) && valid(i, next)) { p.head = next; st.commaOnFollowingFunctionWord++; continue; }
    const cands = [];
    const q = p.parent;
    if (!p.floating && q && !q.art && !q.punct && q.base !== "COORD" && q.base !== "APOS" && !fw(q)) cands.push(q);
    const phrases = (pred) => words.filter((t) => t !== root && !fw(t) && pred(t)).sort((a, b) => size.get(b) - size.get(a));
    cands.push(...phrases((t) => lo.get(t) === after.pos));
    if (before) cands.push(...phrases((t) => hi.get(t) === before.pos));
    for (const w of [before, after]) for (let x = w; x; x = x.head) if (!fw(x)) cands.push(x);
    cands.push(root);
    const nearest = words.filter((t) => !fw(t)).sort((a, b) => Math.abs(at.get(a) - i) - Math.abs(at.get(b) - i));
    let h = cands.find((c) => valid(i, c)) ?? nearest.find((c) => valid(i, c));
    // the words themselves can be non-projective around the mark: then at least the mark's own arc crosses nothing
    if (!h) { h = cands.find((c) => own(i, c)) ?? nearest.find((c) => own(i, c)) ?? cands[0]; st.punctNoProjectiveHead++; }
    p.head = h;
  }
  // a punctuation mark left between another mark and its head moves under that head, if that is itself projective
  for (let pass = 0; pass < 3; pass++) for (const p of puncts) {
    const i = at.get(p), j = at.get(p.head);
    for (let k = Math.min(i, j) + 1; k < Math.max(i, j); k++) { const m = toks[k]; if (m.punct && m !== root && !dom(p.head, m) && valid(k, p.head)) m.head = p.head; }
  }
}

function validate(toks) {
  let roots = 0;
  for (const t of toks) {
    if (t.form.normalize("NFC") !== t.form || String(t.lemma).normalize("NFC") !== t.lemma) throw new Skip("converter-invalid:not-nfc");
    if (!t.head) { roots++; continue; }
    let h = t, g = 0; while (h.head) { h = h.head; if (++g > toks.length) throw new Skip("converter-invalid:cycle"); }
    if ((t.deprel === "conj" || t.deprel === "appos") && t.head.pos > t.pos) throw new Skip(`converter-invalid:right-headed-${t.deprel}`);
  }
  if (roots !== 1) throw new Skip("converter-invalid:roots");
  if (toks.some((t) => t.deprel === "dep")) throw new Skip("converter-invalid:unmapped-relation");
}

const toConllu = (sent) => {
  const text = sent.rows.map((r) => r.form + (r.misc.includes("SpaceAfter=No") ? "" : " ")).join("").trim();
  return [`# sent_id = ${sent.sid}`, `# text = ${text}`, ...(sent.comments ?? []), ...sent.rows.map((r) => [r.id, r.form, r.lemma, r.upos, r.xpos, r.feats, r.head, r.deprel, "_", r.misc].join("\t"))].join("\n") + "\n\n";
};

function convertAll(sentences, { training, tagger, keepGuessed = KEEP_GUESSED }) {
  const kept = [], skipped = {}, detail = {}, rules = {}, stats = { repairedPostag: 0 }, perFile = {}; let wordsIn = 0;
  for (const s of sentences) {
    const pf = (perFile[s.file] ??= { in: 0, kept: 0, words: 0 }); pf.in++;
    const nWords = s.words.filter((w) => !isArtificial(w)).length;
    const skip = (reason, d) => { const k = (skipped[reason] ??= { sentences: 0, tokens: 0 }); k.sentences++; k.tokens += nWords; if (d !== undefined) inc((detail[reason] ??= {}), String(d)); };
    wordsIn += nWords;
    if (training) { const b = s.agdt ? null : borrowedMarker(s); if (b) { skip("borrowed-source:" + b); continue; } const g = genesisReason(s); if (g) { skip("genesis:" + g); continue; } }
    try {
      const { rows, st } = convertSentence(s, stats, tagger, keepGuessed);
      const comments = [];
      if (st.promotedNominalPredicate + st.promotedAmongSeveral + st.promotedOnlyChild + st.promotedElidedNoun + st.promotedOnlyArgument) comments.push(`# ellipsis = ${st.promotedAmongSeveral ? "promoted-among-several" : "promoted"}`);
      if (s.a.corrupt) comments.push(`# source_corrupt_attr = ${s.a.corrupt}`);
      if (rows.some((r) => /\p{L}-$|^-\p{L}/u.test(r.form))) comments.push("# split_crasis = yes");
      for (const [k, v] of Object.entries(st)) if (typeof v === "number") inc(rules, k, v);
      kept.push({ sid: s.sid, file: s.file, rows, comments });
    } catch (e) { if (!(e instanceof Skip)) throw e; skip(e.reason, e.detail); }
  }
  return { kept, skipped, detail: Object.fromEntries(Object.entries(detail).map(([k, v]) => [k, top(v, 40)])), rules, stats, perFile, wordsIn };
}

// ── overlap with evaluation text ───────────────────────────────────────────
// U+02BC (an elision mark) counts as a letter to Unicode, so it is removed by name
const bare = (w) => w.normalize("NFD").replace(/[\p{M}\u02bc]/gu, "").toLowerCase().replace(/ς/g, "σ").replace(/[^\p{L}\p{N}]/gu, "");
const bareWords = (forms) => forms.map(bare).filter(Boolean);
const sourceWords = (s) => bareWords(s.words.filter((w) => !isArtificial(w)).map((w) => w.form ?? ""));

// The Genesis files stay out of training (their word-class tags relied on CATSS, whose terms are not in the download),
// and so does any copy of them elsewhere: by document_id, or a sentence of 4+ words equal to a Genesis-file sentence.
const GENESIS_FILE = /^genesis\d*\.xml$/;
let genesisWhole = new Set();
function genesisReason(s) {
  if (GENESIS_FILE.test(s.file)) return "genesis-file";
  if (/^genesis/i.test(s.a.document_id ?? "")) return "document-id";
  const w = sourceWords(s);
  return w.length >= 4 && genesisWhole.has(w.join(" ")) ? "copy-of-a-genesis-sentence" : null;
}
// longest in-order common word sequence
function lcs(a, b) { let prev = new Array(b.length + 1).fill(0); for (let i = 1; i <= a.length; i++) { const cur = new Array(b.length + 1).fill(0); for (let j = 1; j <= b.length; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]); prev = cur; } return prev[b.length]; }
const LCS_CUTS = [0.6, 0.7, 0.75, 0.8, 0.9, 1];
const RUNS = [3, 4, 5, 6, 7, 8, 10, 12];
function evalIndex(streams) { // streams: word arrays, one per continuous document
  const idx = {}; for (const n of RUNS) { idx[n] = new Set(); for (const w of streams) for (let i = 0; i + n <= w.length; i++) idx[n].add(w.slice(i, i + n).join(" ")); }
  const joined = streams.map((w) => " " + w.join(" ") + " ").join("|");
  return { idx, joined };
}
function docStreams(sents, docOf) { const m = new Map(); for (const s of sents) { const d = docOf(s); (m.get(d) ?? m.set(d, []).get(d)).push(...bareWords(s.forms)); } return [...m.values()]; }

// ── agreement on the PER pairs ─────────────────────────────────────────────
function measurePairs(pedSentences, udTrain, tagger) {
  const key = (forms) => bareWords(forms).join(" ");
  const index = new Map(); for (const s of udTrain) { const k = key(s.t.map((t) => t.form)); (index.get(k) ?? index.set(k, []).get(k)).push(s); }
  const per = pedSentences.filter((s) => s.words.some((w) => (w.ref ?? "").startsWith("PER|")));
  const res = { perSentences: per.length, matched: 0, ambiguousMatches: 0, convertSkipped: {}, alignFailed: 0, pairs: [] };
  let strictIndex = null, nStrict = 0;
  for (const s of per) {
    const c = index.get(key(s.words.filter((w) => !isArtificial(w)).map((w) => w.form)));
    if (!c) continue;
    res.matched++; if (c.length > 1) res.ambiguousMatches++;
    let conv; try { conv = convertSentence(s, { repairedPostag: 0 }, tagger, true); } catch (e) { if (!(e instanceof Skip)) throw e; inc(res.convertSkipped, e.reason); continue; }
    const u = c[0];
    const a = conv.rows.filter((r) => bare(r.form)), b = u.t.filter((t) => bare(t.form));
    if (a.length !== b.length || a.some((r, i) => bare(r.form) !== bare(b[i].form))) { res.alignFailed++; continue; }
    // punctuation tokens: aligned by the number of words before them
    const key2 = (list, f) => { const m = new Map(); let n = 0, k = 0; for (const x of list) { if (bare(f(x))) { n++; k = 0; m.set(x.id, "w" + n); } else m.set(x.id, "p" + n + "." + (k++)); } m.set(0, "root"); return m; };
    const ka = key2(conv.rows, (r) => r.form), kb = key2(u.t, (t) => t.form);
    const bBy = new Map(u.t.map((t) => [kb.get(t.id), t]));
    const srcById = new Map(s.words.map((w) => [w.id, w]));
    const srcAlign = new Map(conv.rows.map((r) => [r.srcId, ka.get(r.id)])); srcAlign.set("0", "root");
    const toks = conv.rows.map((r) => {
      const g = bBy.get(ka.get(r.id)); if (!g) return null;
      const raw = srcById.get(r.srcId);
      return { word: !!bare(r.form), r, g, headOk: ka.get(r.head) === kb.get(g.head), rawHeadOk: (srcAlign.get(raw.head) ?? "art") === kb.get(g.head), xposOk: (raw.postag ?? "") === g.xpos, rawRel: raw.relation, gHeadForm: g.head ? u.t[g.head - 1].form : "ROOT" };
    });
    // "inspected": matched also when U+02BC is kept, and among the first 37 such matches (the pairs read while writing rules)
    const strictKey = (forms) => forms.map((f) => f.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/ς/g, "σ").replace(/[^\p{L}\p{N}]/gu, "")).filter(Boolean).join(" ");
    const strict = (strictIndex ??= new Set(udTrain.map((x) => strictKey(x.t.map((t) => t.form))))).has(strictKey(s.words.filter((w) => !isArtificial(w)).map((w) => w.form)));
    const inspected = strict && nStrict++ < 37;
    res.pairs.push({ inspected, sid: s.sid, ud: u.id, rows: conv.rows, u: u.t, toks, ellipsis: s.words.some(isArtificial) });
  }
  return res;
}
function scorePairs(pairs) {
  const make = () => ({ n: 0, upos: 0, feats: 0, head: 0, headLabel: 0, label: 0, naiveAgdtHead: 0 });
  const words = make(), all = make(), sameX = { n: 0, upos: 0 };
  let sentences = 0, whole = 0, xposSame = 0;
  const dis = { upos: {}, label: {}, labelHeadRight: {}, headBySourceRelation: {} };
  for (const p of pairs) {
    sentences++; let ok = true;
    for (const t of p.toks) {
      if (!t) continue;
      for (const m of t.word ? [words, all] : [all]) { m.n++; if (t.r.upos === t.g.upos) m.upos++; if (t.r.feats === t.g.feats) m.feats++; if (t.headOk) m.head++; if (t.headOk && t.r.deprel === t.g.rel) m.headLabel++; if (t.r.deprel === t.g.rel) m.label++; if (t.rawHeadOk) m.naiveAgdtHead++; }
      if (!t.word) continue;
      if (t.xposOk) { xposSame++; sameX.n++; if (t.r.upos === t.g.upos) sameX.upos++; }
      if (!t.headOk || t.r.deprel !== t.g.rel) ok = false;
      if (t.r.upos !== t.g.upos) inc(dis.upos, `ours ${t.r.upos} (${t.r.xpos[0]}) / UD ${t.g.upos} (${t.g.xpos[0]})`);
      if (t.r.deprel !== t.g.rel) { inc(dis.label, `ours ${t.r.deprel} / UD ${t.g.rel}`); if (t.headOk) inc(dis.labelHeadRight, `${t.rawRel} ${t.r.upos}: ours ${t.r.deprel} / UD ${t.g.rel}`); }
      if (!t.headOk) inc(dis.headBySourceRelation, `${t.rawRel} (ours ${t.r.deprel} / UD ${t.g.rel})`);
    }
    if (ok) whole++;
  }
  const pct = (m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, k === "n" ? v : { count: v, pct: +(100 * v / (m.n || 1)).toFixed(1) }]));
  return { sentences, wholeSentenceRight: whole, wordsExPunct: pct(words), allTokens: pct(all), sourcePostagEqualsUdXpos: { count: xposSame, of: words.n }, uposWhereSourcePostagEqualsUd: { count: sameX.upos, of: sameX.n }, disagreements: { upos: top(dis.upos, 15), label: top(dis.label, 20), labelWhereHeadRight: top(dis.labelHeadRight, 25), headBySourceRelation: top(dis.headBySourceRelation, 20) } };
}

// ── run ────────────────────────────────────────────────────────────────────
const files = fs.readdirSync(PED).filter((f) => f.endsWith(".xml")).sort();
const pedAll = files.flatMap((f) => readXml(`${PED}/${f}`, f));
const gormanDropped = dropped.gorman;
genesisWhole = new Set(pedAll.filter((s) => GENESIS_FILE.test(s.file)).map(sourceWords).filter((w) => w.length >= 4).map((w) => w.join(" ")));
const euthSentences = readXml(EUTH, "euthyphro");

// evaluation text: used ONLY to take sentences out of training
const udEval = ["dev", "test"].flatMap((k) => readConllu(UD + k + ".conllu").map((s) => ({ forms: s.t.map((t) => t.form), doc: k + ":" + s.id.split("@")[0] })));
const proielEval = ["dev", "test"].flatMap((k) => { let src = ""; return readText(PROIEL + k + ".conllu").split(/\n\n+/).filter(Boolean).map((b) => { src = /^# source = (.*?),/m.exec(b)?.[1] ?? src; return { forms: b.split("\n").filter((l) => /^\d+\t/.test(l)).map((l) => l.split("\t")[1]), doc: k + ":" + src }; }); });
const euthForms = euthSentences.map((s) => ({ forms: s.words.filter((w) => !isArtificial(w)).map((w) => w.form), doc: "euthyphro" }));
// --commercial: the further held-out files (--held=a.conllu,b.conllu) are taken out of training too
const heldMore = flag("commercial") ? arg("held", "").split(",").filter(Boolean).flatMap((f) => readConllu(f).map((s) => ({ forms: s.t.map((t) => t.form), doc: f }))) : [];
const sources = { euthyphro: euthForms, "perseus-devtest": udEval, "proiel-devtest": proielEval, ...(heldMore.length ? { "held-more": heldMore } : {}) };
const indexes = Object.fromEntries(Object.entries(sources).map(([k, v]) => [k, { ...evalIndex(docStreams(v, (s) => s.doc)), whole: new Set(v.map((s) => bareWords(s.forms).join(" "))) }]));
const evalSentences = Object.entries(sources).flatMap(([k, v]) => v.map((s) => ({ source: k, w: bareWords(s.forms) })));
const bigrams = new Map();
evalSentences.forEach((e, n) => { for (let i = 0; i + 2 <= e.w.length; i++) { const k = e.w[i] + " " + e.w[i + 1]; (bigrams.get(k) ?? bigrams.set(k, new Set()).get(k)).add(n); } });
// best share of the training sentence found in order inside one evaluation sentence that shares an adjacent word pair
function closest(w) {
  const seen = new Set(); for (let i = 0; i + 2 <= w.length; i++) for (const n of bigrams.get(w[i] + " " + w[i + 1]) ?? []) seen.add(n);
  let share = 0, source = null;
  for (const n of seen) { const v = lcs(w, evalSentences[n].w) / w.length; if (v > share) { share = v; source = evalSentences[n].source; } }
  return { share, source };
}

function overlapFilter(train) {
  const o = { runLengthUsed: RUN, orderedShareCutUsed: LCS_CUT,
    rule: `excluded if (1) it shares ${RUN} or more consecutive words with an evaluation text, or (2) it has 3..${RUN - 1} words and all of them occur as one run there, or (3) it has 4+ words, shares an adjacent word pair with one evaluation sentence and has at least ${LCS_CUT} of its words in order in it (sentences of 1-2 words are kept)`,
    evaluationSentences: Object.fromEntries(Object.entries(sources).map(([k, v]) => [k, v.length])), sharedRunAtLeast: {}, wholeShortSentenceContained: {}, excludedBySource: {}, excludedAtOtherRunLengths: {}, orderedShareAtLeast: {}, excludedByRule: {}, excludedByFile: {} };
  for (const k of Object.keys(indexes)) o.sharedRunAtLeast[k] = Object.fromEntries(RUNS.map((n) => [n, 0]));
  const cand = train.kept.map((s) => {
    const w = bareWords(s.rows.map((r) => r.form));
    const per = {};
    for (const [k, ix] of Object.entries(indexes)) {
      const runs = Object.fromEntries(RUNS.map((n) => { let hit = false; for (let i = 0; i + n <= w.length && !hit; i++) hit = ix.idx[n].has(w.slice(i, i + n).join(" ")); return [n, hit]; }));
      for (const n of RUNS) if (runs[n]) o.sharedRunAtLeast[k][n]++;
      const contained = w.length > 0 && ix.joined.includes(" " + w.join(" ") + " ");
      if (contained) inc((o.wholeShortSentenceContained[k] ??= {}), w.length < 8 ? w.length + " words" : "8+ words");
      per[k] = { runs, contained };
    }
    return { s, w, per, near: w.length >= 4 ? closest(w) : { share: 0, source: null } };
  });
  const byRun = (c, run) => Object.keys(indexes).filter((k) => c.per[k].runs[run] || (c.w.length >= 3 && c.w.length < run && c.per[k].contained));
  for (const n of RUNS) { const x = cand.filter((c) => byRun(c, n).length); o.excludedAtOtherRunLengths[n] = { sentences: x.length, tokens: x.reduce((a, c) => a + c.s.rows.length, 0) }; }
  for (const cut of LCS_CUTS) {
    const x = cand.filter((c) => c.near.share >= cut - 1e-9), only = x.filter((c) => !byRun(c, RUN).length), len = {};
    for (const c of only) inc(len, c.w.length < 7 ? c.w.length + " words" : c.w.length < 10 ? "7-9 words" : "10+ words");
    o.orderedShareAtLeast[cut] = { sentences: x.length, beyondTheRunRule: only.length, beyondTheRunRuleByLength: len };
  }
  const final = [], excluded = new Set(); let exTok = 0;
  for (const c of cand) {
    const run = byRun(c, RUN), share = c.near.share >= LCS_CUT - 1e-9;
    if (!run.length && !share) { final.push(c.s); continue; }
    excluded.add(c.s); exTok += c.s.rows.length;
    inc(o.excludedByRule, run.length && share ? "both" : run.length ? "run" : "ordered-share only");
    inc(o.excludedBySource, run.length ? run.join("+") : "ordered-share:" + c.near.source); inc(o.excludedByFile, c.s.file);
  }
  train.skipped["overlap-with-evaluation-text"] = { sentences: excluded.size, tokens: exTok };
  for (const s of excluded) train.perFile[s.file].excludedOverlap = (train.perFile[s.file].excludedOverlap ?? 0) + 1;
  for (const s of final) { train.perFile[s.file].kept++; train.perFile[s.file].words += s.rows.filter((r) => r.upos !== "PUNCT").length; }
  return { final, overlap: o };
}

const profile = (sents) => {
  const upos = {}, rel = {}; let tok = 0, words = 0, nonproj = 0, nonprojWords = 0; const flags = {};
  for (const s of sents) {
    for (const r of s.rows) { tok++; if (r.upos !== "PUNCT") words++; inc(upos, r.upos); inc(rel, r.deprel); }
    for (const c of s.comments) inc(flags, c.slice(2).split(" =")[0] + (c.includes("among") ? ":among-several" : ""));
    let cross = false, crossW = false;
    for (const r of s.rows) { if (!r.head) continue; const [a, b] = [r.id, r.head].sort((x, y) => x - y); for (const q of s.rows.slice(a, b - 1)) { let h = q.head; while (h && h !== r.head) h = s.rows[h - 1].head; if (h !== r.head && r.head !== 0) { cross = true; if (r.upos !== "PUNCT" && q.upos !== "PUNCT") crossW = true; } } }
    if (cross) nonproj++; if (crossW) nonprojWords++;
  }
  return { sentences: sents.length, tokens: tok, wordsExPunct: words, nonProjectiveSentences: nonproj, nonProjectiveIgnoringPunctuationArcs: nonprojWords, sentenceFlags: flags, upos: top(upos, 30), deprel: top(rel, 40) };
};

function build(tagger) {
  for (const k of Object.keys(tagger.unknown)) delete tagger.unknown[k];
  const train = convertAll(pedAll, { training: true, tagger });
  const { final, overlap } = overlapFilter(train);
  const bareSet = (forms) => bareWords(forms).join(" ");
  const seen = {}; for (const s of final) inc(seen, bareSet(s.rows.map((r) => r.form)));
  return { final, train, overlap, unknown: { ...tagger.unknown }, duplicatesInside: Object.values(seen).reduce((a, v) => a + v - 1, 0) };
}
const buildReport = (b) => ({ skipped: b.train.skipped, skippedDetail: b.train.detail, kept: profile(b.final), ruleCountsBeforeOverlapFilter: b.train.rules, repairedPostags: b.train.stats.repairedPostag, perFile: b.train.perFile, sentencesRepeatingAnotherKeptSentence: b.duplicatesInside, overlap: b.overlap, unknownFeatureValuesDropped: b.unknown });

// --commercial: a training file from sources that permit commercial use only: Pedalion (CC BY-SA 4.0) and the AGDT 2.1 Greek XML as
// Perseus released it (CC BY-SA 3.0 US), by the fixed word-class mapping of build (b). Nothing is learned from UD Perseus or PROIEL;
// their dev and test files are opened only to take held-out text out of training. Euthyphro, a held-out text, is not a source.
//   node agdt2ud.mjs --commercial --data=D --agdt=<folder of AGDT XML> --held=<conllu,...> --out=FILE [--no-gorman]
if (flag("commercial")) {
  const AGDT = arg("agdt", null), out = arg("out", null); if (!AGDT || !out) throw new Error("--commercial needs --agdt=DIR and --out=FILE");
  const gormanAnnotated = (f) => /<(name|short)>[^<]*Gorman</.test(fs.readFileSync(`${AGDT}/${f}`, "utf8"));
  const names = fs.readdirSync(AGDT).filter((f) => f.endsWith(".xml") && !f.startsWith("tlg0059.tlg001.")).sort().filter((f) => !(flag("no-gorman") && gormanAnnotated(f)));
  for (const f of names) for (const s of readXml(`${AGDT}/${f}`, f)) { s.agdt = true; pedAll.push(s); }
  const b = build(cleanTagger());
  fs.writeFileSync(out, b.final.map(toConllu).join(""));
  console.log(JSON.stringify({ kept: b.final.length, tokens: b.final.reduce((a, s) => a + s.rows.length, 0), agdtFiles: names.length, pedalionFiles: files.length, skipped: b.train.skipped, udPerseusTrainOpened: opened.has(UD + "train.conllu"), proielTrainOpened: opened.has(PROIEL + "train.conllu") }));
  process.exit(0);
}

if (ONLY_CLEAN) {
  const b = build(cleanTagger());
  const out = arg("out", null);
  if (!out) throw new Error("--only-clean needs --out=FILE");
  fs.writeFileSync(out, b.final.map(toConllu).join(""));
  console.log(JSON.stringify({ kept: b.final.length, udPerseusTrainOpened: opened.has(UD + "train.conllu"), nonPedalionInputsOpened: [...opened].filter((p) => !p.startsWith(PED)) }));
  process.exit(0);
}

const udTrain = readConllu(UD + "train.conllu");
const learned = learnedTagger(udTrain), clean = cleanTagger();

// pairs, split in two halves fixed in advance: the first writer's rules were read off the first half only
const pm = measurePairs(pedAll, udTrain, learned);
const halves = (m) => ({ tune: m.pairs.filter((p) => p.inspected), held: m.pairs.filter((p) => !p.inspected) });
if (arg("dump-pairs", null)) {
  for (const p of halves(pm)[arg("dump-pairs") === "held" ? "held" : "tune"]) {
    const bad = p.toks.filter((t) => t && t.word && (!t.headOk || t.r.deprel !== t.g.rel));
    if (!bad.length) continue;
    console.log("==", p.sid, "::", p.rows.map((r) => r.form).join(" "));
    for (const t of bad) console.log(`   ${t.r.id} ${t.r.form} [${t.rawRel}] ours ${t.r.deprel}>${t.r.head ? p.rows[t.r.head - 1].form : "ROOT"} | UD ${t.g.rel}>${t.gHeadForm}`);
  }
  process.exit(0);
}
const pairReport = (m) => ({ perSentences: m.perSentences, matchedByWordSequence: m.matched, ambiguousMatches: m.ambiguousMatches, convertSkipped: m.convertSkipped, alignFailed: m.alignFailed, scored: m.pairs.length,
  all: scorePairs(m.pairs), tuneHalf_rulesReadFromThese: scorePairs(halves(m).tune), heldHalf_notInspectedByFirstWriter: scorePairs(halves(m).held),
  withoutEllipsis: scorePairs(m.pairs.filter((p) => !p.ellipsis)), withEllipsis: scorePairs(m.pairs.filter((p) => p.ellipsis)) });
const pmClean = measurePairs(pedAll, udTrain, clean);
// build (a) again with the paired reference sentences removed from what its tables are learned from
const pairedIds = new Set(); { const keys = new Set(pm.pairs.map((p) => bareWords(p.u.map((t) => t.form)).join(" "))); for (const s of udTrain) if (keys.has(bareWords(s.t.map((t) => t.form)).join(" "))) pairedIds.add(s); }
const pmWithout = measurePairs(pedAll, udTrain, learnedTagger(udTrain.filter((s) => !pairedIds.has(s))));

const A = build(learned), B = build(clean);
const test = (tagger, keepGuessed) => { for (const k of Object.keys(tagger.unknown)) delete tagger.unknown[k]; const r = convertAll(euthSentences, { training: false, tagger, keepGuessed }); for (const s of r.kept) { r.perFile[s.file].kept++; r.perFile[s.file].words += s.rows.filter((x) => x.upos !== "PUNCT").length; } return r; };
const euth = test(learned, false), euthAll = test(learned, true), euthClean = test(clean, false);
const testReport = (e) => ({ sentencesRead: euthSentences.length, tokensRead: e.wordsIn, skipped: e.skipped, skippedDetail: e.detail, kept: profile(e.kept), ruleCounts: e.rules });
const differ = (x, y) => { const m = new Map(y.map((s) => [s.sid, s])); const d = { sentencesCompared: 0, tokens: 0, upos: 0, feats: 0, head: 0, deprel: 0 }; for (const s of x) { const o = m.get(s.sid); if (!o || o.rows.length !== s.rows.length) continue; d.sentencesCompared++; s.rows.forEach((r, i) => { d.tokens++; for (const k of ["upos", "feats", "head", "deprel"]) if (r[k] !== o.rows[i][k]) d[k]++; }); } return d; };

const udTrainKeys = new Set(udTrain.map((s) => bareWords(s.t.map((t) => t.form)).join(" ")));
const refProfile = profile(udTrain.map((s) => ({ rows: s.t.map((t) => ({ id: t.id, head: t.head, upos: t.upos, deprel: t.rel })), comments: [] })));
const previous = fs.existsSync(`${OUT}/report.before-review.json`) ? JSON.parse(readText(`${OUT}/report.before-review.json`)) : null;

const report = {
  builtAt: new Date().toISOString(), options: { keepGuessedEllipsisInTraining: KEEP_GUESSED, run: RUN, orderedShareCut: LCS_CUT },
  featsRulesReproduceReferencePostags: learned.featCheck,
  source: { gormanSentencesDroppedAtReadTime: gormanDropped, sentencesReadAfterThat: pedAll.length, tokensReadAfterThat: A.train.wordsIn },
  buildA_learned: { file: "pedalion-train.conllu", ...buildReport(A), keptEqualToAUdPerseusTrainSentence: A.final.filter((s) => udTrainKeys.has(bareWords(s.rows.map((r) => r.form)).join(" "))).length },
  buildB_clean: { file: "pedalion-train-clean.conllu", ...buildReport(B), keptEqualToAUdPerseusTrainSentence: B.final.filter((s) => udTrainKeys.has(bareWords(s.rows.map((r) => r.form)).join(" "))).length },
  buildsAgainstEachOther: { sameSentences: A.final.length === B.final.length && A.final.every((s, i) => s.sid === B.final[i].sid), ...differ(A.final, B.final) },
  euthyphro: { file: "euthyphro-test.conllu", ...testReport(euth) },
  euthyphroKeepGuessed: { file: "euthyphro-test-keep-guessed.conllu", ...testReport(euthAll) },
  euthyphroCleanMap: { file: "euthyphro-test-cleanmap.conllu", ...testReport(euthClean), againstMainTestFile: differ(euth.kept, euthClean.kept) },
  referenceUdPerseusTrain: refProfile,
  perPairs: {
    beforeReview_buildA: previous?.perPairs ?? null,
    buildA_learned: pairReport(pm), buildB_clean: pairReport(pmClean),
    buildA_tablesLearnedWithoutThePairedSentences: { sentencesRemovedFromTables: pairedIds.size, all: scorePairs(pmWithout.pairs) },
  },
};
if (!flag("no-write")) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/pedalion-train.conllu`, A.final.map(toConllu).join(""));
  fs.writeFileSync(`${OUT}/pedalion-train-clean.conllu`, B.final.map(toConllu).join(""));
  fs.writeFileSync(`${OUT}/euthyphro-test.conllu`, euth.kept.map(toConllu).join(""));
  fs.writeFileSync(`${OUT}/euthyphro-test-keep-guessed.conllu`, euthAll.kept.map(toConllu).join(""));
  fs.writeFileSync(`${OUT}/euthyphro-test-cleanmap.conllu`, euthClean.kept.map(toConllu).join(""));
  fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
}
const brief = (b) => ({ kept: b.final.length, tokens: b.final.reduce((a, s) => a + s.rows.length, 0), words: b.final.reduce((a, s) => a + s.rows.filter((r) => r.upos !== "PUNCT").length, 0), skipped: b.train.skipped, overlap: { byRule: b.overlap.excludedByRule, cuts: b.overlap.orderedShareAtLeast }, rules: b.train.rules });
console.log(JSON.stringify({ feats: learned.featCheck, gorman: gormanDropped, read: pedAll.length, A: brief(A), B: brief(B), buildsAgainstEachOther: report.buildsAgainstEachOther }));
console.log(JSON.stringify({ euth: { kept: euth.kept.length, words: report.euthyphro.kept.wordsExPunct, skipped: euth.skipped, rules: euth.rules }, euthAll: { kept: euthAll.kept.length, words: report.euthyphroKeepGuessed.kept.wordsExPunct }, euthClean: { kept: euthClean.kept.length, diff: report.euthyphroCleanMap.againstMainTestFile } }));
for (const [label, P] of [["A", report.perPairs.buildA_learned], ["B", report.perPairs.buildB_clean], ["before", report.perPairs.beforeReview_buildA]]) { if (!P) continue; console.log("pairs", label, P.perSentences, P.matchedByWordSequence, P.scored, "ambiguous", P.ambiguousMatches, "skipped", JSON.stringify(P.convertSkipped), "alignFailed", P.alignFailed);
  for (const k of ["all", "tuneHalf_rulesReadFromThese", Object.keys(P).find((k) => k.startsWith("heldHalf"))]) console.log("  ", k, P[k].sentences, "sent; words", JSON.stringify(P[k].wordsExPunct), "alltok", JSON.stringify(P[k].allTokens), "whole", P[k].wholeSentenceRight); }
console.log("A without paired sentences in tables", JSON.stringify(report.perPairs.buildA_tablesLearnedWithoutThePairedSentences.all.wordsExPunct), report.perPairs.buildA_tablesLearnedWithoutThePairedSentences.sentencesRemovedFromTables);
