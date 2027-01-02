// ud-parser.js — a dependency parser for ANY language with a Universal Dependencies treebank: the grammar step of NL → grammar → EOT.
//
// Same family as english-parser.js (an averaged perceptron over transitions, no network, no model download at use), with the four changes
// the parsing literature measured to matter, so one recipe serves every treebank:
//   1. LABELLED arc-eager transitions (SHIFT, REDUCE, LEFT:l, RIGHT:l): labels are decided with the arc and are features for later moves.
//   2. The Zhang & Nivre (2011) rich feature set: words and tags of the stack top, its head and grand-head, the first three buffer words,
//      left/right-most children with their labels, distance, valency, and the label sets already attached.
//   3. A DYNAMIC oracle with exploration (Goldberg & Nivre 2012/2013): the parser learns from states its own mistakes lead to, not only
//      from the gold path; non-projective trees are trained on too (the arcs no projective path can make are simply lost, not refused).
//   4. PREDICTED tags in training (k-fold jackknife): the parser trains on the tags it will be given at use.
// The tagger and lemma lexicon are english-parser.js's own (its tagger features carry no language-specific rule).
// Declared, not measured: the exploration probability 0.9 after the first iteration and the 4 jackknife folds (Goldberg & Nivre's values).
import { entryOf } from "../../kernel/entry-of.js";
import { applyPlace, misread, placeKey, weigh } from "./feature-place.js";
import { wordTableOf } from "../../kernel/word-table.mjs";
import { Perceptron, seeded, tagSentence, lemmaAndFeats, priorLemma, train as trainTaggerAndLexicon, tokenize } from "./english-parser.js";

export const UD_PARSER_SCHEMA = "UDParser@1";
export { tokenize };

const norm = (w) => (w === "ROOT" ? w : /\d/.test(w) ? w.replace(/\d/g, "#").toLowerCase() : w.toLowerCase());
const dist = (d) => (d <= 4 ? String(d) : d <= 7 ? "5-7" : "8+");
// a token's FEATS string is one of a small closed set, read at every parser step for several keys: each distinct string is split
// once (the FIRST value of a key wins, as find() did) and the answer looked up after that
const _attrs = new Map();
const attr = (feats, key) => {
  if (!feats || feats === "_") return "_";
  let o = _attrs.get(feats);
  if (o === undefined) { o = new Map(); for (const x of feats.split("|")) { const i = x.indexOf("="); if (i >= 0) { const k = x.slice(0, i); if (!o.has(k)) o.set(k, x.slice(i + 1)); } } if (_attrs.size > 100000) _attrs.clear(); _attrs.set(feats, o); }
  const v = o.get(key); return v === undefined ? "_" : v;
};

// Kāraka: the semantic role a token carries, computed from surface form (not deprel, which is unknown at parse time).
// Pattern languages: Case feat -> kāraka (CASE_KARAKA). Ground languages: particle form -> kāraka. Figure languages: UPOS proxy.
const CASE_KARAKA = { Nom: "kartṛ", Acc: "karman", Ins: "karaṇa", Dat: "sampradāna", Abl: "apādāna", Loc: "adhikaraṇa" };
const PARTICLE_KARAKA = { "把": "karman", "被": "karman", "給": "sampradāna", "向": "sampradāna", "從": "apādāna", "在": "adhikaraṇa", "於": "adhikaraṇa", "用": "karaṇa", "以": "karaṇa", "時": "kāla", "時候": "kāla", "因": "hetu", "因為": "hetu", "為": "prayojana", "為了": "prayojana" };
const UPOS_KARAKA = { "NOUN": null, "PRON": "kartṛ", "VERB": null, "ADJ": null, "ADV": null, "ADP": "adhikaraṇa", "DET": null, "AUX": null, "CCONJ": null, "SCONJ": null, "PART": null, "NUM": null, "PROPN": "kartṛ" };
function karakaOf(form, upos, feats) {
  const caseVal = attr(feats, "Case");
  if (caseVal !== "_" && CASE_KARAKA[caseVal]) return CASE_KARAKA[caseVal];
  const pk = entryOf(PARTICLE_KARAKA, String(form ?? "").trim());
  if (pk) return pk;
  // Figure-language proxy: UPOS-based heuristic
  if (upos === "PRON" || upos === "PROPN") return "kartṛ";
  if (upos === "ADP") return "adhikaraṇa";
  return null;
}

// T (the sentence's predicted tags, "ROOT" first), when given, marks the punctuation: a UD tree's punctuation is a leaf, never a head and
// never the root (unless the sentence is nothing but punctuation), so a move that would make it either is not a move at all.
function newState(n, T = null) {
  const punct = T && T.some((t, k) => k > 0 && t !== "PUNCT") ? T.map((t) => t === "PUNCT") : null;
  return { n, punct, i: 1, stack: [0], head: new Int32Array(n).fill(-1), label: new Array(n).fill(null), left: Array.from({ length: n }, () => []), right: Array.from({ length: n }, () => []) };
}
const top = (st) => st.stack[st.stack.length - 1];

// `sink` (optional): called with each feature's (template, ...values) instead of its string key being built — the fast path
// of a loaded model (featureIndex below). Without it, the string keys exactly as always.
function features(st, W, T, F, C = null, Lm = null, sink = null) {
  const f = [];
  const add = sink ?? ((k, ...v) => f.push(k + "\u0001" + v.join("\u0002")));
  const s0 = st.stack.length ? top(st) : -1, n0 = st.i < st.n ? st.i : -1, n1 = st.i + 1 < st.n ? st.i + 1 : -1, n2 = st.i + 2 < st.n ? st.i + 2 : -1;
  const w = (k) => (k < 0 ? "∅" : W[k]), t = (k) => (k < 0 ? "∅" : T[k]);
  const h = (k) => (k > 0 && st.head[k] >= 0 ? st.head[k] : -1), lab = (k) => (k > 0 && st.label[k] ? st.label[k] : "∅");
  const lc = (k, j = 0) => (k > 0 && st.left[k].length > j ? st.left[k][j] : -1), rc = (k, j = 0) => (k > 0 && st.right[k].length > j ? st.right[k][st.right[k].length - 1 - j] : -1);
  const s0h = h(s0), s0h2 = h(s0h), s0l = lc(s0), s0r = rc(s0), n0l = lc(n0), s0l2 = lc(s0, 1), s0r2 = rc(s0, 1), n0l2 = lc(n0, 1);
  const d = s0 > 0 && n0 > 0 ? dist(n0 - s0) : "∅";
  const vl = (k) => (k > 0 ? st.left[k].length : 0), vr = (k) => (k > 0 ? st.right[k].length : 0);
  const setL = (k) => (k > 0 ? st.left[k].map((x) => st.label[x]).sort().join("|") : "∅"), setR = (k) => (k > 0 ? st.right[k].map((x) => st.label[x]).sort().join("|") : "∅");
  add("b");
  add("s0w", w(s0)); add("s0t", t(s0)); add("s0wt", w(s0), t(s0));
  add("n0w", w(n0)); add("n0t", t(n0)); add("n0wt", w(n0), t(n0));
  add("n1w", w(n1)); add("n1t", t(n1)); add("n1wt", w(n1), t(n1));
  add("n2w", w(n2)); add("n2t", t(n2)); add("n2wt", w(n2), t(n2));
  add("s0wt.n0wt", w(s0), t(s0), w(n0), t(n0)); add("s0wt.n0w", w(s0), t(s0), w(n0)); add("s0w.n0wt", w(s0), w(n0), t(n0));
  add("s0wt.n0t", w(s0), t(s0), t(n0)); add("s0t.n0wt", t(s0), w(n0), t(n0)); add("s0w.n0w", w(s0), w(n0)); add("s0t.n0t", t(s0), t(n0)); add("n0t.n1t", t(n0), t(n1));
  add("n0t.n1t.n2t", t(n0), t(n1), t(n2)); add("s0t.n0t.n1t", t(s0), t(n0), t(n1)); add("s0ht.s0t.n0t", t(s0h), t(s0), t(n0));
  add("s0t.s0lt.n0t", t(s0), t(s0l), t(n0)); add("s0t.s0rt.n0t", t(s0), t(s0r), t(n0)); add("s0t.n0t.n0lt", t(s0), t(n0), t(n0l));
  add("s0w.d", w(s0), d); add("s0t.d", t(s0), d); add("n0w.d", w(n0), d); add("n0t.d", t(n0), d); add("s0w.n0w.d", w(s0), w(n0), d); add("s0t.n0t.d", t(s0), t(n0), d);
  add("s0w.vr", w(s0), vr(s0)); add("s0t.vr", t(s0), vr(s0)); add("s0w.vl", w(s0), vl(s0)); add("s0t.vl", t(s0), vl(s0)); add("n0w.vl", w(n0), vl(n0)); add("n0t.vl", t(n0), vl(n0));
  add("s0hw", w(s0h)); add("s0ht", t(s0h)); add("s0l", lab(s0)); add("s0h2w", w(s0h2)); add("s0h2t", t(s0h2)); add("s0hl", lab(s0h));
  add("s0lw", w(s0l)); add("s0lt", t(s0l)); add("s0ll", lab(s0l)); add("s0rw", w(s0r)); add("s0rt", t(s0r)); add("s0rl", lab(s0r));
  add("n0lw", w(n0l)); add("n0lt", t(n0l)); add("n0ll", lab(n0l));
  add("s0l2w", w(s0l2)); add("s0l2t", t(s0l2)); add("s0l2l", lab(s0l2)); add("s0r2w", w(s0r2)); add("s0r2t", t(s0r2)); add("s0r2l", lab(s0r2));
  add("n0l2w", w(n0l2)); add("n0l2t", t(n0l2)); add("n0l2l", lab(n0l2));
  add("s0t.s0lt.s0l2t", t(s0), t(s0l), t(s0l2)); add("s0t.s0rt.s0r2t", t(s0), t(s0r), t(s0r2)); add("s0t.s0ht.s0h2t", t(s0), t(s0h), t(s0h2)); add("n0t.n0lt.n0l2t", t(n0), t(n0l), t(n0l2));
  if (C) { const c = (k, g) => (k < 0 ? "∅" : C[k]?.[g] ?? "-");
    add("s0c1", c(s0, 0)); add("n0c1", c(n0, 0)); add("n1c1", c(n1, 0)); add("s0c2", c(s0, 1)); add("n0c2", c(n0, 1));
    add("s0c1.n0c1", c(s0, 0), c(n0, 0)); add("s0c2.n0t", c(s0, 1), t(n0)); add("s0t.n0c2", t(s0), c(n0, 1)); add("s0hc1.s0c1.n0c1", c(s0h, 0), c(s0, 0), c(n0, 0)); add("n0c1.n1c1", c(n0, 0), c(n1, 0)); }
  if (F) { const fa = (k, key) => (k < 0 ? "_" : attr(F[k], key));
    add("s0case", fa(s0, "Case")); add("n0case", fa(n0, "Case")); add("n1case", fa(n1, "Case"));
    add("s0case.n0case", fa(s0, "Case"), fa(n0, "Case")); add("s0case.s0t", fa(s0, "Case"), t(s0)); add("n0case.n0t", fa(n0, "Case"), t(n0));
    // Kāraka features (semantic role, computed from surface form — universal across grains)
    const ka = (k) => (k < 0 ? "∅" : (karakaOf(W[k], T[k], F[k]) ?? "∅"));
    add("s0k", ka(s0)); add("n0k", ka(n0)); add("n1k", ka(n1));
    add("s0k.n0k", ka(s0), ka(n0)); add("s0k.s0t", ka(s0), t(s0)); add("n0k.n0t", ka(n0), t(n0));
    add("s0k.n0t", ka(s0), t(n0)); add("n0k.s0t", ka(n0), t(s0));
    add("s0num", fa(s0, "Number")); add("n0num", fa(n0, "Number")); add("s0gen", fa(s0, "Gender")); add("n0gen", fa(n0, "Gender"));
    add("s0pers", fa(s0, "Person")); add("n0pers", fa(n0, "Person")); add("s0case.s0ht", fa(s0, "Case"), t(s0h));
  }
  { const su = (k, n) => w(k).slice(-n);
    for (const [name, k] of [["s0", s0], ["n0", n0], ["n1", n1]]) {
      add(name + "s1", su(k, 1)); add(name + "s2", su(k, 2)); add(name + "s3", su(k, 3)); add(name + "s4", su(k, 4));
      add(name + "sh", shapeOf(w(k)));
    }
  }
  if (Lm) { const l = (k) => (k < 0 ? "∅" : Lm[k]);
    add("s0l", l(s0)); add("n0l", l(n0)); add("n1l", l(n1)); add("n2l", l(n2));
    add("s0l.n0l", l(s0), l(n0)); add("s0l.s0t", l(s0), t(s0)); add("n0l.n0t", l(n0), t(n0));
    add("s0l.n0t", l(s0), t(n0)); add("n0l.s0t", l(n0), t(s0));
  }
  add("s0w.sr", w(s0), setR(s0)); add("s0t.sr", t(s0), setR(s0)); add("s0w.sl", w(s0), setL(s0)); add("s0t.sl", t(s0), setL(s0)); add("n0w.sl", w(n0), setL(n0)); add("n0t.sl", t(n0), setL(n0));
  return f;
}

// moves are indexed: 0 SHIFT, 1 REDUCE, then LEFT:l and RIGHT:l for every label
function moveSet(labels) {
  const m = ["SHIFT", "REDUCE", ...labels.map((l) => `L:${l}`), ...labels.map((l) => `R:${l}`)];
  return { names: m, L0: 2, R0: 2 + labels.length, nl: labels.length };
}
const SUBJ_OF = new Set(["nsubj", "nsubj:pass", "expl"]);   // UD's names
function valid(st, M) {
  const s0 = top(st), buf = st.i < st.n, v = new Array(M.names.length).fill(false);
  v[0] = buf;
  v[1] = s0 > 0 && st.head[s0] >= 0;
  const canL = buf && s0 > 0 && st.head[s0] < 0, canR = buf && s0 >= 0;
  for (let k = 0; k < M.nl; k++) { v[M.L0 + k] = canL; v[M.R0 + k] = canR; }
  if (s0 === 0) for (let k = 0; k < M.nl; k++) if (M.names[M.R0 + k] !== "R:root") v[M.R0 + k] = false; // only "root" hangs off ROOT
  if (s0 > 0) { const ri = M.names.indexOf("R:root"); if (ri >= 0) v[ri] = false; }
  if (st.punct && buf) for (let k = 0; k < M.nl; k++) { if (st.punct[st.i]) { v[M.L0 + k] = false; if (s0 === 0) v[M.R0 + k] = false; } if (s0 > 0 && st.punct[s0]) v[M.R0 + k] = false; }
  // the second reading of a sentence whose one verb was left hanging from a noun (loneVerb below): that verb takes no head but ROOT, and no other word is the root
  // and what hangs from it takes a relation that belongs under a verb (st.hangs): one of whose own uses, for a word of that sort, at least a twentieth are under a verb ("Heat causes expansion.": a noun's
  // `compound` is under a verb 46 times in some 30,000, so "Heat" is not that; a calling-to is rare everywhere but lives under verbs, so "Come hither, boy." keeps it). This is a bar, not a lean, and it
  // stands only inside this second reading, which is made only when the first one failed.
  if (st.rootAt && st.hangs && buf) { const r = st.rootAt, side = st.i === r && canL ? "<" : s0 === r ? ">" : null, c = side ? st.hangs[st.T[side === "<" ? s0 : st.i]] : null; if (c) { const from = side === "<" ? M.L0 : M.R0, base = (k) => M.names[from + k].slice(2).split(":")[0], ok = (k) => { const x = c[base(k)]; return !!x && x[0] * 20 >= x[1]; }; let left = 0; for (let k = 0; k < M.nl; k++) if (v[from + k] && ok(k)) left++; if (left) for (let k = 0; k < M.nl; k++) if (!ok(k)) v[from + k] = false; } }
  if (st.rootAt) { const r = st.rootAt; for (let k = 0; k < M.nl; k++) { if (s0 === r) v[M.L0 + k] = false; if (buf && st.i === r && s0 > 0) v[M.R0 + k] = false; if (buf && st.i !== r && s0 === 0) v[M.R0 + k] = false; } if (buf && st.i === r && s0 > 0 && !v[1] && !canL) v[0] = true; else if (buf && st.i === r && s0 > 0) v[0] = false; if (buf && st.i !== r && s0 === 0) v[0] = true; }
  // the second reading of a copula left with no subject (copulaAlone below): the copula hangs on the word tried as the root and on no other
  if (st.rootAt && st.copOnly && buf) for (let k = 0; k < M.nl; k++) { if (st.i !== st.rootAt && M.names[M.L0 + k].split(":")[1] === "cop") v[M.L0 + k] = false; if (s0 !== st.rootAt && M.names[M.R0 + k].split(":")[1] === "cop") v[M.R0 + k] = false; }
  // and what hangs left of that word takes a relation the trees give a word of its sort at least a two-hundredth as often as that sort's commonest ("noon" is no determiner of "time"; "either" may be a subject). A bar, as the lone verb's, inside this second reading only. TYPED: the two-hundredth is declared, not measured (a twentieth barred a determiner as subject).
  if (st.rootAt && st.copOnly && st.sortRels && buf && st.i === st.rootAt && canL) { const c = st.sortRels[st.T[s0]]; if (c) { let most = 0; for (const x of Object.values(c)) if (x[1] > most) most = x[1]; for (let k = 0; k < M.nl; k++) { const x = c[M.names[M.L0 + k].slice(2).split(":")[0]]; if (!(x && x[1] * 200 >= most)) v[M.L0 + k] = false; } } }
  // and the side word that had held the copula is what the sentence is said of: hung left of that root, it is a subject
  if (st.rootAt && st.subjAt && buf && s0 === st.subjAt && st.i === st.rootAt && canL) for (let k = 0; k < M.nl; k++) v[M.L0 + k] = SUBJ_OF.has(M.names[M.L0 + k].slice(2));
  return v;
}
function apply(st, a, M) {
  const s0 = top(st);
  if (a === 0) { st.stack.push(st.i); st.i++; return; }
  if (a === 1) { st.stack.pop(); return; }
  if (a < M.R0) { st.head[s0] = st.i; st.label[s0] = M.names[a].slice(2); st.left[st.i].unshift(s0); st.stack.pop(); return; }
  st.head[st.i] = s0; st.label[st.i] = M.names[a].slice(2); st.right[s0].push(st.i); st.stack.push(st.i); st.i++;
}
/** the arc-eager dynamic oracle (Goldberg & Nivre 2013): the number of gold arcs a move makes unreachable, plus a wrong label on a right arc */
function costs(st, gh, gl, M) {
  const s0 = top(st), n0 = st.i < st.n ? st.i : -1, c = new Array(M.names.length).fill(Infinity), v = valid(st, M);
  const inStack = (k) => st.stack.includes(k);
  if (v[0]) { let x = 0; for (const k of st.stack) { if (gh[k] === n0 && st.head[k] < 0) x++; if (gh[n0] === k) x++; } c[0] = x; }
  if (v[1]) { let x = 0; for (let k = st.i; k < st.n; k++) if (gh[k] === s0) x++; c[1] = x; }
  if (v[M.L0]) {
    let x = 0; for (let k = st.i; k < st.n; k++) { if (gh[k] === s0) x++; if (gh[s0] === k && k !== n0) x++; }
    for (let k = 0; k < M.nl; k++) c[M.L0 + k] = x + (gh[s0] === n0 && M.names[M.L0 + k].slice(2) !== gl[s0] ? 1 : 0);
  }
  if (n0 > 0) {
    let x = 0; for (const k of st.stack) { if (k === s0) continue; if (gh[k] === n0 && st.head[k] < 0) x++; if (gh[n0] === k) x++; }
    for (let k = st.i + 1; k < st.n; k++) if (gh[n0] === k) x++;
    for (let k = 0; k < M.nl; k++) if (v[M.R0 + k]) c[M.R0 + k] = x + (gh[n0] === s0 && M.names[M.R0 + k].slice(2) !== gl[n0] ? 1 : 0);
  }
  if (!inStack(0)) return c;
  return c;
}

