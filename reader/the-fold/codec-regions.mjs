// the-fold/codec-regions.mjs — A TEXT IS NOT ONE LANGUAGE: the codec, per REGION, as a mixture over the ROOT codecs (owner, 2026-11-28).
// The owner's ruling: the per-language UD codecs on disk are ROOT codecs (hardcoded seeds); the codec a text is read under is GENERATED ON DEMAND for the text's own region, era and register,
// and must work organically and at once on mixed text (Spanglish, a business-formal creole). janus DESIGN-COMPUTED-CODEC.md is the design (codecFor(material, context), a derivation record on
// every reading); codec-fold.mjs finds ONE codec for a whole text and lists "mixed-language text" as not done. This is the first built piece of the composed codec: WHERE each root codec applies.
//
// HOW (no model, no hand-set threshold, nothing trained):
//   1. WHICH roots, by description length. Candidates are ALL held roots with a word cut. Start from the root that explains the most tokens; add the one that explains the most tokens still
//      unexplained, and keep it only if the fitted chain then describes the text in fewer bits by more than log2(H), the cost of naming one more root out of the H held. One root = a monolingual text.
//   2. WHERE. A hidden Markov chain over the chosen roots: a token a root's table holds costs log2(N/(1-e)) bits under it (ONE price for every root, so a small table is not a cheaper language:
//      the pcm-over-eng defect of codec-fold came from pricing by table size), an unseen one log2(U/e) (codec-fold's own escape model and constants). The chance of STAYING in a root from one
//      token to the next is not typed: it is fitted to this text by expectation-maximisation (Baum-Welch on one parameter). Viterbi gives each token its root; forward-backward its probability.
//   3. THE DERIVATION travels with the answer (CodecDerivation@1, as the design asks): the roots used, their share of the text as weights, standing "root", and the gaps.
// A token no root holds (a name, a typo) takes its neighbours' root through the chain, with a low probability of its own: it is marked `known: false`, not guessed into a language.
//   4. A SCRIPT WITHOUT SPACES (2026-12-22). Its codecs used to be left out of the candidates, so a Japanese novel went to Indonesian and a Chinese one to Korean on a stray word. Each such codec now
//      cuts the stretch into its own longest words and is priced as above: a word it holds costs a held word, a letter it does not costs an unseen one, so the codec whose words fit pays least. Whole
//      lines are the unit. Whichever kind of script holds most of the text's letters is the host; the other kind joins only when it saves more than naming it AND saying where each stretch of it stands.
// NOT DONE (stated): a word that is itself mixed (an English stem with Spanish inflection); era and register as context (the roots carry one treebank each);
// composing a PARSER for the mixture (this says where each root applies; reading each region under its root is the caller's next step); calibration of p against gold.
import fs from "node:fs";
import { loadVocab, PRIORS, ESCAPE, UNIVERSE, NOMINAL_VOCAB } from "./codec-fold.mjs";
import { soundModel } from "./sound-model.mjs";
import { unspacedRuns } from "../adapters/text/script-segment.js";
export const REGIONS_SCHEMA = "CodecRegions@1", DERIVATION_SCHEMA = "CodecDerivation@1";
const LETTER = /[\p{L}\p{M}]/u;   // regex-ok: a Unicode property, not a reading of any language
/** word tokens with their offsets: letter runs, an inner apostrophe or hyphen kept (the same cut codec-fold scores) */
export function tokensWithOffsets(text) {
  const T = String(text ?? ""), out = []; let cur = "", at = 0, i = 0;
  const flush = (end) => { if (!cur) return; let w = cur, e = end; while (w.length && !LETTER.test(w[w.length - 1])) { w = w.slice(0, -1); e--; } if (w) out.push({ form: w, at, end: e }); cur = ""; };
  for (const ch of T) { if (LETTER.test(ch) || ((ch === "'" || ch === "’" || ch === "-") && cur)) { if (!cur) at = i; cur += ch; } else flush(i); i += ch.length; } flush(i); return out;
}
const knows = (v, w) => v.forms.has(w) || (w.includes("'") && v.forms.has(w.split("'").pop())) || (w.includes("’") && v.forms.has(w.split("’").pop()));

