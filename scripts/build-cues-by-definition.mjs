// build-cues-by-definition.mjs -> a table for janus (its native/data/reasoning-cues-by-definition.json), made here because the dictionary is read here: WHAT A JOINING WORD, A HELPING VERB OR A HEDGE OF ANOTHER LANGUAGE CAN MEAN, by the dictionary's own definition of it.
// WHY (2026-12-29): English has a received table (reasoning-cues-eng.json); every other language was to have one derived by cue-transfer.mjs from the dictionary store's translation links, and an install no longer carries that
// store. So "oder" and "wenn" were not read at all, and "Anna oder Peter hat das Buch gelesen" got a plain yes to "Hat Anna das Buch gelesen?". The definitions say it of all languages alike: "or", "if, in case", "perhaps".
// A SENSE COUNTS where its definition opens with a word of the English table, alone or before a stop or an explanation ("if supposing that"), not before a word that makes another of it ("and then", "or else", "if only").
// A WORD IS HELD where the first of its living senses in one class counts, or more than half of them do ("и": and; as well as; even); of the senses so named it keeps each that at least half of them name. Obsolete and dialectal senses are read
// only where there are no others. A word entered only as a form of another has that one's. No word of any other language is typed here.
//   WIKT_PACK=<slim .pack> node scripts/build-cues-by-definition.mjs <the English table: janus native/data/reasoning-cues-eng.json> <the file to write>
import fs from "node:fs"; import path from "node:path"; import { Dictionary } from "./wiktionary/lookup.mjs";
const [engAt, to] = process.argv.slice(2); if (!engAt || !to) { console.error("usage: build-cues-by-definition.mjs <English cue table> <file to write>"); process.exit(1); }
const eng = JSON.parse(fs.readFileSync(engAt, "utf8")), pack = process.env.WIKT_PACK ?? process.env.WIKTIONARY_PACK;
const D = new Dictionary({ pack, learned: "/dev/null", changed: "/dev/null", delta: "/dev/null", cacheChunks: 1 }), stems = new Map(); for (const r of JSON.parse(fs.readFileSync(new URL("../tables/language-codes.json", import.meta.url), "utf8")).rows) if (r.scheme === "wiktionary-en" && r.code) stems.set(r.code, [...(stems.get(r.code) ?? []), r.language]);
const CLASS = { conj: ["coordinators", "connectives"], adv: ["sentence_adverbs"], particle: ["sentence_adverbs"], verb: ["modals"] };
const SAID = { modals: [[/^to be able(?: to)?\b/i, "can"], [/^to have to\b/i, "must"], [/^to be (?:allowed|permitted)(?: to)?\b/i, "may"]] }; // regex-ok: the English the dictionary explains a helping verb in
const GONE = /obsolete|archaic|dialect|proscribed/, OPEN = /^(?:\([^)]*\)[\s:,]*)*(?:to )?([a-z]+)(?= *(?:$|[;:,.?!()])|( [a-z]+))/i, ELSE = new Set(["then", "else", "not", "only", "even", "so", "also", "yet", "still", "at", "well", "if", "though", "soon", "long", "far", "much", "many", "as", "that", "when", "be"]); // regex-ok (both): the dictionary's labels, and the English it defines in
const DENIES = /\bnot\b|n't\b/i; // regex-ok: the same ("if we don't" is no plain "if")
const named = (g, cls) => { for (const [re, w] of SAID[cls] ?? []) if (re.test(g)) return eng[cls][w]; const m = OPEN.exec(g); if (!m || (cls === "connectives" && DENIES.test(g)) || (m[2] && (cls !== "coordinators" && cls !== "connectives" || ELSE.has(m[2].trim().toLowerCase())))) return null; const w = m[1].toLowerCase(); return Object.hasOwn(eng[cls], w) ? eng[cls][w] : null; };
const out = {}, forms = []; let n = 0;
const put = (stem, cls, w, senses) => { const t = ((out[stem] ??= {})[cls] ??= {}); if (!t[w]) { t[w] = senses; n++; } };
for (const c of D.manifest.chunks) for (const line of D.loadChunk(c)) { const row = JSON.parse(line), w = row.w.toLowerCase();
  for (const e of row.e) { if (!CLASS[e.p] || !stems.has(e.c) || e.c === "en") continue; const live = (e.s ?? []).filter((s) => s.g?.[0] && s.of === undefined), now = live.filter((s) => !(s.tags ?? []).some((t) => GONE.test(t))), S = now.length ? now : live;
    if (!S.length) { for (const s of e.s ?? []) if (typeof s.of === "string") for (const stem of stems.get(e.c)) for (const cls of CLASS[e.p]) forms.push([stem, cls, w, s.of.toLowerCase()]); continue; }
    for (const cls of CLASS[e.p]) { const got = S.map((s) => named(s.g[0], cls)), hit = got.filter(Boolean); if (!hit.length || (hit.length * 2 <= S.length && !got[0])) continue;
      const senses = [...new Set(hit.flat())].filter((x) => hit.filter((h) => h.includes(x)).length * 2 >= hit.length); if (senses.length) for (const stem of stems.get(e.c)) put(stem, cls, w, senses); } } }
for (const [stem, cls, w, of] of forms) if (out[stem]?.[cls]?.[of]) put(stem, cls, w, out[stem][cls][of]);
const sorted = (o, f = (x) => x) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, f(v)]));
fs.writeFileSync(to, `{"schema":"ReasoningCuesByDefinition@1","standing":"derived","source":${JSON.stringify(`wiktionary-en slim pack ${path.basename(pack)}`)},"licence":"CC BY-SA 4.0","giver":"English Wiktionary's own definitions; senses: reasoning-cues-eng.json","languages":{\n${Object.entries(sorted(out, (l) => sorted(l, (t) => sorted(t)))).map(([s, t]) => `${JSON.stringify(s)}:${JSON.stringify(t)}`).join(",\n")}\n}}\n`);
console.log(Object.keys(out).length, "languages", n, "words");
