// chain/entity-read.test.mjs — the reader's own step on a throwaway log: planted rows (as a UD codec gives them) become the reader's two entries and nothing else. It
// checks what the step must do whatever the table says: the read is there as records, each word that could point back is offered by sentence and row with everything it may be on and
// "nothing", the table's hash is on the entry, no word is in it, a second run adds nothing, and the process is handed the log library and no other part. It does not
// check whom a word is offered most: that is the table's, measured elsewhere. SKIPPED, with the need named, where no log library was handed in (PHAROS_LIB or PHAROS_REPO).
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { fileURLToPath, pathToFileURL } from "node:url";
import { offersOf, recordsOf, rowsOfRecord } from "./entity-read.mjs";
const lib = process.env.PHAROS_LIB ? (process.env.PHAROS_LIB.startsWith("file:") ? fileURLToPath(process.env.PHAROS_LIB) : path.resolve(process.env.PHAROS_LIB)) : process.env.PHAROS_REPO ? path.join(process.env.PHAROS_REPO, "lib/pharos.mjs") : null;
const skip = lib && fs.existsSync(lib) ? false : "no log library was handed in (PHAROS_LIB or PHAROS_REPO)", STEP = fileURLToPath(new URL("./entity-read.mjs", import.meta.url));
const row = (id, form, lemma, upos, feats, head, deprel) => ({ id, form, lemma, upos, feats, head, deprel });
// three planted sentences: someone gives someone a thing; a pointing word smiles; the second someone keeps a pointing word
const ROWS = [
  [row(1, "Mina", "Mina", "PROPN", "Number=Sing", 2, "nsubj"), row(2, "gave", "give", "VERB", "Mood=Ind|Number=Sing|Person=3|Tense=Past|VerbForm=Fin", 0, "root"), row(3, "a", "a", "DET", "Definite=Ind|PronType=Art", 4, "det"), row(4, "book", "book", "NOUN", "Number=Sing", 2, "obj"), row(5, "to", "to", "ADP", "_", 6, "case"), row(6, "Jonathan", "Jonathan", "PROPN", "Number=Sing", 2, "obl")],
  [row(1, "She", "she", "PRON", "Case=Nom|Gender=Fem|Number=Sing|Person=3|PronType=Prs", 2, "nsubj"), row(2, "smiled", "smile", "VERB", "Mood=Ind|Number=Sing|Person=3|Tense=Past|VerbForm=Fin", 0, "root")],
  [row(1, "Jonathan", "Jonathan", "PROPN", "Number=Sing", 2, "nsubj"), row(2, "kept", "keep", "VERB", "Mood=Ind|Number=Sing|Person=3|Tense=Past|VerbForm=Fin", 0, "root"), row(3, "it", "it", "PRON", "Case=Acc|Gender=Neut|Number=Sing|Person=3|PronType=Prs", 2, "obj")],
];
test("what the reader offers is said by sentence and row, with everything it may be on and nothing", () => {
  const records = recordsOf(ROWS, "a planted text"), offers = offersOf(records); assert.deepEqual(rowsOfRecord(records[1]).map((r) => [r.id, r.upos, r.head, r.deprel]), [[1, "PRON", 2, "nsubj"], [2, "VERB", 0, "root"]]);
  assert.deepEqual(offers.map((o) => [o.s, o.row]), [[0, 1], [0, 4], [0, 6], [1, 1], [2, 1], [2, 3]], "every word that could point back, names and nouns among them, each at its sentence and row");
  for (const o of offers) { assert.ok(o.possible.every((c) => c.s < o.s || (c.s === o.s && c.row < o.row)), "only earlier rows are offered"); assert.ok(Math.abs(o.possible.reduce((n, c) => n + c.belief, 0) + o.nothing - 1) < 1e-9, "the weights and nothing are everything"); }
});
test("planted rows onto one log: the reader's two entries, written once, by a process handed the log library and nothing else", { skip }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "entity-read-")), dir = path.join(tmp, "log"), file = path.join(tmp, "rows.json"); fs.writeFileSync(file, JSON.stringify(ROWS));
  const run = () => JSON.parse(execFileSync(process.execPath, [STEP, dir, "a planted text", file], { encoding: "utf8", env: { PATH: process.env.PATH, PHAROS_LIB: lib }, stdio: ["ignore", "pipe", "ignore"] }).split("\n").find((l) => l.startsWith("{")));
  try {
    const said = run(); assert.deepEqual([said.panini, said.sentences, said.words, said.added], ["read", 3, 6, 2]); assert.match(said.table, /^[0-9a-f]{64}$/); // regex-ok: a hash
    const P = await import(pathToFileURL(lib).href), h = P.open("reading", { dir, writer: "a-test", members: false }), mine = P.entries(h).filter((e) => !["kind", "frame"].includes(e.kind)); // the log's own protocol entries aside
    assert.deepEqual(mine.map((e) => [e.by, e.kind, e.cell]), [["panini", "panini.read", "INS·Figure"], ["panini", "panini.word_links", "SIG·Ground"]], "two entries, both the reader's, and nothing of any other part");
    const [read, links] = mine; assert.deepEqual(links.of, [read.id], "what is offered rests on the read"); assert.deepEqual([read.body.source, read.body.sentences, links.body.table, links.body.reader], ["a planted text", 3, said.table, "points-back.js pointsBack"]);
    assert.equal(JSON.parse(P.getBlob(h, read.body.records).toString("utf8")).length, 3);
    const offered = JSON.parse(P.getBlob(h, links.body.links).toString("utf8")), keys = new Set(); JSON.stringify(offered, (k, v) => (keys.add(k), v)); assert.deepEqual([...keys].filter((k) => k && Number.isNaN(Number(k))).sort(), ["belief", "kind", "nothing", "possible", "row", "s"], "positions and numbers only: no word, no lemma");
    const again = run(); assert.deepEqual([again.added, again.read, again.links], [0, said.read, said.links], "a second run adds nothing");
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