/** all held root codecs (the grammars on disk): the candidates are NOT taken from codec-fold's whole-text alphabet pass, which assumes one language and drops English the moment a text also holds Swedish or Turkish letters (measured 2026-11-28) */
export function heldRoots() { return fs.readdirSync(PRIORS).filter((f) => f.startsWith("ud-grammar-") && f.endsWith(".json.gz")).map((f) => f.slice(11, -8)).sort(); }

const SOUNDS = new Map(); const soundOf = (c) => { if (!SOUNDS.has(c)) SOUNDS.set(c, soundModel(loadVocab(c).forms)); return SOUNDS.get(c); };
/** A WORD NO TABLE HOLDS IS STILL SPELLED SOMEHOW (2026-12-22): it costs each codec the escape price plus how much worse that codec's letters spell it than
 *  the best candidate's do. Priced alike everywhere, a Russian word the treebank never met stayed with the French around it (10 of 464 words on the opening
 *  of War and Peace). -> a matrix [root][word] of extra bits, 0 where the word is known or only one root stands. */
function spellingExtra(roots, K, low) {
  const raw = roots.map((c) => low.map((w, i) => (roots.length > 1 && roots.some((o) => !K[o][i]) ? -Math.log2(soundOf(c)(w) || Number.MIN_VALUE) : 0)));
  const best = low.map((_, i) => Math.min(...roots.map((_, s) => raw[s][i])));
  return raw.map((row) => row.map((b, i) => b - best[i]));
}
/** the chain over a set of roots, fitted to the text: { stay, bits (the text's description length under it, in bits), post, lab } */
function chain(roots, K, n, low) {
  const S = roots.length, bK = Math.log2(NOMINAL_VOCAB / (1 - ESCAPE)), bU = Math.log2(UNIVERSE / ESCAPE), extra = spellingExtra(roots, K, low), em = roots.map((c, s) => { const k = K[c], row = new Array(n); for (let i = 0; i < n; i++) row[i] = k[i] ? 1 : 2 ** -(bU - bK + extra[s][i]); return row; });   // emission likelihoods scaled by the known price (added back in `bits`)
  if (S === 1) { let unk = 0; for (let i = 0; i < n; i++) if (!K[roots[0]][i]) unk++; return { stay: 1, bits: n * bK + unk * (bU - bK), post: Array.from({ length: n }, () => [1]), lab: new Array(n).fill(0) }; }
  let stay = 0.9, post = null, bits = Infinity;
  for (let it = 0; it < 12; it++) {   // Baum-Welch on the one parameter: P(stay)
    const sw = (1 - stay) / (S - 1), a = [], b = [], sc = []; a[0] = roots.map((_, s) => em[s][0] / S); sc[0] = a[0].reduce((x, y) => x + y, 0); a[0] = a[0].map((x) => x / sc[0]);
    for (let i = 1; i < n; i++) { const tot = a[i - 1].reduce((x, y) => x + y, 0); a[i] = roots.map((_, s) => (a[i - 1][s] * stay + (tot - a[i - 1][s]) * sw) * em[s][i]); sc[i] = a[i].reduce((x, y) => x + y, 0); a[i] = a[i].map((x) => x / sc[i]); }
    bits = n * bK - sc.reduce((x, y) => x + Math.log2(y), 0);
    b[n - 1] = roots.map(() => 1); for (let i = n - 2; i >= 0; i--) { const w = roots.map((_, s) => b[i + 1][s] * em[s][i + 1]), tot = w.reduce((x, y) => x + y, 0); b[i] = roots.map((_, s) => (w[s] * stay + (tot - w[s]) * sw) / sc[i + 1]); }
    let same = 0, all = 0; for (let i = 0; i < n - 1; i++) { let st = 0, tt = 0; for (let s = 0; s < S; s++) for (let q = 0; q < S; q++) { const x = a[i][s] * (s === q ? stay : sw) * em[q][i + 1] * b[i + 1][q]; tt += x; if (s === q) st += x; } same += st / tt; all += 1; }
    post = a.map((row, i) => { const p = row.map((x, s) => x * b[i][s]), z = p.reduce((x, y) => x + y, 0); return p.map((x) => x / z); });
    const next = all ? Math.min(1 - 1e-6, Math.max(1 / S, same / all)) : stay; if (Math.abs(next - stay) < 1e-5) { stay = next; break; } stay = next; }
  const lab = new Array(n).fill(0), sw = (1 - stay) / (S - 1), ls = Math.log(stay), lw = Math.log(sw), d = [roots.map((_, s) => Math.log(em[s][0] / S))], bp = [];
  for (let i = 1; i < n; i++) { d[i] = []; bp[i] = []; for (let s = 0; s < S; s++) { let bv = -Infinity, bq = 0; for (let q = 0; q < S; q++) { const x = d[i - 1][q] + (q === s ? ls : lw); if (x > bv) { bv = x; bq = q; } } d[i][s] = bv + Math.log(em[s][i]); bp[i][s] = bq; } }
  let s2 = d[n - 1].indexOf(Math.max(...d[n - 1])); for (let i = n - 1; i >= 0; i--) { lab[i] = s2; if (i) s2 = bp[i][s2]; }
  return { stay, bits, post, lab };
}