const clone = (st) => ({ alt: st.alt ? new Map(st.alt) : undefined, rootAt: st.rootAt, hangs: st.hangs, T: st.T, n: st.n, punct: st.punct, i: st.i, stack: st.stack.slice(), head: st.head.slice(), label: st.label.slice(), left: st.left.map((x) => x.slice()), right: st.right.map((x) => x.slice()) });
// ONE SUBJECT TO A PREDICATE (Universal Dependencies' own validity rule; Pāṇini 1.4.54, svatantraḥ kartā: one independent doer). The parser scores
// each word alone, so it can call two words the subject of one verb. While it reads, each subject arc keeps how far that label stood above the best
// label that is not a subject (`alt`); at the end the surest one stays and the other takes its own next best label. A word that brings its own
// conjunction is not a rival but the same subject said with another ("the Scarecrow AND THE WOODMAN began"): it joins the first as `conj`.
// Blocking the second as it was read was tried and refused: the first attached won, which in a verb-final language is often the object (Persian
// subject F1 74.3 → 69.7). KHORA_ONE_SUBJECT=0 reads as before, for comparison.
const ONE_SUBJECT = process.env.KHORA_ONE_SUBJECT !== "0", LONE_VERB = process.env.KHORA_LONE_VERB !== "0", COP_SUBJECT = process.env.KHORA_COP_SUBJECT !== "0";
const SUBJECT = new Set(["nsubj", "nsubj:pass", "csubj", "csubj:pass"]);   // ":outer" is the one subject UD lets stand beside another
function noteAlt(st, a, M, s, v) {
  if (!ONE_SUBJECT || a < M.L0 || !SUBJECT.has(M.names[a].slice(2))) return;
  const from = a < M.R0 ? M.L0 : M.R0, child = a < M.R0 ? top(st) : st.i; let b = -1;
  for (let c = from; c < from + M.nl; c++) { const l = M.names[c].slice(2); if (v[c] && !SUBJECT.has(l) && l !== "root" && l !== "punct" && (b < 0 || s[c] > s[b])) b = c; }
  if (b >= 0) (st.alt ??= new Map()).set(child, { label: M.names[b].slice(2), margin: s[a] - s[b] });
}
function oneSubject(st) {
  if (!st.alt) return;
  const by = new Map(); for (const k of st.alt.keys()) if (SUBJECT.has(st.label[k])) (by.get(st.head[k]) ?? by.set(st.head[k], []).get(st.head[k])).push(k);
  for (const ks of by.values()) {
    if (ks.length < 2) continue; ks.sort((x, y) => x - y);
    const rivals = [ks[0]];
    for (const k of ks.slice(1)) { if (st.head.some((h, c) => h === k && st.label[c] === "cc" && c < k)) { st.head[k] = rivals.at(-1); st.label[k] = "conj"; } else rivals.push(k); }
    const keep = rivals.reduce((x, y) => (st.alt.get(y).margin > st.alt.get(x).margin ? y : x));
    // a bare word that stands before the subject and would become a loose modifier is the subject outside this clause or its topic ("THIS PHONE, I do not
    // like it"): UD's own name for a subject beside a subject is ":outer", which is never read as a doer.
    for (const k of rivals) if (k !== keep) { const l = st.alt.get(k).label; st.label[k] = k < keep && /^(obl|nmod|dep|advmod)(:|$)/.test(l) && !st.head.some((h, c) => h === k && ["case", "mark"].includes(st.label[c])) ? "nsubj:outer" : l; }   // regex-ok: UD relation names
  }
}
/** one beam step: every item expanded by every valid move, the `size` best by total score kept */
function beamStep(items, parser, M, W, T, F, size, Cl = null, Lm = null) {
  const cand = [];
  for (const it of items) {
    if (it.st.i >= it.st.n) { cand.push({ ...it, done: true }); continue; }
    const v = valid(it.st, M), f = features(it.st, W, T, F, Cl, Lm), s = parser.scores(f);
    for (let a = 0; a < v.length; a++) if (v[a]) cand.push({ it, a, f, s, v, score: it.score + s[a] });
  }
  cand.sort((x, y) => y.score - x.score);
  return cand.slice(0, size).map((c) => { if (c.done) return c; const st = clone(c.it.st); noteAlt(st, c.a, M, c.s, c.v); apply(st, c.a, M); return { st, score: c.score, moves: [...c.it.moves, c.a], steps: [...c.it.steps, [c.f, c.a]] }; });
}
// ── THE FEATURE INDEX: a loaded model's feature keys as integer tuples (2026-11-23) ──────────────────────────────────────
// A parser step builds ~90 feature strings ("s0wt.n0w\u0001said\u0002VERB\u0002he") and hashes each to find its weights; that
// was most of the cost of reading (War and Peace: ~50 s of a ~100 s parse on one core). The values in a feature (a word, a
// tag, a label) are strings the parser already holds, whose hashes the engine keeps, and the model's keys are a closed set.
// So each model key is split once, at load, into its template and its values; the values are interned to integers; and a
// feature at run time is found by its integer tuple: one hash of the tuple, then the tuple VERIFIED against the stored one,
// so a hit is exactly the key the string would have found, and a value the model never saw ends the lookup at once.
// Each entry keeps only its nonzero weights, in class order: the same additions, in the same order, as Perceptron.scores.
const H = (h, x) => { h = Math.imul(h ^ x, 0x9e3779b1); return h ^ (h >>> 15); };
export function featureIndex(p) { return featureIndexOf(p.w, p.classes); }
/** the index from a model's JSON (classes + { key: [class, weight, …] }), with no dense rows built at all */
export function featureIndexFromJSON(pj) {
  const n = pj.classes.length, row = new Float32Array(n);
  const rows = (function* () { for (const [key, pairs] of Object.entries(pj.w)) { row.fill(0); for (let k = 0; k < pairs.length; k += 2) row[pairs[k]] = pairs[k + 1]; yield [key, row]; } })();
  return featureIndexOf(rows, pj.classes, Object.keys(pj.w).length);
}
function featureIndexOf(entries, classes, size = entries.size) {
  const vid = new Map(), tid = new Map();
  const idOf = (m, s) => { let i = m.get(s); if (i === undefined) { i = m.size; m.set(s, i); } return i; };
  const E = size;
  const idsStart = new Int32Array(E + 1), nzStart = new Int32Array(E + 1), next = new Int32Array(E).fill(-1);
  const ids = [], nzI = [], nzV = [];
  let bits = 16; while ((1 << bits) < E * 2) bits++; const mask = (1 << bits) - 1;
  const heads = new Int32Array(mask + 1).fill(-1);
  let e = 0;
  for (const [key, arr] of entries) {
    const cut = key.indexOf("\u0001");
    if (cut < 0) return null; // not this parser's key shape: no index, the string path stays
    const parts = [idOf(tid, key.slice(0, cut))];
    for (const v of key.slice(cut + 1).split("\u0002")) parts.push(idOf(vid, v));
    idsStart[e] = ids.length; for (const x of parts) ids.push(x);
    nzStart[e] = nzI.length; for (let c = 0; c < arr.length; c++) if (arr[c] !== 0) { nzI.push(c); nzV.push(arr[c]); }
    let h = parts.length; for (const x of parts) h = H(h, x); h &= mask;
    next[e] = heads[h]; heads[h] = e;
    e++;
  }
  idsStart[E] = ids.length; nzStart[E] = nzI.length;
  const small = new Int32Array(256).fill(-1); for (let k = 0; k < 256; k++) { const id = vid.get(String(k)); if (id !== undefined) small[k] = id; }
  return { vid, tid, heads, mask, next, small, idsStart, idsPool: Int32Array.from(ids), nzStart, nzIdx: Int32Array.from(nzI), nzVal: Float32Array.from(nzV), n: classes.length, classes };
}
// ── THE INTEGER FEATURES: features() above, template for template and in the same order, over ids ────────────────────────
// Every value a feature reads is a property of one word (its form, tag, lemma, suffixes, shape, FEATS keys, kāraka, cluster
// characters) or of the parser state (a label, the distance bucket, a valency, a label set). The word values are interned ONCE
// per sentence (sentenceIds); the state values per step. Each template is then a tuple of integers looked up in the index:
// the same entries as the string keys, found in the same order, so the same sums and the same tree. A value the model never saw
// has id -1 and the template is skipped, as its string key would have found nothing.
const TEMPLATES = ["b", "s0w", "s0t", "s0wt", "n0w", "n0t", "n0wt", "n1w", "n1t", "n1wt", "n2w", "n2t", "n2wt", "s0wt.n0wt", "s0wt.n0w", "s0w.n0wt", "s0wt.n0t", "s0t.n0wt", "s0w.n0w", "s0t.n0t", "n0t.n1t", "n0t.n1t.n2t", "s0t.n0t.n1t", "s0ht.s0t.n0t", "s0t.s0lt.n0t", "s0t.s0rt.n0t", "s0t.n0t.n0lt", "s0w.d", "s0t.d", "n0w.d", "n0t.d", "s0w.n0w.d", "s0t.n0t.d", "s0w.vr", "s0t.vr", "s0w.vl", "s0t.vl", "n0w.vl", "n0t.vl", "s0hw", "s0ht", "s0l", "s0h2w", "s0h2t", "s0hl", "s0lw", "s0lt", "s0ll", "s0rw", "s0rt", "s0rl", "n0lw", "n0lt", "n0ll", "s0l2w", "s0l2t", "s0l2l", "s0r2w", "s0r2t", "s0r2l", "n0l2w", "n0l2t", "n0l2l", "s0t.s0lt.s0l2t", "s0t.s0rt.s0r2t", "s0t.s0ht.s0h2t", "n0t.n0lt.n0l2t", "s0c1", "n0c1", "n1c1", "s0c2", "n0c2", "s0c1.n0c1", "s0c2.n0t", "s0t.n0c2", "s0hc1.s0c1.n0c1", "n0c1.n1c1", "s0case", "n0case", "n1case", "s0case.n0case", "s0case.s0t", "n0case.n0t", "s0k", "n0k", "n1k", "s0k.n0k", "s0k.s0t", "n0k.n0t", "s0k.n0t", "n0k.s0t", "s0num", "n0num", "s0gen", "n0gen", "s0pers", "n0pers", "s0case.s0ht", "s0s1", "s0s2", "s0s3", "s0s4", "s0sh", "n0s1", "n0s2", "n0s3", "n0s4", "n0sh", "n1s1", "n1s2", "n1s3", "n1s4", "n1sh", "n0l", "n1l", "n2l", "s0l.n0l", "s0l.s0t", "n0l.n0t", "s0l.n0t", "n0l.s0t", "s0w.sr", "s0t.sr", "s0w.sl", "s0t.sl", "n0w.sl", "n0t.sl"];
function templateIds(ix) { const o = Object.create(null); for (const t of TEMPLATES) o[t] = ix.tid.get(t) ?? -1; return o; }
const vidOf = (ix, x) => { const id = ix.vid.get(x); return id === undefined ? -1 : id; };
/** each word's value ids for one sentence (index 0 is ROOT, as in W/T/F/Lm/C), and the constants the templates use */
function sentenceIds(ix, W, T, F, C, Lm) {
  const n = W.length, I = (x) => vidOf(ix, x), A = () => new Int32Array(n);
  const X = { n, w: A(), t: A(), lm: A(), cas: A(), num: A(), gen: A(), pers: A(), ka: A(), sh: A(), s1: A(), s2: A(), s3: A(), s4: A(), c0: A(), c1: A() };
  for (let k = 0; k < n; k++) {
    const wk = W[k];
    X.w[k] = I(wk); X.t[k] = I(T[k]);
    X.lm[k] = Lm ? I(Lm[k]) : -1;
    if (F) { X.cas[k] = I(attr(F[k], "Case")); X.num[k] = I(attr(F[k], "Number")); X.gen[k] = I(attr(F[k], "Gender")); X.pers[k] = I(attr(F[k], "Person")); X.ka[k] = I(karakaOf(W[k], T[k], F[k]) ?? "∅"); }
    X.s1[k] = I(wk.slice(-1)); X.s2[k] = I(wk.slice(-2)); X.s3[k] = I(wk.slice(-3)); X.s4[k] = I(wk.slice(-4)); X.sh[k] = I(shapeOf(wk));
    if (C) { X.c0[k] = I(C[k]?.[0] ?? "-"); X.c1[k] = I(C[k]?.[1] ?? "-"); }
  }
  // the values a template reads where its word is absent (k < 0), exactly as the string closures write them
  X.NONE = I("∅"); X.UNDER = I("_"); X.EMPTY = I(""); X.NONE_SH = I(shapeOf("∅"));
  X.NONE_S = [I("∅".slice(-1)), I("∅".slice(-2)), I("∅".slice(-3)), I("∅".slice(-4))];
  X.hasF = !!F; X.hasC = !!C; X.hasLm = !!Lm;
  return X;
}
function featuresFast(ix, TP, st, X, emit) {
  const s0 = st.stack.length ? top(st) : -1, n0 = st.i < st.n ? st.i : -1, n1 = st.i + 1 < st.n ? st.i + 1 : -1, n2 = st.i + 2 < st.n ? st.i + 2 : -1;
  const NONE = X.NONE;
  const w = (k) => (k < 0 ? NONE : X.w[k]), t = (k) => (k < 0 ? NONE : X.t[k]);
  const h = (k) => (k > 0 && st.head[k] >= 0 ? st.head[k] : -1);
  const lab = (k) => (k > 0 && st.label[k] ? vidOf(ix, st.label[k]) : NONE);
  const lc = (k, j = 0) => (k > 0 && st.left[k].length > j ? st.left[k][j] : -1), rc = (k, j = 0) => (k > 0 && st.right[k].length > j ? st.right[k][st.right[k].length - 1 - j] : -1);
  const s0h = h(s0), s0h2 = h(s0h), s0l = lc(s0), s0r = rc(s0), n0l = lc(n0), s0l2 = lc(s0, 1), s0r2 = rc(s0, 1), n0l2 = lc(n0, 1);
  const d = s0 > 0 && n0 > 0 ? vidOf(ix, dist(n0 - s0)) : NONE;
  const num = (x) => (x < 256 ? ix.small[x] : vidOf(ix, String(x)));
  const vl = (k) => num(k > 0 ? st.left[k].length : 0), vr = (k) => num(k > 0 ? st.right[k].length : 0);
  const setL = (k) => (k > 0 ? vidOf(ix, st.left[k].map((x) => st.label[x]).sort().join("|")) : NONE), setR = (k) => (k > 0 ? vidOf(ix, st.right[k].map((x) => st.label[x]).sort().join("|")) : NONE);
  const e1 = (tp, a) => emit(TP[tp], 1, a, 0, 0, 0), e2 = (tp, a, b) => emit(TP[tp], 2, a, b, 0, 0), e3 = (tp, a, b, c) => emit(TP[tp], 3, a, b, c, 0), e4 = (tp, a, b, c, dd) => emit(TP[tp], 4, a, b, c, dd);
  emit(TP.b, 1, X.EMPTY, 0, 0, 0);
  e1("s0w", w(s0)); e1("s0t", t(s0)); e2("s0wt", w(s0), t(s0));
  e1("n0w", w(n0)); e1("n0t", t(n0)); e2("n0wt", w(n0), t(n0));
  e1("n1w", w(n1)); e1("n1t", t(n1)); e2("n1wt", w(n1), t(n1));
  e1("n2w", w(n2)); e1("n2t", t(n2)); e2("n2wt", w(n2), t(n2));
  e4("s0wt.n0wt", w(s0), t(s0), w(n0), t(n0)); e3("s0wt.n0w", w(s0), t(s0), w(n0)); e3("s0w.n0wt", w(s0), w(n0), t(n0));
  e3("s0wt.n0t", w(s0), t(s0), t(n0)); e3("s0t.n0wt", t(s0), w(n0), t(n0)); e2("s0w.n0w", w(s0), w(n0)); e2("s0t.n0t", t(s0), t(n0)); e2("n0t.n1t", t(n0), t(n1));
  e3("n0t.n1t.n2t", t(n0), t(n1), t(n2)); e3("s0t.n0t.n1t", t(s0), t(n0), t(n1)); e3("s0ht.s0t.n0t", t(s0h), t(s0), t(n0));
  e3("s0t.s0lt.n0t", t(s0), t(s0l), t(n0)); e3("s0t.s0rt.n0t", t(s0), t(s0r), t(n0)); e3("s0t.n0t.n0lt", t(s0), t(n0), t(n0l));
  e2("s0w.d", w(s0), d); e2("s0t.d", t(s0), d); e2("n0w.d", w(n0), d); e2("n0t.d", t(n0), d); e3("s0w.n0w.d", w(s0), w(n0), d); e3("s0t.n0t.d", t(s0), t(n0), d);
  e2("s0w.vr", w(s0), vr(s0)); e2("s0t.vr", t(s0), vr(s0)); e2("s0w.vl", w(s0), vl(s0)); e2("s0t.vl", t(s0), vl(s0)); e2("n0w.vl", w(n0), vl(n0)); e2("n0t.vl", t(n0), vl(n0));
  e1("s0hw", w(s0h)); e1("s0ht", t(s0h)); e1("s0l", lab(s0)); e1("s0h2w", w(s0h2)); e1("s0h2t", t(s0h2)); e1("s0hl", lab(s0h));
  e1("s0lw", w(s0l)); e1("s0lt", t(s0l)); e1("s0ll", lab(s0l)); e1("s0rw", w(s0r)); e1("s0rt", t(s0r)); e1("s0rl", lab(s0r));
  e1("n0lw", w(n0l)); e1("n0lt", t(n0l)); e1("n0ll", lab(n0l));
  e1("s0l2w", w(s0l2)); e1("s0l2t", t(s0l2)); e1("s0l2l", lab(s0l2)); e1("s0r2w", w(s0r2)); e1("s0r2t", t(s0r2)); e1("s0r2l", lab(s0r2));
  e1("n0l2w", w(n0l2)); e1("n0l2t", t(n0l2)); e1("n0l2l", lab(n0l2));
  e3("s0t.s0lt.s0l2t", t(s0), t(s0l), t(s0l2)); e3("s0t.s0rt.s0r2t", t(s0), t(s0r), t(s0r2)); e3("s0t.s0ht.s0h2t", t(s0), t(s0h), t(s0h2)); e3("n0t.n0lt.n0l2t", t(n0), t(n0l), t(n0l2));
  if (X.hasC) { const c = (k, g) => (k < 0 ? NONE : g === 0 ? X.c0[k] : X.c1[k]);
    e1("s0c1", c(s0, 0)); e1("n0c1", c(n0, 0)); e1("n1c1", c(n1, 0)); e1("s0c2", c(s0, 1)); e1("n0c2", c(n0, 1));
    e2("s0c1.n0c1", c(s0, 0), c(n0, 0)); e2("s0c2.n0t", c(s0, 1), t(n0)); e2("s0t.n0c2", t(s0), c(n0, 1)); e3("s0hc1.s0c1.n0c1", c(s0h, 0), c(s0, 0), c(n0, 0)); e2("n0c1.n1c1", c(n0, 0), c(n1, 0)); }
  if (X.hasF) { const fa = (k, arr) => (k < 0 ? X.UNDER : arr[k]), C_ = X.cas;
    e1("s0case", fa(s0, C_)); e1("n0case", fa(n0, C_)); e1("n1case", fa(n1, C_));
    e2("s0case.n0case", fa(s0, C_), fa(n0, C_)); e2("s0case.s0t", fa(s0, C_), t(s0)); e2("n0case.n0t", fa(n0, C_), t(n0));
    const ka = (k) => (k < 0 ? NONE : X.ka[k]);
    e1("s0k", ka(s0)); e1("n0k", ka(n0)); e1("n1k", ka(n1));
    e2("s0k.n0k", ka(s0), ka(n0)); e2("s0k.s0t", ka(s0), t(s0)); e2("n0k.n0t", ka(n0), t(n0));
    e2("s0k.n0t", ka(s0), t(n0)); e2("n0k.s0t", ka(n0), t(s0));
    e1("s0num", fa(s0, X.num)); e1("n0num", fa(n0, X.num)); e1("s0gen", fa(s0, X.gen)); e1("n0gen", fa(n0, X.gen));
    e1("s0pers", fa(s0, X.pers)); e1("n0pers", fa(n0, X.pers)); e2("s0case.s0ht", fa(s0, C_), t(s0h));
  }
  { const su = (k, m) => (k < 0 ? X.NONE_S[m - 1] : m === 1 ? X.s1[k] : m === 2 ? X.s2[k] : m === 3 ? X.s3[k] : X.s4[k]), sh = (k) => (k < 0 ? X.NONE_SH : X.sh[k]);
    e1("s0s1", su(s0, 1)); e1("s0s2", su(s0, 2)); e1("s0s3", su(s0, 3)); e1("s0s4", su(s0, 4)); e1("s0sh", sh(s0));
    e1("n0s1", su(n0, 1)); e1("n0s2", su(n0, 2)); e1("n0s3", su(n0, 3)); e1("n0s4", su(n0, 4)); e1("n0sh", sh(n0));
    e1("n1s1", su(n1, 1)); e1("n1s2", su(n1, 2)); e1("n1s3", su(n1, 3)); e1("n1s4", su(n1, 4)); e1("n1sh", sh(n1));
  }
  if (X.hasLm) { const l = (k) => (k < 0 ? NONE : X.lm[k]);
    e1("s0l", l(s0)); e1("n0l", l(n0)); e1("n1l", l(n1)); e1("n2l", l(n2));
    e2("s0l.n0l", l(s0), l(n0)); e2("s0l.s0t", l(s0), t(s0)); e2("n0l.n0t", l(n0), t(n0));
    e2("s0l.n0t", l(s0), t(n0)); e2("n0l.s0t", l(n0), t(s0));
  }
  e2("s0w.sr", w(s0), setR(s0)); e2("s0t.sr", t(s0), setR(s0)); e2("s0w.sl", w(s0), setL(s0)); e2("s0t.sl", t(s0), setL(s0)); e2("n0w.sl", w(n0), setL(n0)); e2("n0t.sl", t(n0), setL(n0));
}
// the emitter for featuresFast: template id + up to 4 value ids → the entry, verified, pushed in call order
function idEmitter(ix, hits) {
  const tup = new Int32Array(5);
  return (tp, nv, a, b, c, d) => {
    if (tp < 0 || a < 0 || (nv > 1 && b < 0) || (nv > 2 && c < 0) || (nv > 3 && d < 0)) return;
    tup[0] = tp; tup[1] = a; tup[2] = b; tup[3] = c; tup[4] = d; const len = nv + 1;
    let hh = len; for (let j = 0; j < len; j++) hh = H(hh, tup[j]); hh &= ix.mask;
    for (let e = ix.heads[hh]; e >= 0; e = ix.next[e]) {
      const s = ix.idsStart[e]; if (ix.idsStart[e + 1] - s !== len) continue;
      let same = true; for (let j = 0; j < len; j++) if (ix.idsPool[s + j] !== tup[j]) { same = false; break; }
      if (same) { hits.push(e); return; }
    }
  };
}
// a sink for features(): each (template, ...values) found in the index pushes its entry, in call order
function indexSink(ix, hits) {
  const tup = new Int32Array(8), vid = ix.vid, small = ix.small, empty = vid.get("") ?? -1;
  const idOfValue = (x) => {
    if (typeof x === "string") { const id = vid.get(x); return id === undefined ? -1 : id; }
    if (x == null) return empty; // Array.prototype.join writes null and undefined as ""
    if (typeof x === "number" && x >= 0 && x < 256 && (x | 0) === x) return small[x];
    const id = vid.get(String(x)); return id === undefined ? -1 : id;
  };
  return function (k, a, b, c, d) {
    const t = ix.tid.get(k); if (t === undefined) return;
    const nv = arguments.length - 1;
    if (nv > 4) throw new Error(`featureIndex sink: ${nv} values for ${k}; the sink takes at most 4`);
    tup[0] = t; let len = 1, id;
    if (nv === 0) { if (empty < 0) return; tup[len++] = empty; } // join([]) === "" === join([""])
    else {
      if ((id = idOfValue(a)) < 0) return; tup[len++] = id;
      if (nv > 1) { if ((id = idOfValue(b)) < 0) return; tup[len++] = id; }
      if (nv > 2) { if ((id = idOfValue(c)) < 0) return; tup[len++] = id; }
      if (nv > 3) { if ((id = idOfValue(d)) < 0) return; tup[len++] = id; }
    }
    let h = len; for (let j = 0; j < len; j++) h = H(h, tup[j]); h &= ix.mask;
    for (let e = ix.heads[h]; e >= 0; e = ix.next[e]) {
      const a = ix.idsStart[e], b = ix.idsStart[e + 1]; if (b - a !== len) continue;
      let same = true; for (let j = 0; j < len; j++) if (ix.idsPool[a + j] !== tup[j]) { same = false; break; }
      if (same) { hits.push(e); return; }
    }
  };
}
// Perceptron.best over the index's entries: the same sums, the same argmax, the same tie-break by class name
function bestOf(ix, hits, valid) {
  // one score buffer per index, zeroed each call (the same start as a new Float64Array), and the index's arrays held locally
  const n = ix.n, s = (ix.scoreBuf ??= new Float64Array(n)), nzStart = ix.nzStart, nzIdx = ix.nzIdx, nzVal = ix.nzVal, classes = ix.classes;
  s.fill(0);
  for (let j = 0; j < hits.length; j++) { const e = hits[j]; for (let k = nzStart[e], z = nzStart[e + 1]; k < z; k++) s[nzIdx[k]] += nzVal[k]; }
  let bi = -1, bv = -Infinity;
  for (let c = 0; c < n; c++) {
    if (valid && !valid[c]) continue;
    const x = s[c];
    if (x > bv || (x === bv && bi >= 0 && classes[c] < classes[bi])) { bv = x; bi = c; }
  }
  return bi;
}
// THE ONE VERB OF A SENTENCE IS ITS PREDICATE (2026-12-24). The parser reads greedily and can make a sentence's first noun the root before it has weighed the verb, which is then left hanging from that noun as
// if it described it ("Heat causes expansion." had "expansion" the root and "causes" its adjective; "Every metal conducts electricity." had "metal" the root). A sentence whose only verb (auxiliaries aside) is not a participle,
// gerund or other dependent form, is not the root, hangs under a root that is no predicate itself (no verb, no word with its copula), and has neither a subject of its own nor a marker (so it is no relative or purpose clause: "the man who came", "a place to stay"),
// is read once more with that verb barred from every head but ROOT; the parser's own sums then place the subject and the rest. UD's names only; no word is named.
const DEPENDENT_FORM = /(^|\|)VerbForm=(Part|Ger|Conv|Sup|Vnoun|Gdv)(\||$)/, OWN_CLAUSE = /^(nsubj|csubj|expl|mark|aux|cop)(:|$)/;   // regex-ok: UD feature and relation names
function loneVerb(st, T, F, hangs = null) {
  let v = 0, root = 0; for (let k = 1; k < st.n; k++) { if (T[k] === "VERB") { if (v) return 0; v = k; } if (st.head[k] === 0) root = k; }
  if (!v || DEPENDENT_FORM.test(F[v] ?? "")) return 0;
  let own = false, barred = false; for (let k = 1; k < st.n; k++) { if (st.head[k] === v) { if (OWN_CLAUSE.test(st.label[k] ?? "") && !(T[k] === "AUX" && st.label[k] === "aux")) own = true; const x = hangs?.[T[k]]?.[(st.label[k] ?? "").split(":")[0]]; if (hangs?.[T[k]] && T[k] !== "PUNCT" && !(x && x[0] * 20 >= x[1])) barred = true; } }
  // the verb is the root already: read again only if it has no subject and something hangs from it under a relation the trees do not give there ("Does water boil?": "water" its `compound`)
  if (st.head[v] === 0) return !own && barred ? v : 0;
  // it is not: read again unless it has a clause of its own, or the root is a predicate in its own right (a verb, or a word with its copula: "The plan is simple: go home.")
  if (own || T[root] === "VERB") return 0;
  for (let k = 1; k < st.n; k++) if (st.head[k] === root && (st.label[k] === "cop" || st.label[k] === "aux")) return 0;
  return v;
}
// A PREDICATE WITH ITS COPULA HAS A SUBJECT (2026-12-24). "Is noon a time of day?" had "noon" the root with the copula and nothing said of anything: the parser, reading left to right, hung the copula on the
// first noun it met and the real predicate under that noun. The trees count how often a root with a copula has a subject, by whether the copula is the sentence's first word and by the closing mark
// (tables/short-sayings.json, copSubject: a question that opens with its copula, 9 in 10 and more; "Was great." is another count and is left alone). Where the count is nine in ten (of twenty) and the parse
// has none, each word hanging right of that root is tried as the root (the same forced second reading as the lone verb's, with no bar on relations); a reading whose root has both the copula and a subject
// stands, the one the parser's own sums like best if several do. UD's names only; no word is named.
export const clausal = (label) => ["csubj", "advcl", "ccomp", "xcomp", "acl", "parataxis", "conj", "root"].includes(String(label ?? "").split(":")[0]);   // UD's names for what hangs a predicate
export const copKey = (first, close) => `${first ? "first" : "later"}|${close}`;
function copulaAlone(st, T, W, C) {
  if (!C) return null; let root = 0; for (let k = 1; k < st.n; k++) if (st.head[k] === 0) root = k; if (!root) return null;
  let first = 1; while (first < st.n && T[first] === "PUNCT") first++;
  // THE OPENING COPULA HUNG ON A SIDE WORD ("Is Maria a doctor?": on "Maria", itself a loose modifier of "doctor"). A word with a copula is a predicate, so what hangs it is a clause's relation ("Being an American
  // guarantees nothing": a csubj, and right). The trees count how often an opening copula hangs on a word that stands before the root and hangs on it by any other relation (copSide: [such, opening copulas in all],
  // whatever closes the sentence, so a question typed without its mark is read alike). Where that is under one in ten (of twenty), the word already the root is tried with the
  // copula on it and the side word its subject; it stands only if that reading has both.
  { const h = st.head[first], c = C.side; if (h > first && h < root && st.head[h] === root && !clausal(st.label[h]) && (st.label[first] ?? "").split(":")[0] === "cop") return c && c[1] >= 20 && c[0] * 10 < c[1] ? { root: h, cands: [root], subjAt: h } : null; }
  let cop = 0, subj = false; for (let k = 1; k < st.n; k++) if (st.head[k] === root) { const b = (st.label[k] ?? "").split(":")[0]; if (b === "cop") cop = cop || k; if (b === "nsubj" || b === "csubj" || b === "expl") subj = true; }
  if (!cop || subj) return null;
  // THE SAME, WHATEVER CLOSES THE SENTENCE: an opening copula on a word with a verb hung under it as a clause ("was the invoice paid on Friday"). The trees count how often that is right beside how often the opening
  // word helps the verb and what stands between is its subject (openSide: [the first, both]). Where the first is under one in ten (of twenty), the verb is tried as the root.
  const o = C.open, under = []; if (cop === first && o && o[1] >= 20 && o[0] * 10 < o[1]) for (let k = root + 1; k < st.n; k++) if (st.head[k] === root && T[k] === "VERB" && (st.label[k] ?? "").split(":")[0] === "acl") under.push(k);
  // THE PREDICATE READ AS PART OF THE NAME BEFORE IT (2026-12-29). "¿Es Fido un animal?" had "Fido" the root with the copula and "un animal" a part of that name. A part of a name seldom carries a determiner of its own
  // (nameDet: [such, name parts in all]). Where that is under one in ten (of twenty), the word so read is tried as the root; it stands only if it then has both the copula and a subject.
  { const d = C.nameDet; if (d && d[1] >= 20 && d[0] * 10 < d[1]) for (let k = root + 1; k < st.n; k++) if (st.head[k] === root && (st.label[k] ?? "").split(":")[0] === "flat" && !under.includes(k)) for (let j = root + 1; j < k; j++) if (st.head[j] === k && (st.label[j] ?? "").split(":")[0] === "det") { under.push(k); break; } }
  const c = C[copKey(cop === first, T[st.n - 1] === "PUNCT" ? W[st.n - 1] : "")]; if (!c || c[0] + c[1] < 20 || c[1] * 10 < (c[0] + c[1]) * 9) return under.length ? { root, cands: under } : null;
  const out = []; for (let k = root + 1; k < st.n; k++) if (st.head[k] === root && T[k] !== "PUNCT") out.push(k); return out.length ? { root, cands: out } : null;
}
// A PASSIVE ASKED (2026-12-29). "Was the invoice paid on Friday?" had "invoice" the predicate and "paid" hung under it: the opening word is the verb's helper there, not a copula, so where the word tried is a verb its helper
// answers for the copula. It must still have a subject.
const hasCopAndSubject = (st, r, verb = false) => { let cop = false, subj = false; for (let k = 1; k < st.n; k++) if (st.head[k] === r) { const b = (st.label[k] ?? "").split(":")[0]; if (b === "cop" || (verb && b === "aux")) cop = true; if (b === "nsubj" || b === "csubj" || b === "expl") subj = true; } return cop && subj; };
function parseWith(parser, M, W, T, F, beam = 1, Cl = null, Lm = null, rootAt = 0, hangs = null, copSubject = null, copOnly = false, subjAt = 0) {
  let st;
  if (beam > 1) {
    const s0 = newState(W.length, T); if (rootAt) { s0.rootAt = rootAt; s0.hangs = hangs; s0.T = T; }
    let items = [{ st: s0, score: 0, moves: [], steps: [] }], guard = 0;
    while (items.some((x) => x.st.i < x.st.n) && guard++ < 4 * W.length + 10) items = beamStep(items, parser, M, W, T, F, beam, Cl, Lm);
    st = items[0].st;
  } else {
    st = newState(W.length, T); if (rootAt) { st.rootAt = rootAt; st.hangs = hangs; st.T = T; st.copOnly = !!copOnly; st.sortRels = copOnly || null; st.subjAt = subjAt; }
    let guard = 0;
    const ix = parser.fx ?? null, hits = [];
    // KHORA_PARSER_SINK=1 keeps the string-valued sink (features() itself) for comparison; otherwise the integer features
    const viaSink = ix && process.env.KHORA_PARSER_SINK === "1", sink = viaSink ? indexSink(ix, hits) : null;
    const X = ix && !viaSink ? sentenceIds(ix, W, T, F, Cl, Lm) : null, TP = X ? (ix.TP ??= templateIds(ix)) : null, emit = X ? idEmitter(ix, hits) : null;
    while (st.i < st.n && guard++ < 4 * st.n + 10) {
      const v = valid(st, M);
      if (!v.some(Boolean)) break;
      if (X) { hits.length = 0; featuresFast(ix, TP, st, X, emit); const a = bestOf(ix, hits, v); noteAlt(st, a, M, ix.scoreBuf, v); st.sum = (st.sum ?? 0) + ix.scoreBuf[a]; apply(st, a, M); }
      else if (ix) { hits.length = 0; features(st, W, T, F, Cl, Lm, sink); const a = bestOf(ix, hits, v); noteAlt(st, a, M, ix.scoreBuf, v); apply(st, a, M); }
      else { const f = features(st, W, T, F, Cl, Lm), a = parser.best(f, v); noteAlt(st, a, M, parser.scores(f), v); apply(st, a, M); }
    }
  }
  st = finish(st); oneSubject(st);
  if (!rootAt && LONE_VERB) { const v = loneVerb(st, T, F, hangs); if (v) { const again = parseWith(parser, M, W, T, F, beam, Cl, Lm, v, hangs); if (again.head[v] === 0) { again.rerooted = v; return again; } } }
  if (!rootAt && COP_SUBJECT && beam <= 1) { const c = copulaAlone(st, T, W, copSubject); if (c) { let best = null; for (const k of c.cands) { const again = parseWith(parser, M, W, T, F, beam, Cl, Lm, k, null, null, hangs ?? true, c.subjAt ?? 0); if (again.head[k] === 0 && hasCopAndSubject(again, k, T[k] === "VERB") && (!best || (again.sum ?? 0) > (best.sum ?? 0))) { again.rerooted = k; again.copula = c.root; best = again; } } if (best) return best; } }
  return st;
}
// a word left without a head hangs on the root's dependent (or becomes the root if there is none): a tree, never a forest
function finish(st0) {
  const st = { ...st0, head: st0.head.slice(), label: st0.label.slice() };
  let root = -1; for (let k = 1; k < st.n; k++) if (st.head[k] === 0) { root = k; break; }
  if (root < 0) for (let k = 1; k < st.n; k++) if (st.head[k] < 0 && !st.punct?.[k]) { root = k; st.head[k] = 0; st.label[k] = "root"; break; }
  for (let k = 1; k < st.n; k++) if (st.head[k] < 0) { if (root < 0) { root = k; st.head[k] = 0; st.label[k] = "root"; } else { st.head[k] = root; st.label[k] = st.punct?.[k] ? "punct" : "dep"; } }
  for (let k = 1; k < st.n; k++) if (st.head[k] === 0 && k !== root) { st.head[k] = root; st.label[k] = "parataxis"; }
  return st;
}

