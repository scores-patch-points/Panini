// cut-pieces.test.mjs — WHOLE-PIECE CUTTING (ud-tokenizer.js cutWhole, ud-tokenize.js tokenizeWith, scripts/build-cut-pieces.mjs). The tables here are planted, small and made up:
// what is tested is the one search, not any language. The pieces tables on file are checked for what they must say about themselves.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import zlib from "node:zlib"; import { fileURLToPath } from "node:url";
const HOME = fs.mkdtempSync(path.join(os.tmpdir(), "cut-pieces-")); fs.mkdirSync(path.join(HOME, "nc")); process.env.FOLD_FEATCTX_DIR = HOME;   // a table home of our own, named before the reader looks
const { loadPieces, slipsOf, cutWhole, clustersOf, UD_PIECES_SCHEMA } = await import("../adapters/text/ud-tokenizer.js"), { loadTokenizer, tokenizeWith } = await import("../adapters/text/ud-tokenize.js");
const TABLES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "tables");
const prior = (sha) => ({ schema: "UDTokenizer@1", mwt: {}, abbrev: [], words: [], punctRuns: [], hyphenClitics: [], splitHyphens: true, segmenter: null, ...(sha ? { source: { treebank: "planted", file: "planted.conllu", sha256: sha } } : {}) });
const table = (pieces, more = {}) => ({ schema: UD_PIECES_SCHEMA, licence: "CC0", cutter: { sha256: "planted-a" }, charRms: 0, scale: 0, opens: {}, pieces, ...more });
const forms = (tok, text) => tokenizeWith(tok, text).map((t) => t.form);
// a made-up language: an article written onto its noun with a hyphen, a word of two written parts, a particle written onto the word after it
const T = table({ "ta-": [60, 0, 60], "kor": [9, 8, 0], "mel": [7, 5, 0], "suno": [12, 0, 0], "vi": [40, 2, 0], "suno vi": [25, 0, 0], "b": [80, 0, 80], "olen": [6, 4, 0], "bolen": [5, 0, 0], ".": [90, 90, 0], "qa": [1, 0, 0], "zzu": [1, 1, 0] });
const withT = loadTokenizer(prior(), { pieces: T }), without = loadTokenizer(prior(), { pieces: null });