const HELD = Math.log2(NOMINAL_VOCAB / (1 - ESCAPE)), UNSEEN = Math.log2(UNIVERSE / ESCAPE);
/** a stretch of an unspaced script cut into one codec's longest words -> { words: [{ form, at, end, known }], bits }; a letter the codec does not hold stands alone, unknown */
function cutUnder(v, form, at0) {
  const cs = [...form], low = cs.map((c) => c.toLowerCase()), words = []; let bits = 0, at = at0;
  for (let i = 0; i < cs.length;) { let n = Math.min(v.maxLen, cs.length - i); while (n > 0 && !v.forms.has(low.slice(i, i + n).join(""))) n--; const f = cs.slice(i, i + (n || 1)).join(""); words.push({ form: f, at, end: at + f.length, known: n > 0 }); bits += n ? HELD : UNSEEN; at += f.length; i += n || 1; }
  return { words, bits };
}
/** the unspaced codecs over the runs, line by line: a second one joins only when it saves more than naming it and marking every line. -> { roots, tokens, bits } | null when no codec holds a letter */
function unspacedChain(T, runs, codes) {
  const lines = []; let from = 0, line = -1; for (const r of runs) { if (line < 0 || T.slice(from, r.at).includes("\n")) { lines.push([]); line++; } lines[line].push(r); from = r.end; }
  const cuts = {}, cost = {}; let any = false;
  for (const c of codes) { const v = loadVocab(c); cuts[c] = lines.map((l) => l.map((r) => cutUnder(v, r.form, r.at))); cost[c] = cuts[c].map((l) => l.reduce((x, y) => x + y.bits, 0)); any ||= cuts[c].some((l) => l.some((r) => r.words.some((w) => w.known))); }
  if (!any) return null;
  const name = Math.log2(Math.max(2, codes.length)), under = (set) => lines.reduce((x, _, i) => x + Math.min(...set.map((c) => cost[c][i])), 0) + set.length * name + (set.length > 1 ? lines.length * Math.log2(set.length) : 0);
  let roots = [], bits = Infinity; for (;;) { let best = null; for (const c of codes) if (!roots.includes(c)) { const b = under([...roots, c]); if (b < bits) { bits = b; best = c; } } if (!best) break; roots = [...roots, best]; }
  const tokens = []; lines.forEach((_, i) => { const z = Math.min(...roots.map((c) => cost[c][i])), w = roots.map((c) => 2 ** (z - cost[c][i])), c = roots[w.indexOf(1)], p = 1 / w.reduce((x, y) => x + y, 0); for (const r of cuts[c][i]) for (const t of r.words) tokens.push({ form: t.form, at: t.at, end: t.end, codec: c, p: +p.toFixed(3), known: t.known }); });
  return { roots: roots.filter((c) => tokens.some((t) => t.codec === c)), tokens, bits };
}
/** the word tokens with the unspaced stretches taken out of them ("ＡＢＣという" leaves "ＡＢＣ") */
const spacedPart = (toks, runs) => toks.flatMap((t) => { const mine = runs.filter((r) => r.at < t.end && r.end > t.at); if (!mine.length) return [t]; const out = []; let at = t.at; for (const r of [...mine, { at: t.end, end: t.end }]) { if (r.at > at) out.push({ form: t.form.slice(at - t.at, r.at - t.at), at, end: r.at }); at = Math.max(at, r.end); } return out; });
const stretches = (guest, host) => { let n = 0, last = null; for (const t of [...guest.map((t) => [t.at, 1]), ...host.map((t) => [t.at, 0])].sort((a, b) => a[0] - b[0])) { if (t[1] && last !== 1) n++; last = t[1]; } return n; };