// ── the tagger: an averaged perceptron with richer features than english-parser.js's, and a received LEXICON as a feature ────────────────
// A word's lexicon entry (UniMorph: the parts of speech its form is attested with, e.g. "N|V" for "boils") is a FEATURE of that word and of
// its neighbours, never a constraint: the treebank teaches how far to trust it, and a form the lexicon lacks just has no such feature.
const shapeOf = (w) => w.replace(/[A-Z]+/g, "X").replace(/[a-z]+/g, "x").replace(/[0-9]+/g, "d").replace(/\p{L}+/gu, "l").slice(0, 8);
// WHAT FOLLOWS A TYING WORD (2027-01-01). "subjected to torture" was read as "forced to work": whether a thing or a doing follows "to" is told by the word before it, and the trees hold few such words.
// A codec may carry `follows` (lexicon.follows, scripts/build-follows.mjs): for a tying word the trees met both ways, each word before it in five steps, counted from plain text with no marks:
// "T" a thing follows nearly always, "t" mostly, "0" neither, "d", "D" a doing. The tagger is TRAINED with the step, at the tying word and at the word after it; it is evidence beside the rest and forbids nothing.
// After a joining word ("subjected to torture or to ...") the step is the one of the same tying word before it. A word never counted gives "-". A codec with no `follows` is read exactly as before.
function followStep(i, L, prev, prev2, fl) {
  const k = fl[L[i]] ? i : i > 0 && fl[L[i - 1]] ? i - 1 : -1; if (k < 1) return null;
  let g = k - 1; if ((k === i ? prev : prev2) === "CCONJ") { const j = L.lastIndexOf(L[k], k - 1); if (j > 0) g = j - 1; }
  return [k === i ? "gv" : "gv1", fl[L[k]][L[g]] ?? "-"];
}
const followsOf = (tagger) => (tagger.fx ? tagger.fx.follows : tagger.follows) ?? null;
function tagFeats(i, F, L, prev, prev2, lex, cl = null, sink = null, fl = null) {
  const f = [], add = sink ?? ((k, ...v) => f.push(k + "\u0001" + v.join("\u0002")));
  const w = F[i], lw = L[i], at = (k) => (k < 0 ? "<s>" : k >= F.length ? "</s>" : L[k]);
  const lx = (k) => (lex && k >= 0 && k < F.length ? lex.get(L[k]) ?? "-" : "?");
  add("b"); add("w", lw); add("t1", prev); add("t2", prev2); add("t12", prev, prev2); add("t1w", prev, lw);
  for (let n = 1; n <= 4; n++) { if (lw.length > n) { add(`s${n}`, lw.slice(-n)); } if (lw.length > n && n <= 3) add(`p${n}`, lw.slice(0, n)); }
  add("sh", shapeOf(w)); add("cap", /^\p{Lu}/u.test(w) ? (i === 0 ? "first" : "mid") : "no"); add("dig", /\d/.test(w) ? "y" : "n"); add("hy", w.includes("-") ? "y" : "n");
  add("w-1", at(i - 1)); add("w-2", at(i - 2)); add("w+1", at(i + 1)); add("w+2", at(i + 2)); add("w-1w", at(i - 1), lw); add("ww+1", lw, at(i + 1));
  add("s3-1", at(i - 1).slice(-3)); add("s3+1", at(i + 1).slice(-3)); add("t1w+1", prev, at(i + 1));
  if (cl) { const c = (k, g) => (k < 0 || k >= F.length ? "∅" : cl.get(L[k])?.[g] ?? "-"); add("c1", c(i, 0)); add("c2", c(i, 1)); add("c1-1", c(i - 1, 0)); add("c1+1", c(i + 1, 0)); add("t1c2", prev, c(i, 1)); add("c2s3", c(i, 1), lw.slice(-3)); }
  const fs = fl && followStep(i, L, prev, prev2, fl); if (fs) { add(fs[0], fs[1]); if (fs[0] === "gv1") add("gv1s", fs[1], lw.slice(-3)); }
  add("lx", lx(i)); add("lx-1", lx(i - 1)); add("lx+1", lx(i + 1)); add("lxw", lx(i), lw.slice(-3)); add("t1lx", prev, lx(i));
  return f;
}
// Every class's sum at one word, by the loaded model's feature index where it has one: the same weights (Float32 in both), added in the same order, as
// tagger.scores over the dense rows — which would have to be built from the whole model file first (about 300 MB, for one English saying).
function tagScorer(tagger, forms, L, lex, cl) {
  const ix = tagger.fx ?? null, fl = followsOf(tagger); if (!ix) return (i, prev, prev2) => tagger.scores(tagFeats(i, forms, L, prev, prev2, lex, cl, null, fl));
  const hits = [], sink = indexSink(ix, hits);
  return (i, prev, prev2) => {
    hits.length = 0; tagFeats(i, forms, L, prev, prev2, lex, cl, sink, fl);
    const s = new Float64Array(ix.n); for (const e of hits) for (let k = ix.nzStart[e], z = ix.nzStart[e + 1]; k < z; k++) s[ix.nzIdx[k]] += ix.nzVal[k];
    return s;
  };
}
/** tagWithMargins(tagger, forms, lex, cl, allowed) → { tags, margins, runnerUp } — the same greedy tagging, with each word's margin between its best
 *  and second class, and an optional per-position restriction (allowed: Map index → Set of classes): the place another giver's evidence enters.
 *  lean: (index, classes) → an addend for each class, or null: evidence that pushes and never forbids (owner, 2026-12-23: no hard slots). `scores`: every class's sum, so a caller can keep the rivals */
export function tagWithMargins(tagger, forms, lex = null, cl = null, allowed = null, lean = null) {
  const L = forms.map((w) => (/^\d/.test(w) ? w.replace(/\d/g, "#") : w.toLowerCase()));
  let prev = "<s>", prev2 = "<s2>"; const tags = [], margins = [], runnerUp = [], scores = [], sumsAt = tagScorer(tagger, forms, L, lex, cl);
  for (let i = 0; i < forms.length; i++) {
    const own = sumsAt(i, prev, prev2), push = lean?.(i, tagger.classes), s = push ? Array.from(own, (x, c) => x + push[c]) : own, ok = allowed?.get(i); scores.push(Array.from(own));
    let b = -1, r = -1;
    for (let c = 0; c < tagger.n; c++) { if (ok && !ok.has(tagger.classes[c])) continue; if (b < 0 || s[c] > s[b]) { r = b; b = c; } else if (r < 0 || s[c] > s[r]) r = c; }
    const t = tagger.classes[b]; tags.push(t); margins.push(r < 0 ? Infinity : s[b] - s[r]); runnerUp.push(r < 0 ? null : tagger.classes[r]); prev2 = prev; prev = t;
  }
  return { tags, margins, runnerUp, scores };
}
export function tagWith(tagger, forms, lex = null, cl = null) {
  const L = forms.map((w) => (/^\d/.test(w) ? w.replace(/\d/g, "#") : w.toLowerCase()));
  let prev = "<s>", prev2 = "<s2>"; const out = [];
  // a loaded tagger reads its feature index (featureIndex above): the same entries, sums and argmax as tagger.best
  const ix = tagger.fx ?? null, fl = followsOf(tagger), hits = [], sink = ix ? indexSink(ix, hits) : null;
  for (let i = 0; i < forms.length; i++) {
    let b;
    if (ix) { hits.length = 0; tagFeats(i, forms, L, prev, prev2, lex, cl, sink, fl); b = bestOf(ix, hits, null); }
    else b = tagger.best(tagFeats(i, forms, L, prev, prev2, lex, cl, null, fl));
    const t = tagger.classes[b]; out.push(t); prev2 = prev; prev = t;
  }
  return out;
}
export function trainTagger(sents, { iterations = 10, seed = "tag", lex = null, cl = null, follows = null, log = () => {} } = {}) {
  const rand = seeded(seed), classes = [...new Set(sents.flatMap((s) => s.tokens.map((t) => t.upos)))].sort(), tg = new Perceptron(classes);
  for (let it = 0; it < iterations; it++) {
    let ok = 0, n = 0;
    for (const s of shuffle(sents, rand)) {
      const F = s.tokens.map((t) => t.form), L = F.map((w) => (/^\d/.test(w) ? w.replace(/\d/g, "#") : w.toLowerCase()));
      let prev = "<s>", prev2 = "<s2>";
      for (let i = 0; i < F.length; i++) { const f = tagFeats(i, F, L, prev, prev2, lex, cl, null, follows), g = tg.best(f), t = tg.index.get(s.tokens[i].upos); tg.update(t, g, f); n++; if (g === t) ok++; prev2 = prev; prev = tg.classes[g]; }
    }
    log(`tagger iteration ${it + 1}/${iterations}: ${(100 * ok / n).toFixed(2)}% on training`);
  }
  tg.average(); tg.follows = follows;
  return tg;
}
/** a UniMorph file (lemma TAB form TAB features) → Map lower-cased form → its attested parts of speech, "N|V" */
export function unimorphLexicon(text) {
  const m = new Map();
  for (const line of String(text).split("\n")) { const c = line.split("\t"); if (c.length < 3) continue; const pos = c[2].split(";")[0]; for (const form of [c[1], c[0]]) { const k = form.toLowerCase(); const set = m.get(k) ?? new Set(); set.add(pos); m.set(k, set); } }
  return new Map([...m].map(([k, v]) => [k, [...v].sort().join("|")]));
}

