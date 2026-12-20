// build-attributors.mjs — WHICH WORDS SAY "THIS IS SOMEONE ELSE'S", per language, from the word's own dictionary gloss (as build-whslots.mjs does for question words).
// A word or phrase is listed when the first sense of its adposition, particle, adverb, conjunction or interjection entry says according to / reportedly / allegedly / supposedly / apparently / hearsay / reportative.
// Writes tables/ud-attributors.json.gz { source, licence: CC BY-SA 4.0, words: { <Wiktionary language code>: [..] } }. TYPED GAPS: a gloss that says it another way is missed; a listed word's other senses are not told apart.
// usage: WIKT_PACK=<slim .pack> WIKT_LOOKUP=<lookup.mjs> node scripts/build-attributors.mjs
import { writeFileSync } from "node:fs"; import { gzipSync } from "node:zlib"; import { join } from "node:path"; import { pathToFileURL } from "node:url";
const { Dictionary } = await import(pathToFileURL(process.env.WIKT_LOOKUP).href), d = new Dictionary({ pack: process.env.WIKT_PACK });
const LANGS = new Set(["en", "es", "ru", "fi", "tr", "ja", "cmn", "zh", "hi", "he", "ar"]);
const SAYS = /\b(according to|reportedly|allegedly|supposedly|apparently|hearsay|reportative)\b/i; // regex-ok: the dictionary's English definition, not the language read
const POS = /^(prep|postp|particle|adv|adverb|conj|intj|phrase|preposition|postposition|adp|particle)/i; // regex-ok: dictionary part-of-speech labels
const found = {}; let seen = 0;
for (const c of d.manifest.chunks) {
  for (const line of d.loadChunk(c)) {
    if (!SAYS.test(line)) continue;
    const row = JSON.parse(line);
    for (const e of row.e) { const lang = e.c; if (!LANGS.has(lang)) continue; // only the word's FIRST sense: "on", "by" and "after" each have a minor sense that says "according to", and that is not what they mean
      const senses = e.s ?? e.senses ?? e.g ?? [], first = Array.isArray(senses) ? senses[0] : senses;
      if (!first || !SAYS.test(JSON.stringify(first)) || !POS.test(String(e.p ?? e.pos ?? ""))) continue; (found[lang] ??= new Set()).add(row.w); }
  }
  d.chunkCache.clear(); seen += 1;
}
const words = Object.fromEntries(Object.entries(found).map(([k, v]) => [k, [...v].sort()]));
writeFileSync(join(new URL("..", import.meta.url).pathname, "tables", "ud-attributors.json.gz"), gzipSync(JSON.stringify({ source: process.env.WIKT_PACK.split("/").at(-1), licence: "CC BY-SA 4.0", words })));
console.log("chunks", seen, "|", Object.entries(words).map(([k, v]) => `${k}:${v.length}`).join(" "));
for (const k of Object.keys(words)) console.log(" ", k, words[k].slice(0, 12).join(" · "));
