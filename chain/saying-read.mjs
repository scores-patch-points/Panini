#!/usr/bin/env node
// saying-read.mjs: THE READER'S STEP ON THE LOG FOR A SAYING (owner, 2026-12-25: "repos should never call each other and all just write to an instances shared pharos").
// One process, and it loads no other part. It reads what the instance wrote was said (`instance.saying`) through the one front door (reader/reading.js readDocument) and
// writes what it read as entries of its own. Khôra, Janus and Penelope each take theirs off the log with a step in their own repo; the instance starts them.
//   read    (first, once for a log: the three tables janus cuts clauses by, `panini.table { name, sha256, table }`, SIG·Ground.) The whole saying is read; then each sentence of it alone (that read is what khôra takes in); then, where a third-person pronoun is read, the asker's talk
//           so far as one text (the earlier sayings are taken from the `observation` entries on the log). Written:
//           EACH SENTENCE IS READ IN ONE LANGUAGE: the saying's, or as a whole in one other that its words outweigh the cost of a change for (reader/organs/word-weights.mjs partLanguage); `language` on its read says which, `spoken` on the saying's
//             panini.sentence_read (INS·Figure) one for each sentence read alone (its own kind: `panini.read` is a whole text read for khôra to perceive as it stands, and
//                                               her member on a shared log answers that one at once; this one waits for Penelope's entry). It holds: its records (a blob), its gaps (`gaps` their names, `detail` each as the reader gave it),
//                                               the codec, the saying it is of and its place in it
//                                               (a record in which a word of order hangs on a doing carries `time_order`, which came first between its own nodes: reader/organs/time-order.js; so do a `reading`'s)
//             panini.saying_read  (INS·Figure)  the whole saying's records (a blob) and gaps, resting on the reads above
//             panini.whom         (SIG·Ground)  for each pointing word of the saying, whom it may be on (reader/adapters/text/whom.js over the talk), by sentence and the
//                                               record's own key, with the line and the sha256 of the table it was read by; or the gap, when the talk could not be read
//   words   every ask on the log that has no answer is answered, each by an entry that rests on it:
//             penelope.to_record → panini.record  rows put into a meaning record (kernel/eot-rich.js toEot)
//             penelope.to_say    → panini.words   a meaning record written into the language through this reader's own grammar file (kernel/eot-realize.js realizeRecord):
//                                                 `gaps` begins with the grammar's own gaps, in order
//             penelope.to_word_for → panini.word_for  what a saying is by its own words (thanks, a greeting, a leaving) and the word this language has for a move of hers, by the dictionary's definition (organs/reply-words.mjs)
//             penelope.to_agree with `turn`: the one speaking and the one spoken to change places first (turnPersons), and the answer says `turned`
//             penelope.to_agree  → panini.agreed  rows made to agree with a new subject by the grammar's measured constructions (kernel/eot-realize.js agreeFrom)
//             penelope.to_sense  → panini.senses  the same, asked by Penelope (whether a noun names a field of her own record; with `sorts` what sort of thing each noun names; with `doings` how each doing is explained, read; with `stands` what the saying `said` stands for, walked from its entry, nameless)
//             janus.to_sense     → panini.senses  what the dictionary says of each word asked (a blob: word → [{ pos, glosses, of, tags }]; [] for a word it does not have),
//                                                 and of each base form those senses name, which is what janus always asks for next. The pack is this reader's own to open
//                                                 (scripts/wiktionary/lookup.mjs); one ask holds many words. So every use of the dictionary for a sum is on the log
//             janus.to_letters   → panini.letters how letters follow one another in the languages with the most words counted (reader/organs/letters.mjs): `tables` what each holds, `bits` one packed blob, `words` another (each language's words met twice or more). Asked
//                                                 for only where a saying is no language's words
//           An ask that cannot be answered is answered with a refusal that says why: nothing waits for ever.
//   owed    for every reading khôra has set on the log (her `observation`), what each doing of it usually has and how often this reader misses it (reader/organs/owed-step.mjs):
//             panini.owed, panini.missed (EVA·Ground). Asked for after khôra has perceived; nothing here says what is empty (janus does, her stage `empty`)
//   given   the asker's talk so far as one read, what each word that could point back may be on, and how strongly it is owed an earlier one: panini.read, panini.word_links (chain/entity-read.mjs)
//             and panini.given_owed (reader/organs/given-owed-step.mjs). Asked for after khôra has perceived the saying
//   node chain/saying-read.mjs <logdir> <stage> <saying>     one stage, once
//   node chain/saying-read.mjs --stay                        one stage for every line `{ "dir", "stage", "saying" }` on stdin; answers `{ "done": true }` or
//                                                            `{ "refused": true, "why" }`. The line names what to fold and carries no hand-off.
// Run again on the same log a stage adds nothing.
// env: PHAROS_LIB (the log library's module) or PHAROS_REPO (its checkout); no default; and what the front door itself is handed (see reader/reading.js).
// The codec's name is this reader's version as the instance recorded it at its start (`instance.record`), so the entry says which reader the instance holds to.
import { questionWithin } from "../reader/organs/asked-within.mjs";
import { existsSync, readFileSync, realpathSync } from "node:fs"; import { createHash } from "node:crypto"; import { gunzipSync, gzipSync } from "node:zlib"; import path from "node:path"; import readline from "node:readline"; import { fileURLToPath, pathToFileURL } from "node:url";
import { doingTold } from "../reader/organs/doing-told.mjs"; import { standsFor } from "../reader/organs/stands-for.mjs"; import { leftOpen, sayingBy } from "../reader/organs/left-open.mjs"; import { saidOf } from "../reader/organs/said-of.mjs"; import fs from "node:fs"; import { readDocument, giverCode, rowsOfFor, rowsOfWithPaniniRoles } from "../reader/reading.js"; import { isNonCommercial, treebankLicence, nonCommercial } from "../reader/the-fold/mode.mjs"; import { priorJson } from "../reader/the-fold/prior-source.mjs"; import { toEot } from "../reader/kernel/eot-rich.js"; import { readingPositions } from "../reader/adapters/text/clause-positions.js"; import { lettersOf, wordsOf } from "../reader/organs/letters.mjs"; import { withTimeOrder } from "../reader/organs/time-order.js"; import { kindClosure } from "../reader/organs/dictionary-kinds.mjs"; import { wordFor } from "../reader/organs/reply-words.mjs"; import { realizeRecord, turnPersons, agreeFrom, learnMorph, formByAnalogy } from "../reader/kernel/eot-realize.js"; import { openWays, markOf } from "../reader/kernel/slot-pieces.js"; import { sourcesOf } from "../reader/kernel/form-sources.js"; import { priorsHome } from "../reader/the-fold/prior-source.mjs"; import { Dictionary } from "../scripts/wiktionary/lookup.mjs";
export const KINDS = Object.freeze({ "panini.letters": "SIG·Ground", "panini.table": "SIG·Ground", "panini.language": "SIG·Ground", "panini.sentence_read": "INS·Figure", "panini.saying_read": "INS·Figure", "panini.positions": "SIG·Ground", "panini.whom": "SIG·Ground", "panini.record": "INS·Figure", "panini.words": "INS·Figure", "panini.agreed": "INS·Figure", "panini.word_for": "INS·Figure", "panini.senses": "INS·Figure", "panini.rows": "INS·Figure", "panini.word_weights": "SIG·Ground", "reading": "INS·Figure" });
const ASKS = Object.freeze({ "penelope.to_record": "panini.record", "penelope.to_say": "panini.words", "penelope.to_agree": "panini.agreed", "penelope.to_word_for": "panini.word_for", "janus.to_sense": "panini.senses", "penelope.to_sense": "panini.senses", "janus.to_letters": "panini.letters" }), LOG = "khora", WHOM_TABLE = fileURLToPath(new URL("../tables/whom.json", import.meta.url));
// BOUND BY TERMS: a reading says on its entry what it rests on, each with its licence, credit and source hash (reader/the-fold/mode.mjs). What rests on that entry is bound by the same:
// whoever reads the log works that out from `of` (pharos lib/terms.mjs). An entry with no such field rests on nothing the reader knows the terms of.
const taint = (w) => (w?.terms?.length ? { terms: w.terms } : w?.noncommercial?.length ? { terms: w.noncommercial } : {});   // the terms the reading is bound by, open or not (pharos lib/terms.mjs); `noncommercial` was the first form
const sha = (b) => createHash("sha256").update(b).digest("hex"), feat = (x, n) => x?.feats?.find((f) => f.name === n)?.value ?? null;
const lib = () => { const at = process.env.PHAROS_LIB ? (process.env.PHAROS_LIB.startsWith("file:") ? fileURLToPath(process.env.PHAROS_LIB) : path.resolve(process.env.PHAROS_LIB)) : process.env.PHAROS_REPO ? path.join(process.env.PHAROS_REPO, "lib/pharos.mjs") : null;
  if (!at) throw new Error("set PHAROS_LIB (the log library's module) or PHAROS_REPO (its checkout): the reader holds no log library of its own"); if (!existsSync(at)) throw new Error(`the log library is not at ${at}`); return import(pathToFileURL(at).href); };
