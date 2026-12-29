// each new word is set down with what its own marks say of the one meant, and whether it is quoted; nobody is chosen here
import test from "node:test"; import assert from "node:assert/strict"; import { mkdtempSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
import { joinsOfSaying } from "./talk-joins.mjs"; import { recordsOf } from "./entity-read.mjs";
const lib = process.env.PHAROS_LIB;
const row = (id, form, upos, feats, head, deprel) => ({ id, form, lemma: form.toLowerCase(), upos, feats, head, deprel });
test("a word's person and number, and whether it stands in a quotation, go on the log with what it may be on", { skip: lib ? false : "PHAROS_LIB is not set" }, async () => {
  const P = await import(lib), dir = mkdtempSync(join(tmpdir(), "joins-"));
  try {
    const h = P.open("khora", { dir, writer: "khora", members: false }), kind = (name, cell) => { if (!P.hasKind(h, name)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${name}`, body: { name, cell } }); };
    for (const [k, c] of [["instance.saying", "INS·Figure"], ["panini.sentence_read", "SIG·Ground"], ["held_text", "INS·Figure"], ["observation", "INS·Figure"]]) kind(k, c);
    const saying = P.weave(h, { cell: "INS·Figure", kind: "instance.saying", addr: "saying:1", body: { source: "asker:t", who: "t", text: "x", language: "eng" } }).id;
    const read = P.weave(h, { cell: "SIG·Ground", kind: "panini.sentence_read", addr: "r:1", of: [saying], body: { saying, n: 0 } }), held = P.weave(h, { cell: "INS·Figure", kind: "held_text", addr: "h:1", of: [read.id], body: {} });
    const ME = "Case=Nom|Number=Sing|Person=1|PronType=Prs", records = recordsOf([[row(1, "I", "PRON", ME, 2, "nsubj"), row(2, "heard", "VERB", "Tense=Past|VerbForm=Fin", 0, "root"), row(3, "“", "PUNCT", "_", 5, "punct"), row(4, "I", "PRON", ME, 5, "nsubj"), row(5, "left", "VERB", "Tense=Past|VerbForm=Fin", 2, "ccomp"), row(6, "”", "PUNCT", "_", 5, "punct")]], "t");
    P.weave(h, { cell: "INS·Figure", kind: "observation", addr: "o:1", of: [held.id], body: { source: "asker:t", doc: "d", held: held.id, records } });
    joinsOfSaying({ P, dir, saying }); const words = P.entries(P.open("khora", { dir, writer: "khora", members: false })).find((e) => e.kind === "panini.talk_links").body.words, at = (n) => words.find((w) => w.at.row === n && w.at.kind === "written").says;
    for (const w of words) { const z = w.nothing * Math.E; assert.ok(Math.abs(w.undared - z / (z + 1 - w.nothing)) < 1e-9); assert.ok(w.undared >= w.nothing); } // the table's dare is -1
    assert.deepEqual(at(1), { person: "1", number: "Sing", quoted: false }); assert.deepEqual(at(4), { person: "1", number: "Sing", quoted: true });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
