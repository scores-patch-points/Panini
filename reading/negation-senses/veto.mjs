// veto.mjs <dev|held|blind|rest> <neglex.json> <out.json> : the Declaration nominates words, the dictionary accepts or refuses them (PREREG.md erratum 2). env: ZENODOTUS, the reader's priors
import fs from "node:fs"; import { setting, propose, wordsOf, rng } from "./senses.mjs"; import { loadGrammar } from "../../reader/adapters/text/grammar-ud.js"; import { readyLexicon } from "../../reader/adapters/text/wiktionary-pack.js";
const [part, lexFile, outFile] = process.argv.slice(2), { which, editions, denies, marks, lex } = setting(part), en = await loadGrammar("en"), dicts = new Map();
const no = (w) => !!w && ["PART", "DET", "PRON", "ADV"].some((p) => en.negatorMark(w, p));   // the English word a definition opens with, judged by the English codec
/** the dictionary's word on a word of a language: denies | does not | not in it. A definition's parts (split at , ; :) are each looked at by their first word; names and nouns are passed over */
export async function dictionary(code) {
  if (!dicts.has(code)) dicts.set(code, await readyLexicon(code)); const D = dicts.get(code);
  const say = (w, hop = 0) => { const es = (D?.get(w) ?? []).filter((e) => !["noun", "name"].includes(e.pos)); if (!es.length) return null; let any = false; for (const e of es) for (const s of e.senses.slice(0, 2)) { if (s.gloss && s.gloss.toLowerCase().split(/[,;:()]/).some((x) => no(x.trim().split(/[^\p{L}']+/u)[0]))) return true; if (s.of && hop < 2 && say(s.of, hop + 1)) return true; any = true; } return any ? false : null; }; // regex-ok: marks between the parts of a definition
  return say; }
const res = {}; for (const l of which) { const { P, wikt, stem } = editions.get(l), M = marks(l), say = await dictionary(wikt.split("-")[0]), p = propose(P, "word", denies, `${l}word`), v = p.over.map((t) => ({ ...t, dict: say(t.x) ?? say(t.x.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "")), marked: M.has(t.x) })), ok = v.filter((t) => t.dict), known = new Set((lex.get(l)?.all ?? [])); // regex-ok: edges that are not letters
  const has = [...new Set([...P.values()].flatMap(wordsOf))].filter((w) => say(w) !== null).length;
  res[l] = { stem, wikt, nominated: v.length, accepted: ok.map((t) => ({ w: t.x, a: t.a, of: t.of, marked: t.marked })), first: v[0] ? { w: v[0].x, dict: v[0].dict, marked: v[0].marked } : null, dictWords: has };
  if (part !== "rest") console.log(l.padEnd(4), `nominated ${v.length}`.padEnd(14), "accepted:", ok.map((t) => `${t.x} ${t.a}/${t.of}${M.size ? (t.marked ? "=" : "!") : ""}`).join(", ") || "-", has < 20 ? `(dictionary knows ${has} of its words)` : ""); }
// the same with the paragraphs shuffled: what the dictionary lets through by luck
let luck = 0; for (const l of which) { const { P, wikt } = editions.get(l), say = await dictionary(wikt.split("-")[0]), ids = [...P.keys()], r = rng(`veto${l}`), sh = new Set(ids.map((i) => [r(), i]).sort((a, b) => a[0] - b[0]).slice(0, denies.size).map((x) => x[1])); luck += propose(P, "word", sh, `v${l}`).over.some((t) => say(t.x)); }
console.log(`shuffled paragraphs: a word accepted in ${luck} of ${which.length}`);
const R = Object.values(res), n = R.length, can = R.filter((r) => r.dictWords >= 20), acc = R.flatMap((r) => r.accepted);
console.log(`${part}: ${n} languages; dictionary knows at least 20 of the edition's words in ${can.length}; of those a denying word is accepted in ${can.filter((r) => r.accepted.length).length}; accepted words ${acc.length}${part === "dev" || part === "held" ? `, marked by the treebank too ${acc.filter((a) => a.marked).length}; languages where treebank and accepted share a word ${R.filter((r) => r.accepted.some((a) => a.marked)).length}` : ""}`);
fs.writeFileSync(outFile, JSON.stringify(res, null, 1));