/** which of these roots hold this word */
export const holdersOf = (word, roots) => roots.filter((c) => knows(loadVocab(c), String(word).toLowerCase()));
/** regionCodecs(text, { codes }) -> CodecRegions@1 { roots, tokens: [{ form, at, end, codec, p, known }], regions: [{ at, end, codec, tokens, p }], mixture, stay, bits, derivation, ms } | { gap } */
export async function regionCodecs(text, { codes = null } = {}) {
  const t0 = Date.now(), held = codes ?? heldRoots(), cand = held.filter((c) => loadVocab(c).spaced), unspaced = held.filter((c) => !cand.includes(c));
  const T = String(text ?? ""), all = tokensWithOffsets(T), runs = unspaced.length ? unspacedRuns(T) : [], letters = (l) => l.reduce((x, t) => x + t.form.length, 0);
  if (!all.length) return { schema: REGIONS_SCHEMA, gap: { gap: "no_letters" }, roots: [], tokens: [], regions: [] };
  const rest = runs.length ? spacedPart(all, runs) : all, un = runs.length ? unspacedChain(T, runs, unspaced) : null, unHosts = !!un && letters(runs) > letters(rest);
  // 1. WHICH roots, by description length: start from the root that explains the most tokens; add the root that explains the most tokens no chosen root explains, and KEEP it only if the fitted chain with it
  //    describes the text in fewer bits than without it by more than log2(H) bits, the cost of NAMING one more root out of the H held. Nothing typed: the bar is the size of the choice.
  // a look ahead (scout.mjs) may leave most of them asleep: a root is still named out of all that are held, or having two awake would make the second one nearly free
  const nameCost = Math.log2(Math.max(2, codes ? heldRoots().length : cand.length));
  const fit = (toks) => { const low = toks.map((t) => t.form.toLowerCase()), n = low.length, roots = [], covered = low.map(() => false); let cur = null; if (!n) return { roots, toks, n };
    const K = Object.fromEntries(cand.map((c) => { const v = loadVocab(c); return [c, low.map((w) => knows(v, w))]; }));
    for (;;) { let best = null, gain = 0; for (const c of cand) { if (roots.includes(c)) continue; let g = 0; const k = K[c]; for (let i = 0; i < n; i++) if (!covered[i] && k[i]) g++; if (g > gain) { gain = g; best = c; } }
      if (!best) break; const trial = chain([...roots, best], K, n, low);
      if (roots.length && !(cur.bits - trial.bits > nameCost)) break; roots.push(best); cur = trial; for (let i = 0; i < n; i++) if (K[best][i]) covered[i] = true; }
    return { roots, toks, n, K, cur }; };
  // the guest script pays for its name and for the place of each of its stretches; one that does not is left to the host, unknown or known as the host's own words hold it
  const where = Math.log2(Math.max(2, all.length + (un?.tokens.length ?? 0))), pays = (saved, guest, host) => saved > nameCost + stretches(guest, host) * where;
  let sp = fit(un ? rest : all), guests = [];
  if (un && unHosts) { const own = un.roots.map(loadVocab), plain = rest.reduce((x, t) => x + (own.some((v) => v.forms.has(t.form.toLowerCase())) ? HELD : UNSEEN), 0);
    if (!sp.roots.length || !pays(plain - sp.cur.bits, rest, un.tokens)) sp = { roots: [], toks: [], n: 0 }; guests = un.tokens;
    if (!sp.n) { for (const t of rest) { const by = un.tokens.findLast((u) => u.at < t.at) ?? un.tokens[0]; guests = [...guests, { form: t.form, at: t.at, end: t.end, codec: by.codec, p: by.p, known: loadVocab(by.codec).forms.has(t.form.toLowerCase()) }]; } } }
  else if (un) { const own = sp.roots.map(loadVocab), plain = runs.reduce((x, r) => x + (own.some((v) => v.forms.has(r.form.toLowerCase())) ? HELD : [...r.form].length * UNSEEN), 0);
    if (pays(plain - un.bits, un.tokens, rest)) guests = un.tokens; else sp = fit(all); }
  if (!sp.roots.length && !guests.length) return { schema: REGIONS_SCHEMA, gap: { gap: "no_root_holds_any_token", why: "no held root codec holds a single token of this text" }, roots: [], tokens: [], regions: [], ms: Date.now() - t0 };
  const spacedTokens = sp.roots.length ? sp.toks.map((t, i) => ({ form: t.form, at: t.at, end: t.end, codec: sp.roots[sp.cur.lab[i]], p: +sp.cur.post[i][sp.cur.lab[i]].toFixed(3), known: sp.K[sp.roots[sp.cur.lab[i]]][i] })) : [];
  const tokens = guests.length ? [...spacedTokens, ...guests].sort((a, b) => a.at - b.at) : spacedTokens, n = tokens.length, roots = [...new Set([...sp.roots, ...guests.map((t) => t.codec)])], regions = [];
  const S = roots.length, stay = sp.cur?.stay ?? 1, bits = (sp.cur?.bits ?? 0) + (guests.length ? un.bits : 0);
  for (const t of tokens) { const last = regions.at(-1); if (last && last.codec === t.codec) { last.end = t.end; last.tokens++; last.psum += t.p; } else regions.push({ at: t.at, end: t.end, codec: t.codec, tokens: 1, psum: t.p }); }
  for (const g of regions) { g.p = +(g.psum / g.tokens).toFixed(3); delete g.psum; }
  const mixture = Object.fromEntries(roots.map((c) => [c, +(tokens.filter((t) => t.codec === c).length / n).toFixed(3)])), unknown = tokens.filter((t) => !t.known).length;
  const gaps = [...(unknown ? [`${unknown}_tokens_no_chosen_root_holds`] : [])];
  return { schema: REGIONS_SCHEMA, roots, tokens, regions, mixture, stay: +stay.toFixed(4), bits: +bits.toFixed(1), mixed: S > 1, ms: Date.now() - t0,
    derivation: { schema: DERIVATION_SCHEMA, material: "text", context: { mixture, regions: regions.length, stay: +stay.toFixed(4) }, sources: roots.map((c) => ({ id: `ud-grammar-${c}`, standing: "root", weight: mixture[c] })), composed: "regions over root codecs (the-fold/codec-regions.mjs)", gaps } };
}

// WHERE EACH STANDS IN THE CUBE (operator·grain, kernel/cube.js). Declared, never derived; reader/tests/cube-cells.test.mjs holds it.
export const CELLS = Object.freeze({ heldRoots: "SIG·Ground", tokensWithOffsets: "SEG·Figure", holdersOf: "SIG·Figure", regionCodecs: "SEG·Figure" });