const open = (P, dir) => { const h = P.open(LOG, { dir, writer: "panini" }); for (const [name, cell] of Object.entries(KINDS)) if (!P.hasKind(h, name)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${name}`, body: { name, cell } }); return h; };

// THE THREE MEASURED TABLES JANUS CUTS CLAUSES BY are this reader's (tables/support-aux.json, mood-marking.json, helper-mood.json). They reach janus as entries, never as a
// LANGUAGE-CODES (tables/language-codes.json) goes with them: what each giver calls each language, so any part can see which code a reading was asked under.
// path into this checkout: each is written once, as a blob with its sha256, and again only when the file has changed.
const TABLES = ["support-aux", "mood-marking", "helper-mood", "language-codes"], tableDir = () => process.env.FOLD_FEATCTX_DIR ?? fileURLToPath(new URL("../tables", import.meta.url));
function tablesOntoLog(P, h, all) {
  const newest = new Map(); for (const e of all) if (e.kind === "panini.table" && (e.by ?? e.writer) === "panini") newest.set(e.body.name, e); let n = 0;
  for (const name of TABLES) { const f = path.join(tableDir(), `${name}.json`); if (!existsSync(f)) continue; const bytes = readFileSync(f), hash = sha(bytes), was = newest.get(name); if (was?.body.sha256 === hash) continue;
    P.weave(h, { cell: KINDS["panini.table"], kind: "panini.table", addr: `table:${name}`, body: { name, sha256: hash, table: P.putBlob(h, bytes) }, ...(was ? { of: [was.id] } : {}) }); n++; }
  return n;
}

/** tablesOnLog({ P, dir }) → how many were written: the same three tables, for a log that holds no saying: the frozen check, a held text, and the logs janus is asked to cut on (asked-read.mjs, scripts/gold-asked.mjs) */
export const tablesOnLog = ({ P, dir }) => { const k = "panini.table", h = P.open(LOG, { dir, writer: "panini", members: false, only: (x) => x === k }); if (!P.hasKind(h, k)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${k}`, body: { name: k, cell: KINDS[k] } }); return tablesOntoLog(P, h, P.entries(h)); };

/** keysOfTalk(record, text, start, words) → [{ key, word }]: the talk's words that stand in this sentence, each under the key it has in `record`, the sentence's own reading. That is the reading
 *  the observation is made from (a sentence read alone), so a key off the whole saying's reading would name another word there. `start`: where `text` begins in the talk. */
export function keysOfTalk(record, text, start, words) {
  const where = new Map(); let k = 0; if (!record) return [];
  for (const c of record.surface.lines.map((l) => l.split("\t"))) { if (c[0].includes("-") || c[0].includes(".")) continue; const i = text.indexOf(c[1], k); if (i < 0) continue; where.set(start + i, c[0]); k = i + c[1].length; }
  return words.flatMap((word) => { const id = where.get(word.at[0]), key = id ? record.surface.keyOfId[id] : null; return key ? [{ key, word }] : []; });
}

// WHICH LANGUAGE A SAYING IS IN, when whoever heard it did not say: the reader's own identifier (reading.js placeLanguage), written as `panini.language` for every part to
// read. A saying too short or too unclear to tell is taken as the language this talk was last told to be in, else that of the locale recorded on the saying (the asker's device,
// else the hearing machine; the entry says which). With none of these it has none. No language is a default typed here.
const wordless = (all, saying) => all.some((e) => e.kind === "khora.language_heard" && e.body.saying === saying && e.body.no_words); // khôra heard no language's words in it (a cipher, stray marks): it says nothing of what the talk is in
export const talkLanguage = (all, source) => all.findLast((e) => e.kind === "panini.language" && e.body.source === source && e.body.language && !["device", "host"].includes(e.body.evidence) && !wordless(all, e.body.saying))?.body.language ?? null; // a locale's language is not the talk's
// THE WORDS, WEIGHED BY THE TALK SO FAR (2026-12-29). What khôra has heard so far keeps every language with its weight (`khora.language_heard`, `ends`); before anything is heard the device's
// language stands in for it. The saying is in the language likeliest for all its words given that, where it outweighs all the others together; else the older witnesses speak. A script that settles
// the language is not weighed. (10 languages held out, sayings of 2 to 5 words: 95.9% right where talks change language, 74.7% before; 97.0% where they do not, 81.6% before.)
async function likelyLanguage({ all, s, told, thread, local }) {
  const { identifyLanguage } = await import("../reader/the-fold/langid.mjs"), { script, margin } = identifyLanguage(s.body.text); if (told.language && margin === Infinity && script !== "Han") return null; // only a script that one language writes settles it: Cyrillic, Devanagari and Chinese characters are written in many (2027-01-02)
  const so = all.filter((e) => e.kind === "khora.language_heard" && e.body.source === s.body.source && !e.body.no_words).map((e) => e.body), heard = so.at(-1), used = [...(local ? [[{ language: local, weight: 1 }]] : []), ...so.map((b) => b.ends ?? [{ language: b.ends_in, weight: 1 }])], was = heard?.ends_in ?? thread ?? local; if (!was) return null;
  // BEFORE ANYTHING IS HEARD the device's language is only one that may be used, not a talk under way (2027-01-01): it is expected as much as a talk is expected to change (word-weights.mjs CHANGE, no new number), and no more.
  // Until then it stood as firm as a talk already in that language, so "Tobias rende na Hector." opened a talk as English and "Wie was Ada Lovelace?" was heard as English. What then settles it is word-weights.mjs `settled`.
  // Measured (the trial's nf/lid.mjs: this decision put together from its own pieces, an English device, main 14dbda3 against this): questions that name a person, 48 names, 3 frames, 10 languages: 1,316 of 1,440 told right,
  // 1,143 before (Dutch 122 of 144, was 63; German 132, was 93; English 144 of 144 both ways); everyday dev sentences of 2 to 6 words, 15 languages: 738 of 788, 736 before; the openings of 160 order talks 152, 148 before; their
  // questions after a talk 153, 152 before; English of 1 to 3 words (child speech and bare names): 252 of 254 both ways. Tried and left out, each lower on some set: nothing expected at all; a name's own count taken out of every
  // language; the likeliest where sister languages share the weight; asking three telling words of a new talk.
  const { weighWords, settled, CHANGE } = await import("../reader/organs/word-weights.mjs"), expected = heard?.ends ?? [{ language: was, weight: heard || thread ? 1 : CHANGE }], w = weighWords(s.body.text, { listed: await listedIn() });
  return settled(w, { expected, used, fresh: !heard && !thread, ...(heard?.change ? { change: heard.change } : {}) }); // word-weights.mjs settled: the likeliest where the words settle it, else nothing
}
const standing = async (code) => { const { languageOfLabel } = await import("../reader/the-fold/language-grammar.js"), a = languageOfLabel(code); return a?.stem ?? a?.languages?.[0] ?? code; };
/** SEVERAL LANGUAGES FILED AS ONE (2027-01-02: "Koji je glavni grad Srbije?" was heard as "sh", the dictionary's one name for Serbian, Croatian and Bosnian, and nothing reads "sh"). The dictionary's code stands for the languages held here
 *  that it files under it: the one the talk is in already, else the one whose own words weigh most. → a stem, or null where none of them is held. `weigh`: (text, stems) → the likeliest of them */
export const filedAs = (stems, { thread = null, weigh }) => (!stems?.length ? null : stems.includes(thread) ? thread : stems.length === 1 ? stems[0] : weigh(stems));
const heaviest = async (text, stems) => { const { weighWords } = await import("../reader/organs/word-weights.mjs"), w = weighWords(text, { stems, listed: await listedIn() }), sum = w.languages.map((l, j) => [l, w.words.reduce((a, x) => a + x.lp[j], 0)]); return sum.sort((a, b) => b[1] - a[1])[0]?.[0] ?? stems[0]; };
async function stemListed(text, device, thread = null) { const { languageByDictionary } = await import("../reader/organs/by-dictionary.mjs"), D = openPack(), c = languageByDictionary(text, (w) => D.resolve(w, { learn: false }).entries ?? [], device); if (!c) return null; const one = await standing(c); if (one !== c) return one; await listedIn(); return (await filedAs(stemsOf?.get(c), { thread, weigh: (L) => heaviest(text, L) })) ?? one; }
/** the language each sentence of a saying is in: the saying's own, or one other as a whole (word-weights.mjs partLanguage); null where no other can be weighed */
async function languageOfParts({ all, s, language }) {
  const { weighWords, partLanguage } = await import("../reader/organs/word-weights.mjs"), listed = await listedIn(), used = all.filter((e) => e.kind === "khora.language_heard" && e.body.source === s.body.source && !e.body.no_words).map((e) => e.body.ends ?? [{ language: e.body.ends_in, weight: 1 }]);
  return (text) => { const w = weighWords(text, { listed }); return w.words.length < 2 ? language : partLanguage(w, { language, used }); };
}
/** the language of a saying, of what each witness says. The dictionary overrules the words' own weights only for a language they do not cover ("Ist Rex treu?" lists as well in English, and the device breaks the tie; the
 *  weights say German). Measured 2026-12-31, first words of articles of the Declaration of Human Rights, 3 to 6 at a time, an English device, a new talk: languages with weights 119 of 129 right before, 121 now; without, 20 of
 *  174 both ways; English 45 of 45 both ways; taken for English though it was not, 68 before and 57 now. The weights always first would lose 18 of the 20. covered: the languages the weights hold */
