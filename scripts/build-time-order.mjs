// build-time-order.mjs -> tables/time-order.json, by which reader/organs/time-order.js marks order in a reading: WHICH WAY A WORD OF ORDER GOES. "Before" and "after" were both only "temporal" to the reasoning
// (build-cues-by-definition.mjs), so which of two came first was gone before anything was reasoned, in every language (2026-12-30).
//   earlier | later   what a word that ties one to another says of the first of them ("before", "nach", "antes de")
//   first | last      what a word says of the one that is so against all the others ("zuerst", "en dernier")
// The dictionary explains in English, so the four English words are the names of the four ways and stand for themselves; every other language's words are read off its explanations and none is typed. A WORD COUNTS where one of
// its living meanings has one of the four as a whole explanation ("before, prior to", "after (that)"), not as the start of another ("before noon", "after all", "first class", "last night"), and
// that is among its first LEAST meanings ("vor": in front of; before; ago). One stray meaning among many does not make it one ("für": for, and in one use "after"). A word that would go both ways is left out; one that is of the tie and of the end ("eerst": before, first) keeps both, and how it stands in the sentence tells.
// It may be said of place as well ("vor": in front of): the one in front of another that is in front of a third is in front of the third too, so the order is the same order and is not told apart here (a typed gap).
//   WIKT_PACK=<slim .pack> node scripts/build-time-order.mjs <the file to write>
import fs from "node:fs"; import path from "node:path"; import { Dictionary } from "./wiktionary/lookup.mjs";
const [to] = process.argv.slice(2); if (!to) { console.error("usage: build-time-order.mjs <file to write>"); process.exit(1); }
const pack = process.env.WIKT_PACK ?? process.env.WIKTIONARY_PACK, D = new Dictionary({ pack, learned: "/dev/null", changed: "/dev/null", delta: "/dev/null", cacheChunks: 1 });
const stems = new Map(); for (const r of JSON.parse(fs.readFileSync(new URL("../tables/language-codes.json", import.meta.url), "utf8")).rows) if (r.scheme === "wiktionary-en" && r.code) stems.set(r.code, [...(stems.get(r.code) ?? []), r.language]);
const WAYS = { earlier: "earlier", later: "later", afterwards: "later", before: "earlier", after: "later", first: "first", firstly: "first", last: "last", lastly: "last" }, AGAINST = { earlier: "later", later: "earlier", first: "last", last: "first" }, TIES = new Set(["prep", "conj", "adv", "postp", "circumpos"]), ENDS = new Set(["adv", "adj", "num"]), LEAST = 2, GONE = /obsolete|archaic|dialect|proscribed/; // regex-ok: the dictionary's labels
/** the ways one meaning names. `gaps`: the dictionary's reader dropped something (a bracket), so what follows the word is that and no more of the explanation */
const unbracketed = (s) => { for (let was = null; was !== s; ) { was = s; s = s.replace(/\([^()]*\)/g, " "); } return s; }; // regex-ok: brackets, one inside another too
const ways = (s) => { const out = new Set(), segs = unbracketed(String(s.g[0])).split(/[;,:.]/).map((x) => x.trim().toLowerCase()).filter(Boolean); // regex-ok: the English the dictionary explains in, cut at its stops
  for (const x of segs) { const w = x.split(" ")[0]; if (Object.hasOwn(WAYS, w) && (x === w || s.gaps)) out.add(WAYS[w]); } return out; };
const out = {}, forms = [], plain = (w) => w.normalize("NFC").replace(/\p{M}/gu, "").toLowerCase(); // regex-ok: a stress mark the dictionary writes over a letter that has no such letter of its own ("пе́рвый")
for (const [w, v] of Object.entries(WAYS)) (out.eng ??= {})[w] = [v];
D.manifest.chunks.forEach((c) => { for (const line of D.loadChunk(c)) { const row = JSON.parse(line), w = row.w.toLowerCase(), got = new Map();
  for (const e of row.e) { if (e.c === "en" || !stems.has(e.c) || !(TIES.has(e.p) || ENDS.has(e.p))) continue; const live = (e.s ?? []).filter((s) => s.g?.[0] && s.of === undefined && !(s.tags ?? []).some((t) => GONE.test(t)));
    // A FORM OF A WORD ("laatste" of "laatst", "première" of "premier", "первым" of "первый") goes the way of that word: kept until all words are read
    if (e.s?.[0]?.of) for (const l of stems.get(e.c)) forms.push([l, w, plain(e.s[0].of), e.p]);
    const each = live.map(ways); for (const v of Object.values(WAYS)) { const n = each.filter((x) => x.has(v)).length; if (!n || !each.slice(0, LEAST).some((x) => x.has(v)) || !(v === "earlier" || v === "later" ? TIES : ENDS).has(e.p)) continue; for (const l of stems.get(e.c)) got.set(l, (got.get(l) ?? new Set()).add(v)); } }
  for (const [l, v] of got) if (![...v].some((x) => v.has(AGAINST[x]))) (out[l] ??= {})[w] = [...v].sort(); } });
const own = structuredClone(out); for (const [l, w, of, p] of forms) { if (Object.hasOwn(own[l] ?? {}, w) || !Object.hasOwn(own[l] ?? {}, of)) continue; const v = own[l][of].filter((x) => (x === "earlier" || x === "later" ? TIES : ENDS).has(p)), had = out[l][w] ?? []; if (v.length && !v.some((x) => had.includes(AGAINST[x]))) out[l][w] = [...new Set([...had, ...v])].sort(); }
const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
fs.writeFileSync(to, `{"schema":"TimeOrder@1","standing":"derived","source":${JSON.stringify(`wiktionary-en slim pack ${path.basename(pack)}`)},"licence":"CC BY-SA 4.0","giver":"English Wiktionary's own definitions","languages":{\n${Object.entries(sorted(out)).map(([l, t]) => `${JSON.stringify(l)}:${JSON.stringify(sorted(t))}`).join(",\n")}\n}}\n`);
console.log(Object.keys(out).length, "languages", Object.values(out).reduce((a, t) => a + Object.keys(t).length, 0), "words");
