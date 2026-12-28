// build-whslots.mjs — WHICH SLOT A QUESTION WORD ASKS FOR, per language, from the word's own dictionary gloss.
// For every language that has a feature table (tables/ud-featctx-<code>.json.gz) the treebank's TRAIN file gives its question adverbs (UD: PronType=Int or Rel, relation advmod); each lemma is looked up in
// Wiktionary (CC BY-SA; the slim pack's entries for that language) and its adverb glosses are read for WHAT they ask: "in what PLACE", "at what TIME", "for what CAUSE, reason or purpose", "by what MEANS",
// "from what place", "in what MANNER", "to what DEGREE". Those nouns are the definitions of the slots themselves, so the classifier names the slot, not a word of any language:
//   place -> adhikaraṇa (P. 1.4.45 ādhāro 'dhikaraṇam)     time -> kāla (the labeller's own label for the locus of time, 2.3.36-37)   source -> apādāna (1.4.24 dhruvam apāye 'pādānam)
//   cause, reason -> hetu (1.4.55 tatprayojako hetuś ca; 2.3.23)    purpose -> prayojana    means -> karaṇa (1.4.42 sādhakatamaṃ karaṇam)
//   manner, degree -> kriyāviśeṣaṇa (not a kāraka: it qualifies the action; its sort is kept)
// A word whose glosses name two slots, or none, gets NO entry (a typed gap, never a guess), with one exception: a word whose glosses name a manner AND a degree and nothing else (English "how") keeps both as
// sort "manner|degree". They are one slot, and the sentence says which: karaka-total reads it off the word it stands on. Writes tables/ud-whslots-<code>.json.gz { code, treebank, source, giver, words: { "<lemma>|<UPOS>": { slot, sort, gloss } } }.
// usage: UD_TREEBANKS=<dir> WIKT_PACK=<slim .pack> node scripts/build-whslots.mjs [codes | code:treebank:train ...]
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { join } from "node:path";
const B = new URL("..", import.meta.url).pathname, TB = process.env.UD_TREEBANKS || join(process.env.HOME, "ud-treebanks");
const { Dictionary } = await import("./wiktionary/lookup.mjs");
const dict = new Dictionary({ pack: process.env.WIKT_PACK, learned: "/dev/null", changed: "/dev/null", delta: "/dev/null" });
const SLOT = [
  ["apādāna", "source", /\b(?:from|out of)\s+(?:what|which|where)\b|\bwhence\b/i],
  ["adhikaraṇa", "place", /\b(?:what|which|whatsoever)\s+(?:place|location|position|spot|site)\b|\bwhere\b/i],
  ["kāla", "time", /\b(?:what|which)\s+(?:time|moment|occasion|date|day|hour)\b|\bwhen\b/i],
  ["prayojana", "purpose", /\b(?:what|which)\s+purpose\b|\bwhat\s+for\b/i],
  ["hetu", "reason", /\b(?:what|which)\s+(?:cause|reason|grounds?)\b|\bwhy\b/i],
  ["karaṇa", "means", /\b(?:what|which)\s+(?:means|instrument|method)\b|\bby\s+what\b/i],
  ["kriyāviśeṣaṇa", "degree", /\b(?:what|which)\s+(?:degree|extent|amount|measure)\b|\bhow\s+(?:much|many)\b/i],
  ["kriyāviśeṣaṇa", "manner", /\b(?:what|which)\s+(?:manner|way|fashion)\b|\bhow\b/i],
];
const classify = (glosses) => { const hits = new Map(); for (const g of glosses) { const h = SLOT.find(([, , re]) => re.test(g)); if (h) { const k = `${h[0]}|${h[1]}`; hits.set(k, (hits.get(k) ?? { slot: h[0], sort: h[1], gloss: g, n: 0 })); hits.get(k).n++; } } if (hits.size === 1) return [...hits.values()][0]; const m = hits.get("kriyāviśeṣaṇa|manner"), d = hits.get("kriyāviśeṣaṇa|degree"); return hits.size === 2 && m && d ? { ...m, sort: "manner|degree" } : null; };
// A language the reader reads with no feature table of its own is named on the command line by its treebank: "<code>:<treebank folder>:<train file>[+<train file>]".
const listed = readdirSync(join(B, "tables")).filter((x) => /^ud-featctx-.*\.json\.gz$/.test(x)).sort().map((f) => JSON.parse(gunzipSync(readFileSync(join(B, "tables", f)))));
const named = process.argv.slice(2).filter((a) => a.includes(":")).map((a) => { const [code, treebank, train] = a.split(":"); return { code, treebank, train }; });
const only = process.argv.slice(2).find((a) => !a.includes(":"))?.split(",");
for (const t of named.length ? named : listed) {
  if (only && !only.includes(t.code)) continue;
  const dir = join(TB, t.treebank), files = t.train.split("+").map((x) => join(dir, x)); if (!files.every((x) => existsSync(x))) continue;
  const iso1 = t.train.match(/^([a-z]+)_/)?.[1], count = new Map();
  for (const l of files.flatMap((x) => readFileSync(x, "utf8").split("\n"))) { if (!l || l[0] === "#") continue; const c = l.split("\t"); if (!/^\d+$/.test(c[0]) || !/(^|\|)PronType=[A-Za-z,]*(Int|Rel)[A-Za-z,]*(\||$)/.test(c[5]) || !/^advmod/.test(c[7])) continue; const k = `${c[2].toLowerCase()}|${c[3]}`; count.set(k, (count.get(k) ?? 0) + 1); }
  const words = {}; let asked = 0;
  for (const [k] of count) {
    const [lemma, upos] = k.split("|"); asked++;
    const gl = (dict.fromChunk(lemma) ?? []).filter((e) => e.c === iso1 && /^(adv|conj|pron|particle|det)$/.test(e.p)).flatMap((e) => (e.s ?? []).filter((s) => s.of === undefined).map((s) => s.g?.[0]).filter(Boolean));
    const h = classify(gl); if (h) words[k] = { slot: h.slot, sort: h.sort, gloss: h.gloss.slice(0, 80) };
  }
  // A QUESTION SAID AS A CASE WORD AND AN ASKING WORD ("por qué"): the trees give the pairs (an asking word with its own case word), and the dictionary's headword of the two together says what it asks. No
  // headword, or none that names one slot: no entry, and the case word speaks as it did.
  const pairs = new Set();
  for (const block of files.flatMap((x) => readFileSync(x, "utf8").split("\n\n"))) { const rows = block.split("\n").filter((l) => l && l[0] !== "#").map((l) => l.split("\t"));
    for (const c of rows) if (c.length > 7 && c[7].split(":")[0] === "case") { const h = rows.find((r) => r[0] === c[6]); if (h && /(^|\|)PronType=[A-Za-z,]*Int/.test(h[5])) pairs.add(`${c[1].toLowerCase()} ${h[1].toLowerCase()}`); } }
  for (const w of [...pairs].sort()) { const gl = (dict.fromChunk(w) ?? []).filter((e) => e.c === iso1 && e.p === "adv").flatMap((e) => (e.s ?? []).filter((s) => s.of === undefined).map((s) => s.g?.[0]).filter(Boolean)); const h = classify(gl); if (h) words[`${w}|ADV`] = { slot: h.slot, sort: h.sort, gloss: h.gloss.slice(0, 80) }; }
  writeFileSync(join(B, "tables", `ud-whslots-${t.code}.json.gz`), gzipSync(JSON.stringify({ code: t.code, treebank: t.treebank, train: t.train, source: `wiktionary-en slim pack ${process.env.WIKT_PACK.split("/").pop()} (CC BY-SA)`, giver: "Pāṇini, Aṣṭādhyāyī 1.4.24, 1.4.42, 1.4.45, 1.4.55, 2.3.23, 2.3.36-37", words })));
  console.error(t.code, `${Object.keys(words).length} of ${asked} question adverbs placed`, JSON.stringify(Object.fromEntries(Object.entries(words).slice(0, 4).map(([k, v]) => [k, v.sort]))));
}