export const settledLanguage = ({ listed, likely, covered }) => (listed && !covered.has(listed) ? listed : likely ?? listed ?? null);
export async function languageOfSaying({ P, h, all, s }) {
  const was = all.findLast((e) => e.kind === "panini.language" && e.body.saying === s.id); if (was) return was.body.language;
  const thread = talkLanguage(all, s.body.source), { placeLanguage } = await import("../reader/reading.js"), told = await placeLanguage(s.body.text, { thread }), { stemOf } = await import("../reader/the-fold/language-grammar.js"), tag = s.body.locale?.tag ? new Intl.Locale(s.body.locale.tag).language : null, local = tag ? stemOf(tag) : null, likely = await likelyLanguage({ all, s, told, thread, local }),
    /* a language no grammar is held for is still a language: where the reader's own witness tells nothing, the dictionary is asked which one lists these words, and a device's own language is named by the standard's name for it */
    listed = (told.language && told.evidence !== "detector-wide" /* a neighbour's grammar that fits is a weak sign: Hindi was called Bhojpuri */) || !process.env.WIKTIONARY_PACK ? null : await stemListed(s.body.text, thread ? giverCode(thread) : tag, thread) /* a talk already in a language stays there on a tie */, ruled = settledLanguage({ listed, likely, covered: new Set((await import("../reader/organs/word-weights.mjs")).heardStems()) }), language = ruled ?? told.language ?? thread ?? local ?? (tag ? await standing(tag) : null);
  P.weave(h, { cell: KINDS["panini.language"], kind: "panini.language", addr: `language:${s.id}`, of: [s.id], body: { saying: s.id, source: s.body.source, language, evidence: ruled && ruled === likely ? "talk" : ruled ? "dictionary" : told.language ? told.evidence : thread ? "thread" : local ? s.body.locale.from : told.evidence, ...(told.candidate ? { candidate: told.candidate } : {}) } });
  return language;
}

// WHERE EACH UNIT OF THE SAYING SITS on the cube's cuts (reader/adapters/text/clause-positions.js): an entry of its own that points at the reading and copies none of it
export function positionsOntoLog({ P, h, saying, source, text, records }) {
  const read = P.entries(h).findLast((e) => e.kind === "panini.saying_read" && e.body.saying === saying);
  let body; try {
    let at = 0; const ends = [], starts = records.map((r) => { const i = text.indexOf(r.surface.text, at); at = i < 0 ? at : i + r.surface.text.length; return i; });
    starts.forEach((s, n) => { if (n && s >= 0 && /\n\s*\n/.test(text.slice(starts[n - 1], s))) ends.push(n - 1); });
    body = { positions: P.putBlob(h, Buffer.from(JSON.stringify(readingPositions(records.map((record) => ({ record })), { paragraphEnds: ends })))) };
  } catch (e) { body = { refused: String(e?.message ?? e).slice(0, 200) }; }
  P.weave(h, { cell: KINDS["panini.positions"], kind: "panini.positions", addr: `positions:${saying}`, of: [saying, ...(read ? [read.id] : [])], body: { saying, source, ...body } });
  return 1;
}

const LOOKS = 25000, loaded = new Set(); // loaded: the languages whose grammar this process holds by now: reading in one of them costs no loading, so it is held up for nobody, whichever language it is
/** awaited({ P, dir }) → whether a saying is being looked up at this moment: whoever speaks is then waiting for what is asked of the reader, and the reader's asked step does not give way to them (asked-read.mjs). It did until
 *  2026-12-31: each waited for the other, and every question in a language without a loaded grammar stood still for the whole of `most` */
/** ANSWERED BEFORE IT IS READ (2026-12-31). Loading a grammar takes 30 to 42 s, and a question in a language read by the dictionary may be answered in 5. Whoever looks it up says so on the log (`answer.looking`, of this saying) and
 *  then whether it was found (`answer.looked { found }`). Nobody says so within `begins` ms, or it is not found, or not within `most`: the saying is read as ever. → true when an answer was found first */
const TALKS = new Map(); // one handle for each: it reads on from where it was
export const awaited = ({ P, dir }) => { const talk = path.join(dir, "talk") /* the door writes what is said, and what it does about it, there */, open = new Set(); if (!existsSync(talk)) return false; for (const e of P.entries(TALKS.get(talk) ?? TALKS.set(talk, P.open(LOG, { dir: talk, writer: "panini", members: false, only: (k) => k.startsWith("answer.look") })).get(talk)).slice(-400)) { if (e.kind === "answer.looking" && Date.now() - new Date(e.at).getTime() < LOOKS) open.add(e.body.saying); if (e.kind === "answer.looked") open.delete(e.body.saying); } return open.size > 0; };
export async function answeredFirst({ P, dir, saying, begins = 900, most = LOOKS }) {
  let began = false, found = null; const t0 = Date.now(), look = () => { for (const e of P.entries(P.open(LOG, { dir, writer: "panini" })).slice(-60)) if (e.body?.saying === saying) { if (e.kind === "answer.looking") began = true; if (e.kind === "answer.looked") found = !!e.body.found; } };
  for (;;) { look(); if (found !== null) return found; const t = Date.now() - t0; if (t > (began ? most : begins)) return false; await new Promise((r) => setTimeout(r, 120)); }
}

/** readSaying({ P, dir, saying }) → how many entries were written. `saying`: the id of the instance's entry. */
export async function readSaying({ P, dir, saying }) {
  const h = open(P, dir), all = P.entries(h), s = all.find((e) => e.id === saying && e.kind === "instance.saying"); if (!s) throw new Error("no such saying on the log (instance.saying)");
  if (all.some((e) => e.kind === "panini.saying_read" && e.body.saying === saying)) return 0;
  const { source, who = null, text } = s.body, language = s.body.language ?? await languageOfSaying({ P, h, all, s }), codec = `Panini@${all.findLast((e) => e.kind === "instance.record")?.body.parts?.Panini?.slice(0, 7) ?? "?"}`;
  // the asker's talk so far, off the log as it stands before this saying is taken in
  const { talkOfSaying } = await import("./talk-joins.mjs"), inTalk = talkOfSaying(all, s), talk = all.filter((e) => e.kind === "observation" && inTalk(e)), earlier = talk.flatMap((e) => (e.body.records ?? []).filter((r) => r.surface?.text));
  const have = new Map(all.filter((e) => e.kind === "panini.sentence_read" && e.body.saying === saying).map((e) => [e.body.n, e])), own = [], terms = new Map(); // own[n]: the record sentence n is perceived from
  /* no grammar is held for it: said so, with the language, and read by no other language's */
  const { stemOf } = await import("../reader/the-fold/language-grammar.js"); const first = language && !loaded.has(stemOf(language)) && stemOf(language) && s.body.language == null ? await answeredFirst({ P, dir, saying }) : false;
  const w = first ? { gaps: [{ gap: "answered_first", language, detail: "it was answered from the dictionary's reading before this one began" }] } : language && stemOf(language) ? await readDocument(text, { language, forWhom: who }) : language ? { gaps: [{ gap: "no_codec", language, detail: `no grammar is held here for ${language}` }] } : { gaps: [{ gap: "no_language", detail: "which language this is could not be told, and none is assumed" }] }, records = w.eot ?? [], reads = []; if (records.length) loaded.add(stemOf(language)); let added = tablesOntoLog(P, h, all);
  const partOf = records.length > 1 && !s.body.language ? await languageOfParts({ all, s, language }) : () => language, spoken = [];
  for (const [n, r] of records.entries()) {
    let mine = partOf(r.surface.text), alone = await readDocument(r.surface.text, { language: mine, forWhom: who }), unread = null; // each sentence in one language: the saying's, or another as a whole
    if (mine !== language && !alone.eot?.length) { unread = { gap: "in_another_language", detail: `it is in ${mine}, which has no reader here: read as ${language}` }; mine = language; alone = await readDocument(r.surface.text, { language, forWhom: who }); }
    if (mine !== language) records[n] = alone.eot[0]; spoken[n] = mine; for (const t of alone.terms ?? []) terms.set(t.what, t); if (unread) (alone.gaps ??= []).push(unread); // a word never met is then also read as what it may be, every guess kept on the record beside what was typed
    if (have.has(n)) { reads.push(have.get(n).id); own[n] = JSON.parse(P.getBlob(h, have.get(n).body.records).toString("utf8"))[0]; continue; }
    own[n] = alone.eot?.[0];
    reads.push(P.weave(h, { cell: KINDS["panini.sentence_read"], kind: "panini.sentence_read", addr: `sentence_read:${saying}:${n}`, of: [saying], body: { source, language: mine, text: r.surface.text, records: P.putBlob(h, Buffer.from(JSON.stringify(withTimeOrder(alone.eot, mine)))), sentences: (alone.eot ?? []).length, gaps: (alone.gaps ?? []).map((g) => g.gap), detail: alone.gaps ?? [], codec, saying, n, ...taint(alone) } }).id); added++;
  }
  P.weave(h, { cell: KINDS["panini.saying_read"], kind: "panini.saying_read", addr: `saying_read:${saying}`, of: [saying, ...reads], body: { saying, source, language, records: P.putBlob(h, Buffer.from(JSON.stringify(records))), sentences: records.length, gaps: (w.gaps ?? []).map((g) => g.gap), ...(spoken.some((x) => x !== language) ? { spoken } : {}), ...taint(w) } }); added++;
  if (records.length) added += positionsOntoLog({ P, h, saying, source, text, records });
  if (records.some((r) => r.meaning.nodes.some((n) => n.upos === "PRON" && feat(n, "Person") === "3" && feat(n, "PronType") === "Prs"))) {
    let body; try {
      // the talk as it was read, each sentence in its own language and none read again under another's tables (reader/adapters/text/whom.js over the records khôra saved). The verbs of saying it knows are those of this saying's language: a typed gap
      const { whomOf, whomTable } = await import("../reader/adapters/text/whom.js"), now = records.map((r, n) => ({ n, text: own[n]?.surface.text ?? r.surface.text })), words = [], lines = []; let at = 0; for (const x of [...earlier, ...now.map((x) => own[x.n] ?? records[x.n])]) { lines.push({ ...x, offset: at }); at += x.surface.text.length + 1; }
      const doc = lines.map((x) => x.surface.text).join(" "), d = whomOf({ eot: lines }, doc, { language: giverCode(language) ?? null }); if (d.gap) throw new Error(d.gap); let start = earlier.reduce((a, x) => a + x.surface.text.length + 1, 0);
      for (const x of now) { for (const { key, word } of keysOfTalk(own[x.n], x.text, start, d.words)) words.push({ n: x.n, key, word }); start += x.text.length + 1; } // where each word of this sentence stands in the talk
      const T = whomTable(); terms.set("tables/whom.json", { what: "tables/whom.json", licence: T?.licence ?? "unread", readFrom: "the table's own header", credit: { by: "the makers of the marked texts it was learned from (its learnedFrom)", publisher: "CorefUD" } });
      let line = null, table = null; try { const bytes = readFileSync(WHOM_TABLE); table = sha(bytes); line = JSON.parse(bytes.toString("utf8")).weights?.line ?? null; } catch { /* no line: nothing is held, only leaned on or left open */ }
      body = { saying, line, table, words, ...taint({ terms: [...terms.values()] }) };   // whom a word is on is made with the table of that name: when it is non-commercial, so is this entry (the fruit of the poison tree)
    } catch (e) { body = { saying, gap: `whom a pronoun is on was not read: ${String(e?.message ?? e).slice(0, 120)}` }; }
    P.weave(h, { cell: KINDS["panini.whom"], kind: "panini.whom", addr: `whom:${saying}`, of: [saying, ...talk.map((e) => e.id)], body }); added++;
  }
  return added;
}

