// ONE READING. Text becomes rows in one place (reader/reading.js#rowsOfFor), and a spoke takes them from its instance's hub (reader/spoke.mjs). A file that makes rows of its own fails here.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const MAKES = /\b(loadGrammar|makeGrammar|bareReader|stanzaRows|loadModelFile|analyse|analyseAttested)\s*\(/; // regex-ok: names of functions in code, not language
// the reader's own parts, and what measures or trains a parser and so must hold it bare. Nothing on this list may answer anyone
const MAY = new Map(Object.entries({
  "reader/reading.js": "the front door", "reader/adapters/text/grammar-ud.js": "the parser", "reader/adapters/text/ud-parser.js": "the parser", "reader/adapters/text/english-parser.js": "the older English parser", "scripts/rows-from.mjs": "Stanza, as the front door calls it",
  "reader/the-fold/pharos-reading.mjs": "OPEN: reads for itself; to be moved", "reader/the-fold/read-quality.mjs": "OPEN: a quality probe with its own model; to be moved",
  "reader/scripts/train-ud-language.mjs": "trains", "scripts/gold-read.mjs": "reads a gold file's sentences, for the scorers", "scripts/gold-asked.mjs": "reads the short texts of a study, for its scorer", "scripts/parser-compare.mjs": "measures parsers", "scripts/score-commercial.mjs": "measures parsers: scores old and new codecs on held-out trees, answers no one", "scripts/held-count.mjs": "measures one folder of codec files against trees whose own words are handed in: counts only, answers no one",
  "scripts/grc/train-grc.mjs": "trains", "scripts/pin-drivers/train-ud-parser-ewt.mjs": "trains, and scores what it trained", "scripts/grc/as-trained/adapters/text/ud-parser.js": "the parser as the Greek codec was trained with it, for its trainer only", "scripts/grc/as-trained/adapters/text/english-parser.js": "the same",
  "scripts/proform-table.mjs": "builds a table", "scripts/build-featctx.mjs": "builds a table", "scripts/build-word-sorts.mjs": "builds a table", "scripts/build-predicate-witness.mjs": "builds a table", "reading/part-whole.mjs": "an experiment", "reading/negation-senses/carried.mjs": "an experiment: asks the codec which words it marks, makes no rows", "reading/negation-senses/veto.mjs": "an experiment: asks the codec which words it marks, makes no rows" }));
const code = (s) => s.split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join("\n"); // regex-ok: comment marks in code
export function bypasses(root, dirs = ["reader", "chain", "scripts", "reading"]) {
  const out = [], walk = (d) => { for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) { const f = path.join(d, e.name);
    if (e.isDirectory()) { if (!["node_modules", "tests", "legacy-ported"].includes(e.name)) walk(f); } else if (/\.m?js$/.test(e.name) && !e.name.includes(".test.") && MAKES.test(code(fs.readFileSync(f, "utf8")))) out.push(path.relative(root, f)); } }; // regex-ok: file names
  for (const d of dirs) walk(path.join(root, d)); return out; }

test("no file makes rows of its own but those named here", () => assert.deepEqual(bypasses(ROOT).filter((f) => !MAY.has(f)), [], "take rows from the hub (reader/spoke.mjs), or from rowsOfFor inside Panini"));
test("the list names nothing that no longer needs naming", () => { const now = new Set(bypasses(ROOT)); assert.deepEqual([...MAY.keys()].filter((f) => !now.has(f)), []); });
test("a planted bypass is caught", () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "gate-")); fs.mkdirSync(path.join(d, "chain")); fs.writeFileSync(path.join(d, "chain/x.mjs"), "const G = await loadGrammar('en');\n// analyse(\n"); fs.writeFileSync(path.join(d, "chain/y.mjs"), "// loadGrammar('en')\n"); assert.deepEqual(bypasses(d), ["chain/x.mjs"]); });

test("denials are settled at the front door, and the reader says by what", async () => {
  const { rowsOfFor } = await import("../reading.js"), p = await rowsOfFor("eng", { reader: "ours" }); assert.ok(p.denials.codec);
  const neg = (t) => p.rowsOf(t).filter((r) => /Polarity=Neg|PronType=Neg/.test(r.feats)).map((r) => r.form); // regex-ok: UD features
  assert.deepEqual(neg("The nurse never opened the window."), ["never"]);
  assert.deepEqual(neg("The clerk not only signed the form but also filed it."), []);
  // since 2026-12-29 another language's deniers have a second witness (the dictionary's definitions); where a denial lands is still as its parser left it, and it says so
  assert.match((await rowsOfFor("deu")).denials?.gap ?? "", /as the parser left it/); // regex-ok: our own message
});

test("a denial written onto its helper is read, by the English codec every caller gets", async () => {
  const { rowsOfFor } = await import("../reading.js"), p = await rowsOfFor("eng", { reader: "ours" });
  for (const w of ["isn't", "wasn't", "hasn't", "haven't", "doesn't", "didn't", "won't", "can't", "mustn't", "hasn’t"]) assert.ok(p.rowsOf(`They ${w} read the long report.`).some((r) => /Polarity=Neg/.test(r.feats)), w); // regex-ok: UD features
});

const repo = process.env.PHAROS_REPO;
test("a reading is written to the hub once, and read from it after (lesion: without it, the parser is asked)", { skip: repo ? false : "set PHAROS_REPO" }, async () => {
  const P = await import(pathToFileURL(path.join(repo, "lib/pharos.mjs")).href), { readingSpoke, readingsIn } = await import("../spoke.mjs");
  let asked = 0; const parserFor = async (stem) => (stem === "eng" ? { by: "a parser", denials: null, rowsOf: (t) => { asked += 1; return [{ id: 1, form: t, head: 0 }]; } } : { gap: "none" });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hub-")), on = async (d) => { const h = P.open("hub", { dir: d, writer: "panini" }), s = readingSpoke({ P, h, parserFor }); await s.ready("eng"); return { h, s }; };
  const a = await on(dir); a.s.rowsOf("Go."); a.s.rowsOf("Go."); a.s.flush(); assert.equal(asked, 1);
  assert.deepEqual(readingsIn(P.entries(P.open("hub", { dir, writer: "elinor" }))).get("Go.").rows, [{ id: 1, form: "Go.", head: 0 }], "another spoke has the rows from the hub alone");
  const b = await on(dir); assert.equal(b.s.rowsOf("Go.")[0].form, "Go."); assert.equal(asked, 1, "a later run reads the hub, not the text");
  const c = await on(fs.mkdtempSync(path.join(os.tmpdir(), "hub-"))); c.s.rowsOf("Go."); assert.equal(asked, 2, "an empty hub: the parser is asked");
  c.s.rowsOf("A library's line.", "eng", { keep: false }); c.s.flush(); assert.ok(!readingsIn(P.entries(c.h)).has("A library's line."), "read, and not written");
  assert.ok((await b.s.ready("xxx")).gap); assert.throws(() => b.s.rowsOf("Go.", "xxx"), /REFUSED/); assert.throws(() => readingSpoke({}), /REFUSED/); // regex-ok: our own message
});
