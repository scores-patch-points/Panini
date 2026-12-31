// reader/organs/reply-words.mjs — THE WORDS A LANGUAGE HAS FOR A MOVE OF TALK, off tables/reply-words.json (scripts/build-reply-words.mjs: every one by the dictionary's own definition).
//   wordFor(language, said) → { hears: { is, words, gloss, whole?, near? } | null, says: { thanked?, taken? } } | { gap: "no_reply_words", language }
// hears: the longest run of words the saying OPENS with that the dictionary defines as thanks, a greeting or a leaving; `words` is that run as it was said. One that stands later in the saying is not looked for.
// whole: that run is all that was said, so the saying IS the move ("How are you?"), and not one that opens with it.
// near: the whole is no such run as it stands, but is ONE such run of two words or more but for a single letter left out, doubled or put in, or two neighbours changed about ("how are yo"); near is the run as the
//       dictionary has it. A letter put for another is not taken so ("how are we" is not "how are ye"), nor is anything where two runs are as near and are different moves. DECLARED: one slip, two words.
import fs from "node:fs";
let T; const table = () => (T ??= JSON.parse(fs.readFileSync(new URL("../../tables/reply-words.json", import.meta.url), "utf8")).languages);
const plain = (t) => String(t).toLowerCase().replace(/’/g, "'").replace(/[^\p{L}\p{M}\p{N}' ]+/gu, " ").replace(/ +/g, " ").trim(); // regex-ok: letters, marks and numbers of any script
/** slip(a, b) → whether a is b but for one letter left out or put in, or two neighbours changed about */
export function slip(a, b) {
  const x = [...a], y = [...b]; if (Math.abs(x.length - y.length) > 1 || a === b) return false; let i = 0; while (i < x.length && x[i] === y[i]) i++; let j = 0; while (j < Math.min(x.length, y.length) - i && x.at(-1 - j) === y.at(-1 - j)) j++;
  if (x.length !== y.length) return i + j >= Math.min(x.length, y.length); return x.length - i - j === 2 && x[i] === y[i + 1] && x[i + 1] === y[i];
}
export function wordFor(language, said = "") {
  const L = Object.hasOwn(table(), language) ? table()[language] : null; if (!L) return { gap: "no_reply_words", language };
  const w = [...String(said).matchAll(/[\p{L}\p{M}\p{N}'’]+/gu)]; let hears = null; // regex-ok: the same
  for (let n = w.length; n > 0 && !hears; n--) { const words = String(said).slice(w[0].index, w[n - 1].index + w[n - 1][0].length), h = plain(words); if (Object.hasOwn(L.hears, h)) hears = { ...L.hears[h], words, ...(n === w.length ? { whole: true } : {}) }; }
  if (!hears?.whole && w.length > 1) { const h = plain(said), S = Object.keys(L.hears).filter((k) => k.includes(" ") && slip(h, k)), is = new Set(S.map((k) => L.hears[k].is)); if (is.size === 1) { const near = S.sort((a, b) => a.length - b.length || (a < b ? -1 : 1))[0]; hears = { ...L.hears[near], words: near, whole: true, near }; } }
  return { hears, says: L.says };
}
