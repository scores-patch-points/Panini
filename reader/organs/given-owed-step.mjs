#!/usr/bin/env node
// given-owed-step.mjs: PANINI'S STEP ON THE LOG FOR WORDS THAT ASK FOR SOMEBODY ALREADY KNOWN (2026-12-25). It is given the log's folder and nothing else; it loads no other part. For every read of the reader's
// own on the log (`panini.read`) it leaves one entry:
//   panini.given_owed  (EVA·Ground)  for each word that could point back, how strongly an earlier one is owed: { s, row, kind, share, form, adds, n }, a blob. It rests on the read alone and says NOTHING of
//                                    what stands before the word: that is `panini.word_links`, another entry. What is owed and not there is Janus's to say.
// No word in the entry: a word is named by its sentence, row and kind. The share is how often such a word was MARKED as having an earlier one; a noun the givers left unmarked counted as having none.
//   owedOfRecords(records, { language, table })   pure
//   node reader/organs/given-owed-step.mjs <logdir>     env: PHAROS_LIB (the log library; no default)
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto"; import { fileURLToPath, pathToFileURL } from "node:url";
import { pointingWords } from "../adapters/text/points-back.js"; import { givenKey, givenOwed } from "../adapters/text/given-owed.mjs";
export const WRITER = "panini", KIND = "panini.given_owed", CELL = "EVA·Ground";
const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../tables/given-owed.json"), r4 = (x) => Math.round(x * 1e4) / 1e4;
let _t; export const givenOwedTable = () => { if (_t === undefined) { if (!fs.existsSync(FILE)) _t = null; else { const raw = fs.readFileSync(FILE); _t = { ...JSON.parse(raw), hash: createHash("sha256").update(raw).digest("hex").slice(0, 16) }; } } return _t; };
const rowsOf = (rec) => (rec?.surface?.lines ?? []).map((l) => l.split("\t")).filter((c) => Number.isInteger(+c[0])).map((c) => ({ id: +c[0], form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] }));
export function owedOfRecords(records, { language = null, table = givenOwedTable() } = {}) {
  if (!table) return { gap: "no_given_owed_table" };
  const S = records.map(rowsOf), words = pointingWords(S).map((m) => { const o = givenOwed(table, language, givenKey(m)); return { s: m.r.s, row: S[m.r.s][m.r.k].id, kind: m.kind, share: r4(o.share), form: r4(o.form), adds: r4(o.adds), n: o.n }; });
  return { counted: !!table.languages[language], words };
}
export function sayGivenOwed({ P, dir }) {
  const h = P.open("reading", { dir, writer: WRITER }), all = P.entries(h), gone = P.takenBack(all), live = all.filter((e) => !gone.has(e.id) && e.by === WRITER), T = givenOwedTable(), out = [], reads = new Map();
  if (!P.hasKind(h, KIND)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${KIND}`, body: { name: KIND, cell: CELL } });
  for (const e of live) if (e.kind === "panini.read" && !(reads.get(e.addr)?.at > e.at)) reads.set(e.addr, e);
  for (const [addr, e] of reads) { const bytes = P.getBlob(h, e.body.records), language = e.body.language ?? null, x = bytes ? owedOfRecords(JSON.parse(bytes.toString("utf8")), { language, table: T }) : { gap: "records_not_in_the_log" };
    const body = { read: addr, source: e.body.source, language, table: T?.hash ?? null, ...(x.gap ? { gap: x.gap } : { counted: x.counted, words: x.words.length, owed: P.putBlob(h, Buffer.from(JSON.stringify(x.words))) }) }, at = `given_owed:${addr}`, prior = live.filter((q) => q.addr === at).at(-1);
    if (prior?.of?.includes(e.id) && P.canonical(prior.body) === P.canonical(body)) { out.push({ read: addr, wrote: 0 }); continue; }
    P.weave(h, { cell: CELL, kind: KIND, addr: at, body, of: prior ? [e.id, prior.id] : [e.id] }); out.push({ read: addr, wrote: 1, ...(x.gap ? { gap: x.gap } : { words: x.words.length }) }); }
  return out;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const [dir] = process.argv.slice(2), lib = process.env.PHAROS_LIB; if (!dir || !lib) { console.error("refused: node reader/organs/given-owed-step.mjs <logdir>, with PHAROS_LIB set to the log library"); process.exit(2); }
  const P = await import(lib.startsWith("file:") ? lib : pathToFileURL(path.resolve(lib)).href); for (const o of sayGivenOwed({ P, dir: path.resolve(dir) })) console.log(JSON.stringify(o)); }
