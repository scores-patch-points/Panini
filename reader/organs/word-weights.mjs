// word-weights.mjs: HOW LIKELY EACH WORD IS IN EACH LANGUAGE (owner, 2026-12-27: a startle on perceived language change). Evidence only, nothing is decided here.
// One rule for every language, and every number counted from that language's word prior (pos-<stem>.json): a word the prior holds has its count, one it does not is weighed
// by how its letters run in that language (trigrams of characters over the prior's own word forms), each backed off by Witten and Bell's estimate (the mass left for the
// unseen is the number of kinds seen). No word list, no rule about any language's spelling; capitals are folded away and decide nothing.
// A WORD CAN BE BORROWED: a name or a word from elsewhere stands in any language's talk without the talk changing. How often is counted too: the share of that language's
// words its prior marks as names or foreign (PROPN, X). That share of each word's weight is what the word is worth in any language at all (the mean over them).
//   weighWords(text, { stems }) -> { languages: [stem], words: [{ at: [from, to], form, lp: [ln P(word | language)] }] }
import { priorJson } from "../the-fold/prior-source.mjs";
import { availableStems } from "../the-fold/langid.mjs";

const fold = (w) => w.normalize("NFC").toLowerCase();
const models = new Map();
function model(stem) {
  if (models.has(stem)) return models.get(stem);
  const prior = priorJson(`pos-${stem}.json`); let m = null;
  if (prior?.forms) {
    const count = new Map(); let N = 0, away = 0;
    for (const [form, tags] of Object.entries(prior.forms)) { let c = 0; for (const n of Object.values(tags)) c += n; away += (tags.PROPN ?? 0) + (tags.X ?? 0); const k = fold(form); count.set(k, (count.get(k) ?? 0) + c); N += c; }
    const ctx = [new Map(), new Map(), new Map()]; // by the number of characters before: context → { n, next: Map }
    for (const w of count.keys()) { const cs = ["^", "^", ...w, "$"]; for (let i = 2; i < cs.length; i++) for (let k = 0; k < 3; k++) { const key = cs.slice(i - k, i).join(""); let x = ctx[k].get(key); if (!x) ctx[k].set(key, (x = { n: 0, next: new Map() })); x.n++; x.next.set(cs[i], (x.next.get(cs[i]) ?? 0) + 1); } }
    m = { count, N, T: count.size, ctx, borrowed: (away + 1) / (N + 2) };
  }
  models.set(stem, m); return m;
}
function spelled(m, w, alphabet) {
  const cs = ["^", "^", ...w, "$"]; let lp = 0;
  for (let i = 2; i < cs.length; i++) { let p = 1 / alphabet; for (let k = 0; k < 3; k++) { const x = m.ctx[k].get(cs.slice(i - k, i).join("")); if (!x) break; const T = x.next.size; p = ((x.next.get(cs[i]) ?? 0) + T * p) / (x.n + T); } lp += Math.log(p); }
  return lp;
}

/** the words of a text by the Unicode segmentation every script shares (no language is told to it) */
export const wordsAt = (text) => [...new Intl.Segmenter("und", { granularity: "word" }).segment(String(text ?? ""))].filter((s) => s.isWordLike && /\p{L}/u.test(s.segment)).map((s) => ({ at: [s.index, s.index + s.segment.length], form: s.segment })); // regex-ok: a letter of any script

export function weighWords(text, { stems = availableStems() } = {}) {
  const languages = stems.filter((s) => model(s)), words = wordsAt(text);
  const letters = new Set(); for (const s of languages) for (const k of model(s).ctx[0].get("").next.keys()) letters.add(k);
  const own = (s, f) => { const m = model(s), c = m.count.get(f) ?? 0; return c ? c / (m.N + m.T) : (m.T / (m.N + m.T)) * Math.exp(spelled(m, f, letters.size)); };
  // a borrowed word is worth the mean over every language that can be asked, not only those asked here
  const all = availableStems().filter((s) => model(s));
  return { languages, words: words.map((w) => { const f = fold(w.form), p = new Map([...new Set([...all, ...languages])].map((s) => [s, own(s, f)])), anywhere = all.reduce((a, s) => a + p.get(s), 0) / all.length;
    return { ...w, lp: languages.map((s) => { const b = model(s).borrowed; return +Math.log((1 - b) * p.get(s) + b * anywhere).toFixed(3); }) }; }) };
}