// this reader's own grammar file for a language, as the writer needs it: the measured order, form table, pairs, context, constructions, and the grammar's own gaps
const grammars = new Map();
function grammar(code) {
  if (grammars.has(code)) return grammars.get(code);
  const dir = priorsHome().dir, f = dir ? path.join(dir, `ud-grammar-${code}.json.gz`) : null; let W;
  if (!f || !existsSync(f)) W = { gap: "no_grammar", code, looked: f };
  else { const G = JSON.parse(gunzipSync(readFileSync(f))); W = { code, order: G.order ?? {}, pairs: G.pairs ?? null, context: G.context ?? null, constructions: G.constructions ?? null, grammarGaps: G.gaps ?? [], forms: new Map(Object.entries(G.forms ?? {})), spaced: G.spaced !== false, noncommercial: G.treebank && isNonCommercial(treebankLicence(G.treebank)) ? [{ what: `grammar learned from ${G.treebank}`, licence: treebankLicence(G.treebank) }] : [] }; }   // the fruit of the poison tree: what is said or made to agree by a grammar learned from non-commercial trees says so
  // how a word the table does not hold is made, as weighed beforehand, and where each form of the table was read: two files beside the grammar. Without them words are made as before and say that no source is held
  if (W.forms) { const beside = (name) => { const p = path.join(dir, `${name}-${code}.json.gz`); return existsSync(p) ? JSON.parse(gunzipSync(readFileSync(p))) : null; }; let F, T; W.filler = () => (F === undefined ? (F = openWays(W.forms, beside("slot-ways"), { also: { swap: { learn: learnMorph, form: formByAnalogy } } })) : F); W.trace = () => { if (T === undefined) { T = beside("form-sources"); if (T && T.of !== markOf(W.forms)) T = null; } return T; }; }
  grammars.set(code, W); return W;
}

/** what sort of thing a noun names, for whoever must know whether it is a person: "person" by its first sense, "either" where only another sense is one, "thing" where none is, null where nothing says. English by the
 *  noun classes (WordNet's first sense) and then the dictionary; any other language by the English the dictionary explains it in. The parser reads the definitions; nothing is typed in but the name of the class */
const natures = new Map(); let tables = null; const natureTables = () => { if (tables) return tables; const N = priorJson("noun-nature-en.json"); if (!N) throw new Error("noun-nature-en.json is not here"); const sets = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, new Set(v.split("|"))])); return (tables = { first: sets(N.nature), also: sets(N.also) }); };
async function sortsAsked({ P, dir, saying }) {
  const h = open(P, dir), all = P.entries(h), done = new Set(all.filter((e) => e.kind === "panini.senses").map((e) => e.body.ask)), out = new Map();
  for (const a of all) { if (a.kind !== "penelope.to_sense" || !a.body.sorts || done.has(a.id) || (saying && a.body.saying !== saying)) continue;
    rowsReader ??= await rowsOfFor("eng", { reader: "ours" }); if (!rowsReader?.rowsOf) throw new Error("no English reader"); const { nounClassOfLemma, paniniPriors } = await import("../reader/adapters/text/panini-roles.mjs"), priors = paniniPriors(); if (priors.gap) throw new Error(`${priors.gap}: ${priors.detail}`);
    out.set(a.id, Object.fromEntries(a.body.words.map((w) => [w, sortOf(w, a.body.language, (x) => sensesOf(x, a.body.language), { rowsOf: rowsReader.rowsOf, explains: (x) => sensesOf(x, "eng"), classOf: (x) => (x === "person" ? "person" : isGroup(x, (w) => (nounClassOfLemma(w, priors.nouns) ?? null) === "person", sensesOf(x, "eng")) ? "group" : nounClassOfLemma(x, priors.nouns) ?? null) })]))); natures.set(a.id, Object.fromEntries(a.body.words.map((w) => [w, natureOf(w, a.body.language, (x) => sensesOf(x, a.body.language), { rowsOf: rowsReader.rowsOf, nature: natureTables() })]))); }
  return out;
}
/** what a noun's explanation names, read by the reader: [{ word, upos, told }] */
const namedBy = (rowsOf) => {
  // A noun's explanation names something. Where the reader took it for a sentence ("student person attending lectures", "fisher a person engaged in fishing"), what it names is its first noun that no small word
  // leads to and that is not told off the noun right after it (penelope organs/names-of.mjs heads reads a noun's explanation the same way)
  const kin = (r) => String(r.deprel).split(":")[0], named = (rows) => rows.find((r, i) => r.upos === "NOUN" && !rows.some((x) => x.head === r.id && kin(x) === "case") && !(kin(r) === "compound" && rows[i + 1]?.id === r.head));
  const heads = (gloss) => { const rows = rowsOf(gloss), top = rows.find((r) => r.head === 0), root = top?.upos === "VERB" ? named(rows) ?? top : top; return root ? [root, ...rows.filter((r) => r.head === root.id && ["conj", "appos", "parataxis"].includes(kin(r)))].map((r) => ({ word: String(r.lemma).toLowerCase(), upos: r.upos, told: rows.filter((x) => x.upos === "PRON" && rows.some((v) => v.id === x.head && v.head === r.id && kin(v) === "acl")).map((x) => String(x.lemma).toLowerCase()) })) : []; };
  return heads;
};
/** what in nature a noun names, for a text that speaks for more than people (pharos lib/core-texts.mjs speaksFor): { is, some, says }. is: "animal", "plant", "object" (a river, a hill) or "substance" by its first meaning, some: by another
 *  of its meanings only, both by the file WordNet keeps it in (reader/priors-shipped/noun-nature-en.json); says: the English words its first explanation names it by, itself among them where it is English ("civil": civilian) */
