// a word's place: what it does and who is by it, laid beside what someone said it is; neither is taken to be so
import test from "node:test"; import assert from "node:assert/strict"; import { cluesOf, placesOf, setDown, KIND } from "./word-places.mjs"; import { mkdtempSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import path from "node:path";
const P = process.env.PHAROS_LIB ? await import(process.env.PHAROS_LIB) : null, needs = { skip: P ? false : "PHAROS_LIB was not given" };
const text = "Naomi came. She sent servants to Moab.", L = (...c) => c.join("\t"), line = (n, w, u, h, d) => L(n, w, w === "servants" ? "servant" : w, u, "_", "_", h, d, "_", "_");
const read = { sentences: [{ text: "Naomi came.", offset: 0 }, { text: "She sent servants to Moab.", offset: 12 }], links: [["She", [12, 15], [0, 5]]], lines: [["a", [line(1, "Naomi", "PROPN", 2, "nsubj"), line(2, "came", "VERB", 0, "root"), line(3, ".", "PUNCT", 2, "punct")]], ["b", [line(1, "She", "PRON", 2, "nsubj"), line(2, "sent", "VERB", 0, "root"), line(3, "servants", "NOUN", 2, "obj"), line(4, "to", "ADP", 5, "case"), line(5, "Moab", "PROPN", 2, "obl"), line(6, ".", "PUNCT", 2, "punct")]]] };
const words = [[0, 5, "1"], [6, 10, "2"], [12, 15, "3"], [16, 20, "4"], [21, 29, "5"], [30, 32, "6"], [33, 37, "7"]];
test("its part, what it hangs from, who fills each part of it; a pronoun is the one it points to", () => {
  const at = cluesOf(text, read); assert.deepEqual(at(33, 37), { w: "moab", by: ["c:to", "m:case:to", "n:naomi", "n:sent", "n:servant", "r:obl", "shape:case", "u:PROPN", "v:obl:sent", "vc:to:sent"] });
  assert.ok(["f:nsubj:naomi", "f:obj:servant", "f:obl:moab", "fc:to:moab"].every((c) => at(16, 20).by.includes(c))); assert.equal(at(38, 60), null);
});
test("a pairing goes by its rarest word; one word paired twice is left out; what was not parsed is still counted", () => {
  const rare = (w) => ({ to: 9 })[w] ?? 1, r = placesOf({ text, read, words, rare, pairs: [{ is: "X", words: ["6", "7"] }, { is: "Y", words: ["4"] }, { is: "Z", words: ["4"] }, { is: "V", words: ["99"] }] }); assert.deepEqual(r.map((x) => [x.w, x.is, x.at]), [["moab", "X", "7"]]);
  assert.deepEqual(placesOf({ text, read: { sentences: [], lines: [], links: [] }, words, rare, pairs: [{ is: "X", words: ["5"] }] }), [{ w: "servants", f: "servants", is: "X", at: "5", p: "5", by: [] }]);
});
test("all its forms are one word, as written beside it, with the passage and the very word it stands for", () => { const [x] = placesOf({ text, read, words, rare: () => 1, passage: () => "v1", pairs: [{ is: "X", words: ["5"], o: "h9" }] }); assert.deepEqual([x.w, x.f, x.p, x.o], ["servant", "servants", "v1", "h9"]); });
test("on the log it rests on every source it came from, and one that is not registered is refused", needs, () => {
  const dir = mkdtempSync(path.join(tmpdir(), "wp-")); try { const h = P.open("reading", { dir, writer: "panini", members: false }), k = "panini.marks_source"; P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${k}`, body: { name: k, cell: "INS·Figure" } }); const id = P.weave(h, { cell: "INS·Figure", kind: k, addr: "marks_source:a", body: { id: "a", status: "open" } }).id, x = { P, dir, text: "t", voice: "a", reader: "r", rows: [] };
    assert.throws(() => setDown({ ...x, sources: ["a", "b"] }), /not registered/); assert.equal(setDown({ ...x, sources: ["a"] }).added, 1); assert.equal(setDown({ ...x, sources: ["a"] }).added, 0); assert.ok(P.entries(P.open("reading", { dir, writer: "panini", members: false })).find((e) => e.kind === KIND).of.includes(id));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
