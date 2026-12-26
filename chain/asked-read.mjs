#!/usr/bin/env node
// asked-read.mjs: THE READER'S STEP FOR WHAT ANOTHER PART ASKS IT TO READ (owner, 2026-12-25: "repos should never call each other and all just write to an instances shared pharos").
// A part that studies readings used to load this reader's code from a checkout. Now it writes what it wants read as an entry, this step reads it and writes the answer as an entry, and nobody loads anybody. One process, and it loads no other part.
//   tekne.to_read → panini.asked_read   (INS·Figure)   every ask on the log named "asked" that has no answer is answered, by an entry that rests on it and on `panini.reader`, this reader's own word for which reader it is
//     ask     { as, texts, n, language?, options?, keep? }    `texts`: a blob, a JSON list; one ask holds many texts
//     answer  { ask, as, n, reader, answers }    `answers`: a blob, a JSON list in the same order, each { v } or { gap } (why this one text was not read);  or { ask, as, reader, refused }, when the whole ask could not be done. Nothing waits for ever
//   as "grammar"    each text's rows by the front door in `language`;   "claims"  its claims. A language with no grammar here is refused
//      "plain"      each text's rows by the codec this reader holds for `language`;  "roles"   the same with the roles named (options.wiktionary)
//      "language"   what language each text is in;                                   "document" each text through the front door in `language`, with `options`; `keep` names the parts of the read wanted
//      "sentences"  each text cut in sentences;                                      "quotes"   where its quotations open and close
//      "talk"       its quotations by the marks of `language` (quote-frames.js quoteSpans): how deep each stands, and whether it is carried on into the next paragraph
//      "speakers"   who says each quotation (speakers.js speakerReferents over the read; options carry, turns, addressed);  "carried"  each sentence's givers, a quotation's speaker carried to it (carry-givers.js; options.split)
//      "context"    what a sentence's rows may depend on besides the sentence (reading.js sentenceContext): the same whatever the text, so one short text is enough to ask it
//      "eot"        each text, one sentence, by the codec with the roles named, as this reader's record in EOT (kernel/eot-rich.js toEot)
//      "sorts"      each text's words by the codec with the roles named, as [{ lemma, upos, class, slot }]: what sort of thing the noun names (panini-roles.mjs) and the slot a question word asks for (tables/ud-whslots-*), null where the reader does not say. English only: the noun classes are
//      "cells"      each text names what is wanted of this reader's cube (kernel/cube.js): "SIG·Figure" an operator and a grain, "Number=Plur" a mark of grammar, → its cell or null; "marks" every mark that has a cell, as [mark, cell]; "places" every place there is
//      "words"      each text is the NAME of a list the pack of `language` holds (report, modal, titles): the list, or null where the pack has none
// usage: node chain/asked-read.mjs <logdir>           answers what is asked, and stops
//        node chain/asked-read.mjs <logdir> --stay    goes on answering until it is stopped
// A log is one reader's: where another reader has answered on it, this step refuses, so an answer is never another reader's under this one's name. Run again it adds nothing.
// env: PHAROS_LIB (the log library's module) or PHAROS_REPO (its checkout); no default. KHORA_PRIORS_DIR, and what the front door itself is handed (reader/reading.js).
// TYPED GAPS: a parser of the asker's own naming is not read with here: a bare parser may answer nobody (the same test). --stay looks at the log a few times a second; asks are answered one after another, in the order of the log.
import fs from "node:fs"; import path from "node:path"; import { gunzipSync } from "node:zlib"; import { fileURLToPath, pathToFileURL } from "node:url"; import { sayWhich, whichReader, KIND as READER } from "./which-reader.mjs"; import { stemOf } from "../reader/the-fold/language-grammar.js";
export const ASK = "tekne.to_read", ANSWER = "panini.asked_read", CELL = "INS·Figure", LOG = "asked";
const said = (e) => String(e?.message ?? e).slice(0, 200), once = new Map(), held = (k, make) => { if (!once.has(k)) once.set(k, make()); return once.get(k); };
/** a language's rows and claims by the front door (reading.js#rowsOfFor), never by a parser of this step's own (reader/tests/one-reading.test.mjs) */
const door = (language) => held(`door ${language}`, async () => { const c = await (await import("../reader/reading.js")).rowsOfFor(stemOf(language) ?? language); if (!c.rowsOf || !c.claimsOf || c.gap) throw new Error(`no grammar here for ${language}${c.gap ? `: ${typeof c.gap === "string" ? c.gap : JSON.stringify(c.gap)}` : ""}`); return c; });
/** a text's whole read, held for the asks that follow about the same text: the last one only */
let last = null; const whole = async (t, options) => { const k = JSON.stringify([t, options]); if (last?.k !== k) last = { k, w: await (await import("../reader/reading.js")).readDocument(t, options) }; return last.w; };
/** WAYS[as](ask) → the reading of one text. What cannot be opened at all is thrown here, and the whole ask is refused */
const WAYS = {
  async grammar({ language }) { const c = await door(language); return (t) => c.rowsOf(t); },
  async claims({ language }) { const c = await door(language); return (t) => c.claimsOf(t); },
  async plain({ language }) { const c = await held(`plain ${language}`, async () => (await import("../reader/reading.js")).rowsOfFor(language)); if (!c.rowsOf || c.gap) throw new Error(JSON.stringify(c.gap ?? "no codec")); return (t) => c.rowsOf(t); },
  async roles({ language, options }) { const c = await held(`roles ${language} ${options?.wiktionary !== false}`, async () => (await import("../reader/reading.js")).rowsOfWithPaniniRoles(language, { wiktionary: options?.wiktionary !== false })); if (!c.rowsOf || c.gap || c.paniniGap) throw new Error(JSON.stringify(c.gap ?? c.paniniGap ?? "no codec")); return (t) => c.rowsOf(t); },
  async language() { const { placeLanguage } = await import("../reader/reading.js"); return (t) => placeLanguage(t); },
  async document({ language, options, keep }) { return async (t) => { const w = await whole(t, { ...(language ? { language } : {}), ...options }); return keep ? Object.fromEntries(keep.filter((k) => w[k] !== undefined).map((k) => [k, w[k]])) : w; }; },
  async sentences() { const { splitSentences } = await import("../reader/adapters/text/spans.js"); return (t) => splitSentences(t).map((x) => String(x?.text ?? x)); },
  async talk({ language }) { const { quoteSpans } = await import("../reader/adapters/text/quote-frames.js"); return (t) => quoteSpans(t, language); },
  async quotes() { const { quotesOf } = await import("../reader/adapters/text/speakers.js"); return (t) => quotesOf(t); },
  async speakers({ language, options = {} }) { const { speakerReferents } = await import("../reader/adapters/text/speakers.js"), { addressed, ...how } = options, g = addressed ? await door(language) : null; return async (t) => speakerReferents(t, await whole(t, { language }), { ...how, ...(g ? { addressed: (x) => g.rowsOf(x) } : {}) }); },
  async carried({ language, options = {} }) { const { carryGivers } = await import("../reader/organs/carry-givers.js"), g = await door("en"); return async (t) => { const w = await whole(t, { language, lexicon: "hyperlexicon", referents: true }), plain = { ...w, givers: w.givers.map((x) => ({ ...x, ladder: x.ladder.filter((c) => !c.carried) })) }; return carryGivers(t, plain, { rowsOf: g.rowsOf, ...(options.split ? { split: w.referents } : {}) }); }; },
  async context() { const { sentenceContext } = await import("../reader/reading.js"), c = await sentenceContext(); return () => c; },
  async eot({ language, options }) { const rows = await WAYS.roles({ language, options }), { toEot } = await import("../reader/kernel/eot-rich.js"), cell = (x) => (x == null || x === "" ? "_" : String(x));
    return async (t) => { const R = await rows(t); return toEot({ lines: R.map((r) => [r.id, r.form, r.lemma, r.upos, r.xpos, r.feats, r.head, r.deprel, "_", "_"].map(cell).join("\t")), text: t, sentId: "s", tokens: R.map((r) => ({ ...r, feats: cell(r.feats), deprel: String(r.deprel) })) }, { language }); }; },
  async sorts({ language, options }) { if (stemOf(language) !== "eng" && language !== "eng") throw new Error(`no noun classes here for ${language}`); const rows = await WAYS.roles({ language: "eng", options }), { paniniPriors, nounClassOfLemma } = await import("../reader/adapters/text/panini-roles.mjs"), priors = paniniPriors(); if (priors.gap) throw new Error(`${priors.gap}: ${priors.detail}`);
    const asks = JSON.parse(gunzipSync(fs.readFileSync(new URL("../tables/ud-whslots-eng.json.gz", import.meta.url)))).words;
    return async (t) => [await rows(t)].flat(3).filter(Boolean).map((r) => { const lemma = String(r.lemma).toLocaleLowerCase("en"); return { lemma, upos: r.upos, class: ["NOUN", "PROPN"].includes(r.upos) ? nounClassOfLemma(lemma, priors.nouns) ?? null : null, slot: asks[`${lemma}|${r.upos}`]?.slot ?? null }; }); },
  async cells() { const { cellOf, grammarCell, CELL_OF_GRAMMAR, algebraAddresses } = await import("../reader/kernel/cube.js");
    return (t) => (t === "places" ? algebraAddresses() : t === "marks" ? Object.entries(CELL_OF_GRAMMAR).flatMap(([f, vs]) => Object.keys(vs).map((v) => [`${f}=${v}`, grammarCell(f, v)])) : t.includes("=") ? grammarCell(...t.split("=")) : cellOf(...t.split("·"))) ?? null; },
  async words({ language }) { const { PACKS } = await import("../reader/adapters/text/grammar-packs.js"); return (name) => { const s = Object.hasOwn(PACKS[language] ?? {}, name) ? PACKS[language][name] : null; return s instanceof Set || Array.isArray(s) ? [...s] : null; }; },
};
/** openStep({ P, dir, is }) → { reader, answerAll() → how many were answered }. `is`: this reader as whichReader() says it */
export function openStep({ P, dir, is }) {
  const h = P.open(LOG, { dir, writer: "panini", members: false }), other = P.entries(h).find((e) => e.kind === READER && e.by === "panini" && e.body.stamp !== is.stamp);
  if (other) throw new Error("another reader has answered on this log: its answers would pass for this one's. Name a new log folder");
  if (!P.hasKind(h, ANSWER)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${ANSWER}`, body: { name: ANSWER, cell: CELL } });
  const reader = sayWhich({ P, dir, name: LOG, is }), done = new Set();
  async function read({ as, texts, ...more }) { const make = Object.hasOwn(WAYS, String(as)) ? WAYS[as] : null; if (!make) throw new Error(`no such way of reading: ${as}`); const list = JSON.parse(P.getBlob(h, texts).toString("utf8")), way = await make(more), out = [];
    for (const t of list) { try { out.push({ v: (await way(t)) ?? null }); } catch (e) { out.push({ gap: said(e) }); } } return out; }
  async function answerAll() { const all = P.entries(h), gone = P.takenBack(all); let n = 0; for (const e of all) if (e.kind === ANSWER && e.by === "panini" && !gone.has(e.id)) done.add(e.body.ask);
    for (const e of all) if (e.kind === ASK && !gone.has(e.id) && !done.has(e.id)) { const as = String(e.body.as); let body; try { const out = await read(e.body); body = { ask: e.id, as, n: out.length, reader: is.stamp, answers: P.putBlob(h, Buffer.from(JSON.stringify(out))) }; } catch (x) { body = { ask: e.id, as, reader: is.stamp, refused: said(x) }; }
      P.weave(h, { cell: CELL, kind: ANSWER, addr: `asked_read:${e.id}`, of: [e.id, reader.id], body }); done.add(e.id); n++; }
    return n; }
  return { reader, answerAll };
}
if (process.argv[1] && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) { // run as a command, by whatever path
  const [dir, stay] = process.argv.slice(2), refuse = (why) => { console.error(`refused: ${why}`); process.exit(2); }; if (!dir || (stay && stay !== "--stay")) refuse("usage: node chain/asked-read.mjs <logdir> [--stay]");
  const lib = process.env.PHAROS_LIB ? (process.env.PHAROS_LIB.startsWith("file:") ? fileURLToPath(process.env.PHAROS_LIB) : path.resolve(process.env.PHAROS_LIB)) : process.env.PHAROS_REPO ? path.join(process.env.PHAROS_REPO, "lib/pharos.mjs") : null;
  if (!lib) refuse("set PHAROS_LIB (the log library's module) or PHAROS_REPO (its checkout): the reader holds no log library of its own"); if (!fs.existsSync(lib)) refuse(`the log library is not at ${lib}`);
  let step; try { step = openStep({ P: await import(pathToFileURL(lib).href), dir: path.resolve(dir), is: whichReader() }); } catch (e) { refuse(said(e)); }
  let n = await step.answerAll(); console.log(JSON.stringify({ panini: "asked", reader: step.reader.id, answered: n }));
  let idle = 0; while (stay) { await new Promise((r) => setTimeout(r, idle < 250 ? 10 : 200)); n = await step.answerAll(); idle = n ? 0 : idle + 1; }
}