test("with no table the cut is the present cut", () => {
  assert.equal(without.pieces, null);
  assert.deepEqual(forms(without, "ta-kor suno vi."), ["ta", "-", "kor", "suno", "vi", "."]);
  assert.equal(loadTokenizer(prior()).pieces, null, "a prior that records no fitting file is paired with no table");
});
test("a piece written onto its neighbour is cut off whole, a met word or a never-met one after it", () => {
  assert.deepEqual(forms(withT, "ta-kor"), ["ta-", "kor"]);
  assert.deepEqual(forms(withT, "ta-wumbe"), ["ta-", "wumbe"]);
  assert.deepEqual(tokenizeWith(withT, "ta-kor").map((t) => [t.start, t.end]), [[0, 3], [3, 6]]);
});
test("a word the trees write with a space inside is one piece, however many spaces the text has", () => {
  assert.deepEqual(forms(withT, "suno vi ."), ["suno vi", "."]);
  assert.deepEqual(tokenizeWith(withT, "suno   vi").map((t) => [t.form, t.start, t.end]), [["suno vi", 0, 9]]);
  assert.deepEqual(forms(withT, "suno ta-mel vi"), ["suno", "ta-", "mel", "vi"]);
});
test("a joined particle is cut off a word, and not off a word met whole more often", () => {
  assert.deepEqual(forms(withT, "bkor"), ["b", "kor"]);
  const often = loadTokenizer(prior(), { pieces: table({ ...T.pieces, "bolen": [500, 0, 0] }) });
  assert.deepEqual(forms(often, "bolen"), ["bolen"]);
});
test("a cut never falls inside one written cluster", () => {
  const acute = "\u0301", P = loadTokenizer(prior(), { pieces: table({ "e": [500, 0, 500], "a": [500, 500, 0], "ke": [50, 0, 50], "m": [50, 50, 50] }) });
  for (const text of [`ke${acute}ma`, `e${acute}a e${acute}`, `m${acute}m${acute}m`, "\ud83d\udc69\u200d\ud83d\udc67e"]) {
    const places = new Set([...clustersOf(text).map((c) => c.index), text.length]);
    for (const t of tokenizeWith(P, text)) assert.ok(places.has(t.start) && places.has(t.end), `${JSON.stringify(text)}: ${t.start}-${t.end}`);
  }
});
test("capital letters decide nothing: the same places are cut in the same text written large", () => {
  for (const text of ["ta-kor suno vi .", "bolen ta-wumbe", "suno ta-mel vi"]) assert.deepEqual(tokenizeWith(withT, text.toUpperCase()).map((t) => [t.start, t.end]), tokenizeWith(withT, text).map((t) => [t.start, t.end]));
});
test("no character of the text is lost or added, and the same text gives the same bytes twice", () => {
  let x = 20261225; const rnd = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296, bits = ["ta-", "kor", "mel", "suno", "vi", "b", "olen", "zzu", "qa", "wumbe", ".", " ", " ", "-", "'"];
  for (let i = 0; i < 200; i++) { const text = Array.from({ length: 1 + Math.floor(rnd() * 9) }, () => bits[Math.floor(rnd() * bits.length)]).join(""), a = tokenizeWith(withT, text), squeeze = (s) => s.split(" ").join("");
    assert.equal(squeeze(a.map((t) => t.form).join("")), squeeze(text)); assert.equal(JSON.stringify(tokenizeWith(withT, text)), JSON.stringify(a));
    for (let k = 1; k < a.length; k++) assert.ok(a[k].start >= a[k - 1].end, "words follow one another"); }
});
test("a written word the table opens is read as its parts, which share its span", () => {
  const P = loadTokenizer(prior(), { pieces: table({ ...T.pieces, "kom": [30, 0, 0] }, { opens: { kom: ["ko_", "_am"] } }) });
  assert.deepEqual(tokenizeWith(P, "suno kom").map((t) => [t.form, t.start, t.end]), [["suno", 0, 4], ["ko_", 5, 8], ["_am", 5, 8]]);
});
test("the present cut is a counted witness: where the trees never cut inside its words, a word is not split by pieces that happen to spell it", () => {
  const pieces = { ...T.pieces, "kor": [9, 8, 0], "mel": [7, 5, 3] }, free = loadTokenizer(prior(), { pieces: table(pieces) }), held = loadTokenizer(prior(), { pieces: table(pieces, { sites: { space: [1000, 1000], present: [0, 1e12], inside: [0, 1e12] } }) });
  assert.deepEqual(forms(free, "melkor"), ["mel", "kor"]);
  assert.deepEqual(forms(held, "melkor"), ["melkor"]);
});
test("what the present cutter cut is joined again only by a counted piece: a mark written onto a word stays cut off, though the trees' own text always spaces its marks", () => {
  // these trees never show a mark joined to a word (their text is written "kor ." with a space), and never cut where the present cutter cuts with no space
  const spaced = loadTokenizer(prior(), { pieces: table({ "kor": [90, 0, 0], "mel": [70, 0, 0], ".": [900, 0, 0], "?": [90, 0, 0], ",": [500, 0, 0], "ta-": [60, 0, 60] }, { sites: { space: [5000, 5000], present: [0, 500], inside: [0, 50000] } }) });
  assert.deepEqual(forms(spaced, "mel kor."), ["mel", "kor", "."]);
  assert.deepEqual(forms(spaced, "mel, kor?"), ["mel", ",", "kor", "?"]);
  assert.deepEqual(forms(spaced, "wumbe?"), ["wumbe", "?"], "nor is a mark joined to a word never met");
  assert.deepEqual(forms(spaced, "ta-kor."), ["ta-", "kor", "."], "while a counted piece still joins the hyphen the present cutter cut off");
});
test("a run of figures never met is not cut into the shorter runs that were", () => {
  // figures are a small share of what the trees hold, as in any text; the shorter runs were met, the longer never
  const P = loadTokenizer(prior(), { pieces: table({ "5": [100, 0, 0], "999": [2, 0, 0], "20": [30, 0, 0], "24": [9, 0, 0], "1998": [36, 0, 0], "2001": [12, 0, 0], "1987": [1, 0, 0], "350": [1, 0, 0], "42": [1, 0, 0], "17": [1, 0, 0], "kor": [9000, 4000, 0], "mel": [7000, 3000, 0], "suno": [1, 0, 0], "olen": [1, 1, 0], "b": [3000, 0, 3000] }, { sites: { space: [5000, 5000], present: [400, 500], inside: [800, 10000] } }) });
  assert.deepEqual(forms(P, "kor 5999 mel 2024"), ["kor", "5999", "mel", "2024"]);
  assert.deepEqual(forms(P, "bkor 1998"), ["b", "kor", "1998"], "while a joined particle is still cut off a word");
});
test("cutWhole: a tie goes to the present cut; with nothing to go on the present cut stands", () => {
  const P = loadPieces(table({ "x": [1, 0, 0] })), base = [{ form: "ab", start: 0, end: 2 }, { form: "cd", start: 3, end: 5 }];
  assert.deepEqual(cutWhole("ab cd", base, P), base);
  assert.deepEqual(cutWhole("", [], P), []);
  assert.equal(loadPieces({ schema: "Other@1", pieces: {} }), null);
});
test("a table is paired with a cutter's prior by the fitting file the prior records, and by nothing else; a non-commercial table is found in nc/", () => {
  const write = (dir, name, t) => fs.writeFileSync(path.join(dir, name), zlib.gzipSync(JSON.stringify(t)));
  write(HOME, "ud-pieces-xxa.json.gz", table({ "ta-": [60, 0, 60], "kor": [9, 8, 0] }, { cutter: { sha256: "planted-a" } }));
  write(path.join(HOME, "nc"), "ud-pieces-xxb.json.gz", table({ "ta-": [60, 0, 60], "kor": [9, 8, 0] }, { cutter: { sha256: "planted-b" }, licence: "CC BY-NC-SA 4.0", noncommercial: true }));
  write(HOME, "ud-pieces-xxc.json.gz", { schema: "Other@1", cutter: { sha256: "planted-c" }, pieces: { "ta-": [60, 0, 60] } });
  assert.deepEqual(forms(loadTokenizer(prior("planted-a")), "ta-kor"), ["ta-", "kor"]);
  assert.deepEqual(forms(loadTokenizer(prior("planted-b")), "ta-kor"), ["ta-", "kor"]);
  assert.deepEqual(forms(loadTokenizer(prior("planted-c")), "ta-kor"), ["ta", "-", "kor"], "another schema is no table");
  assert.deepEqual(forms(loadTokenizer(prior("planted-z")), "ta-kor"), ["ta", "-", "kor"], "a prior fitted on another file has no table");
});
test("every pieces table on file says where it came from; non-commercial ones are apart and say so; no control is on file", () => {
  const read = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(f))), list = (d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.startsWith("ud-pieces-") && f.endsWith(".json.gz")).sort().map((f) => path.join(d, f)) : []);
  const open = list(TABLES), apart = list(path.join(TABLES, "nc")), keys = new Set();
  for (const f of [...open, ...apart]) { const t = read(f); assert.equal(t.schema, UD_PIECES_SCHEMA, f); for (const k of ["what", "recipe", "from", "licence"]) assert.equal(typeof t[k], "string", `${f}: ${k}`);
    assert.ok(t.cutter?.sha256 && t.counted?.sha256 && t.counted.sentences > 0, `${f}: the fitting file of its cutter and what was counted`); assert.ok(!keys.has(t.cutter.sha256), `${f}: two tables for one prior`); keys.add(t.cutter.sha256);
    assert.equal(t.control, undefined, `${f}: a dealt control is never on file`); assert.ok(t.sites && Array.isArray(t.scaleGrid) && t.scaleGrid.includes(t.scale), `${f}: its scale is one of the grid it records`);
    const P = loadPieces(t); assert.ok(P.map.size + P.slips.size === t.kinds && t.kinds > 0, f); for (const c of Object.values(t.pieces)) assert.ok(c.length === 3 && c[0] >= 1 && c[1] <= c[0] && c[2] <= c[0], f); }
  for (const f of open) { const t = read(f); assert.ok(t.licence.split(" + ").every((l) => l.startsWith("CC BY-SA ") || l.startsWith("CC BY ") || l.startsWith("CC0")), `${f}: ${t.licence}`); assert.notEqual(t.noncommercial, true, f); }
  for (const f of apart) { const t = read(f); assert.ok(t.licence.startsWith("CC BY-NC-SA "), `${f}: ${t.licence}`); assert.equal(t.noncommercial, true, f); assert.ok(String(t.licenceNotice).includes("Non-commercial"), f); }
});
test("where the trees' own text spaces its marks, a word met now and then with the period on it is a slip: in real writing the period is the sentence's; one met so more often than not is an abbreviation", () => {
  const spaced = { "etu": [50, 0, 0], "etu.": [2, 0, 0], "prov.": [9, 0, 0], "prov": [1, 0, 0], ".": [90, 0, 0], "kor": [9, 0, 0] }; assert.deepEqual(slipsOf(spaced), ["etu."]); assert.deepEqual(slipsOf({ ...spaced, ".": [90, 88, 0] }), [], "joined marks are read as they were");
  const tok = loadTokenizer({ ...prior(), abbrev: ["etu.", "prov."] }, { pieces: table(spaced) }); assert.deepEqual(forms(tok, "kor etu."), ["kor", "etu", "."]); assert.deepEqual(forms(tok, "prov. kor"), ["prov.", "kor"]); });