function shuffle(a, rand) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

/** train({sents}) → JSON model. sents: [{ tokens: [{form, upos, head, deprel, lemma, feats}] }] (parseConllu's shape) */
// a feature vector moved by v for class c (the averaged perceptron's own bookkeeping, as in Perceptron.update)
function bump(p, feats, c, v) {
  p.fx = null; // a moved weight: the feature index of a loaded model is stale
  for (const f of feats) {
    let w = p.w.get(f);
    if (!w) { w = new Float32Array(p.n); p.w.set(f, w); p.tot.set(f, new Float32Array(p.n)); p.ts.set(f, new Float32Array(p.n)); }
    const tot = p.tot.get(f), ts = p.ts.get(f);
    tot[c] += (p.i - ts[c]) * w[c]; ts[c] = p.i; w[c] += v;
  }
}
/** beam training on one sentence with EARLY UPDATE (Collins & Roark 2004): the gold path is the best-scoring zero-cost move at each step;
 *  the moment it falls out of the beam, the gold prefix is rewarded and the beam's best prefix penalised, and the sentence stops */
function beamSentence(parser, M, d, F, size) {
  let items = [{ st: newState(d.W.length), score: 0, moves: [], steps: [] }];
  const gold = { st: newState(d.W.length), moves: [], steps: [] };
  let guard = 0, n = 0;
  while (gold.st.i < gold.st.n && guard++ < 4 * d.W.length + 10) {
    const v = valid(gold.st, M); if (!v.some(Boolean)) break;
    const f = features(gold.st, d.W, d.T, F, d.C, d.Lm), s = parser.scores(f), c = costs(gold.st, d.gh, d.gl, M);
    let g = -1; for (let a = 0; a < v.length; a++) if (v[a] && c[a] === 0 && (g < 0 || s[a] > s[g])) g = a;
    if (g < 0) { let m = Infinity; for (let a = 0; a < v.length; a++) if (v[a] && c[a] < m) { m = c[a]; g = a; } }
    apply(gold.st, g, M); gold.moves.push(g); gold.steps.push([f, g]);
    items = beamStep(items, parser, M, d.W, d.T, F, size, d.C, d.Lm); n++;
    const key = gold.moves.join(",");
    if (!items.some((x) => x.moves.join(",") === key)) {
      parser.i++;
      for (const [ff, a] of gold.steps) bump(parser, ff, a, 1);
      for (const [ff, a] of items[0].steps) bump(parser, ff, a, -1);
      return { ok: n - 1, n };
    }
  }
  if (items[0].moves.join(",") !== gold.moves.join(",")) { parser.i++; for (const [ff, a] of gold.steps) bump(parser, ff, a, 1); for (const [ff, a] of items[0].steps) bump(parser, ff, a, -1); }
  return { ok: n, n };
}

export function train(sents, { iterations = 10, seed = "ud", folds = 4, explore = 0.9, lex = null, lexSource = null, clusters = null, clustersSource = null, tagIterations = 10, beam = 1, subtypes = false, log = () => {} } = {}) {
  const rand = seeded(seed);
  // subtypes: learn each relation with its subtype (nsubj:pass, aux:pass, nmod:poss, acl:relcl), as the codecs learned before 97216ac did and the reader's passive and possessive readings need. Left off, a relation is learned by its plain name, as since then.
  const rel = subtypes ? (d) => d : (d) => d.split(":")[0];
  // the lemma lexicon from english-parser.js's builder (one pass); the tagger is this file's, with the received lexicon as a feature;
  // the parser's training tags come from k-fold taggers that never saw the sentence
  const base = trainTaggerAndLexicon(sents, { iterations: 1, seed: `${seed}#lexicon`, log: () => {} });
  const taggerAll = trainTagger(sents, { iterations: tagIterations, seed: `${seed}#tagger`, lex, cl: clusters });
  const predicted = new Array(sents.length);
  for (let f = 0; f < folds; f++) {
    const tg = trainTagger(sents.filter((_, i) => i % folds !== f), { iterations: tagIterations, seed: `${seed}#fold${f}`, lex, cl: clusters });
    sents.forEach((s, i) => { if (i % folds === f) predicted[i] = tagWith(tg, s.tokens.map((t) => t.form), lex, clusters); });
    log(`jackknife fold ${f + 1}/${folds}`);
  }
  const labels = [...new Set(sents.flatMap((s) => s.tokens.map((t) => rel(t.deprel))))].sort();
  const M = moveSet(labels), parser = new Perceptron(M.names);
  const data = sents.map((s, i) => ({ W: ["ROOT", ...s.tokens.map((t) => norm(t.form))], T: ["ROOT", ...predicted[i]], F: ["_", ...s.tokens.map((t, k) => lemmaAndFeats(base.lexicon, t.form, predicted[i][k]).feats)], Lm: ["ROOT", ...s.tokens.map((t) => norm(t.lemma))], gh: [-1, ...s.tokens.map((t) => t.head)], gl: ["_", ...s.tokens.map((t) => rel(t.deprel))], C: clusters ? ["ROOT", ...s.tokens.map((t) => clusters.get(norm(t.form)) ?? null)] : null }));
  for (let it = 0; it < iterations; it++) {
    let ok = 0, n = 0;
    for (const d of shuffle(data, rand)) {
      if (beam > 1) { const r = beamSentence(parser, M, d, d.F, beam); ok += r.ok; n += r.n; continue; }
      const st = newState(d.W.length);
      let guard = 0;
      while (st.i < st.n && guard++ < 4 * st.n + 10) {
        const v = valid(st, M);
        if (!v.some(Boolean)) break;
        const f = features(st, d.W, d.T, d.F, d.C, d.Lm), s = parser.scores(f), c = costs(st, d.gh, d.gl, M);
        let pred = -1, bestZero = -1;
        for (let a = 0; a < v.length; a++) { if (!v[a]) continue; if (pred < 0 || s[a] > s[pred]) pred = a; if (c[a] === 0 && (bestZero < 0 || s[a] > s[bestZero])) bestZero = a; }
        if (bestZero < 0) { let m = Infinity; for (let a = 0; a < v.length; a++) if (v[a] && c[a] < m) { m = c[a]; bestZero = a; } }
        n++; if (c[pred] === 0) ok++;
        parser.update(bestZero, c[pred] === 0 ? bestZero : pred, f);
        // follow the parser's own move when it explores (after the first pass), else the best zero-cost move
        apply(st, it > 0 && rand() < explore && c[pred] !== Infinity ? pred : bestZero, M);
      }
    }
    log(`iteration ${it + 1}/${iterations}: zero-cost moves ${(100 * ok / n).toFixed(2)}%`);
  }
  parser.average();
  return { schema: UD_PARSER_SCHEMA, meta: { trainedOn: sents.length, iterations, seed, folds, explore, beam, subtypes, labels: labels.length, lexicon: lexSource, clusters: clustersSource }, labels, tagger: taggerAll.toJSON(), parser: parser.toJSON(), lexicon: base.lexicon };
}

/** loadModel(json, { lex }) — `lex` is the same received lexicon the model was trained with (json.meta.lexicon names it), or none */
export function loadModel(json, { lex = null, clusters = null, morphology = null, beam = json.meta?.beam ?? 1, fx: prebuilt = null } = {}) {
  // the greedy parse reads the feature index; the dense Perceptron (beam search, k-best readings, training) is built only when
  // something touches it, so a reader that never asks for it never holds the 200 MB of dense rows
  let parser;
  if (process.env.KHORA_PARSER_STRINGS === "1") parser = Perceptron.fromJSON(json.parser);
  else {
    let fx = prebuilt ?? featureIndexFromJSON(json.parser), real = null; const pj = json.parser;
    const realize = () => (real ??= Perceptron.fromJSON(pj));
    parser = new Proxy({}, {
      get: (_, prop) => { if (prop === "fx") return fx; if (prop === "classes") return pj.classes; if (prop === "n") return pj.classes.length; const r = realize(), v = r[prop]; return typeof v === "function" ? v.bind(r) : v; },
      set: (_, prop, val) => { if (prop === "fx") { fx = val; return true; } realize()[prop] = val; return true; },
    });
  }
  const tagger = Perceptron.fromJSON(json.tagger); tagger.follows = json.lexicon?.follows ?? null;
  if (process.env.KHORA_PARSER_STRINGS !== "1") { tagger.fx = featureIndex(tagger); tagger.fx.follows = tagger.follows; }
  return { tagger, parser, M: moveSet(json.labels), lexicon: json.lexicon, meta: json.meta, lex, clusters, beam, morphology: morphologyOf(morphology) };
}
// A SECOND GIVER OF LEMMAS, for a form the treebank never saw in its class: a morphology prior (MorphologyPrior@1: form → lemmas) names the
// lemma the treebank does attest in that class ("hottest" → hot). It writes the ROW's lemma only; the parser keeps the features it learned.
const morphologyOf = (m) => (m?.forms ? { forms: m.forms, giver: m.provenance?.source ?? "morphology prior" } : null);
// A DENIAL INSIDE THE WORD (2026-12-29). In Turkish the "not" is a piece inside the verb ("yapmadılar", they did not do), and a form the trees never met gets its features from its last three
// letters, which do not reach it: on the open Turkish trees 26 of 42 denying words carried their denial. tables/inword-denial.json (scripts/build-inword-denial.mjs) counts, for each codec from
// its own fitting trees, the pieces of three to five letters (at the start, inside, at the end of a word) that stand almost only in words the trees mark as denied, in at least five different
// words. A word of an open class that the trees never met, carrying such a piece, is marked denied, and says by which piece. Its features were guessed from its ending, so a guessed
// "positive" gives way (Turkish trees mark positive verbs too: left standing, it hid 15 of the 16 denials this was built for). No piece is typed: a language that
// denies with a word of its own has none.
const DENIES_INSIDE = ["VERB", "AUX", "ADJ", "NOUN", "ADV"];
export const denialPieces = (form) => { const c = [...String(form).toLowerCase()], o = new Set(); if (c.length < 5) return []; for (let n = 3; n <= 5; n++) for (let i = 0; i + n <= c.length; i++) o.add(`${i === 0 ? "start" : i + n === c.length ? "end" : "in"}:${c.slice(i, i + n).join("")}`); return [...o]; };
// A DENYING START ("nedělá", Czech: does not do): too short to be a piece of three letters. The same table counts, per codec, the starts of one to three letters such that the rest of the word
// is itself a word the trees met undenied in the same class ("ne" + "dělá"), by how often the whole word is denied, class by class ("ne|VERB"): Czech naming words in "ne-" are often
// not marked as denied by the trees ("nebezpečí", danger), its verbs and describing words nearly always. An unmet word that is such a start plus a met, undenied word is denied.
// Each kind (pieces, starts) is kept for a codec only if, on the trees' own weighing part, it marked five words or more that the fitting part never met and four in five of them rightly
// (the builder writes what it found: `weighed`). Codecs behave differently: Slovak's pieces marked two words there, both wrongly, and are not kept.
export function deniedInside(T, lexicon, form, upos) {
  const w = String(form).toLowerCase(), hit = T.pieces ? denialPieces(w).filter((k) => Object.hasOwn(T.pieces, k)).sort((x, y) => y.length - x.length || (x < y ? -1 : 1))[0] : null; if (hit) return hit;   // the longest piece is the one named
  if (T.starts) { const c = [...w]; for (let k = Math.min(3, c.length - 3); k >= 1; k--) { const p = c.slice(0, k).join(""); if (!Object.hasOwn(T.starts, `${p}|${upos}`)) continue; const rest = lexicon.form[`${c.slice(k).join("")}|${upos}`]; if (rest && !rest.split("\t")[1]?.split("|").includes("Polarity=Neg")) return `start:${p}+`; } }
  return null;
}
export function inwordDenial(T, lexicon, rows) {
  if (!T?.pieces && !T?.starts) return rows;
  return rows.map((r) => { if (!DENIES_INSIDE.includes(r.upos) || String(r.feats).split("|").includes("Polarity=Neg") || lexicon.form[`${String(r.form).toLowerCase()}|${r.upos}`]) return r; const hit = deniedInside(T, lexicon, r.form, r.upos); if (!hit) return r;
    return { ...r, feats: [...(r.feats && r.feats !== "_" ? String(r.feats).split("|").filter((f) => !f.startsWith("Polarity=")) : []), "Polarity=Neg"].sort((x, y) => (x.toLowerCase() < y.toLowerCase() ? -1 : 1)).join("|"), deniedBy: hit }; });
}
// A WORD NEVER MET, READ BY A LONGER ENDING (2026-12-29). Such a word takes its features from its last one to three letters. On the open trees of nine languages its features were wholly right
// 43 to 67 times in 100, against 86 to 98 for words met, and it is 5 to 31 words in 100. tables/long-endings.json (scripts/build-long-endings.mjs) counts, per codec from its own fitting trees,
// endings of four to six letters by word class whose words nearly always carry the very same features, in five lemmas or more. The longest such ending of an unmet word gives its features. A
// codec's table is kept only if, on its own weighing trees, on words the counting part never held, it is right four times in five and oftener than the short endings counted the same way.
export function longEnding(T, form, upos) { if (!T?.endings) return null; const c = [...String(form).toLowerCase()]; for (let k = Math.min(6, c.length - 1); k >= 4; k--) { const e = `${c.slice(-k).join("")}|${upos}`; if (Object.hasOwn(T.endings, e)) return { ending: c.slice(-k).join(""), feats: T.endings[e] }; } return null; }
function rowLemma(model, form, tag) {
  let r = lemmaAndFeats(model.lexicon, form, tag);
  if (r.basis !== "form" && tag !== "PROPN") { const e = longEnding(model.longEndings, form, tag); if (e) r = { ...r, feats: e.feats || "_", basis: `long ending -${e.ending}` }; }
  if (model.morphology && tag !== "PROPN") { const lemma = priorLemma(model, form, tag); if (lemma) r = { ...r, lemma, ...marksByLemma(model.lexicon, form, lemma, tag, r) }; }
  return r.basis === "form" ? r : withOwnMarks(model.lexicon, r, tag);
}
// A MARK THAT IS THE WORD'S AND NOT ITS FORM'S (2026-12-29). "Todas las serpientes" lost the gender the trees give "serpiente": the plural was never met, and an ending does not tell it. Some marks stay the same through all
// the forms of a word and some change with the form; which is which is counted from the lexicon, class by class, never typed: of the words met in two forms or more that carry the mark, how many carry one value
// throughout (a noun's gender: Spanish 99.5 in 100, Polish 99.8, Hindi 99.2; a describing word's gender: 13, 26, 16). DECLARED: twenty such words, nineteen in twenty of them alike (German nouns, 84, and Dutch, 50,
// are left alone). An unmet form of a word whose every met form shows one value takes that value.
const _own = new WeakMap();
export function ownMarksOf(lexicon) {
  let m = _own.get(lexicon); if (m) return m; const words = new Map(), tally = new Map(); m = new Map();
  for (const [k, v] of Object.entries(lexicon.form)) { const [lemma, feats] = v.split("\t"), w = `${lemma.toLowerCase()}|${k.slice(k.lastIndexOf("|") + 1)}`; (words.get(w) ?? words.set(w, []).get(w)).push(new Map(String(feats ?? "").split("|").filter((x) => x.includes("=")).map((x) => x.split("=")))); }
  const one = (forms, name) => { const v = forms.map((f) => f.get(name)); return v.every((x) => x !== undefined && x === v[0]); };
  for (const [w, forms] of words) for (const name of new Set(forms.flatMap((f) => [...f.keys()]))) { const met = forms.filter((f) => f.has(name)); if (met.length < 2) continue; const key = `${w.slice(w.lastIndexOf("|") + 1)}|${name}`, t = tally.get(key) ?? tally.set(key, [0, 0]).get(key); t[1]++; if (one(met, name)) t[0]++; }
  for (const [w, forms] of words) { const own = [...new Set(forms.flatMap((f) => [...f.keys()]))].filter((name) => { const t = tally.get(`${w.slice(w.lastIndexOf("|") + 1)}|${name}`); return t && t[1] >= 20 && t[0] * 20 >= t[1] * 19 && one(forms, name); }); if (own.length) m.set(w, own.map((name) => [name, forms[0].get(name)])); }
  _own.set(lexicon, m); return m;
}
function withOwnMarks(lexicon, r, upos) {
  const own = ownMarksOf(lexicon).get(`${String(r.lemma ?? "").toLowerCase()}|${upos}`); if (!own) return r; const f = new Map(String(r.feats ?? "").split("|").filter((x) => x.includes("=")).map((x) => x.split("="))); let changed = false;
  for (const [name, value] of own) if (f.get(name) !== value) { f.set(name, value); changed = true; } if (!changed) return r;
  return { ...r, feats: [...f].map(([k, v]) => `${k}=${v}`).sort((x, y) => (x.toLowerCase() < y.toLowerCase() ? -1 : 1)).join("|"), ownMarks: own.map(([name]) => name) };
}
// THE MARKS GO WITH THE LEMMA (2026-12-29). A word the trees never met is read by its ending, which gives a lemma and marks together: "tallest" was its own lemma ("best", "honest", "modest") and so plain, Degree=Pos.
// Where a better giver (the morphology table, or the dictionary's "a form of") says it is a form of "tall", the lemma was mended and the marks were left, so "Who is the tallest?" asked who is tall. The
// marks are then what the trees' own words show that are made from their lemma the same way: the same class, the same letters taken off and put on, the same ending. Counted, never typed, for any language.
// DECLARED: at least five such words, nine in ten of them alike; short of that the marks stand as they were (an English "-ed" is a past or a participle: the place decides that, feature-place.js).
const _made = new WeakMap(), shift = (form, lemma) => { const f = String(form).toLowerCase(), l = String(lemma).toLowerCase(); let p = 0; while (p < f.length && p < l.length && f[p] === l[p]) p++; const cut = f.length - p; return cut ? `${cut}:${l.slice(p)}|${f.slice(-cut)}` : null; };
function madeOf(lexicon) {
  let m = _made.get(lexicon); if (m) return m; m = new Map();
  for (const [k, v] of Object.entries(lexicon.form)) { const at = k.lastIndexOf("|"), [lemma, feats] = v.split("\t"), s = shift(k.slice(0, at), lemma); if (!s) continue; const key = `${s}|${k.slice(at + 1)}`, o = m.get(key) ?? m.set(key, new Map()).get(key); o.set(feats, (o.get(feats) ?? 0) + 1); }
  _made.set(lexicon, m); return m;
}
/** marksByLemma(lexicon, form, lemma, upos, had) -> { feats, basis } | {}: the marks of a word known to be a form of `lemma`, where the reading it had (`had`: { lemma, basis }) took it for a form of another */
export function marksByLemma(lexicon, form, lemma, upos, had) {
  if (had.basis === "form" || String(had.lemma ?? "").toLowerCase() === String(lemma).toLowerCase()) return {}; const s = shift(form, lemma), M = madeOf(lexicon); if (!s) return {};
  const tally = (list) => { const t = new Map(); let n = 0; for (const o of list) for (const [f, c] of o) { t.set(f, (t.get(f) ?? 0) + c); n += c; } return { n, best: [...t].sort((x, y) => y[1] - x[1])[0] }; };
  const same = M.get(`${s}|${upos}`), { n, best } = same ? tally([same]) : { n: 0 }; if (n >= 5) return best[1] / n >= 0.9 ? { feats: best[0], basis: `made as ${n} others are` } : {};
  // FEW ARE MADE JUST SO ("dort" of "dormir": none): then those that put the same ending where as many letters of the lemma went, the lemmas ending most alike ("sert" of "servir"). What the marks came from before was the ending of
  // another word altogether, now known wrong ("mort" of "mourir"), so the most frequent marks among these stand. Measured by leaving each word of the trees out in turn, twelve languages (eval/reading-baseline/CHANGES.md)
  const [cut, rest] = [s.slice(0, s.indexOf(":")), s.slice(s.indexOf(":") + 1)], bar = rest.lastIndexOf("|"), off = rest.slice(0, bar), on = rest.slice(bar + 1), near = nearOf(lexicon).get(`${cut}|${on}|${off.length}|${upos}`) ?? [];
  for (let k = off.length; k >= 1; k--) { const like = near.filter((x) => x.off.endsWith(off.slice(-k))); if (!like.length) continue; const t = tally(like.map((x) => x.o)); return { feats: t.best[0], basis: `made much as ${t.n} others are` }; }
  return {};
}
const _near = new WeakMap(); // the letters put on, how many were taken off, the class → each way that is made
function nearOf(lexicon) { let m = _near.get(lexicon); if (m) return m; m = new Map();
  for (const [key, o] of madeOf(lexicon)) { const u = key.lastIndexOf("|"), upos = key.slice(u + 1), s = key.slice(0, u), c = s.indexOf(":"), rest = s.slice(c + 1), bar = rest.lastIndexOf("|"), off = rest.slice(0, bar), k = `${s.slice(0, c)}|${rest.slice(bar + 1)}|${off.length}|${upos}`; (m.get(k) ?? m.set(k, []).get(k)).push({ off, o }); }
  _near.set(lexicon, m); return m; }
