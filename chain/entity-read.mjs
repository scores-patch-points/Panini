#!/usr/bin/env node
// entity-read.mjs: THE READER'S STEP ON THE LOG, for every mention of a text on a nameless referent. One process, and it loads no other part. It writes what the reader read
// and what the reader offers, as entries of its own, and stops there. Khôra, Janus and Penelope each take theirs off the log with a step in their own repo, and the
// instance starts the four in turn (the hub's entity.mjs). Nothing here decides anything.
//   panini.read        (INS·Figure)  the sentences' rows (as a UD codec gave them) as EOT records, a blob; who said it; the codec they were read by
//   panini.word_links  (SIG·Ground)  what the reader offers for each pointing word, by sentence and row: the weight on each earlier row it may be on, and on "nothing"
//                                    (reader/adapters/text/word-links.js linkWords over the record's own rows; no name prior, no gender prior, no outside evidence,
//                                    nothing ruled out: declared on the entry), with the sha256 of the table it was read by. Positions and numbers only: no word,
//                                    no lemma. It rests (`of`) on the read. Whoever holds a call reads the weights here; they are handed to nobody.
// usage: node chain/entity-read.mjs <logdir> <source> <rowsfile>
// rowsfile: JSON, the sentences in order, each an array of rows { id, form, lemma, upos, feats, head, deprel } or { rows }. Run again on the same log it adds nothing.
// env: PHAROS_LIB (the log library's module, a path or a file URL) or PHAROS_REPO (its checkout); no default. PANINI_WORD_LINKS names another table, or "off" for none.
// TYPED GAP: a plain text is not read here. The reader's front door (reader/reading.js) writes no such entries yet; its member on a shared log writes `panini.read` only.
import { existsSync, readFileSync, realpathSync } from "node:fs"; import { createHash } from "node:crypto"; import { join, resolve } from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
import { toEot } from "../reader/kernel/eot-rich.js"; import { linkWords } from "../reader/adapters/text/word-links.js";
export const KINDS = Object.freeze({ "panini.read": "INS·Figure", "panini.word_links": "SIG·Ground" }), READER = "word-links.js linkWords", DECLARED = Object.freeze({ paragraphs: null, names: null, evidence: null, firm: [] });
const sha = (b) => createHash("sha256").update(b).digest("hex");

/** the content rows of one record, in written order: what its meaning layer holds (punctuation is in the surface only), each with its row's id and written form */
export function rowsOfRecord(record) {
  const idOf = new Map(Object.entries(record.surface.keyOfId).map(([id, key]) => [key, Number(id)])), form = new Map(record.surface.lines.map((l) => l.split("\t")).map((c) => [Number(c[0]), c[1]]));
  const feats = (fs) => (fs?.length ? fs.map((f) => `${f.name}=${f.value}`).join("|") : "_"), arc = new Map(record.meaning.arcs.map((a) => [a.to, a]));
  const row = (x, head, rel) => { const id = idOf.get(x.key); return { id, form: form.get(id), lemma: x.lemma, upos: x.upos, feats: feats(x.feats), head: head ? idOf.get(head) : 0, deprel: rel }; };
  return [...record.meaning.nodes.map((n) => row(n, arc.get(n.key)?.from ?? null, arc.get(n.key)?.rel ?? "dep")), ...record.meaning.markers.map((m) => row(m, m.attachedTo, m.rel))].sort((a, b) => a.id - b.id);
}

/** the sentences as written, from their rows: where a row says its place it is kept, else the words are set a space apart; then each as an EOT record */
export function recordsOf(given, source) {
  return given.map((rows, i) => { let text = ""; const R = rows.map((r) => { if (r.start == null) { const start = text.length ? text.length + 1 : 0; text += (text.length ? " " : "") + r.form; return { ...r, start, end: start + String(r.form).length }; } if (r.start > text.length) text += " ".repeat(r.start - text.length); text += r.form; return { ...r }; });
    return toEot({ tokens: R.map((r) => ({ ...r })), lines: R.map((r) => [r.id, r.form, r.lemma, r.upos, "_", r.feats ?? "_", r.head, r.deprel, "_", "_"].join("\t")), sentId: `s${i}`, text }, { language: null, source }); });
}

