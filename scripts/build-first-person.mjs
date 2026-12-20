// build-first-person.mjs — WHICH WORDS ARE THE SPEAKER, per language, from each word's own dictionary gloss (first sense only, as build-attributors.mjs): a pronoun or determiner that means
// I / me / we / us / my, and any form the dictionary calls first-person. Writes tables/ud-first-person.json.gz (CC BY-SA 4.0). env: WIKT_PACK, WIKT_LOOKUP.
import { writeFileSync } from "node:fs"; import { gzipSync } from "node:zlib"; import { join } from "node:path"; import { pathToFileURL } from "node:url";
const { Dictionary } = await import(pathToFileURL(process.env.WIKT_LOOKUP).href), d = new Dictionary({ pack: process.env.WIKT_PACK });
const LANGS = new Set(["en", "es", "ru", "fi", "tr", "ja", "cmn", "zh", "hi", "he", "ar"]);
const SELF = /^\W*(I\b|me\b|we\b|us\b|my\b|mine\b|our\b)|first[- ]person/i; // regex-ok: the dictionary's English definition, not the language read
const found = {};
for (const c of d.manifest.chunks) {
  for (const line of d.loadChunk(c)) {
    if (!/first[- ]person|\bI\b|\bme\b|\bwe\b|\bus\b|\bmy\b|\bour\b/i.test(line)) continue; // regex-ok: a cheap sieve before parsing the entry
    const row = JSON.parse(line);
    for (const e of row.e) { if (!LANGS.has(e.c)) continue; const g = e.s?.[0]?.g?.[0] ?? (typeof e.s?.[0] === "string" ? e.s[0] : null); const first = g ?? JSON.stringify(e.s?.[0] ?? "");
      if (!SELF.test(first)) continue; if (!/^(pron|det|adnom)/i.test(String(e.p ?? ""))) continue; // regex-ok: dictionary labels. a game called first-person, or "bingo", is not the speaker
      (found[e.c] ??= new Set()).add(row.w.toLowerCase()); }
  }
  d.chunkCache.clear();
}
// a pronoun FORM is stored as "a form of" its word (мне -> я): one hop, for pronouns and determiners only. verb forms carry no person in this dictionary: a typed gap
for (const c of d.manifest.chunks) {
  for (const line of d.loadChunk(c)) {
    if (!line.includes('"of"')) continue;
    const row = JSON.parse(line);
    for (const e of row.e) { const of_ = e.s?.[0]?.of; if (of_ && LANGS.has(e.c) && /^(pron|det)/i.test(String(e.p ?? "")) && found[e.c]?.has(String(of_).toLowerCase())) found[e.c].add(row.w.toLowerCase()); } // regex-ok: dictionary labels
  }
  d.chunkCache.clear();
}
const words = Object.fromEntries(Object.entries(found).map(([k, v]) => [k, [...v].sort()]));
writeFileSync(join(new URL("..", import.meta.url).pathname, "tables", "ud-first-person.json.gz"), gzipSync(JSON.stringify({ source: process.env.WIKT_PACK.split("/").at(-1), licence: "CC BY-SA 4.0", words })));
console.log(Object.entries(words).map(([k, v]) => `${k}:${v.length}`).join(" "));
for (const [k, w] of [["tr", "sanırım"], ["tr", "bence"], ["ja", "私"], ["ru", "мне"], ["es", "creo"], ["fi", "luulen"], ["he", "אני"]]) console.log(" ", k, w, (words[k] ?? []).includes(w));