/** Measured 2026-10-21: reading sources under their 3 best parses LOWERED the meaning check (fresh set 79% → 67%): extra readings bring
 *  contradicting claims along, and beam decoding of a greedily trained model is not better than its greedy parse. Kept for callers that
 *  want alternatives; the meaning check reads one parse.
 *  analyseK(model, forms, k) → up to k parses (best first) from a beam of width max(k, model beam), each the rows analyse returns, with
 *  its score margin below the best: a sentence can be read more than one way, and a caller may let a source count under any close reading */
export function analyseK(model, forms, k = 3, givenTags = null) {
  const tags = givenTags ?? tagWith(model.tagger, forms, model.lex, model.clusters);
  const C = model.clusters ? ["ROOT", ...forms.map((w) => model.clusters.get(norm(w)) ?? null)] : null;
  const W = ["ROOT", ...forms.map(norm)], T = ["ROOT", ...tags];
  const F = ["_", ...tags.map((t, j) => lemmaAndFeats(model.lexicon, forms[j], t).feats)];
  const Lm = ["ROOT", ...tags.map((t, j) => norm(lemmaAndFeats(model.lexicon, forms[j], t).lemma))];
  let items = [{ st: newState(W.length, T), score: 0, moves: [], steps: [] }], guard = 0;
  while (items.some((x) => x.st.i < x.st.n) && guard++ < 4 * W.length + 10) items = beamStep(items, model.parser, model.M, W, T, F, Math.max(k, model.beam ?? 1, 4), C, Lm);
  const best = items[0]?.score ?? 0, seen = new Set(), out = [];
  for (const it of items) {
    const st = finish(it.st), key = Array.from(st.head).join(",") + "|" + st.label.join(",");
    if (seen.has(key)) continue; seen.add(key);
    out.push({ margin: best - it.score, rows: applyPlace(model.featPlace, forms.map((form, j) => { const { lemma, feats } = rowLemma(model, form, tags[j]); return { id: j + 1, form, lemma, upos: tags[j], feats, head: st.head[j + 1], deprel: st.label[j + 1] ?? "dep" }; })) });
    if (out.length >= k) break;
  }
  return out;
}

/** PREDICATE REPAIR (opt-in decoding constraint, 2026-11-20): a clause the tagger gave NO verb or auxiliary (the measured failure: "Anna works at Acme" tagged all-noun, "works" read as a plural noun) is re-tagged at the one word the tagger itself
 *  finds closest to a verb: among the words it called NOUN that follow a nominal (a name, noun or pronoun: a subject candidate) and are followed by a word that is not punctuation (a predicate governs something), the smallest gap between its best class score and its VERB score. The rest is re-tagged left to right under that
 *  restriction (the tagger's `allowed` seam) and the parse runs on those tags. Nothing is matched against a spelling; the tagger's own scores decide. Returns { tags, repaired: null | { at: index, gap } }; a sentence that has a predicate is untouched. */
