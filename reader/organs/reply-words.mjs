// reader/organs/reply-words.mjs — THE WORDS A LANGUAGE HAS FOR A MOVE OF TALK, off tables/reply-words.json (scripts/build-reply-words.mjs: every one by the dictionary's own definition).
//   wordFor(language, said) → { hears: { is, words, gloss } | null, says: { thanked?, taken? } } | { gap: "no_reply_words", language }
// hears: the longest run of words the saying OPENS with that the dictionary defines as thanks, a greeting or a leaving; `words` is that run as it was said. One that stands later in the saying is not looked for.
import fs from "node:fs";
let T; const table = () => (T ??= JSON.parse(fs.readFileSync(new URL("../../tables/reply-words.json", import.meta.url), "utf8")).languages);
const plain = (t) => String(t).toLowerCase().replace(/’/g, "'").replace(/[^\p{L}\p{M}\p{N}' ]+/gu, " ").replace(/ +/g, " ").trim(); // regex-ok: letters, marks and numbers of any script
export function wordFor(language, said = "") {
  const L = Object.hasOwn(table(), language) ? table()[language] : null; if (!L) return { gap: "no_reply_words", language };
  const w = [...String(said).matchAll(/[\p{L}\p{M}\p{N}'’]+/gu)]; let hears = null; // regex-ok: the same
  for (let n = w.length; n > 0 && !hears; n--) { const words = String(said).slice(w[0].index, w[n - 1].index + w[n - 1][0].length), h = plain(words); if (Object.hasOwn(L.hears, h)) hears = { ...L.hears[h], words }; }
  return { hears, says: L.says };
}