/** offersOf(records) → [{ s, row, nothing, possible: [{ s, row, belief }] }]: every pointing word the reader links, by sentence and row id, with all it may be on. PURE. */
export function offersOf(records) {
  const S = records.map(rowsOfRecord);
  return linkWords(S, { ...DECLARED }).map((l) => ({ s: l.s, row: S[l.s][l.k].id, nothing: l.nothing, possible: l.possible.map((c) => ({ s: c.to.s, row: S[c.to.s][c.to.k].id, belief: c.belief })) }));
}

/** readOntoLog({ P, dir, source, bytes }) → { read, links, sentences, words, table, added }: the two entries, written once. `bytes`: the rows file as handed in. */
export function readOntoLog({ P, dir, source, bytes }) {
  const h = P.open("reading", { dir, writer: "panini" }); for (const [name, cell] of Object.entries(KINDS)) if (!P.hasKind(h, name)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${name}`, body: { name, cell } });
  const given = JSON.parse(bytes.toString("utf8")).map((s) => (Array.isArray(s) ? s : s.rows)), records = recordsOf(given, source), name = sha(`${source}\0${sha(bytes)}`).slice(0, 32);
  const standing = (addr) => { let e = null; const all = P.entries(h), gone = P.takenBack(all); for (const x of all) if (x.addr === addr && x.by === "panini" && !gone.has(x.id) && !(e?.at > x.at)) e = x; return e; }; let added = 0;
  const recordsAt = P.putBlob(h, Buffer.from(JSON.stringify(records))), readBody = { source, language: null, records: recordsAt, sentences: records.length, gaps: [], codec: `rows handed in sha256:${sha(bytes).slice(0, 16)}` };
  let read = standing(`read:${name}`); if (!read || P.canonical(read.body) !== P.canonical(readBody)) { read = P.weave(h, { cell: KINDS["panini.read"], kind: "panini.read", addr: `read:${name}`, body: readBody, ...(read ? { of: [read.id] } : {}) }); added++; }
  const tableFile = process.env.PANINI_WORD_LINKS && process.env.PANINI_WORD_LINKS !== "off" ? process.env.PANINI_WORD_LINKS : fileURLToPath(new URL("../tables/word-links.json", import.meta.url)), table = process.env.PANINI_WORD_LINKS === "off" ? null : sha(readFileSync(tableFile));
  const offers = offersOf(records), linksBody = { source, read: read.addr, reader: READER, table, declared: DECLARED, sentences: records.length, words: offers.length, links: P.putBlob(h, Buffer.from(JSON.stringify(offers))) };
  let links = standing(`links:${name}`); if (!links || !links.of.includes(read.id) || P.canonical(links.body) !== P.canonical(linksBody)) { links = P.weave(h, { cell: KINDS["panini.word_links"], kind: "panini.word_links", addr: `links:${name}`, of: [read.id, ...(links ? [links.id] : [])], body: linksBody }); added++; }
  return { read: read.id, links: links.id, sentences: records.length, words: offers.length, table, added };
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) { // run as a command, by whatever path
  const [dirArg, source, file] = process.argv.slice(2), refuse = (why) => { console.error(`refused: ${why}`); process.exit(2); };
  if (!dirArg || !source || !file) refuse("usage: node chain/entity-read.mjs <logdir> <source> <rowsfile>   (khôra's, janus's and Penelope's steps are their own commands; the instance starts them in turn)");
  const lib = process.env.PHAROS_LIB ? (process.env.PHAROS_LIB.startsWith("file:") ? fileURLToPath(process.env.PHAROS_LIB) : resolve(process.env.PHAROS_LIB)) : process.env.PHAROS_REPO ? join(process.env.PHAROS_REPO, "lib/pharos.mjs") : null;
  if (!lib) refuse("set PHAROS_LIB (the log library's module) or PHAROS_REPO (its checkout): the reader holds no log library of its own"); if (!existsSync(lib)) refuse(`the log library is not at ${lib}`);
  const P = await import(pathToFileURL(lib).href), out = readOntoLog({ P, dir: resolve(dirArg), source, bytes: readFileSync(file) });
  console.log(JSON.stringify({ panini: "read", ...out }));
}