export function natureOf(word, language, sensesOf, { rowsOf, nature }) {
  // what the dictionary adds in brackets ("cat (unspecified gender)") is about the word; and a noun explained by one word is explained by a noun ("lake"), whatever the reader makes of a word standing alone
  const named = namedBy(rowsOf), heads = (gloss) => { const bare = gloss.split("(")[0].trim() || gloss, one = bare.split(" ").length === 1; return one ? [{ word: bare.toLowerCase(), upos: "NOUN" }] : named(bare); }, first = (w, d = 0) => { const s = sensesOf(w).find((x) => ["noun", "name"].includes(x.pos) && (x.glosses.length || x.of.length)); return !s ? null : s.of.length && d < 2 ? first(s.of[0], d + 1) ?? s.glosses.at(-1) ?? null : s.glosses.at(-1) ?? null; }, base = (w) => { const s = sensesOf(w).find((x) => x.pos === "noun"); return s?.of.length ? String(s.of[0]).toLowerCase() : w; };
  const g = first(word), own = language === "eng" ? [word, base(word)] : [], says = [...new Set([...own, ...(g ? heads(g).filter((h) => h.upos === "NOUN").map((h) => h.word) : [])])], at = (table, list) => list.flatMap((w) => Object.keys(table).filter((k) => table[k].has(w)));
  const mine = own.length ? own : says.slice(0, 1), is = at(nature.first, mine)[0] ?? null, some = [...new Set([...at(nature.also, mine), ...(is ? [] : at(nature.first, says))])].filter((k) => k !== is); return { is, some, says };
}
/** a noun that names a group ("company", "tribe"; tables/noun-groups-eng.json, WordNet's own sorting, which the noun classes had put with persons). "People" is the plural of a word for a person, by the dictionary, and stays one */
let groups = null;
export function isGroup(w, isPerson, told, G = null) { G ??= groups ??= new Set(JSON.parse(readFileSync(new URL("../tables/noun-groups-eng.json", import.meta.url), "utf8")).words); return G.has(w) && !told.some((s) => (s.pos === "noun" || s.pos === "name") && s.of.some((o) => !G.has(o) && isPerson(o))); }
/** "group" (classOf) is never a person said for sure: what is done to a company may be done to nobody. It is "either" */
export function sortOf(word, language, sensesOf, { rowsOf, classOf, explains = null }) {
  const heads = namedBy(rowsOf);
  // "one who claims", "someone who sits": the head is no noun, and what it is, its own explanation says ("some person"), or that of the small word that takes it up ("what person or people")
  const small = (w) => (explains?.(w) ?? []).filter((s) => s.pos === "pron" && s.glosses.length).slice(0, 1).some((s) => classOf(heads(s.glosses.at(-1))[0]?.word) === "person"), person = ({ word: w, upos, told }) => classOf(w) === "person" || (["PRON", "NUM"].includes(upos) && [w, ...told].some(small));
  const nouns = (w, d = 0) => sensesOf(w).filter((s) => s.pos === "noun" || s.pos === "name").flatMap((s) => (s.of.length && d < 2 ? s.of.flatMap((o) => nouns(o, d + 1)) : s.glosses.length ? [s.glosses.at(-1)] : [])), cap = (w) => w[0].toUpperCase() + w.slice(1), by = (nouns(word).length ? nouns(word) : nouns(cap(word))).slice(0, 12).map((g) => { const H = heads(g); return H.some(person) ? true : H.some((x) => classOf(x.word) === "group") ? "group" : false; }), own = language === "eng" ? classOf(word) : null;
  if (own === "person" || ((!own || own === "group") && by[0] === true)) return "person"; if (own === "group") return "either"; if (by.some(Boolean)) return "either"; return own || by.length ? "thing" : null;
}
/** what a saying stands for, by the dictionary's explanations (organs/stands-for.mjs): where a `penelope.to_sense` says `stands`, a blob of what is looked for, nameless with the words to meet it by. The English reader is loaded only where the dictionary has an entry to walk from */
async function standsAsked({ P, dir, saying }) {
  const h = open(P, dir), all = P.entries(h), done = new Set(all.filter((e) => e.kind === "panini.senses").map((e) => e.body.ask)), out = new Map(), NEEDS = Symbol("the English reader");
  for (const a of all) { if (a.kind !== "penelope.to_sense" || !a.body.stands || done.has(a.id) || (saying && a.body.saying !== saying)) continue; const { against, given } = JSON.parse(P.getBlob(h, a.body.stands).toString("utf8"));
    // EVERY READING IS KEPT TILL ONE CLOSES: a first saying is taken to be in the device's language ("Mort aux tyrans !" on an English machine). Where that language makes nothing of it, and by its words alone another outweighs all the rest
    // together and does make a call of it, that one is what it was said in (`language` on the answer)
    const own = a.body.language, other = async () => { const { weighWords, likeliest } = await import("../reader/organs/word-weights.mjs"), x = likeliest(weighWords(a.body.said, { listed: await listedIn() }), {}); return x && x.weight > 0.5 && x.language !== own ? x.language : null; };
    for (const language of [own, null]) { const l = language ?? await other(); if (!l) break; const got = await standsIn(a, l, { against, given }); if (l === own) { out.set(a.id, got); if (got) break; } else if (got?.call != null) out.set(a.id, { ...got, language: l }); }
    if (a.body.told && !out.get(a.id)?.reach?.length) { const r = await foundIn(a, { against, given }); if (r) out.set(a.id, { ...(out.get(a.id) ?? {}), ...r }); }
    { const got = out.get(a.id), open = got?.call != null || got?.reach?.length ? openBefore(P, h, all, a) : null; if (open) got.fills = open; } }
  return out;
  // LOOKED UP ELSEWHERE: what pages say of the phrase, each walked as an explanation of the dictionary's is (organs/said-of.mjs). Said by itself, such a phrase is given to be taken up: a call for what it stands for
  async function foundIn(a, held) { const told = JSON.parse(P.getBlob(h, a.body.told).toString("utf8")); if (!told.length) return null; const { rowsOf, classOf } = await englishReader(), english = (w) => sensesOf(w, "eng"), NAME = "gorpblik", walk = (g) => standsFor(NAME, { language: "eng", senses: (w) => (w === NAME ? [{ pos: "phrase", glosses: [g], of: [], tags: [] }] : english(w)), english, rowsOf, classOf, ...held });
    const r = saidOf(told, a.body.phrase ?? a.body.said, { rowsOf, english, walk }); return r.reach.length ? { of: r.reach[0].path?.[0] ?? null, call: 1, reach: r.reach, alias: r.alias, looked: r.pages, ...(r.is ? { is: r.is } : {}), unread: false } : r.is ? { is: r.is, looked: r.pages } : null; }
  async function englishReader() { rowsReader ??= await rowsOfFor("eng", { reader: "ours" }); if (!rowsReader?.rowsOf) throw new Error("no English reader"); const { nounClassOfLemma, paniniPriors } = await import("../reader/adapters/text/panini-roles.mjs"), priors = paniniPriors(); if (priors.gap) throw new Error(`${priors.gap}: ${priors.detail}`); const seen = new Map(); return { rowsOf: (t) => { if (!seen.has(t)) seen.set(t, rowsReader.rowsOf(t)); return seen.get(t); }, classOf: (x) => (x === "person" ? "person" : isGroup(x, () => false, []) ? "group" : nounClassOfLemma(x, priors.nouns) ?? null) }; }
  async function standsIn(a, language, { against, given }) {
    const ask = (rowsOf, classOf) => standsFor(a.body.said, { language, dative: a.body.dative ?? [], wished: a.body.wished ?? [], senses: (w) => sensesOf(w, language), english: (w) => sensesOf(w, "eng"), rowsOf, classOf, against, given });
    try { return ask(() => { throw NEEDS; }, () => { throw NEEDS; }); } catch (e) { if (e !== NEEDS) throw e;
      const { rowsOf, classOf } = await englishReader(); return ask(rowsOf, classOf); } }
}
/** the reading in which somebody else is told of saying what is not said there, in the saying just before this one's by the same asker, or earlier in this same one: its entry | null (organs/left-open.mjs) */
let talkVerbs = null;
function openBefore(P, h, all, a) {
  const at = all.findIndex((e) => e.id === a.body.saying), s = all[at]; if (!s) return null; const was = all.slice(0, at).findLast((e) => e.kind === "instance.saying" && e.body.source === s.body.source), read = (id) => all.filter((e) => e.kind === "panini.sentence_read" && e.body.saying === id && e.body.records).sort((x, y) => x.body.n - y.body.n);
  const own = read(s.id), n = own.findIndex((e) => String(e.body.text).trim() === String(a.body.said).trim()), before = [...(was ? read(was.id) : []), ...(n > 0 ? own.slice(0, n) : [])];
  talkVerbs ??= new Set(JSON.parse(fs.readFileSync(new URL("../tables/saying-verbs-eng.json", import.meta.url), "utf8")).verbs);
  for (const e of before.reverse()) { const l = e.body.language, r = JSON.parse(P.getBlob(h, e.body.records).toString("utf8")), saying = sayingBy({ meanings: (w) => sensesOf(w, l), english: (w) => sensesOf(w, "eng"), verbs: talkVerbs }), own = (w) => (l === "eng" && talkVerbs.has(w)) || saying(w);
    for (const rec of [r].flat()) { const rows = (rec.surface?.lines ?? []).map((x) => String(x).split("\t")).filter((c) => /^\d+$/.test(c[0])).map((c) => ({ id: Number(c[0]), form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: Number(c[6]), deprel: c[7] })); if (leftOpen(rows, { saying: own })) return e.id; } } // regex-ok: a word's number in the reader's own rows
  return null;
}
/** how the dictionary explains the doings asked about, read (organs/doing-told.mjs): where a `penelope.to_sense` says `doings` */
let explains = null;
async function doingsAsked({ P, dir, saying }) {
  const h = open(P, dir), all = P.entries(h), done = new Set(all.filter((e) => e.kind === "panini.senses").map((e) => e.body.ask)), out = new Map();
  for (const a of all) { if (a.kind !== "penelope.to_sense" || !a.body.doings || done.has(a.id) || (saying && a.body.saying !== saying)) continue; explains ??= await rowsOfWithPaniniRoles("eng", { wiktionary: false }); if (!explains?.rowsOf || explains.gap || explains.paniniGap) throw new Error("no English reader"); const cell = (x) => (x == null || x === "" ? "_" : String(x));
    const record = (text) => { const rows = explains.rowsOf(text); return toEot({ lines: rows.map((r) => [r.id, r.form, r.lemma, r.upos, r.xpos, r.feats, r.head, r.deprel, "_", "_"].map(cell).join("\t")), text, sentId: "s", tokens: rows.map((r) => ({ ...r, feats: cell(r.feats), deprel: String(r.deprel), deps: "_" })), empty: [] }, { language: "eng" }); };
    out.set(a.id, doingTold({ words: a.body.words, language: a.body.language, sensesOf, record })); }
  return out;
}
// what kinds the words janus asked about are said to be (organs/dictionary-kinds.mjs): read before the asks are answered, the parser being loaded once
async function kindsAsked({ P, dir, saying }) {
  const h = open(P, dir), all = P.entries(h), done = new Set(all.filter((e) => e.kind === "panini.senses").map((e) => e.body.ask)), out = new Map();
  for (const a of all) {
    if (a.kind !== "janus.to_sense" || !a.body.kinds?.length || a.body.language !== "eng" || done.has(a.id) || (saying && a.body.saying !== saying)) continue;
    rowsReader ??= await rowsOfFor("eng", { reader: "ours" }); if (!rowsReader?.rowsOf) throw new Error("no English reader");
    sensesOf("a", "eng"); // opens the dictionary
    out.set(a.id, kindClosure(a.body.kinds, { resolve: (w) => pack.resolve(w, { lang: "en", learn: false }), rowsOf: rowsReader.rowsOf }));
  }
  return out;
}