// ── THE COMPILED INDEX: the feature index is a pure function of the model file, so it is built once and kept ─────────────────
// (2026-11-23) Loading a model was most of a reader's start: 36 MB of JSON parsed and 513,407 feature keys split and interned,
// in every process and every worker. openModelFile keeps the parser's index as typed arrays in a cache file keyed by the model
// file's size and modification time (KHORA_COMPILED_DIR, else ~/.khora/compiled), written to a temporary name and renamed, so
// readers starting together never see half a file. The arrays are the index itself, bit for bit, so a model opened from the
// cache parses exactly as one built from the JSON. The dense parser (beam search, k-best readings, training) is still built
// from the JSON file on the first use that needs it.
import nodeFs from "node:fs"; import nodeOs from "node:os"; import nodePath from "node:path"; import nodeZlib from "node:zlib"; import nodeCrypto from "node:crypto";
import { bound, cap, touch, indexFamily } from "../../kernel/cache-bound.mjs";
const KEEP = 2;   // of each model's index, the newest two are kept
const CACHE_VERSION = "ud-index-3";   // 2: the header holds no weights; the tagger has an index file of its own. 3: a hash of the whole file stands after its first 16 bytes, so a damaged copy is not read
// 16 bytes (magic, header length), 32 bytes of hash, then the header and the data. The hash covers all of the file but itself.
const digestOf = (head, rest) => nodeCrypto.createHash("sha256").update(head).update(rest).digest();
const cacheDir = () => process.env.KHORA_COMPILED_DIR || nodePath.join(nodeOs.homedir(), ".khora", "compiled");
const IX_ARRAYS = [["idsStart", Int32Array], ["idsPool", Int32Array], ["nzStart", Int32Array], ["nzIdx", Int32Array], ["nzVal", Float32Array], ["next", Int32Array], ["heads", Int32Array]];
function writeIndexCache(file, ix, json) {
  const arrays = IX_ARRAYS.map(([k]) => ix[k]);
  let off = 0; const layout = arrays.map((a, i) => { const at = off; off += Math.ceil(a.byteLength / 8) * 8; return { name: IX_ARRAYS[i][0], offset: at, length: a.length }; });
  const data = Buffer.alloc(off); arrays.forEach((a, i) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).copy(data, layout[i].offset));
  const header = Buffer.from(JSON.stringify({ v: CACHE_VERSION, mask: ix.mask, n: ix.n, classes: ix.classes, vid: [...ix.vid.keys()], tid: [...ix.tid.keys()], layout, json: { schema: json.schema, meta: json.meta, labels: json.labels, lexicon: json.lexicon } }));
  const head = Buffer.alloc(16); head.write("KXIDX1\n", 0, "latin1"); head.writeUInt32LE(header.length, 8);
  const pad = Buffer.alloc((8 - ((16 + header.length) % 8)) % 8), rest = Buffer.concat([header, pad, data]);
  nodeFs.mkdirSync(nodePath.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}-${Math.random().toString(36).slice(2)}`;
  nodeFs.writeFileSync(tmp, Buffer.concat([head, digestOf(head, rest), rest])); nodeFs.renameSync(tmp, file);
}
function readIndexCache(file) {
  const buf = nodeFs.readFileSync(file);
  if (buf.toString("latin1", 0, 7) !== "KXIDX1\n") return null;
  if (!digestOf(buf.subarray(0, 16), buf.subarray(48)).equals(buf.subarray(16, 48))) return null;   // cut short or written over: built again from the model file
  const hl = buf.readUInt32LE(8), h = JSON.parse(buf.toString("utf8", 48, 48 + hl));
  if (h.v !== CACHE_VERSION) return null;
  const base = 48 + hl + ((8 - ((16 + hl) % 8)) % 8);
  const ix = { mask: h.mask, n: h.n, classes: h.classes, vid: new Map(h.vid.map((x, i) => [x, i])), tid: new Map(h.tid.map((x, i) => [x, i])) };
  for (const [name, T] of IX_ARRAYS) { const L = h.layout.find((x) => x.name === name); const ab = buf.buffer.slice(buf.byteOffset + base + L.offset, buf.byteOffset + base + L.offset + L.length * T.BYTES_PER_ELEMENT); ix[name] = new T(ab); }
  const small = new Int32Array(256).fill(-1); for (let k = 0; k < 256; k++) { const id = ix.vid.get(String(k)); if (id !== undefined) small[k] = id; } ix.small = small;
  return { ix, json: h.json };
}
/** openModelSync(file) → { meta, load({ lex, clusters, morphology }) → model } — ONE COPY OF A MODEL'S WEIGHTS IN A PROCESS (2026-12-27): every door that reads this file gets the same tagger and the same index, under a wrapper
 *  of its own for what it adds. The parsed JSON is let go once built (held, it was several hundred MB); the dense parser, if anything asks for it, is read from the file again. */
const OPENED = new Map();
export function openModelSync(file) {
  const st = nodeFs.statSync(file), key = `${nodePath.resolve(file)}\u0000${st.size}\u0000${st.mtimeMs}`;
  if (OPENED.has(key)) return OPENED.get(key);
  const read = () => JSON.parse(/\.gz$/.test(file) ? nodeZlib.gunzipSync(nodeFs.readFileSync(file)).toString("utf8") : nodeFs.readFileSync(file, "utf8"));
  const strings = process.env.KHORA_PARSER_STRINGS === "1", stem = nodePath.join(cacheDir(), `${nodePath.basename(file)}.${st.size}-${Math.round(st.mtimeMs)}.${CACHE_VERSION}`);
  const kept = (f) => { try { const v = !strings && nodeFs.existsSync(f) ? readIndexCache(f) : null; if (v) touch(nodeFs, f); return v; } catch { return null; } };
  let P = kept(`${stem}.bin`), T = kept(`${stem}.tagger.bin`), json = P?.json ?? null;
  if (!P || !T) {
    const full = read(); json = full;
    if (!strings) {
      P = { ix: featureIndexFromJSON(full.parser) }; T = { ix: featureIndexFromJSON(full.tagger) };
      try { writeIndexCache(`${stem}.bin`, P.ix, full); writeIndexCache(`${stem}.tagger.bin`, T.ix, full); for (const t of [false, true]) bound(nodeFs, nodePath, cacheDir(), indexFamily(nodePath.basename(file), t), KEEP); cap(nodeFs, nodePath, cacheDir(), [`${stem}.bin`, `${stem}.tagger.bin`]); } catch { /* an unwritable cache only costs the next start its build */ }
    }
  }
  // the tagger and the parser each read by their index (a few typed arrays); the dense rows (a Map of one array per feature) are built from the file only when something asks for them
  const indexed = (name, first) => {
    let ix = first, real = null; const classes = first.classes, realize = () => (real ??= Perceptron.fromJSON(read()[name]));
    return new Proxy({}, {
      get: (_, prop) => { if (prop === "fx") return ix; if (prop === "classes") return classes; if (prop === "n") return classes.length; const r = realize(), v = r[prop]; return typeof v === "function" ? v.bind(r) : v; },
      set: (_, prop, val) => { if (prop === "fx") { ix = val; return true; } realize()[prop] = val; return true; },
    });
  };
  const parser = strings ? Perceptron.fromJSON(json.parser) : indexed("parser", P.ix), tagger = strings ? Perceptron.fromJSON(json.tagger) : indexed("tagger", T.ix);
  const { meta, lexicon } = json, M = moveSet(json.labels); if (strings) tagger.follows = lexicon?.follows ?? null; else T.ix.follows = lexicon?.follows ?? null;
  const opened = { meta, load: ({ lex = null, clusters = null, morphology = null, beam = meta?.beam ?? 1 } = {}) => ({ tagger, parser, M, lexicon, meta, lex, clusters, beam, morphology: morphologyOf(morphology) }) };
  OPENED.set(key, opened); return opened;
}
export async function openModelFile(file) { return openModelSync(file); }
// A SAID THING HAS A PREDICATE (2026-12-24; Zola: fixed where the wrong value first appears, the tag). The tagger reads left to right and settles each word before it knows whether the sentence has a verb at all, so
// a plain statement can come out with none ("Every metal conducts electricity." was DET NOUN NOUN NOUN, "conducts" a plural noun). Three things the trees count speak to that, each as a push in log-odds and none
// forbidding (tables/predicate-witness.json, scripts/build-predicate-witness.mjs): how often a sentence that closes with this mark has its one predicate; how often a word with this verb reading is the finite verb
// after a word of that sort and number (agreement); and how unlikely the noun reading is under the determiner that opens its phrase ("a ... attracts", "every ... conducts": a plural noun under a singular determiner).
// They are set against the tagger's own gap, brought to the same scale. Only a sentence left with no verb and no auxiliary is asked, and a fragment whose words are far from verbs stays a fragment. No word is typed here.
const PW_VERBAL = ["VerbForm", "Number", "Person", "Tense"], PW_NOMINAL = ["Number", "Person"], hasLetter = (w) => /\p{L}/u.test(w);   // regex-ok: whether a token has a letter at all, not language
const pwPick = (feats, keys) => String(feats ?? "").split("|").filter((x) => keys.includes(x.split("=")[0])).join("|") || "_";
export const predicateKeys = {
  reading: (lexicon, form) => pwPick(lemmaAndFeats(lexicon, form, "VERB").feats, PW_VERBAL),
  before: (lexicon, form, tag) => (form == null ? "<s>" : `${tag}:${pwPick(lemmaAndFeats(lexicon, form, tag).feats, PW_NOMINAL)}`),
  close: (forms, tags) => (tags.at(-1) === "PUNCT" ? forms.at(-1) : ""),
  number: (lexicon, form) => pwPick(lemmaAndFeats(lexicon, form, "NOUN").feats, ["Number"]),
  /** the determiner that opens the phrase a word stands in: the nearest one to the left with only the sorts the trees put between a determiner and its noun in between */
  opener: (forms, tags, i, between) => { for (let k = i - 1; k >= 0; k--) { if (tags[k] === "DET") return forms[k].toLowerCase(); if (!between.includes(tags[k])) return null; } return null; },
};
const pwOdds = (c, floor) => Math.log(((c?.[1] ?? 0) + floor) / ((c?.[0] ?? 0) + floor));
/** predicateWitness(model, forms, tags, sums) -> null | { at, push, gap, close, agree, opener, helper }: the word of a sentence with no verb that the counts make likelier a verb than what it was read as. sums[i] = each class's sum at word i (the tagger's, with whatever already leaned on it).
 *  A sentence that has only auxiliaries is asked too ("Does every metal conduct electricity?" was AUX DET NOUN NOUN NOUN): there the closing mark's count gives way to the helper's own, how often that auxiliary helps a verb and what reading its verb has, and the verb is looked for on the side the trees have it. */
export function predicateWitness(model, forms, tags, sums, not = null) {
  const T = model.predicate; if (!T || tags.some((t) => t === "VERB")) return null;
  const CL = model.tagger.classes, V = CL.indexOf("VERB"); if (V < 0) return null;
  const close = pwOdds(entryOf(T.close, predicateKeys.close(forms, tags)) ?? T.close["*"], 1), aux = tags.flatMap((t, i) => (t === "AUX" ? [i] : [])), HA = T.helper?.["*"], allReadings = HA ? Object.values(HA.readings).reduce((x, y) => x + y, 0) : 0; let best = null;
  if (aux.length && !HA) return null;
  for (let i = 0; i < forms.length; i++) {
    if (!hasLetter(forms[i]) || tags[i] === "AUX" || not?.(i)) continue;
    const b = predicateKeys.reading(model.lexicon, forms[i]), all = T.reading[b], here = T.pair[`${predicateKeys.before(model.lexicon, forms[i - 1], tags[i - 1])}~${b}`];
    // agreement: this pair's share of finite verbs against the reading's own, the pair trusted by its count (four of the reading's own cases stand in for the unseen)
    const p0 = ((all?.[1] ?? 0) + 1) / ((all?.[0] ?? 0) + (all?.[1] ?? 0) + 2), p = ((here?.[1] ?? 0) + 4 * p0) / ((here?.[0] ?? 0) + (here?.[1] ?? 0) + 4); let agree = Math.log(p / (1 - p)) - Math.log(p0 / (1 - p0));
    // the helper: the nearest auxiliary on the side the trees have a helper of its verb, how often it helps one at all, and how much likelier its verb has this reading than helped verbs do (only for a form the trees
    // met as a verb: a reading guessed from an ending says nothing here). The word before says nothing either: in a question the subject stands between the helper and its verb, and the trees' pairs are statements'.
    let helper = 0; if (aux.length) { const side = HA.right / Math.max(1, HA.helps), h = side >= 0.05 ? aux.filter((k) => k < i).at(-1) : undefined, g = h ?? (side <= 0.95 ? aux.find((k) => k > i) : undefined); if (g == null) continue; const H = entryOf(T.helper, forms[g].toLowerCase()) ?? HA, met = lemmaAndFeats(model.lexicon, forms[i], "VERB").basis === "form", share = ((H.readings[b] ?? 0) + (HA.readings[b] ?? 0) / allReadings) / (H.helps + 1), any = ((HA.readings[b] ?? 0) + 1) / (allReadings + Object.keys(HA.readings).length); helper = Math.log((H.helps + 1) / (H.alone + 1)) + (met ? Math.log(share / any) : 0); agree = 0; }
    // the noun reading under its determiner: how much less often that determiner has a noun of this number in its phrase than determiners do
    let opener = 0; if (tags[i] === "NOUN" || tags[i] === "PROPN") { const d = predicateKeys.opener(forms, tags, i, T.between), n = predicateKeys.number(model.lexicon, forms[i]), said = d ? entryOf(T.opener, d) : null, any = T.opener["*"]; if (said && any?.[n] != null) { const tot = Object.values(said).reduce((x, y) => x + y, 0), totAny = Object.values(any).reduce((x, y) => x + y, 0), kinds = Object.keys(any).length; opener = Math.log((((said[n] ?? 0) + any[n] / totAny) / (tot + 1)) / (any[n] / totAny)); if (kinds < 2) opener = 0; } }
    const gap = (sums[i][CL.indexOf(tags[i])] - sums[i][V]) * T.scale, push = (aux.length ? helper : close) + agree - opener, score = push - gap;
    if (score > 0 && (!best || score > best.score)) best = { at: i, push: push / T.scale, score, gap, close: aux.length ? 0 : close, agree, opener, helper };
  }
  return best;
}
/** helperAlone(model, forms, tags, sums) -> the same witness, for ONE STRETCH of a sentence that does have a verb elsewhere: from a helper to the next helper or the end, when no verb stands in it
 *  ("It shall promote understanding … and shall further the activities of the United Nations": the second "shall" helped nothing, "further" was an adverb and the clause was lost, 2026-12-29).
 *  A helper helps something: the stretch is asked as a sentence with only helpers is. Only where the trees have a helper's verb after it nearly always.
 *  Measured on the open sentences (scoreboard, select): fired on every stretch, it made 4 of 300 English sentences worse, all after "been" or before a later "be"; hence the two conditions inside. */
export function helperAlone(model, forms, tags, sums) {
  const T = model.predicate, HA = T?.helper?.["*"]; if (!HA || HA.right / Math.max(1, HA.helps) < 0.95 || !tags.some((t) => t === "VERB")) return null;
  const as = helped(model, forms, tags); for (const [g, e] of helpersAlone(as)) {
    // only a helper whose verb the trees have in its bare form four times in five ("shall", "may"; not "been", whose own word may be no verb at all), and only when no other helper follows it: one that
    // does may be the rest of its own chain ("what will the title be")
    const H = entryOf(T.helper, forms[g].toLowerCase()); if (e < tags.length || !H || (H.takes?.["VerbForm=Inf"] ?? 0) / Math.max(1, H.helps) < 0.8) continue; const w = predicateWitness(model, forms.slice(g, e), as.slice(g, e), sums.slice(g, e), (k) => tags[g + k] === "VERB"); if (w) return { ...w, at: w.at + g, stretch: [g, e] }; }
  return null;
}
/** how a sentence's first word was read under its closing mark, against how it was read under any: what the closing mark adds, which the tagger cannot see ("Do ... ?" opens a question, "Do ... ." a command) */
function opensLean(model, forms) {
  const T = model.predicate, CL = model.tagger.classes; if (!T?.opens || forms.length < 2) return null;
  const w = forms[0].toLowerCase(), last = forms.at(-1), mark = hasLetter(last) || /\d/.test(last) ? "" : last, own = T.opens[`${w}|${mark}`], any = T.opens[`${w}|`]; if (!own || !any) return null;   // regex-ok: a digit, not language
  const n = Object.values(own).reduce((x, y) => x + y, 0), m = Object.values(any).reduce((x, y) => x + y, 0), kinds = Object.keys(any).length;
  return CL.map((c) => Math.log((((own[c] ?? 0) + ((any[c] ?? 0) + 1 / kinds) / (m + 1)) / (n + 1)) / (((any[c] ?? 0) + 1 / kinds) / (m + 1))) / T.scale);
}
/** whether a sentence is one tagSaid may read otherwise than the plain tagger: its first word is one the trees read by the closing mark, or it was left with no verb */
// a word read as a verb inside a phrase a determiner opens, with its noun right after ("the United Nations"), is no verb a helper helps: it is counted as the describing word it stands as
const helped = (model, forms, tags) => tags.map((t, i) => (t === "VERB" && ["NOUN", "PROPN"].includes(tags[i + 1]) && predicateKeys.opener(forms, tags, i, model.predicate.between ?? []) ? "ADJ" : t));
const helpersAlone = (tags) => { const o = []; for (let g = 0; g < tags.length; g++) { if (tags[g] !== "AUX") continue; let e = g + 1; while (e < tags.length && tags[e] !== "AUX") e++; if (e > g + 1 && !tags.slice(g, e).some((t) => t === "VERB")) o.push([g, e]); } return o; };
export const mayBeSaidOtherwise = (model, forms, tags) => !!model.predicate && (!tags.some((t) => t === "VERB") || !!opensLean(model, forms) || (!!model.predicate.helper?.["*"] && tags.some((t) => t === "VERB") && helpersAlone(helped(model, forms, tags)).length > 0));
/** tagSaid(model, forms, lean) -> tagWithMargins' result, with the closing mark leaning on the first word, and read once more with the predicate witness leaning on its one word when that reading has no verb (`predicate`: what leaned, or absent) */
export function tagSaid(model, forms, lean = null) {
  if (!model.predicate) return tagWithMargins(model.tagger, forms, model.lex, model.clusters, null, lean);
  const open = opensLean(model, forms), lean1 = open ? (i, classes) => { const p = lean?.(i, classes) ?? null; return i === 0 ? classes.map((_, k) => (p?.[k] ?? 0) + open[k]) : p; } : lean;
  const first = tagWithMargins(model.tagger, forms, model.lex, model.clusters, null, lean1);
  const sums = first.scores.map((s, i) => { const p = lean1?.(i, model.tagger.classes); return p ? s.map((x, c) => x + p[c]) : s; }), w = predicateWitness(model, forms, first.tags, sums) ?? helperAlone(model, forms, first.tags, sums); if (!w) return first;   // a stretch's witness is kept apart (`helped`): the sentence has its predicate, and is not tried over as one without
  const both = (i, classes) => { const p = lean1?.(i, classes) ?? null; if (i !== w.at) return p; return classes.map((c, k) => (p?.[k] ?? 0) + (c === "VERB" ? w.push : 0)); };
  const second = tagWithMargins(model.tagger, forms, model.lex, model.clusters, null, both); if (w.stretch) second.helped = w; else second.predicate = w; return second;
}
// A BASE FORM IS READ AS ONE (2026-12-24). A verb the trees never met takes its features from its ending, and a base form can end like an inflected one: "sing" was a present participle, so "Some birds sing
// at night." was not a statement. Where the dictionary holds the word as a verb's own entry and not as a form of another verb (`base`: the indexes, from word-sorts.js), it takes the features the trees give
// a verb that is its own lemma in the same place (its relation and what hangs from it; tables/predicate-witness.json, baseAt), five times at least.
// The same holds for a verb the trees DID meet as its own lemma, in a place they never met it in ("Greet the guests.": "greet" met once, as an infinitive, so the command was an infinitive; "Sleep well." was
// a plain present): its own few sightings say nothing of a place they were not in, and every base form may stand wherever a base form does. Where the place table (feature-place.js) holds the form in this
// very place, that stands.
function baseForm(T, rows, base, fp = null) {
  if (!T?.baseAt) return rows;
  const kids = new Map(), all = new Map(); for (const r of rows) { (kids.get(r.head) ?? kids.set(r.head, []).get(r.head)).push(r.deprel.split(":")[0]); (all.get(r.head) ?? all.set(r.head, []).get(r.head)).push(r.deprel); }
  const own = (r) => { const w = String(r.form).toLowerCase(); return !!fp?.form && String(r.lemma ?? "").toLowerCase() === w && fp.form[`${w}|VERB|${placeKey(r.deprel, all.get(r.id) ?? [])}`] == null; };
  return rows.map((r, i) => { if (r.upos !== "VERB" || r.helped || !(base?.has(i) || own(r))) return r;   // one whose helper settled it (helpedReading) is settled
    const at = T.baseAt[baseKey(r.deprel, kids.get(r.id) ?? [])] ?? T.baseAt["*"], n = at ? Object.values(at).reduce((x, y) => x + y, 0) : 0; if (n < 5) return r; const top = Object.entries(at).reduce((a, b) => (b[1] > a[1] ? b : a))[0]; return top === r.feats ? r : { ...r, feats: top, base: true }; });
}
export const baseKey = (rel, kidRels) => `${String(rel).split(":")[0]}~${[...new Set(kidRels.filter((k) => ["aux", "cop", "nsubj", "csubj", "expl", "mark"].includes(k)))].sort().join(",")}`;
// A POINTING WORD IS READ BY ITS PLACE (2026-12-24). The parser's lexicon keeps ONE reading of a form in a sort, the commonest: every pronoun "that" was the relative one, so "How could that be tested?" had no
// word pointing back, and nothing downstream could look for what it pointed at. For a pronoun or determiner the trees read in more than one way, they also show where each reading stands: by the word's own
// relation and its head's ("that" as subject of the root: pointing back; as subject of a clause hung on a noun: relative). The reading met there nine times in ten (of five at least) is taken; where the place does not settle it ("what" as the root's subject asks in a question and does not in "what I need is rest"), and elsewhere, the lexicon's stays.
export const placedKey = (rel, headRel) => `${String(rel).split(":")[0]}~${String(headRel).split(":")[0]}`;
function placedReading(T, rows) {
  if (!T?.placed) return rows;
  return rows.map((r) => {
    const W = T.placed[`${String(r.form).toLowerCase()}|${r.upos}`]; if (!W) return r;
    const at = W[placedKey(r.deprel, r.head ? rows[r.head - 1]?.deprel ?? "ROOT" : "ROOT")], n = at ? Object.values(at).reduce((x, y) => x + y, 0) : 0; if (n < 5) return r;
    const [top, c] = Object.entries(at).reduce((a, b) => (b[1] > a[1] ? b : a)); return top === r.feats || c / n < 0.9 ? r : { ...r, feats: top, placed: true };
  });
}
// THE SUBJECT A PREDICATE SHARES AND DOES NOT SAY, ON ITS OWN ROW (2026-12-24). "He came and spoke to her": "spoke" has no subject of its own in the basic tree, and every reader of the saved rows took it to have
// none (47 in 100 of the doings two readers agreed on). The trees' enhanced layer writes it (the shared subject of a joined verb, the controlled subject of a complement, the noun a relative pronoun stands for);
// the basic tree, which is all `analyse` returned, drops it. Here each predicate with no subject of its own carries `understood.subject`: every candidate that the tree offers, as the id of a word WRITTEN
// elsewhere in the sentence, never a copy and never a new row, with `via` (how it is reached), `of` (whose argument it is) and `share` (how often the trees' enhanced layer gives that candidate in that place;
// tables/understood-subject.json, scripts/build-understood-subject.mjs). Rivals are kept: "They made him leave" carries "him" and "They". A place the enhanced layer is not defined to write (a participle hung
// on a verb or a noun) carries its candidate with no share: unspoken, not denied. Relations and features only; no word is named. A command's subject (the one spoken to) is not in the sentence and is not given.
const baseRel = (d) => String(d ?? "").split(":")[0], isSubj = (r) => { const b = baseRel(r.deprel); return b === "nsubj" || b === "csubj"; }, featIs = (r, f) => String(r.feats ?? "").split("|").includes(f);
/** the candidates for the subject predicate v does not say: [{ id, via, of, through? }], in the order the tree offers them. rows[k].id === k + 1; kids: Map head id -> rows */
export function subjectCandidates(rows, v, kids, seen = new Set()) {
  if (!v || seen.has(v.id)) return []; seen.add(v.id);
  const K = kids.get(v.id) ?? [], own = K.find(isSubj), up = v.head ? rows[v.head - 1] : null, b = baseRel(v.deprel);
  const pred = (r) => !!r && (r.upos === "VERB" || (kids.get(r.id) ?? []).some((k) => baseRel(k.deprel) === "cop") || baseRel(r.deprel) === "xcomp");
  // the subject of the one above, written or itself understood
  const above = (via) => { const s = (kids.get(up.id) ?? []).find(isSubj); if (s && !featIs(s, "PronType=Rel")) return [{ id: s.id, via, of: up.id }]; return subjectCandidates(rows, up, kids, seen).map((c) => ({ id: c.id, via: `${via}>${c.via}`, of: up.id })); };
  if (own) {   // a relative pronoun stands for the noun its clause hangs on
    if (!featIs(own, "PronType=Rel")) return []; let x = v; for (let i = 0; i < 4 && x; i++) { if (x.deprel === "acl:relcl") return x.head ? [{ id: x.head, via: "relcl", of: v.id, through: own.id }] : []; if (baseRel(x.deprel) !== "conj") break; x = rows[x.head - 1]; } return [];
  }
  // an expletive fills the place; a gerund whose doer is said in the genitive ("my not rising") has said it
  if (!up || K.some((k) => baseRel(k.deprel) === "expl") || (featIs(v, "VerbForm=Ger") && K.some((k) => k.deprel === "nmod:poss"))) return [];
  if (b === "conj") return pred(up) && (v.upos === "VERB" || up.upos === v.upos) ? above("conj") : [];   // a noun joined to an adjective or a verb is not a second predicate ("was the mother, and Guru the father")
  if (b === "xcomp") { const O = kids.get(up.id) ?? [], o = O.find((k) => k.deprel === "obj"), io = O.find((k) => k.deprel === "iobj"); return [...(o ? [{ id: o.id, via: "xcomp:obj", of: up.id }] : []), ...(io ? [{ id: io.id, via: "xcomp:iobj", of: up.id }] : []), ...above("xcomp:nsubj")]; }
  // a clause hung on a verb shares that verb's subject only when it is not finite ("hearing this, she rose"); a finite clause with no subject is left alone (as shared-subject.js: its subject is elsewhere or the parse is wrong)
  if (b === "advcl") return (v.upos === "VERB" || pred(v)) && ![v, ...K.filter((k) => ["aux", "cop"].includes(baseRel(k.deprel)))].some((x) => featIs(x, "VerbForm=Fin")) ? above("advcl") : [];
  if ((b === "acl" && v.deprel !== "acl:relcl") || (b === "amod" && v.upos === "VERB")) return ["NOUN", "PROPN", "PRON"].includes(up.upos) && !featIs(v, "VerbForm=Inf") ? [{ id: up.id, via: "acl", of: up.id }] : [];
  return [];
}
/** the keys a candidate's share is counted under, general to specific: how it is first reached; with everything on offer beside it; with the predicate's own form */
export function understoodKeys(c, all, v) { const first = (x) => x.via.split(">")[0], offer = [...new Set(all.map(first))].sort().join("+"), form = String(v.feats ?? "").split("|").find((f) => f.startsWith("VerbForm="))?.slice(9) ?? "-"; return [first(c), `${first(c)}|${offer}`, `${first(c)}|${offer}|${form}`]; }
/** which rows may carry an understood subject: a verb, a word with a copula, a complement, or a word joined to one of those */
export const mayShare = (rows, r, kids) => r.upos === "VERB" || (kids.get(r.id) ?? []).some((k) => baseRel(k.deprel) === "cop") || baseRel(r.deprel) === "xcomp" || (baseRel(r.deprel) === "conj" && r.upos !== "VERB" && rows[r.head - 1]?.upos === r.upos && (kids.get(r.head) ?? []).some((k) => baseRel(k.deprel) === "cop"));   // "kind and affectionate", "a doctor and a father": joined to a word of its own sort that has a copula
export function understoodSubjects(T, rows) {
  if (!T?.share) return rows; const kids = new Map(); for (const r of rows) (kids.get(r.head) ?? kids.set(r.head, []).get(r.head)).push(r);
  return rows.map((r) => {
    if (r.upos === "PUNCT" || !mayShare(rows, r, kids)) return r; const C = subjectCandidates(rows, r, kids); if (!C.length) return r;
    // WITTEN-BELL, general to specific (as karaka-total.mjs): each fuller place's counts are trusted by their number against the two things they show (given, not given)
    const subject = C.map((c) => { let p = null; for (const k of understoodKeys(c, C, r)) { const n = T.share[k]; if (!n) continue; if (p === null) p = n[0] / n[1]; else p = (n[0] + 2 * p) / (n[1] + 2); }
      return { ...c, ...(p === null ? {} : { share: +p.toFixed(3) }) }; }).sort((a, z) => (z.share ?? -1) - (a.share ?? -1) || a.id - z.id);
    return { ...r, understood: { subject } };
  });
}
// THE MOOD A HELPER GIVES IS ON THE ROW IT HELPS (2026-12-24). The English trees write no mood on "can", "must", "will", "shall", "should": such a helper is a finite AUX and nothing more, so the predicate it
// carries read as plainly stated to anything that looked at its row ("Thou shouldst be honest" was heard as calling him honest). tables/helper-mood.json (reading/helper-mood.mjs) already counts which
// helpers never write a mood, and which of those the language's pack takes as a hedge; no file of the reader opened it. Here the predicate such a helper hangs on carries `helperMood`: which helper (its row),
// and the table's hedge flag. A joined word with no helper and no finite form of its own shares it ("may rise and FALL") and says whose it is. The helper is found by its lemma in the counted table; no word
// is named here. TYPED GAP: the table says only that no mood is written and whether the pack hedges; which mood (must against may) is in no table.
export function helperMoods(H, rows) {
  if (!H) return rows; const own = new Map();
  for (const a of rows) { if (a.upos !== "AUX" || baseRel(a.deprel) !== "aux" || !featIs(a, "VerbForm=Fin") || String(a.feats).includes("Mood=")) continue; const h = entryOf(H, String(a.lemma ?? "").toLowerCase()) ?? entryOf(H, String(a.form).toLowerCase()); if (h && !own.has(a.head)) own.set(a.head, { helper: a.id, hedge: h.hedge ?? null }); }
  if (!own.size) return rows;
  const helped = (r, d = 0) => { if (own.has(r.id)) return own.get(r.id); if (d > 4 || baseRel(r.deprel) !== "conj" || featIs(r, "VerbForm=Fin") || rows.some((k) => k.head === r.id && ["aux", "cop"].includes(baseRel(k.deprel)) && featIs(k, "VerbForm=Fin"))) return null; const up = rows[r.head - 1], form = (x) => String(x.feats ?? "").split("|").find((f) => f.startsWith("VerbForm=")) ?? ""; if (!up || up.upos !== r.upos || form(up) !== form(r)) return null;   // only a word of the same sort and form as the one helped ("rise and fall", "comfortable nor happy"): a participle or a noun joined to it is not under the helper
    const m = helped(up, d + 1); return m ? { helper: m.helper, hedge: m.hedge, shared: up.id } : null; };
  return rows.map((r) => { if (r.upos === "PUNCT" || r.upos === "AUX" && baseRel(r.deprel) === "aux") return r; const m = helped(r); return m ? { ...r, helperMood: m } : r; });
}
// A HELPER THAT TAKES MORE THAN ONE FORM, AND ONE THE PARSE CALLED A COPULA (2027-01-01). "When was the fence painted?": the trees hold eight such askings, so "was" was tied as a copula, "painted" stood in a
// place with no helper and was read a plain past, and the fence did the painting. Two counts settle it, and neither looks at the order of the words: the forms the trees give a verb beside this helper
// (tables/predicate-witness.json, helper.takes: "was" a present or a passive participle, never a past tense), and how likely each is for this word (feature-place.js weigh). Where the reading the verb has is
// one this helper never takes, it takes the likeliest of those it does; a word that can be none of them is left alone. A copula on a verb is a helper only where the verb has one subject and no marker: with
// two subjects or a marker the verb is a clause that something is said to be ("the trouble is that it rained"). Whether the trees write the passive on the helper of such a form is counted in the same place
// table. No word is named. TYPED GAP: a language with no place table, or whose trees are not in the count, is read as before.
const LOOSE = new Set(["advmod", "nsubj", "obj", "iobj", "obl", "det"]);
const helperPass = (fp) => (fp.passHelps ??= (() => { const o = {}; for (const [k, c] of Object.entries(fp.place ?? {})) { if (!k.startsWith("VERB|")) continue; const K = k.slice(k.indexOf("~") + 1).split(","), at = K.includes("aux:pass") ? 0 : K.includes("aux") ? 1 : -1; if (at < 0) continue; for (const [v, n] of Object.entries(c)) (o[v] ??= [0, 0])[at] += n; } return o; })());
export function helpedReading(T, fp, rows) {
  if (!T?.helper || !fp?.end) return rows; const kids = new Map(); for (const r of rows) (kids.get(r.head) ?? kids.set(r.head, []).get(r.head)).push(r);
  const out = rows.slice();
  for (const r of rows) { if (r.upos !== "VERB") continue;
    const K = kids.get(r.id) ?? [], H = K.filter((k) => k.upos === "AUX" && ["aux", "cop"].includes(baseRel(k.deprel)));
    // A FINITE HELPER HUNG ON A PART OF THE VERB'S OWN ("When is the rent collected?", "is" hung on "when"): a part with no subject of its own is no predicate and has nothing to be helped or said to be. In the trees a
    // verb with a subject and no helper never has one so (English, Swedish, Danish, Romanian and Czech trees: see experiments/asked-passive/RESULT.md), so the helper is the verb's. A clause hung on the verb is not a part of it
    const loose = !H.length && K.some(isSubj) ? K.filter((d) => LOOSE.has(baseRel(d.deprel)) && !(kids.get(d.id) ?? []).some(isSubj)).flatMap((d) => (kids.get(d.id) ?? []).filter((k) => k.upos === "AUX" && k.id < r.id && ["aux", "cop"].includes(baseRel(k.deprel)) && featIs(k, "VerbForm=Fin"))) : []; if (loose.length === 1) H.push(loose[0]); if (!H.length) continue;
    const near = H.reduce((a, b) => (Math.abs(b.id - r.id) < Math.abs(a.id - r.id) ? b : a)), cop = baseRel(near.deprel) === "cop"; if (cop && (K.filter(isSubj).length > 1 || K.some((k) => baseRel(k.deprel) === "mark"))) continue;
    const takes = entryOf(T.helper, String(near.form).toLowerCase())?.takes, n = takes ? Object.values(takes).reduce((x, y) => x + y, 0) : 0; if (n < 20) continue;
    const have = featMap(r.feats), now = pwPick(r.feats, HELPED), fits = takes[now] > 0; if (fits && !cop) continue;
    // the word's own readings (no place: the place would say which helper this is, and that is what is asked), each by how much oftener this helper takes it than verbs at large do
    const w = weigh(fp, r.form, "VERB", ""), all = fp.end["|VERB"]; if (!w || !all) continue;
    // only what the trees have met the word as, or the longest ending it shares: the weighing leaves every other reading a crumb ("happens" is no participle after "is")
    const chars = [...String(r.form).toLowerCase()]; let met = {}; for (let k = 1; k <= chars.length; k++) { const c = fp.end[`${chars.slice(-k).join("")}|VERB`]; if (!c) break; met = c; } met = { ...met, ...fp.wordN?.[`${chars.join("")}|VERB`] };
    // a form the helper takes more seldom than verbs at large take it is no sign of a helper ("Is it still supple?", "supple" sorted a verb: "is" has a base form 2 times in 417)
    const N = Object.values(all).reduce((x, y) => x + y, 0), drawn = (v) => (takes[pwPick(featStr(Object.fromEntries(v.split("|").map((y, i) => [fp.verbal[i], y]).filter(([, y]) => y))), HELPED)] ?? 0) / n > (all[v] ?? N) / N;
    let best = null; for (const [v, x] of Object.entries(w)) { const F = Object.fromEntries(v.split("|").map((y, i) => [fp.verbal[i], y]).filter(([, y]) => y)), c = takes[pwPick(featStr(F), HELPED)] ?? 0, s = all[v] && met[v] && drawn(v) ? (x * c) / all[v] : 0; if (s > 0 && (!best || s > best.s)) best = { s, v, F }; }
    if (!best || (fits && !drawn(fp.verbal.map((k) => have[k] ?? "").join("|")))) continue;
    if (!fits) { for (const k of fp.verbal) delete have[k]; if (best.F.VerbForm !== "Fin") { delete have.Number; delete have.Person; } Object.assign(have, best.F); }
    const as = fits ? fp.verbal.map((k) => have[k] ?? "").join("|") : best.v, [p, a] = helperPass(fp)[as] ?? [0, 0], rel = p >= 9 * a && p ? "aux:pass" : a && !p && !near.deprel.endsWith(":pass") ? "aux" : near.deprel;   // passive nine times in ten, as at the steps beside this one; plain only where the trees never show that form with a passive helper (a Romanian participle has both, and no voice written on it: the parse's own word stands)
    out[r.id - 1] = { ...out[r.id - 1], feats: featStr(have), helped: near.id }; if (near.deprel !== rel || near.head !== r.id) out[near.id - 1] = { ...out[near.id - 1], head: r.id, deprel: rel };
  }
  return out;
}
// A HELPED VERB TAKES THE FORM ITS HELPER GIVES (2026-12-24). The features a verb gets from its ending and its place do not know WHICH helper it has: "sing" after "do" was a participle by its ending,
// "measure" after "did" a command. Where the trees give the verb nearest a helper one form at least nine times in ten (of twenty or more; tables/predicate-witness.json, helper.takes: "does" an infinitive,
// "have" a past participle; "is" has no such form and changes nothing), a verb with that helper takes it. Counts from the trees; no helper is named here.
const HELPED = ["VerbForm", "Tense", "Mood", "Voice"];
function helperForm(T, rows) {
  if (!T?.helper) return rows;
  return rows.map((r) => {
    if (r.upos !== "VERB") return r; const aux = rows.filter((k) => k.head === r.id && k.upos === "AUX" && k.deprel.split(":")[0] === "aux"); if (!aux.length) return r;
    const near = aux.reduce((a, b) => (Math.abs(b.id - r.id) < Math.abs(a.id - r.id) ? b : a)), H = entryOf(T.helper, String(near.form).toLowerCase()), n = H?.takes ? Object.values(H.takes).reduce((x, y) => x + y, 0) : 0; if (n < 20) return r;
    const [top, c] = Object.entries(H.takes).reduce((a, b) => (b[1] > a[1] ? b : a)); if (c / n < 0.9 || top === "_") return r;
    const want = Object.fromEntries(top.split("|").map((x) => x.split("="))), have = r.feats && r.feats !== "_" ? Object.fromEntries(r.feats.split("|").map((x) => x.split("="))) : {};
    if (HELPED.every((k) => have[k] === want[k])) return r;
    for (const k of HELPED) delete have[k]; if (want.VerbForm !== "Fin") { delete have.Number; delete have.Person; } Object.assign(have, want);
    return { ...r, feats: Object.keys(have).sort().map((k) => `${k}=${have[k]}`).join("|") || "_", helped: near.id };
  });
}
// A JOINED BASE VERB HAS THE FORM OF THE ONE IT IS JOINED TO (2026-12-24). "Sit down and retire." had "retire" an infinitive under a command: a base form joined to another verb, with no subject, helper or
// marker of its own, was read by its own place, which says nothing. In the trees such a verb has the mood, form and tense of the verb it is joined to 615 times in 671 (tables/short-sayings.json, joined);
// where the head's reading gives one answer nine times in ten (of twenty), the joined verb takes it. A base form: the row's lemma is the form itself.
const JOINED = ["Mood", "Tense", "VerbForm"];
export const joinedKey = (feats) => pwPick(feats, JOINED);
export const joinsBare = (r, kidRels) => r.upos === "VERB" && baseRel(r.deprel) === "conj" && String(r.lemma ?? "").toLowerCase() === String(r.form).toLowerCase() && !kidRels.some((k) => ["aux", "cop", "nsubj", "csubj", "expl", "mark"].includes(baseRel(k)));
function joinedForm(T, rows) {
  if (!T?.joined) return rows; const kids = new Map(); for (const r of rows) (kids.get(r.head) ?? kids.set(r.head, []).get(r.head)).push(r.deprel);
  return rows.map((r) => { const up = r.head ? rows[r.head - 1] : null; if (!up || up.upos !== "VERB" || !joinsBare(r, kids.get(r.id) ?? [])) return r;
    const at = T.joined[joinedKey(up.feats)], n = at ? Object.values(at).reduce((x, y) => x + y, 0) : 0; if (n < 20) return r; const [top, c] = Object.entries(at).reduce((a, b) => (b[1] > a[1] ? b : a)); if (c / n < 0.9 || top === joinedKey(r.feats)) return r;
    const have = featMap(r.feats); for (const k of JOINED) delete have[k]; Object.assign(have, featMap(top)); return { ...r, feats: featStr(have), joined: up.id }; });
}
// A FINITE VERB TAKES ITS SUBJECT'S NUMBER AND PERSON (2026-12-24). A verb's number and person came from the lexicon's one reading of its form, or from nothing: "I know" had neither, "they came" was singular,
// and a participle or an infinitive kept whatever its form once had as a finite verb. On the treebank's held-out part that was three in four of all wrong verb features (584 and 603 of 815). The subject is on
// the tree: the verb's own, or its head's for a helper or copula, or the one above for a joined verb, or the noun a relative pronoun stands for. tables/short-sayings.json (scripts/build-short-sayings.mjs)
// counts, from the trees, the number and person a finite verb has by that subject's sort, number and person (a joined subject apart), for the verb's own form where the trees met it five times and by its
// tense otherwise; and how often a verb of each form and mood carries a number or person at all (an infinitive, a participle and a command do not). The commonest stands, and the row says whose it took
// (`agrees`). UD's names only; no word is named. A verb whose subject the tree does not show is left as it was read.
const AGREE = ["Number", "Person"], featMap = (f) => (f && f !== "_" ? Object.fromEntries(String(f).split("|").map((x) => x.split("="))) : {}), featStr = (o) => Object.keys(o).sort().map((k) => `${k}=${o[k]}`).join("|") || "_";
/** the word a predicate's number and person answer to: { id, rel? } or null. rows[k].id === k + 1; kids: Map head id -> rows */
export function agreesWith(rows, v, kids, depth = 0) {
  if (!v || depth > 4) return null; const b = baseRel(v.deprel), K = kids.get(v.id) ?? [], up = v.head ? rows[v.head - 1] : null;
  if ((b === "aux" || b === "cop") && up) return agreesWith(rows, up, kids, depth + 1);   // a helper or copula answers to the subject of what it helps
  const own = K.find(isSubj);
  if (own) { if (!featIs(own, "PronType=Rel")) return { id: own.id }; let x = v; for (let i = 0; i < 4 && x; i++) { if (baseRel(x.deprel) === "acl") return x.head ? { id: x.head, rel: true } : null; if (baseRel(x.deprel) !== "conj") break; x = rows[x.head - 1]; } return { id: own.id }; }
  if (b === "conj" && up) return agreesWith(rows, up, kids, depth + 1);
  return null;
}
/** the key a subject is counted under: its sort, number and person, "&" when another is joined to it */
export const agreeKey = (rows, s, kids) => `${s.upos}:${pwPick(s.feats, AGREE)}${(kids.get(s.id) ?? []).some((k) => baseRel(k.deprel) === "conj") ? "&" : ""}`;
export const staleKey = (feats) => pwPick(feats, ["Mood", "VerbForm"]);
function subjectAgreement(T, rows) {
  if (!T?.agree) return rows; const kids = new Map(); for (const r of rows) (kids.get(r.head) ?? kids.set(r.head, []).get(r.head)).push(r);
  return rows.map((r) => {
    if (r.upos !== "VERB" && r.upos !== "AUX") return r; const have = featMap(r.feats);
    // a form and mood the trees give no number or person (fewer than one in ten) carries none
    const st = T.stale?.[staleKey(r.feats)]; if (st && st[1] >= 20 && st[0] * 10 < st[1]) { if (!AGREE.some((k) => k in have)) return r; for (const k of AGREE) delete have[k]; return { ...r, feats: featStr(have) }; }
    if (have.VerbForm !== "Fin") return r; const w = agreesWith(rows, r, kids); if (!w) return r; const s = rows[w.id - 1], sk = agreeKey(rows, s, kids);
    const sum = (c) => (c ? Object.values(c).reduce((x, y) => x + y, 0) : 0), own = T.agree[`${String(r.form).toLowerCase()}|${r.upos}~${sk}`], wide = T.agree[`${r.upos}:${have.Tense ?? "_"}~${sk}`], at = sum(own) >= 5 ? own : sum(wide) >= 5 ? wide : null; if (!at) return r;
    const top = Object.entries(at).reduce((a, b) => (b[1] > a[1] ? b : a))[0], want = featMap(top); if (AGREE.every((k) => have[k] === want[k])) return r;
    for (const k of AGREE) delete have[k]; Object.assign(have, want); return { ...r, feats: featStr(have), agrees: w.id };
  });
}
export function tagWithPredicate(model, forms) {
  const base = tagWithMargins(model.tagger, forms, model.lex, model.clusters);
  if (!model.tagger.classes.includes("VERB") || base.tags.some((t) => t === "VERB" || t === "AUX")) return { tags: base.tags, repaired: null };
  // regex-ok: the tagger's own digit mask on a token shape (the same as tagWithMargins), not language
  const L = forms.map((w) => (/^\d/.test(w) ? w.replace(/\d/g, "#") : w.toLowerCase())), V = model.tagger.classes.indexOf("VERB"); let best = null;
  for (let i = 1; i < forms.length; i++) {
    if (base.tags[i] !== "NOUN" || !["PROPN", "NOUN", "PRON"].includes(base.tags[i - 1])) continue;
    if (!base.tags.slice(i + 1).some((t) => t !== "PUNCT")) continue;                 // a predicate governs something: a headline or fragment ("Apple stock") ends on its last noun and is left as it is
    const sc = tagScorer(model.tagger, forms, L, model.lex, model.clusters)(i, base.tags[i - 1], i > 1 ? base.tags[i - 2] : "<s2>"), b = model.tagger.classes.indexOf("NOUN"), gap = sc[b] - sc[V];
    if (!best || gap < best.gap) best = { at: i, gap };
  }
  if (!best) return { tags: base.tags, repaired: null };
  return { tags: tagWithMargins(model.tagger, forms, model.lex, model.clusters, new Map([[best.at, new Set(["VERB"])]])).tags, repaired: best };
}

// ONE SENTENCE, SEVERAL GRAMMARS (owner, 2026-12-23: codecs "should be more fluid"; experiments/codec-trail/PREREG-2.md B). Every UD grammar here scores the same moves under the same universal labels, so
// a sentence whose words are heard in more than one language is parsed once, by all of them: at each step the grammars' scores are added, each divided by its own size (root mean square), weighted by the
// share its language has at the two words the step joins. A tag likewise. A label a grammar never met is scored as its plain relation (nmod:poss as nmod), else as that grammar's least liked move.
const unit = (s) => { let q = 0; for (const x of s) q += x * x; q = Math.sqrt(q / s.length) || 1; return q; };
const sumsOf = (ix, hits) => { const s = new Float64Array(ix.n); for (const e of hits) for (let k = ix.nzStart[e], z = ix.nzStart[e + 1]; k < z; k++) s[ix.nzIdx[k]] += ix.nzVal[k]; return s; };
const crossed = new Map();   // for a set of grammars: the union of their moves, and where each finds its own
function crossOf(models) {
  const key = models.map((m) => (m.xid ??= ++crossOf.n)).join(); let r = crossed.get(key); if (r) return r;
  const M = moveSet([...new Set(models.flatMap((m) => m.M.names.slice(m.M.L0, m.M.R0).map((x) => x.slice(2))))]), T = [...new Set(models.flatMap((m) => m.tagger.classes))];
  const from = models.map((m) => { const at = new Map(m.M.names.map((x, i) => [x, i])); return M.names.map((x) => at.get(x) ?? at.get(x.replace(/^(.:[^:]+):.*$/, "$1")) ?? -1); });   // regex-ok: a UD label's subtype
  r = { M, T, from, tags: models.map((m) => T.map((t) => m.tagger.classes.indexOf(t))) }; crossed.set(key, r); return r;
}
crossOf.n = 0;
/** analyseMixed(models, forms, shares) → the rows of analyse(), or null when a model has no feature index. shares[k][l] = how much word k is heard in the language of models[l] */
export function analyseMixed(models, forms, shares) {
  if (models.some((m) => !m.parser.fx || !m.tagger.fx)) return null;
  const { M, T: TAGS, from, tags: tagAt } = crossOf(models), n = forms.length, L = forms.map((w) => (/^\d/.test(w) ? w.replace(/\d/g, "#") : w.toLowerCase())), hits = [];   // regex-ok: the tagger's own digit mask
  const lead = shares.map((w) => w.indexOf(Math.max(...w))), tags = [], blend = (out, w, s, at) => { const q = w / unit(s); let low = 0; for (const x of s) if (x < low) low = x; for (let c = 0; c < out.length; c++) out[c] += q * (at[c] < 0 ? low : s[at[c]]); };
  for (let i = 0; i < n; i++) {
    const out = new Float64Array(TAGS.length);
    models.forEach((m, l) => { if (!(shares[i][l] > 0)) return; hits.length = 0; tagFeats(i, forms, L, tags[i - 1] ?? "<s>", tags[i - 2] ?? (i === 1 ? "<s>" : "<s2>"), m.lex, m.clusters, indexSink(m.tagger.fx, hits), followsOf(m.tagger)); blend(out, shares[i][l], sumsOf(m.tagger.fx, hits), tagAt[l]); });
    let b = 0; for (let c = 1; c < out.length; c++) if (out[c] > out[b]) b = c; tags.push(TAGS[b]);
  }
  const own = forms.map((f, k) => lemmaAndFeats(models[lead[k]].lexicon, f, tags[k])), W = ["ROOT", ...forms.map(norm)], T = ["ROOT", ...tags], F = ["_", ...own.map((x) => x.feats)], Lm = ["ROOT", ...own.map((x) => norm(x.lemma))];
  const X = models.map((m) => { const ix = m.parser.fx; return { ix, X: sentenceIds(ix, W, T, F, m.clusters ? ["ROOT", ...forms.map((w) => m.clusters.get(norm(w)) ?? null)] : null, Lm), TP: (ix.TP ??= templateIds(ix)), emit: idEmitter(ix, hits) }; });
  let st = newState(W.length, T), guard = 0;
  while (st.i < st.n && guard++ < 4 * st.n + 10) {
    const v = valid(st, M); if (!v.some(Boolean)) break; const s0 = top(st), out = new Float64Array(M.names.length);
    models.forEach((m, l) => { const w = s0 > 0 ? (shares[s0 - 1][l] + shares[st.i - 1][l]) / 2 : shares[st.i - 1][l]; if (!(w > 0)) return; hits.length = 0; featuresFast(X[l].ix, X[l].TP, st, X[l].X, X[l].emit); blend(out, w, sumsOf(X[l].ix, hits), from[l]); });
    let a = -1; for (let c = 0; c < out.length; c++) if (v[c] && (a < 0 || out[c] > out[a] || (out[c] === out[a] && M.names[c] < M.names[a]))) a = c;
    noteAlt(st, a, M, out, v); apply(st, a, M);
  }
  st = finish(st); oneSubject(st);
  return understoodSubjects(models[Math.max(0, models.findIndex((m) => m.understood))].understood, forms.map((form, k) => { const { lemma, feats } = rowLemma(models[lead[k]], form, tags[k]); return { id: k + 1, form, lemma, upos: tags[k], feats, head: st.head[k + 1], deprel: st.label[k + 1] ?? "dep" }; }));
}
// THE ROLE DECIDES THE CLASS. A word's class is only a guess; where the guess leaves the sentence in a shape the trees do not have, that reading is refused and the
// word is read again. Two shapes, each counted from trees. A question that opens with its helper ("Is Milo a cat ?") has a subject (the count copulaAlone reads,
// at the same nine in ten). A verb with a helper, or the main verb of such a question, is never the third-person "-s" form ("Are they goats ?"; EWT train: 3 of
// 6,585 helped verbs, 0 of 234 such questions): such a word is read again, and only as what is then said of a subject through that helper. Of the readings that stand, the one that gives up least of the tagger's own score. Nothing about how a word is
// written is asked, and no word is named. TYPED GAPS: one word is reopened at a time; a sentence parsed by several grammars at once (analyseMixed) is not looked at.
const asRole = (label) => String(label ?? "").split(":")[0];
const hasSubject = (st, r) => { for (let k = 1; k < st.n; k++) if (st.head[k] === r && ["nsubj", "csubj", "expl"].includes(asRole(st.label[k]))) return true; return false; };
const rootOf = (st) => { for (let k = 1; k < st.n; k++) if (st.head[k] === 0) return k; return 0; };
const helps = (st, a, r) => st.head[a] === r && ["cop", "aux"].includes(asRole(st.label[a]));
const thirdS = (model, form, tag) => { if (tag !== "VERB") return false; const f = `|${lemmaAndFeats(model.lexicon, form, "VERB").feats}|`; return ["Number=Sing", "Person=3", "Tense=Pres", "VerbForm=Fin"].every((x) => f.includes(`|${x}|`)); };
// A QUESTION THAT OPENS WITH AN ASKING WORD NAMES ITS SUBJECT AFTER THE HELPER (2027-01-02). "What does harbor mean ?" was read with "harbor" for its verb, "Why does candle matter ?" with "matter" for a noun and
// "candle" a part of it. The trees count it by the helper (tables/short-sayings.json, `asked`; EWT train, "do": 43 of 43 have the subject between helper and verb; a word met under twenty
// times there, or under nine in ten so, is not asked: "be" mostly joins, "What is a genie ?"). Where the count is nine in ten (of twenty) and the reading has no such subject, each word after the helper is tried as the verb, in a form a helper takes, with the words between as they are or
// one of them read as another class (never a verb); of the readings with the helper on that verb and a subject between, the one that gives up least of the tagger's own score stands. Where none does and one
// word alone hangs there on the verb, that word is the subject the count says is there ("What does blue mean ?": a word spoken of may be of any class). No word is named here.
function askedSubject(model, forms, T, st, parse, may = null) {
  const A = model.short?.asked; if (!A) return null; let a = 1; while (a < st.n && T[a] === "PUNCT") a++; if (a + 2 >= st.n) return null;
  const own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : null); if (!own(A.by, norm(forms[a - 1]))) return null; const lets = (i, cls) => { const m = may?.(i - 1) ?? null; return !m || m.has(cls); };
  // "What does a garden do ?": "does" read as the doing itself. Straight after the asking word, with a bare verb after it that nothing marks or joins, such a word is a helper (`bare`; EWT train, "do": 37 of 37). The
  // tagger is asked again with that word settled as a helper, and only if it then finds such a verb is the sentence read so.
  // A word the trees hardly ever meet as anything but a verb ("do": `verbs`) is that verb there, whatever the tagger made of it after a noun ("a garden do").
  const CLS = model.tagger.classes, bareVerb = (t, from) => { const k = t.findIndex((c, i) => i > from && c === "VERB"); if (k > 0) return k; for (let i = t.length - 1; i > from + 1; i--) if (A.verbs?.includes(norm(forms[i - 1])) && lets(i, "VERB")) { t[i] = "VERB"; return i; } return -1; };
  let turned = false; if (T[a + 1] === "VERB" && lets(a + 1, "AUX")) { const b = own(A.bare, norm(lemmaAndFeats(model.lexicon, forms[a], "VERB").lemma));
    if (b && b[0] + b[1] >= 20 && b[0] * 10 <= b[0] + b[1]) { const far = 1e6, t2 = ["ROOT", ...tagWithMargins(model.tagger, forms, model.lex, model.clusters, null, (i) => (i === a ? CLS.map((c) => (c === "AUX" ? far : 0)) : null)).tags], T2 = T.map((t, i) => (i === a + 1 ? "AUX" : i > a + 1 && lets(i, t2[i]) ? t2[i] : t));
      const k = bareVerb(T2, a + 1); if (k > a + 2 && norm(forms[k - 1]) === norm(lemmaAndFeats(model.lexicon, forms[k - 1], "VERB").lemma) && !["PART", "SCONJ", "CCONJ"].includes(T2[k - 1])) { T = T2; st = parse(T); turned = true; } } }
  const h = T.findIndex((t, i) => i > a && t === "AUX"); if (h < 0) return null;
  const c = own(A.helper, norm(lemmaAndFeats(model.lexicon, forms[h - 1], "AUX").lemma)); if (!c || c[0] + c[1] < 20 || c[1] * 10 < (c[0] + c[1]) * 9) return null;
  const SUBJ = ["nsubj", "csubj", "expl"], between = (s, k) => { for (let i = h + 1; i < k; i++) if (s.head[i] === k && SUBJ.includes(asRole(s.label[i]))) return i; return 0; };
  if (!turned && !T.slice(h + 1).includes("VERB")) { const T2 = [...T], k = bareVerb(T2, h); if (k > 0) { T = T2; st = parse(T); turned = true; } }
  for (let i = a + 1; i < h; i++) if (SUBJ.includes(asRole(st.label[i]))) return null;   // "When he did not come, ...": the subject stands before the helper, and the count is not of these
  const v0 = st.head[h]; if (v0 > h && T[v0] === "VERB" && asRole(st.label[h]) === "aux" && between(st, v0)) return turned ? { tags: T.slice(1), st } : null;
  // the asking word may be the subject itself ("Who did use them ?"): a verb straight after the helper that has it so, with no other verb after, is left as it is
  if (v0 > h && T[v0] === "VERB" && hasSubject(st, v0) && T.slice(h + 1, v0).every((t) => t === "PART") && !T.slice(v0 + 1).includes("VERB")) return null;
  const OPEN = ["VERB", "NOUN", "PROPN", "ADJ", "ADV", "X", "INTJ", "NUM"];   // only a word of an open class is read as another: "in", "n't" and "them" are what they are
  const open = (i) => T[i] !== "PUNCT" && (OPEN.includes(T[i]) || lemmaAndFeats(model.lexicon, forms[i - 1], T[i]).basis !== "form");   // a closed class the trees never met this form in is only a guess ("anchor" as a joining word)
  const { scores } = tagWithMargins(model.tagger, forms, model.lex, model.clusters), CL = model.tagger.classes, loss = (i, cls) => Math.max(0, scores[i - 1][CL.indexOf(T[i])] - scores[i - 1][CL.indexOf(cls)]);
  let best = null, lone = null;
  for (let k = h + 2; k < st.n; k++) {
    if (!open(k) || (T[k] !== "VERB" && !lets(k, "VERB")) || thirdS(model, forms[k - 1], "VERB")) continue; const base = T.map((t, i) => (i === k ? "VERB" : t)), paid = T[k] === "VERB" ? 0 : loss(k, "VERB"), ways = [[base, paid]];
    for (let i = h + 1; i < k; i++) if (open(i)) for (const cls of CL) if (cls !== T[i] && OPEN.includes(cls) && cls !== "VERB" && lets(i, cls)) ways.push([base.map((t, j) => (j === i ? cls : t)), paid + loss(i, cls)]);
    for (const [tried, cost] of ways.sort((x, y) => x[1] - y[1])) { if (best && cost >= best.cost) break;
      for (const force of [0, k]) { const again = parse(tried, force); if (rootOf(again) !== k || again.head[h] !== k || asRole(again.label[h]) !== "aux") continue; const s = between(again, k);
        if (s && tried[s] !== "VERB") { best = { cost, tags: tried, st: again }; break; }
        if (!s && (!lone || cost < lone.cost)) { const on = Array.from({ length: k - h - 1 }, (_, i) => h + 1 + i).filter((i) => again.head[i] === k && tried[i] !== "PUNCT"); if (on.length === 1 && !["PART", "ADP", "CCONJ", "SCONJ", "VERB"].includes(tried[on[0]])) lone = { cost, tags: tried, st: again, at: on[0] }; } } }
  }
  if (!best && lone) { lone.st.label[lone.at] = "nsubj"; best = lone; }
  return best && { tags: best.tags.slice(1), st: best.st };
}
function subjectByRole(model, forms, T, st, parse, may = null) {
  let a = 1; while (a < st.n && T[a] === "PUNCT") a++;
  const root = rootOf(st); if (!root || a >= st.n) return null;
  // a sentence that opens with its helper: whether it then names its subject is counted under the mark it closes with, whichever mark that is
  const close = T[st.n - 1] === "PUNCT" ? norm(forms[st.n - 2]) : "", c = T[a] === "AUX" ? model.short?.copSubject?.[copKey(true, close)] : null, counted = !!c && c[0] + c[1] >= 20 && c[1] * 10 >= (c[0] + c[1]) * 9, asks = counted;
  // the verb no reading may keep as it is
  const badIn = (s, Ts) => { for (let k = 1; k < s.n; k++) if (thirdS(model, forms[k - 1], Ts[k]) && ((asks && s.head[k] === 0) || Array.from({ length: s.n - 1 }, (_, i) => i + 1).some((i) => asRole(s.label[i]) === "aux" && s.head[i] === k))) return k; return 0; };
  const bad = badIn(st, T), unsaid = counted && a < root && helps(st, a, root) && !hasSubject(st, root);
  // the same count for a copula that is not the first word ("Will is a baker ."): the subject stands before it. Only a word read as a helper is reopened there: a
  // helper with nobody to help is the fault; a command ("Please be brief !") has no subject and is left alone
  const cop = Array.from({ length: st.n - 1 }, (_, i) => i + 1).find((i) => st.head[i] === root && asRole(st.label[i]) === "cop") ?? 0;
  const C = cop > a && !asks ? model.short?.copSubject?.[copKey(false, close)] : null;
  const unnamed = !!C && C[0] + C[1] >= 20 && C[1] * 10 >= (C[0] + C[1]) * 9 && !hasSubject(st, root);
  // A VERB THAT SAYS SOMETHING OF SOMEONE IS NO DESCRIBING WORD (2026-12-29). A third-person present verb hung on a noun as its describing word, with no subject of its own ("; this right includes
  // freedom to hold opinions": "right" a describing word, "includes" hung on "freedom", and the Declaration's statement lost), is that fault: the words before it are opened, and the reading that
  // gives it a subject and takes it off the noun stands. Only a form the trees met as that verb: one whose reading is guessed from its ending may be a describing word after all (under the
  // Russian codec the rule fired on participles, "окружающий мир", until this was asked). CODECS BEHAVE DIFFERENTLY (owner, 2026-12-29): the rule runs only for a codec whose own trees were
  // counted for how a verb answers to its subject (tables/short-sayings.json, `agree`; English alone so far), as the copula rules above do. Under the Russian codec, where a subject may follow
  // its verb ("Как показывает практика"), it made one open sentence of 300 worse; there it stays off until that codec's trees are counted.
  const DESCRIBES = ["amod", "compound"], hung = !model.short?.agree ? 0 : Array.from({ length: st.n - 1 }, (_, i) => i + 1).find((k) => thirdS(model, forms[k - 1], T[k]) && lemmaAndFeats(model.lexicon, forms[k - 1], "VERB").basis === "form" && DESCRIBES.includes(asRole(st.label[k])) && st.head[k] > k && !hasSubject(st, k)) ?? 0;   // hung on a noun that FOLLOWS it: the noun is what it acts on, read as what it describes
  // THE VERB THAT ANSWERS TO THE SUBJECT IS THE ONE SAID (2026-12-29). "Everyone charged with a penal offence has the right …" (Declaration, Article 11) had "charged" for its root and "has" hung on
  // it as a side clause with no joining word. A third-person present verb the trees met, hung so on a root that stands before it and has a past form, with no subject and no joining
  // word of its own, is read again as the root; that reading stands when the verb then has a subject. The same codec switch as `hung`.
  const SIDE = ["advcl", "acl", "conj", "xcomp", "ccomp", "parataxis", "dep"], joined = (s, k) => Array.from({ length: s.n - 1 }, (_, i) => i + 1).some((i) => s.head[i] === k && ["mark", "cc"].includes(asRole(s.label[i])));
  // the root's own form does not settle it: a past form may be the plain past or the participle ("charged"), while the "-s" form can only be finite. Of two verbs with no joining word, that one is the said one.
  const pastForm = (k) => `|${lemmaAndFeats(model.lexicon, forms[k - 1], T[k]).feats}|`.includes("|Tense=Past|");
  const under = !model.short?.agree || hung ? 0 : Array.from({ length: st.n - 1 }, (_, i) => i + 1).find((k) => k > root && st.head[k] === root && SIDE.includes(asRole(st.label[k])) && thirdS(model, forms[k - 1], T[k]) && lemmaAndFeats(model.lexicon, forms[k - 1], "VERB").basis === "form" && T[root] === "VERB" && pastForm(root) && !hasSubject(st, k) && !joined(st, k)) ?? 0;
  if (under && !bad && !unsaid && !unnamed) { const again = parse(T, under); if (rootOf(again) !== under) return null; if (hasSubject(again, under)) return { at: under - 1, tag: T[under], st: again };
    // the parser may make it the root and still leave the one spoken of on the past form. Then the past form describes that one ("Everyone CHARGED with … has"): the subject goes to the said verb and
    // the past form hangs on the subject. Only when nothing is done-to by the past form and no mark stands between the two verbs ("He walked in, sees the mess" is two doings).
    const subj = Array.from({ length: root - 1 }, (_, i) => i + 1).find((i) => again.head[i] === root && asRole(again.label[i]) === "nsubj") ?? 0, objected = Array.from({ length: again.n - 1 }, (_, i) => i + 1).some((i) => again.head[i] === root && ["obj", "iobj"].includes(asRole(again.label[i])));
    if (!subj || objected || again.head[root] !== under || T.slice(root + 1, under).includes("PUNCT")) return null;
    again.head[subj] = under; again.label[subj] = "nsubj"; again.head[root] = subj; again.label[root] = "acl"; return { at: under - 1, tag: T[under], st: again }; }
  // A SAID THING HAS A PREDICATE, AND IT IS NOT A DESCRIBING CLAUSE OF ITS OWN SUBJECT (2026-12-29, from the open English trees: 5 of 300 sentences). "An international contest of cartoons opened
  // in Tehran ." was read with "contest" for its root and "opened" describing it; "a request for service was placed by …" likewise, helper and all. Where the root is a naming word with no copula,
  // and a verb after it hangs on it as a plain describing clause (no joining word, no word that points back, no subject of its own) and either has a past form or a helper of its own, the verb is
  // read again as the root; the reading stands when it then has a subject. Whatever closes the sentence: asked only under a closing mark, the same words read otherwise with the mark gone (scoreboard "same"
  // fell by 0.1), so it is not asked. Only for a codec whose trees were counted (the same switch as `hung` and `under`).
  const NAMING = ["NOUN", "PROPN", "PRON"], kidsOf = (s, k) => Array.from({ length: s.n - 1 }, (_, i) => i + 1).filter((i) => s.head[i] === k);
  const describes = !model.short?.agree || hung || under || !NAMING.includes(T[root]) || kidsOf(st, root).some((i) => ["cop", "aux"].includes(asRole(st.label[i]))) ? 0
    : kidsOf(st, root).find((k) => k > root && T[k] === "VERB" && st.label[k] === "acl" && !hasSubject(st, k) && !kidsOf(st, k).some((i) => asRole(st.label[i]) === "mark" || T[i] === "PART" && i < k) && (pastForm(k) || kidsOf(st, k).some((i) => asRole(st.label[i]) === "aux"))) ?? 0;
  if (describes && !bad && !unsaid && !unnamed) { const again = parse(T, describes); return rootOf(again) === describes && hasSubject(again, describes) ? { at: describes - 1, tag: T[describes], st: again } : null; }
  // THE HELPER LEFT TO STAND ALONE (2026-12-29). "Is Anna taller than Carla ?" was read with "Is" for its root, nobody it is said of, and "Anna" hung on it by no named relation, while "Is Anna tall ?" came out
  // right. The count is the one `unsaid` reads: a question that opens with its helper has a subject. Here it is the root that is the fault, so no word's class is reopened: each word after the helper is
  // tried as the one said, by the forced second reading, and the first reading in which the helper helps it and it has a subject stands. "Is there a problem ?" has its subject (expl) and is not asked.
  const alone = counted && root === a && !hasSubject(st, root) ? Array.from({ length: st.n - 1 - a }, (_, i) => a + 1 + i).filter((k) => T[k] !== "PUNCT") : [];
  for (const k of alone) { const again = parse(T, k); if (rootOf(again) === k && helps(again, a, k) && hasSubject(again, k) && !badIn(again, T)) return { at: k - 1, tag: T[k], st: again }; }
  if (!bad && !unsaid && !unnamed && !hung) return null;
  const { scores } = tagWithMargins(model.tagger, forms, model.lex, model.clusters), classes = model.tagger.classes;
  const reread = (open, keepVerb, ways, stands) => { let best = null;
    for (const k of open) {
      if (T[k] === "PUNCT") continue; const s = scores[k - 1], now = s[classes.indexOf(T[k])], known = may?.(k - 1) ?? null; // what the dictionary lets this word be, when it was asked: no other class is tried
      for (const [j, cls] of classes.entries()) {
        const loss = now - s[j]; if ((known && !known.has(cls)) || cls === T[k] || cls === "PUNCT" || (!keepVerb && cls === "VERB") || (best && loss >= best.loss)) continue;
        const tried = T.map((t, i) => (i === k ? cls : t));
        for (const forced of ways) { const again = parse(tried, forced ? k : 0), r = rootOf(again); if (r && !badIn(again, tried) && stands(again, k, r)) { best = { at: k - 1, tag: cls, st: again, loss }; break; } }
      }
    }
    return best; };
  const copOn = (s, k) => Array.from({ length: s.n - 1 }, (_, i) => i + 1).some((i) => s.head[i] === k && asRole(s.label[i]) === "cop");
  const hungBefore = () => { const k = kidsOf(st, root).filter((i) => i > a && i < root && NAMING.includes(T[i]) && !kidsOf(st, i).some((x) => asRole(st.label[x]) === "case")); if (k.length !== 1) return null; st.label[k[0]] = "nsubj"; return { at: root - 1, tag: T[root], st }; };
  // the "-s" word as what is said of a subject: read as it comes, and, failing that, by the forced second reading copulaAlone uses (the word the predicate, the copula on it)
  // the subject first: a sentence with no subject is that fault before it is any other
  return (unsaid ? reread(Array.from({ length: root - a }, (_, i) => a + 1 + i), true, [false], (s, k, r) => r !== k && s.head[k] === r && asRole(s.label[k]) === "nsubj" && helps(s, a, r)) : null)
    // still nobody it is said of, and what is said is a describing word with a bare naming word hung before it as part of it ("Is Ben older than Tom ?": "Ben" a compound part of "older"): that word is the
    // subject the count says is there. (2026-12-29; in the English trees, 36 such words in questions with a describing word said: 27 the subject, 9 the placeholder ("it"), none a compound part.)
    ?? (unsaid && T[root] === "ADJ" ? hungBefore() : null)
    ?? (unnamed ? reread(Array.from({ length: cop - a }, (_, i) => a + i).filter((k) => T[k] === "AUX"), true, [false], (s, k, r) => r !== k && s.head[k] === r && asRole(s.label[k]) === "nsubj" && copOn(s, r)) : null)
    ?? (bad ? reread([bad], false, [false, true], (s, k, r) => r === k && hasSubject(s, k) && copOn(s, k)) : null)
    ?? (hung ? reread(Array.from({ length: hung - 1 }, (_, i) => i + 1).filter((k) => hung - k <= 3 /* chosen by hand: the subject stands close before its verb */), true, [false], (s, k) => s.head[k] === hung && asRole(s.label[k]) === "nsubj" && !DESCRIBES.includes(asRole(s.label[hung]))) : null);
}
/** analyse(model, forms, tags?) → UD rows (tags given: the parse runs on them, as when a repair has re-tagged a word) {id, form, lemma, upos, feats, head, deprel} */
// THE ONLY ONE THERE IS, IS THE DOER (2026-12-29). "Klaus schläft." was read as Klaus being slept: the parser puts a word in its place by the words around it, and a sentence of one name and one verb has
// none. Whether a finite verb's only noun is its subject or its object is counted from the trees, by the noun's sort and side (tables/lone-argument.json, scripts/build-lone-argument.mjs): before the verb a
// German name is the subject 275 times in 275; after it a Spanish noun is the object as often as not, and there nothing is changed. Where the subject is at least ninety-nine in a hundred (one
// object more than was met counted in), it stands. At nineteen in twenty it was wrong as often as right on development trees (4 right, 5 wrong, every wrong one after its verb): that the parser said object is itself worth something.
// A PRONOUN WRITTEN ONTO A FINITE VERB'S END (2026-12-30). "Aiutami" is cut into "aiuta" and "mi", and "aiuta" alone is what he does as much as what you are told to do. That the pronoun stands after the verb and
// joined to it is what tells them apart, and the trees say how surely (tables/fused-mood.json, scripts/build-fused-mood.mjs): 45 of 49 such verbs in Italian are commands, 178 of 9,625 others. Where nine in ten are
// (TYPED: nine in ten, one that is not more than was met counted in) the verb is one; a person no such command was met with is dropped, and nobody is put in its place.
/** fusedAt(rows, k) -> the pronoun written straight onto the end of the word at k, or null. rows carry where they stand ({ start, end }); the parts of one written word may share one place */
export function fusedAt(rows, k) { const r = rows[k], n = rows[k + 1]; return n?.upos === "PRON" && r.start != null && (n.start === r.end || (n.start === r.start && n.end === r.end)) ? n : null; }
export function fusedMood(T, rows) {
  if (!T || T.commands / (T.of + 1) < 0.9) return rows;
  return rows.map((r, k) => { if (r.upos !== "VERB" || !featIs(r, "VerbForm=Fin") || featIs(r, "Mood=Imp") || !fusedAt(rows, k)) return r;
    const kept = String(r.feats).split("|").filter((f) => !f.startsWith("Mood=") && !(f.startsWith("Person=") && !T.persons?.[f.slice(7)])); return { ...r, feats: [...kept, "Mood=Imp"].sort().join("|"), fusedMood: true }; });
}
/** loneArgument(rows) -> null | { at, key, rel }: the one noun or name that is the finite root verb's only argument. rows[k].id === k + 1 */
export function loneArgument(rows) {
  const v = rows.find((r) => r.head === 0 && r.upos === "VERB"); if (!v || !featIs(v, "VerbForm=Fin") || featIs(v, "Mood=Imp")) return null;
  const K = rows.filter((r) => r.head === v.id), of = (r) => baseRel(r.deprel); if (K.some((r) => of(r) === "aux")) return null;
  const core = K.filter((r) => ["nsubj", "csubj", "obj", "iobj", "ccomp", "xcomp", "expl"].includes(of(r))); if (core.length !== 1 || !["nsubj", "obj"].includes(of(core[0])) || !["NOUN", "PROPN"].includes(core[0].upos)) return null;
  return { at: core[0].id, key: `${core[0].upos}|${core[0].id < v.id ? "before" : "after"}`, rel: of(core[0]) };
}
export function loneDoer(T, rows) {
  if (!T?.places) return rows; const x = loneArgument(rows); if (!x || x.rel !== "obj" || featIs(rows[x.at - 1], "Case=Acc")) return rows;
  const [s, o] = T.places[x.key] ?? [0, 0]; if (s / (s + o + 1) < 0.99) return rows; return rows.map((r) => (r.id === x.at ? { ...r, deprel: "nsubj", loneDoer: true } : r));
}
// WHAT STANDS AFTER "LABEL:" (2027-01-01). "Item: ladder; Price: 40." had the 40 a part of a name "Price 40". The trees count by which relation a naming word hangs on the naming word before it across a colon
// (short.colon; English: what it is said to be, or a thing set beside it, and never a part of its name). A relation met there under one in ten (of twenty) is taken as the one met most. Which word it hangs on is left
// alone: the trees are not of one mind about that. typed gap: "City: Lima; Population: 9000." still hangs the 9000 on Lima
const NAMES_A_THING = new Set(["NOUN", "PROPN", "NUM"]);
export function afterColon(rows, r) {
  const h = rows[r.head - 1]; if (!h || h.id >= r.id || !NAMES_A_THING.has(h.upos) || !NAMES_A_THING.has(r.upos) || rows[h.id]?.form !== ":" || r.id < h.id + 2) return false;
  for (let k = h.id + 2; k < r.id; k++) { let x = rows[k - 1]; for (let n = 0; x && x.id !== r.id && n < rows.length; n++) x = rows[x.head - 1]; if (x?.id !== r.id) return false; } return true;   // all between the colon and the word is the word's own
}
export function colonRead(short, rows) {
  const c = short?.colon, all = Object.values(c ?? {}).reduce((a, b) => a + b, 0); if (all < 20) return rows; const most = Object.keys(c).reduce((a, b) => (c[b] > c[a] ? b : a));
  return rows.map((r) => (afterColon(rows, r) && (c[String(r.deprel).split(":")[0]] ?? 0) * 10 < all ? { ...r, deprel: most, acrossColon: r.deprel } : r));
}
// A POSSESSOR BEARS ITS MARK (2027-01-02). "Är Bruno trogen ?" (is Bruno faithful) was read as "is it Bruno's faithful one": "Bruno" hung on "trogen" as its possessor, with no possessive ending, and nobody was said to be
// anything. The trees count how often a possessing noun or name bears the genitive (tables/short-sayings.json, possMark: [without it, with it]; Swedish 717 of 731, Finnish 7,931 of 8,201). Where that is nine in ten (of
// twenty), a root with a copula and no subject, with just one such unmarked possessor before it, has that word for its subject. A language that marks possessors some other way has no such count, and nothing is changed.
export const bearsGenitive = (r) => String(r.feats ?? "").split("|").includes("Case=Gen"), possessing = (r) => r.deprel === "nmod:poss" && ["NOUN", "PROPN"].includes(r.upos);
export function unmarkedPossessor(short, rows) {
  const c = short?.possMark; if (!c || c[0] + c[1] < 20 || c[1] * 10 < (c[0] + c[1]) * 9) return rows; const root = rows.find((r) => r.head === 0); if (!root) return rows;
  const under = rows.filter((r) => r.head === root.id), is = (r, names) => names.includes(baseRel(r.deprel)); if (!under.some((r) => is(r, ["cop"])) || under.some((r) => is(r, ["nsubj", "csubj", "expl"]))) return rows;
  const bare = under.filter((r) => r.id < root.id && possessing(r) && !bearsGenitive(r)); return bare.length === 1 ? rows.map((r) => (r === bare[0] ? { ...r, deprel: "nsubj", readAs: r.deprel } : r)) : rows;
}
export function analyse(model, forms, givenTags = null, corrected = false, base = null, ownLemma = givenTags?.ownLemma ?? null) {   // base: the verbs the dictionary holds as their own entry; ownLemma: which words it holds as their own lemma and no inflected form (word-sorts.js hands it on the tags)
  let tags = givenTags ?? tagWith(model.tagger, forms, model.lex, model.clusters);
  // a sentence the tagger left with no predicate is read once more with what the trees count about predicates leaning on it (tagSaid above); tags handed in were weighed by their giver already
  if (!givenTags && mayBeSaidOtherwise(model, forms, tags)) tags = tagSaid(model, forms).tags;
  const C = model.clusters ? ["ROOT", ...forms.map((w) => model.clusters.get(norm(w)) ?? null)] : null;
  const W = ["ROOT", ...forms.map(norm)], T = ["ROOT", ...tags];
  const parse = (Ts, rootAt = 0) => parseWith(model.parser, model.M, W, Ts, ["_", ...Ts.slice(1).map((t, k) => lemmaAndFeats(model.lexicon, forms[k], t).feats)], model.beam, C,
    ["ROOT", ...Ts.slice(1).map((t, k) => norm(lemmaAndFeats(model.lexicon, forms[k], t).lemma))], rootAt, rootAt ? null : model.predicate?.hangs ?? null, rootAt ? null : model.short?.copSubject || model.short?.nameDet ? { ...model.short.copSubject, side: model.short.copSide ?? null, open: model.short.openSide ?? null, nameDet: model.short.nameDet ?? null } : null, rootAt ? model.predicate?.hangs ?? true : false);
  let st = parse(T);
  const role = askedSubject(model, forms, T, st, parse, givenTags?.may) ?? subjectByRole(model, forms, T, st, parse, givenTags?.may);
  if (role) { tags = role.tags ?? tags.map((t, k) => (k === role.at ? role.tag : t)); st = role.st; corrected = true; } // the reading the role chose stands: its tag is not corrected back
  const first = unmarkedPossessor(model.short, colonRead(model.short, forms.map((form, k) => { const { lemma, feats } = rowLemma(model, form, tags[k]); return { id: k + 1, form, lemma, upos: tags[k], feats, head: st.head[k + 1], deprel: st.label[k + 1] ?? "dep" }; })));
  const wrong = misread(model.featPlace, first);
  // the place the parse put a word in says its tag was wrong (feature-place.js): read the sentence once more with that tag corrected, the second reading standing
  if (!wrong.length || corrected) return inwordDenial(model.inwordDenial, model.lexicon, understoodSubjects(model.understood, helperMoods(model.helperMood, subjectAgreement(model.short, loneDoer(model.lone, placedReading(model.predicate, joinedForm(model.short, helperForm(model.predicate, baseForm(model.predicate, helpedReading(model.noHelped ? null : model.predicate, model.featPlace, applyPlace(model.featPlace, first, ownLemma)), base, model.featPlace)))))))));
  return analyse(model, forms, tags.map((t, k) => (wrong.includes(k) ? "VERB" : t)), true, base, ownLemma);
}

// ── files (node only): models and lexicons ship gzipped under priors/ (janus repo), named in priors/manifest.json ─────────────────────
export async function readJsonMaybeGz(file) {
  const { readFileSync } = await import("node:fs"), { gunzipSync } = await import("node:zlib");
  const buf = readFileSync(file);
  return JSON.parse((file.endsWith(".gz") ? gunzipSync(buf) : buf).toString("utf8"));
}
/** a UniMorphPOS@1 file → the word table the tagger reads: one copy in a process, whichever door asks (kernel/word-table.mjs) */
export function lexiconFileSync(file) {
  const st = nodeFs.statSync(file);
  return wordTableOf(`${nodePath.resolve(file)}\u0000${st.size}\u0000${st.mtimeMs}`, () => { const buf = nodeFs.readFileSync(file); return Object.entries(JSON.parse((file.endsWith(".gz") ? nodeZlib.gunzipSync(buf) : buf).toString("utf8")).forms); });
}
export async function loadLexiconFile(file) { return lexiconFileSync(file); }
/** a UDParser@1 file (optionally with its lexicon) → a model analyse() takes */
/** a WordClusters@1 file → Map word → [coarse, fine] */
export async function loadClustersFile(file) { const j = await readJsonMaybeGz(file); return new Map(Object.entries(j.words)); }
export async function loadModelFile(file, { lexFile = null, clustersFile = null, beam } = {}) {
  const json = await readJsonMaybeGz(file);
  return loadModel(json, { lex: lexFile ? await loadLexiconFile(lexFile) : null, clusters: clustersFile ? await loadClustersFile(clustersFile) : null, ...(beam ? { beam } : {}) });
}
