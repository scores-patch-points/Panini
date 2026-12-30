#!/usr/bin/env node
// owed-step.mjs: PANINI'S STEP ON THE LOG FOR WHAT A DOING OWES (2026-12-25). It is given the log's folder and nothing else; it loads no other part. For every reading khôra has set on the log (an `observation`
// holding the reader's own records) it leaves two entries a document, both panini's:
//   panini.owed    (EVA·Ground)  for each doing, how strongly each slot is expected to be filled: { share, form, adds, n }. It says NOTHING of what is there. A slot whose expectation failed its own test in
//                                eval/owed is carried with `standing: "tested_failed"` and is not to be leaned on. `said_by`: which relation of the record fills which slot, so that nobody else has to know.
//   panini.missed  (EVA·Ground)  for each doing, how often this reader shows no filler where the trees have one. The reader's own fault rate, kept apart from what is owed.
// What is empty, and how surprising that is, is for janus to say (she reads these two and the observation). No word in any entry: a doing is named by its place. A doing never met still has an entry: back-off.
//   owedOfRecords(records, { language, table })   pure
//   node reader/organs/owed-step.mjs <logdir>     env: PHAROS_LIB (the log library; no default)
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import { createHash } from "node:crypto"; import { fileURLToPath, pathToFileURL } from "node:url";
import { doingKey, isDoing, owed, missRate, TIE_OF } from "../adapters/text/owed.mjs";
export const WRITER = "panini", KINDS = Object.freeze({ "panini.owed": "EVA·Ground", "panini.missed": "EVA·Ground" });
const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../tables/owed.json.gz");
let _t; export const owedTable = () => { if (_t === undefined) { if (!fs.existsSync(FILE)) _t = null; else { const raw = fs.readFileSync(FILE); _t = { ...JSON.parse(zlib.gunzipSync(raw)), hash: createHash("sha256").update(raw).digest("hex").slice(0, 16) }; } } return _t; };
const rowsOf = (rec) => (rec?.surface?.lines ?? []).map((l) => l.split("\t")).filter((c) => Number.isInteger(+c[0])).map((c) => ({ id: +c[0], form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] })), r4 = (x) => Math.round(x * 1e4) / 1e4;
export function owedOfRecords(records, { language, table = owedTable() } = {}) {
  if (!table) return { gap: "no_owed_table" }; if (!language) return { gap: "no_language" };
  const doings = [], missed = [];
  records.forEach((rec, s) => { const rows = rowsOf(rec); for (const v of rows) { if (!isDoing(v)) continue; const key = doingKey(v, rows.filter((r) => r.head === v.id)), o = owed(table, language, key), place = `s${s}t${v.id}`;
    doings.push({ place, n: Object.values(o)[0].n, slots: Object.fromEntries(table.slots.map((t) => [t, { share: r4(o[t].share), form: r4(o[t].form), adds: o[t].adds }])) }); missed.push({ place, slots: Object.fromEntries(table.slots.map((t) => [t, r4(missRate(table, language, key, t))])) }); } });
  return { counted: !!table.languages[language], standing: table.standing, doings, missed };
}
// what this step knows of the log, handed only what is new (pharos followed()); a log library without it: made from the whole log each time, with the same answer
const known = (P, h, make) => { if (typeof P.followed === "function") return P.followed(h, make); const s = make(), all = P.entries(h), gone = P.takenBack(all); for (const e of all) if (!gone.has(e.id)) s.take(e); return s; };
/** each document something new was said about, once. One that failed is left for the next time */
function* waiting(due) { for (const doc of [...due]) { due.delete(doc); let done = false; try { yield doc; done = true; } finally { if (!done) due.add(doc); } } }
const heard = () => { const obs = new Map(), said = new Map(), due = new Set(); return { obs, said, due, take(e) {
  if (e.kind === "observation" && e.by === "khora" && e.body?.doc && Array.isArray(e.body.records)) { if (!(obs.get(e.body.doc)?.at > e.at)) { obs.set(e.body.doc, e); due.add(e.body.doc); } }
  else if (e.by === WRITER && KINDS[e.kind]) said.set(e.addr, e); } }; };
/** says it of each document read since it last said it; the others are not gone through */
export function sayOwed({ P, dir }) {
  const h = P.open("reading", { dir, writer: WRITER }), T = owedTable(), out = [];
  for (const [name, cell] of Object.entries(KINDS)) if (!P.hasKind(h, name)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${name}`, body: { name, cell } });
  const K = known(P, h, heard);
  for (const doc of waiting(K.due)) { const e = K.obs.get(doc), language = e.body.language ?? e.body.records[0]?.language ?? null;
    // said already of this very observation, in this language, by this table: nothing is counted again (a log asked after every saying holds every earlier one)
    if (Object.keys(KINDS).every((kind) => { const p = K.said.get(`${kind.slice(7)}:${doc}`); return p && p.of?.[0] === e.id && p.body.language === language && p.body.table === (T?.hash ?? null); })) { for (const kind of Object.keys(KINDS)) out.push({ kind, doc, wrote: 0 }); continue; }
    const x = owedOfRecords(e.body.records, { language, table: T }), base = { doc, language, table: T?.hash ?? null, ...(x.gap ? { gap: x.gap } : { counted: x.counted }) };
    for (const [kind, body] of [["panini.owed", { ...base, standing: x.standing ?? null, said_by: TIE_OF, doings: x.doings ?? [] }], ["panini.missed", { ...base, doings: x.missed ?? [] }]]) { const addr = `${kind.slice(7)}:${doc}`, prior = K.said.get(addr);
      if (prior && prior.of?.includes(e.id) && P.canonical(prior.body) === P.canonical(body)) { out.push({ kind, doc, wrote: 0 }); continue; } P.weave(h, { cell: KINDS[kind], kind, addr, body, of: prior ? [e.id, prior.id] : [e.id] }); out.push({ kind, doc, wrote: 1, doings: body.doings.length }); } }
  return out;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const [dir] = process.argv.slice(2), lib = process.env.PHAROS_LIB; if (!dir || !lib) { console.error("refused: node reader/organs/owed-step.mjs <logdir>, with PHAROS_LIB set to the log library"); process.exit(2); }
  const P = await import(lib.startsWith("file:") ? lib : pathToFileURL(path.resolve(lib)).href); for (const o of sayOwed({ P, dir: path.resolve(dir) })) console.log(JSON.stringify(o)); }