// the dictionary's senses, off the pack this reader is handed (WIKTIONARY_PACK, a data file); nothing is learned into it and nothing beside it is read
let pack = null, stemsOf = null; const sensed = new Map();
function openPack() {
  if (!process.env.WIKTIONARY_PACK) throw new Error("the dictionary did not open: WIKTIONARY_PACK is not set");
  if (!pack) { const none = path.join(path.dirname(process.env.WIKTIONARY_PACK), "none-such"); try { pack = new Dictionary({ pack: process.env.WIKTIONARY_PACK, learned: none, changed: none, delta: none }); } catch (e) { throw new Error(`the dictionary did not open: ${String(e?.message ?? e).slice(0, 120)}`); } }
  return pack;
}
/** the languages a word's entries make it a word of: an entry as a name makes it none of theirs, and `names` says that it is listed as one */
export const listedAs = (entries, stems) => { const words = entries.filter((e) => e.p !== "name"); return Object.assign(new Set(words.flatMap((e) => stems.get(e.c) ?? [])), { names: words.length < entries.length }); };
/** form → the languages the dictionary lists it in, for word-weights.mjs. Handed no dictionary (WIKTIONARY_PACK unset) the counts stand alone. (7 languages of everyday sentences held out: right
 *  language 94.2% with it and 92.9 without where talks change, 93.8 and 89.5 where they do not; before 2026-12-29, 62.9 and 67.2) */
async function listedIn() {
  if (!process.env.WIKTIONARY_PACK) return null; const D = openPack();
  if (!stemsOf) { const { heardStems } = await import("../reader/organs/word-weights.mjs"); stemsOf = new Map(); for (const x of heardStems()) { const c = giverCode(x); stemsOf.set(c, [...(stemsOf.get(c) ?? []), x]); } }
  return (f, form) => listedAs([...new Set([f, form])].flatMap((w) => D.resolve(w, { learn: false }).entries ?? []), stemsOf);
}
function sensesOf(word, language) {
  openPack();
  const k = `${language}|${word}`; if (!sensed.has(k)) { const at = { lang: giverCode(language) ?? language, learn: false }, low = pack.resolve(word, at), risen = low.found ? null : `${[...word][0]?.toLocaleUpperCase() ?? ""}${[...word].slice(1).join("")}`;
    // asked in small letters; a language that writes its nouns with a capital files them so ("Prozent"), and it is looked for there where the small one is not held
    const own = risen && risen !== word ? pack.resolve(risen, at) : low, all = pack.resolve(word, { lang: "mul", learn: false }); // what the dictionary holds as every language's ("mul": signs, ×) is this one's too
    // where the language has an entry of its own only the signs are added to it: English has a letter "x", and "x" is still another writing of × ("12 x 5")
    const es = own.found ? [...own.entries, ...(all.found ? all.entries.filter((x) => x.p === "symbol") : [])] : all.found ? all.entries : [];
    sensed.set(k, es.length ? es.flatMap((x) => (x.s ?? []).map((s) => ({ pos: x.p, glosses: s.g ?? [], of: s.of ? [s.of] : [], tags: s.tags ?? [], ...(s.gaps ? { gaps: s.gaps } : {}) }))) : []); } // gaps: something in the explanation did not come through (a template dropped, its brackets with it)
  return sensed.get(k);
}

/** each word asked, and each base form its senses name, with what `sensesOf` says of it. A Map while it is filled: a word may be "constructor" or "__proto__" */
export function sensesFor(words, sensesOf) {
  const got = new Map();
  for (const w of words) { const s = sensesOf(w); got.set(w, s); for (const o of s.flatMap((x) => x.of)) { const b = String(o).toLowerCase(); if (!got.has(b)) got.set(b, sensesOf(b)); } }
  return Object.fromEntries(got);
}
/** answerAsks({ P, dir, saying }) → how many asks were answered: every ask with no answer (of that saying, when one is named) */
export function answerAsks({ P, dir, saying = null, kindsRead = new Map(), sortsRead = new Map(), doingsRead = new Map(), standsRead = new Map() }) {
  const h = open(P, dir), all = P.entries(h), done = new Set(all.filter((e) => Object.values(ASKS).includes(e.kind)).map((e) => e.body.ask)); let n = 0;
  for (const a of all) {
    if (!ASKS[a.kind] || done.has(a.id) || (saying && a.body.saying !== saying)) continue; let body;
    try {
      if (a.kind === "penelope.to_record") body = { record: toEot(a.body.doc, { language: a.body.language }) };
      else if (a.kind === "janus.to_sense" || a.kind === "penelope.to_sense") { const got = sensesFor(a.body.words, (w) => sensesOf(w, a.body.language)); body = { language: a.body.language, senses: P.putBlob(h, Buffer.from(JSON.stringify(got))), ...(sortsRead.has(a.id) ? { sorts: sortsRead.get(a.id), ...(natures.has(a.id) ? { nature: natures.get(a.id) } : {}) } : {}), ...(doingsRead.has(a.id) ? { doings: P.putBlob(h, Buffer.from(JSON.stringify(doingsRead.get(a.id)))) } : {}), ...(standsRead.has(a.id) ? { stands: standsRead.get(a.id) } : {}), ...(kindsRead.has(a.id) ? { kinds: P.putBlob(h, Buffer.from(JSON.stringify(kindsRead.get(a.id)))) } : {}) }; }
      else if (a.kind === "janus.to_letters") { const { tables: L, noncommercial } = lettersOf(); if (!L.length) throw new Error("no word prior to count letters from"); const made = (b) => (P.putMade ?? P.putBlob)(h, b); /* the same word lists give the same bytes: kept once for all talks, and made again when gone (pharos lib/pieces.mjs) */ body = { ...taint({ noncommercial }), tables: L.map(({ bits, ...m }) => ({ ...m, size: bits.length })), bits: made(gzipSync(Buffer.concat(L.map((m) => m.bits)), { level: 6 })), words: made(gzipSync(Buffer.from(JSON.stringify(wordsOf(L.map((m) => m.language)))), { level: 6 })) }; }
      else if (a.kind === "penelope.to_word_for") body = wordFor(a.body.language, a.body.said);
      else if (a.kind === "penelope.to_say") { const W = grammar(a.body.language);
        if (W.gap) body = { text: null, gaps: [W] };
        else if (W.noncommercial.length && !nonCommercial()) body = { refused: `left out in commercial mode: ${W.noncommercial.map((x) => x.what).join(", ")}` };
        else { const gaps = [...W.grammarGaps], wrote = []; body = gaps.some((g) => g.gap === "treebank_has_no_lemmas") ? { text: null, gaps } : { text: realizeRecord(a.body.record, { forms: W.forms, params: W.order, pairs: W.pairs, context: W.context, spaced: W.spaced, gaps, part: a.body.part === true, met: a.body.met === true, filler: W.filler(), sources: wrote }), gaps, words: sourcesOf(wrote, { forms: W.forms, filler: W.filler(), trace: W.trace() }), ...taint(W) }; } }
      else { const W = grammar(a.body.language); if (!W.constructions) body = { refused: "no_constructions" }; else if (W.noncommercial.length && !nonCommercial()) body = { refused: `left out in commercial mode: ${W.noncommercial.map((x) => x.what).join(", ")}` }; else { const rows = a.body.rows.map((r) => ({ ...r })), changed = a.body.turn ? turnPersons(rows, W.constructions) : agreeFrom(rows, a.body.subject, W.constructions); body = { rows, changed, ...(a.body.turn ? { turned: true } : {}), ...taint(W) }; } }
    } catch (e) { body = { refused: String(e?.message ?? e).slice(0, 200) }; }
    P.weave(h, { cell: KINDS[ASKS[a.kind]], kind: ASKS[a.kind], addr: `answer:${a.id}`, of: [a.id], body: { ask: a.id, ...(a.body.saying ? { saying: a.body.saying } : {}), ...JSON.parse(JSON.stringify(body)) } }); n++;
  }
  return n;
}

