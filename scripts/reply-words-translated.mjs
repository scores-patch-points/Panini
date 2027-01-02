// reply-words-translated.mjs <the page's own text> <its revision>: THE WORDS FOR "I DON'T KNOW" IN THE LANGUAGES WHERE NO ENTRY IS EXPLAINED BY THEM (2027-01-01), into tables/reply-words.json after build-reply-words.mjs.
// WHY: a question her notes do not settle was met by "No lo sé" in Spanish and by the bare sign ∅ in German: the dictionary has no German entry explained as "I don't know" and no more, in 127 of the table's 177 languages.
// The dictionary says it in another place, on its page for the English phrase, as the translations of that phrase. A word so given stands only where none was found by its own definition.
// WHICH ONE: the first the page lists for the language that carries no label (a label says who, where or in what manner: "informal", "someone"); where each has one, none, and the sign stands.
// As it is said: where the page names an entry and shows another form of it (`alt`), the form shown ("知る" is "to know"; what is said is "知りません"). In the script most of the language's own phrases in the table are
// written in (the page gives Kazakh in two); where it is given in none of that script, none.
// Nothing is typed here. The page is read at a named revision, which the table keeps.   https://en.wiktionary.org/w/index.php?title=I_don%27t_know&oldid=<revision>&action=raw
import fs from "node:fs";
/** translated(page) → Map(the dictionary's code → [{ word, labelled }]), in the page's order; the part under its first heading of translations */
export function translated(page) {
  const out = new Map(), from = page.indexOf("{{trans-top"), to = page.indexOf("{{trans-bottom", from); if (from < 0 || to < 0) return out;
  for (const line of page.slice(from, to).split("\n")) { const P = line.split(/,(?![^{[]*[}\]])/); // regex-ok (this and below): the page's own markup; a comma outside its brackets parts two translations
    for (const p of P) { const t = p.match(/\{\{(?:t|t\+|tt|tt\+)\|([\w-]+)\|((?:\[\[[^\]]*\]\]|[^|}])+)/); if (!t) continue; const shown = p.slice(t.index, p.indexOf("}}", t.index)).match(/\|alt=([^|}]+)/)?.[1], word = (shown ?? t[2]).replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").trim(), labelled = /\{\{(?:q|qualifier|qual|i|lb|a)\|/.test(p); if (word) out.set(t[1], [...(out.get(t[1]) ?? []), { word, labelled }]); } }
  return out;
}
const SCRIPTS = ["Latin", "Cyrillic", "Arabic", "Greek", "Hebrew", "Devanagari", "Han", "Hiragana", "Hangul", "Thai", "Armenian", "Georgian", "Mongolian"].map((n) => [n === "Hiragana" ? "Han" : n, new RegExp(`\\p{Script=${n}}`, "u")]); // Japanese writes in two at once
export const scriptOf = (w) => SCRIPTS.find(([, re]) => re.test(w))?.[0] ?? "other";
/** the script most of these phrases are in, or null where there are none */
export const usual = (phrases) => { const n = new Map(); for (const w of phrases) n.set(scriptOf(w), (n.get(scriptOf(w)) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null; };
export const plainest = (list, script = null) => list?.find((x) => !x.labelled && (!script || scriptOf(x.word) === script))?.word ?? null;
if (process.argv[1]?.endsWith("reply-words-translated.mjs")) {
  const [file, revision] = process.argv.slice(2); if (!file || !/^\d+$/.test(revision ?? "")) { console.error("refused: node scripts/reply-words-translated.mjs <page text> <revision>"); process.exit(2); }
  const at = new URL("../tables/reply-words.json", import.meta.url), T = JSON.parse(fs.readFileSync(at, "utf8")), codes = new Map(); for (const r of JSON.parse(fs.readFileSync(new URL("../tables/language-codes.json", import.meta.url), "utf8")).rows) if (r.scheme === "wiktionary-en" && r.code) codes.set(r.code, [...(codes.get(r.code) ?? []), r.language]);
  let n = 0, same = 0; const other = [], none = []; for (const [c, list] of translated(fs.readFileSync(file, "utf8"))) for (const l of codes.get(c) ?? []) { const L = T.languages[l] ?? { hears: {}, says: {} }, word = plainest(list, usual(Object.keys(L.hears))), was = L.says.unknown;
    if (was && !was.translates) { if (l !== "eng") list.some((x) => x.word.toLowerCase() === was.word.toLowerCase()) ? same++ : other.push(`${l} ${was.word} | ${list.map((x) => x.word).join(", ")}`); continue; } delete L.says.unknown; if (!word) { none.push(l); continue; } T.languages[l] = L; L.says.unknown = { word, gloss: "I don't know", met: 0, among: list.length, translates: true }; n++; }
  T.source = `${T.source.split("; where no entry")[0]}; where no entry is explained as \`unknown\`, the translations on the page "I don't know", revision ${revision}`;
  const { languages, ...head } = T; fs.writeFileSync(at, `${JSON.stringify(head).slice(0, -1)},"languages":{\n${Object.keys(languages).sort().map((l) => `${JSON.stringify(l)}:${JSON.stringify(languages[l])}`).join(",\n")}\n}}\n`);
  console.log(`${n} languages given a word; of those that had one by definition the page lists the same for ${same} of ${same + other.length}`); console.log("none for", none.join(" ")); if (other.length) console.log(other.join("\n"));
}