// THE ROWS OF WHAT WAS SAID, for a door that asks what a saying is (2026-12-27): the same rows rowsOfFor gives, made here so that no other process has to hold a reader of its own.
// WHAT IT WAS TAKEN FOR IS WHAT IS READ (2027-01-02): where Penelope took a sentence up by its second reading ("Who paintd the Mona Lisa": painted; penelope.before, `taken`), the rows are of that, for what is looked up is looked up by them; `text` says
// which words they are of, and `typed` what was said. Until then the guess stood on the log and everything after it searched for "paintd".
/** meantBy(text, befores) -> the saying with each sentence taken up put where it was said, or the saying itself */
export const meantBy = (text, befores) => { let at = 0, out = ""; for (const b of [...befores].sort((x, y) => x.n - y.n)) { const i = text.indexOf(b.text, at); if (i < 0) continue; const t = b.taken?.length === 1 ? b.taken[0]?.text : null; out += text.slice(at, i) + (t ?? b.text); at = i + b.text.length; } return out + text.slice(at); };
let rowsReader = null;
export async function rowsSaying({ P, dir, saying }) {
  const h = open(P, dir), all = P.entries(h), s = all.find((e) => e.id === saying && e.kind === "instance.saying"); if (!s) throw new Error("no such saying on the log (instance.saying)");
  if (all.some((e) => e.kind === "panini.rows" && e.body.saying === saying)) return 0;
  rowsReader ??= await rowsOfFor("eng", { reader: "ours" }); if (!rowsReader?.rowsOf) throw new Error("no English reader");
  const befores = all.filter((e) => e.kind === "penelope.before" && e.body.saying === saying), taken = meantBy(s.body.text, befores.map((e) => e.body)), asked = questionWithin(taken, rowsReader.rowsOf(taken)) /* "tell me who painted it" asks who painted it */, text = asked ?? taken, typed = text === s.body.text ? null : s.body.text;
  P.weave(h, { cell: KINDS["panini.rows"], kind: "panini.rows", addr: `rows:${saying}`, of: [saying, ...(typed === null ? [] : befores.filter((e) => e.body.taken?.some(Boolean)).map((e) => e.id))], body: { saying, text, ...(typed === null ? {} : { typed }), rows: P.putBlob(h, Buffer.from(JSON.stringify(rowsReader.rowsOf(text)))), ...taint({ noncommercial: rowsReader.grammar?.model?.noncommercial }) } }); return 1;
}

// A CHANGE OF LANGUAGE (owner, 2026-12-27). `heard`: how likely each word of the saying is in each language, for khôra to notice where it changes. `rivals`: each passage she was startled by is then read
// under every language still in the running (and the one she was reading), each reading kept with its weight as rivals (`reading`, the slot Penelope's readings organ takes). The languages are taken by weight
// until RIVAL_MASS of it is covered, RIVAL_MOST at most (a bound on cost); the others stay on the startle with their weights, unparsed, and can be read later.
const RIVAL_MASS = 0.95, RIVAL_MOST = 3;
export async function wordWeights({ P, dir, saying }) {
  const h = open(P, dir), all = P.entries(h), s = all.find((e) => e.id === saying && e.kind === "instance.saying"); if (!s) throw new Error("no such saying on the log (instance.saying)");
  if (all.some((e) => e.kind === "panini.word_weights" && e.body.saying === saying)) return 0;
  const { weighWords } = await import("../reader/organs/word-weights.mjs"), w = weighWords(s.body.text, { listed: await listedIn() }), { stemOf } = await import("../reader/the-fold/language-grammar.js"), local = s.body.locale?.tag ? stemOf(new Intl.Locale(s.body.locale.tag).language) : null;
  P.weave(h, { cell: KINDS["panini.word_weights"], kind: "panini.word_weights", addr: `word_weights:${saying}`, of: [saying], body: { saying, weights: P.putBlob(h, Buffer.from(JSON.stringify(w))), words: w.words.length, languages: w.languages.length, ...(local ? { local } : {}) } }); return 1;
}
// A PASSAGE ALREADY HEARD IS READ AGAIN IN A LANGUAGE A LATER ONE BRINGS UP (2026-12-29), when the two share a word and it may be that language at all (RIVAL_LEAST): "¿Canta Jorge?" may be Italian, and
// what follows if it is cannot be said while "Jorge canta." was read only as English, Spanish and Portuguese.
const RIVAL_LEAST = 0.01, formsOf = (text, cut) => new Set(cut(text).map((w) => w.form.toLowerCase()));
export async function readRivals({ P, dir, saying }) {
  const h = open(P, dir), all = P.entries(h), passages = all.filter((e) => e.kind === "khora.startle" && e.body.saying === saying && !e.body.back); let n = 0;
  for (const p of passages) {
    const of = `${saying}:${p.body.at[0]}-${p.body.at[1]}`; if (all.some((e) => e.kind === "reading" && e.body.of === of)) continue;
    const take = []; let mass = 0; for (const x of p.body.to) { if (take.length >= RIVAL_MOST || mass >= RIVAL_MASS) break; take.push(x); mass += x.weight; }
    if (!take.some((x) => x.language === p.body.from)) take.push(p.body.to.find((x) => x.language === p.body.from) ?? { language: p.body.from, weight: 0 });
    n += await readUnder({ P, h, all, p, take });
    const { wordsAt } = await import("../reader/organs/word-weights.mjs"), mine = formsOf(p.body.text, wordsAt);
    for (const q of all.filter((e) => e.kind === "khora.startle" && e.body.source === p.body.source && e.body.saying !== saying && !e.body.back && [...formsOf(e.body.text, wordsAt)].some((f) => mine.has(f)))) {
      const done = new Set(P.entries(h).filter((e) => e.kind === "reading" && e.of?.includes(q.id)).map((e) => e.body.codec)), more = take.flatMap((x) => { const w = q.body.to.find((y) => y.language === x.language); return w && w.weight >= RIVAL_LEAST && !done.has(x.language) ? [w] : []; });
      if (done.size && more.length) n += await readUnder({ P, h, all, p: q, take: more, again: saying });
    }
  }
  // AND IN A LANGUAGE THE WHOLE TALK NOW SPEAKS FOR (`khora.weighed_again`, 2026-12-30), whether or not they share a word: "Clara singt." was read as English before "Marta schläft." was said
  for (const e of all.filter((x) => x.kind === "khora.weighed_again" && x.body.saying === saying)) {
    const q = all.find((x) => x.id === e.body.startle), done = new Set(P.entries(h).filter((x) => x.kind === "reading" && x.of?.includes(q.id)).map((x) => x.body.codec)), take = []; let mass = 0;
    for (const x of e.body.to) { if (take.length >= RIVAL_MOST || mass >= RIVAL_MASS) break; take.push(x.language); mass += x.weight; }
    if (!done.size && !take.includes(q.body.from)) take.push(q.body.from); // never in doubt before now: what it was read as is one of the readings
    const more = take.filter((l) => !done.has(l)).map((language) => ({ language, weight: q.body.to.find((y) => y.language === language)?.weight ?? 0 })); if (more.length) n += await readUnder({ P, h, all, p: q, take: more, again: saying });
  }
  return n;
}
/** one passage read under each language of `take`, each kept as its own `reading`. again: the later saying that brought them up */
async function readUnder({ P, h, all, p, take, again = null }) {
    const saying = p.body.saying, of = `${saying}:${p.body.at[0]}-${p.body.at[1]}`; let n = 0;
    const read = [];
    for (const x of take) { let r; try { r = await rowsOfFor(x.language); } catch (e) { r = { gap: String(e?.message ?? e).slice(0, 120) }; } read.push({ ...x, rows: r.gap || !r.rowsOf ? null : r.rowsOf(p.body.text) ?? [], gap: r.gap ? String(r.gap).slice(0, 200) : null }); }
    // AND AS EOT, the sentences that hold the passage, each read whole under each rival: rows alone are nothing to reason over. A language with no reader is a gap on the entry
    let end = 0; const s = all.find((e) => e.id === saying), hold = all.filter((e) => e.kind === "panini.sentence_read" && e.body.saying === saying).sort((a, b) => a.body.n - b.body.n)
      .filter((e) => { const at = s.body.text.indexOf(e.body.text, end); if (at < 0) return false; end = at + e.body.text.length; return at < p.body.at[1] && end > p.body.at[0]; });
    for (const x of read) { x.sentences = [];
      for (const e of hold) { let d; try { d = await readDocument(e.body.text, { language: x.language, forWhom: s.body.who ?? null }); } catch (err) { d = { gaps: [{ gap: String(err?.message ?? err).slice(0, 120) }] }; }
        x.sentences.push({ n: e.body.n, read: e.id, ...(d.eot?.length ? { records: P.putBlob(h, Buffer.from(JSON.stringify(withTimeOrder(d.eot, x.language)))) } : { gaps: (d.gaps ?? []).map((g) => g.gap) }) }); } }
    const { weighWords } = await import("../reader/organs/word-weights.mjs"), w = weighWords(p.body.text, { listed: await listedIn(), stems: read.map((x) => x.language) });
    for (const x of read) { const i = w.languages.indexOf(x.language), ownWords = w.words.filter((word) => i >= 0 && word.lp.filter((v) => v >= word.lp[i]).length === 1).map((word) => word.form);
      P.weave(h, { cell: KINDS.reading, kind: "reading", addr: `reading:${of}:${x.language}`, of: [p.id], body: { of, codec: x.language, weight: x.weight, own: ownWords.length, ownWords, guess: !again && x === read[0], ...(again ? { again } : {}), text: p.body.text, arcs: x.rows ?? [], sentences: x.sentences, ...(x.gap ? { gap: x.gap } : {}), saying } }); n++; }
    return n;
}

/** fold({ dir, stage, saying }): one stage on the log at `dir` */
// WORDS THAT ASK FOR SOMEBODY ALREADY KNOWN, IN A TALK: the asker's talk as khôra has perceived it, this saying with it, is set down as one read (`panini.read`), with what every word that could point back
// may be on and the weight left on nobody (`panini.word_links`), by the step the reader has for any text (chain/entity-read.mjs readOntoLog, over the records' own rows); then how strongly each such word is
// owed an earlier one (`panini.given_owed`, reader/organs/given-owed-step.mjs). Nothing is decided here: what is owed and not there is janus's to say. A talk read again unchanged adds nothing.
// COST, DECLARED: every saying sets the whole talk down again, so a talk of n sayings holds n reads, each longer than the last.
export async function givenOfTalk({ P, dir, saying }) {
  const h = open(P, dir), all = P.entries(h), gone = P.takenBack(all), s = all.find((e) => e.id === saying && e.kind === "instance.saying"); if (!s) throw new Error("the saying named is not on the log");
  const source = s.body.source ?? `asker:${s.body.who}`, records = all.filter((e) => e.kind === "observation" && e.by === "khora" && e.body.source === source && !gone.has(e.id) && Array.isArray(e.body.records)).flatMap((e) => e.body.records); if (!records.length) return { sentences: 0 };
  const { readOntoLog, allRowsOf } = await import("./entity-read.mjs"), { sayGivenOwed } = await import("../reader/organs/given-owed-step.mjs"), rows = records.map((r) => allRowsOf(r).filter((x) => Number.isInteger(x.id)));
  const read = readOntoLog({ P, dir, source, bytes: Buffer.from(JSON.stringify(rows)), language: giverCode(s.body.language ?? all.findLast((e) => e.kind === "panini.language" && e.body.saying === saying)?.body.language ?? "") ?? null }); sayGivenOwed({ P, dir }); return { sentences: read.sentences, words: read.words };
}
export async function fold({ dir, stage, saying = null }) {
  if (!dir) throw new Error("no log folder named"); const P = await lib(); dir = path.resolve(dir);
  if (stage === "read") { if (!saying) throw new Error("which saying is to be read was not named"); await readSaying({ P, dir, saying }); return; }
  if (stage === "words") { answerAsks({ P, dir, saying, kindsRead: await kindsAsked({ P, dir, saying }), sortsRead: await sortsAsked({ P, dir, saying }), doingsRead: await doingsAsked({ P, dir, saying }), standsRead: await standsAsked({ P, dir, saying }) }); return; }
  if (stage === "heard") { if (!saying) throw new Error("which saying's words are to be weighed was not named"); await wordWeights({ P, dir, saying }); return; }
  if (stage === "rivals") { if (!saying) throw new Error("which saying's passages are to be read was not named"); await readRivals({ P, dir, saying }); return; }
  if (stage === "rows") { if (!saying) throw new Error("which saying's rows are wanted was not named"); await rowsSaying({ P, dir, saying }); return; }
  if (stage === "owed") { const { sayOwed } = await import("../reader/organs/owed-step.mjs"); sayOwed({ P, dir }); return; } // what each doing of every reading on this log usually has: panini.owed and panini.missed, for janus to say what is empty
  if (stage === "joins") { if (!saying) throw new Error("which saying's words are to be weighed was not named"); await (await import("./talk-joins.mjs")).joinsOfSaying({ P, dir, saying }); return; }
  if (stage === "given") { if (!saying) throw new Error("which saying's talk is to be weighed was not named"); await givenOfTalk({ P, dir, saying }); return; }
  throw new Error(`the reader has no stage "${stage}"`);
}

// THE READER'S STAGES AND WHAT EACH NEEDS, its own to say (`--watch <logdir>`: it takes each up whenever the log holds what it needs, and nobody tells it; pharos lib/tend.mjs
// reads the marks). `words` is a standing stage: whatever is asked of the reader and not answered. TYPED GAP: the rows are the English reader's, so they are asked of English only.
export const STAGES = Object.freeze([
  { stage: "read", needs: [] },
  { stage: "words", answers: ASKS },
  { stage: "heard", needs: [], optional: "a change of language is not noticed:" },
  { stage: "rivals", needs: ["khora.startle", "reader.read"], optional: "a change of language is not noticed:" },
  { stage: "owed", needs: ["khora.perceive"], optional: "what a doing usually has, and what is missing here, is not written:" },
  { stage: "joins", needs: ["khora.perceive"], optional: "what this saying's words point back to is not weighed:" }, // talk-joins.mjs: the new words only, over the talk
  { stage: "rows", needs: ["penelope.say"], only: { language: "eng" }, optional: "the door reads for itself:" },
]);
// THE READER IS OPENED BEFORE ANYONE SPEAKS (2026-12-30): opening a language's reader costs 4 to 10 s (25 on a busy machine), and the first thing said waited for it. As the step starts it reads, for nobody and writing nothing,
// the last thing said here in the language it was heard in, else one word, this language's own name, in the language of this machine's locale. A saying that comes meanwhile waits no longer than it did.
export async function openAhead({ P, dir, locale = Intl.DateTimeFormat().resolvedOptions().locale }) {
  const all = P.entries(P.open(LOG, { dir, writer: "panini", members: false })), last = all.findLast((e) => e.kind === "panini.language" && e.body.language && e.body.evidence !== "host"), said = last && all.find((e) => e.id === last.body.saying)?.body.text;
  if (said) { await readDocument(said, { language: last.body.language }); return last.body.language; }
  const { stemOf } = await import("../reader/the-fold/language-grammar.js"), tag = new Intl.Locale(locale).language, language = stemOf(tag); if (!language) return null; await readDocument(new Intl.DisplayNames([tag], { type: "language" }).of(tag), { language }); return language;
}
async function watch() {
  const P = await lib(), { tend } = P;
  let over = false; process.stdin.resume(); process.stdin.on("end", () => { over = true; });
  setTimeout(() => openAhead({ P, dir: path.resolve(process.argv[3]) }).catch((e) => console.error(`the reader was not opened ahead: ${String(e?.message ?? e).slice(0, 200)}`)), 200).unref();
  await tend({ P, dir: path.resolve(process.argv[3]), part: "reader", stages: STAGES, fold, stop: () => over }); process.exit(0);
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) { // run as a command, by whatever path
  if (process.argv[2] === "--watch") await watch();
  else if (process.argv[2] === "--stay") {
    for await (const line of readline.createInterface({ input: process.stdin })) { if (!line.trim()) continue; let out; try { await fold(JSON.parse(line)); out = { done: true }; } catch (e) { out = { refused: true, why: String(e?.message ?? e).slice(0, 400) }; } process.stdout.write(JSON.stringify(out) + "\n"); }
    process.exit(0); // the instance closed the line: nothing is left to fold
  } else {
    const [dir, stage, saying] = process.argv.slice(2); if (!dir || !stage) { console.error("refused: usage: node chain/saying-read.mjs <logdir> <stage> [saying] | --stay"); process.exit(2); }
    try { await fold({ dir, stage, saying: saying ?? null }); console.log(JSON.stringify({ done: true })); process.exit(0); } catch (e) { console.log(JSON.stringify({ refused: true, why: String(e?.message ?? e).slice(0, 400) })); process.exit(2); }
  }
}
