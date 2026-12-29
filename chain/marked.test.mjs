// a file someone else marked goes on the log whole, its fields nameless, and only where its licence was read and allows it
import test from "node:test"; import assert from "node:assert/strict"; import { mkdtempSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
import { cutFile, loadMarked, mayFold, sources, statusOf, MODES } from "./marked.mjs";
const lib = process.env.PHAROS_LIB, needs = { skip: lib ? false : "PHAROS_LIB is not set" }, table = Buffer.from("k\tw\tc\tto\nn1\tab\tx\t\nn2\tcd\t\tn1\nn3\tab\ty\tn2\n");
const conllu = Buffer.from("# sent_id = 1\n1\tab\ta\tN\t_\tCase=Nom|Number=Sing\t2\tnsubj\t_\tSpaceAfter=No|odd\n2\tcd\tc\tV\t_\t_\t0\troot\t_\t_\n\n1\tab\ta\tN\t_\tNumber=Plur\t0\troot\t_\t_\n\n");
const tags = Buffer.from(`<t>\n <sentence id="1">\n  <word id="1" form="a &amp; b" postag="ns"/>\n  <word id="2" form="c" postag="vp"></word></sentence></t>\n`);
const file = (e) => ({ id: "s", name: "S", licence: "CC BY 4.0", status: "open", ...e });
test("each form comes back byte for byte, and one that does not says so", () => {
  for (const [f, b] of [["table", table], ["conllu", conllu], ["tags", tags]]) assert.equal(cutFile(b, f, "s").schema.comes_back, true, f);
  const single = cutFile(Buffer.from(`<word  id='1' form='a "b" > c' postag="n" /><word id='2' form='d'/>`), "tags", "s").schema; assert.equal(single.comes_back, true); assert.equal(single.fields.find((x) => x.place === "form").filled, 2); assert.equal(cutFile(Buffer.from("<word id=1/>"), "tags", "s").schema.comes_back, false); assert.throws(() => cutFile(table, "unheard-of", "s"));
});
test("a field is known by where it stands and how it behaves, never by what the file calls it", () => {
  const F = (b) => cutFile(b, "table", "s").schema.fields, a = F(table), b = F(Buffer.from(table.toString().replace("k\tw\tc\tto", "q\tr\ts\tt"))); assert.deepEqual(a.map((x) => x.ref), b.map((x) => x.ref)); assert.deepEqual(a.map((x) => x.names), [1, 0, 0, 0]); assert.equal(a[3].points, 1); assert.equal(a[2].filled, 2);
});
test("who is meant may stand sentences back, where a file's names never come twice", () => {
  const T = [1, 2, 3, 4, 5, 6].map((s) => `<sentence id="s${s}">${[1, 2, 3, 4].map((w) => `<token id="${s}${w}" form="f${w}"${w === 2 && s > 1 ? ` antecedent-id="${s - 1}3"` : ""}/>`).join("")}</sentence>`).join("\n"), f = cutFile(Buffer.from(T), "tags", "s").schema.fields.find((x) => x.place === "antecedent-id"); assert.equal(f.points, 1); assert.ok(f.near < 0.67, `${f.near}`);
});
test("a tag that holds several pieces, cut alike in every field, is as many rows, and comes back", () => {
  const b = Buffer.from('<verse osisID="G.1"><w lemma="b/7225" n="1.0" morph="HR/Nc" id="a">xy/z</w> <w lemma="c/d/9" morph="HV" id="b">p/q/r</w></verse>'), { schema, rows } = cutFile(b, "tags/", "s"), f = (p) => { const k = schema.fields.findIndex((x) => x.place === p); return rows.columns[k].at.map((c) => (c < 0 ? null : rows.columns[k].values[c])); };
  assert.equal(schema.comes_back, true); assert.deepEqual(f("."), ["xy", "z", "p", "q", "r"]); assert.deepEqual(f("lemma"), ["b", "7225", "c", "d", "9"]); assert.deepEqual(f("morph"), ["HR", "Nc", "HV", null, null]); assert.deepEqual(f("n"), ["1.0", null, null, null, null]);
});
test("a key a word gives twice is two fields, and neither value is lost", () => {
  const { schema, rows } = cutFile(Buffer.from("1\tab\ta\tV\t_\tPerson[obj]=1|Person[obj]=3\t0\troot\t_\t_\n\n"), "conllu", "s"), f = (p) => rows.columns[schema.fields.findIndex((x) => x.place === p)].values;
  assert.equal(schema.comes_back, true); assert.deepEqual(f("5/Person[obj]"), ["1"]); assert.deepEqual(f("5/Person[obj]#2"), ["3"]);
});
test("columns nobody named, and more columns than ten, come back whole", () => {
  const cut = (t, form) => cutFile(Buffer.from(t), form, "s").schema, l = cut("I\tO\t\n#\tO\t\n\nsaw\tEV\tx\n", "lines"); assert.equal(l.comes_back, true); assert.equal(l.n, 3); assert.equal(l.sentences, 2); assert.deepEqual(l.fields.slice(0, 3).map((f) => f.filled), [3, 3, 1]);
  const w = cut("#begin document (a b); part 0\n01 N- ab\n02 V- cd\n#end document\n", "words"); assert.equal(w.comes_back, true); assert.equal(w.n, 2);
  const p = cut("# global.columns = ID FORM LEMMA UPOS XPOS FEATS HEAD DEPREL DEPS MISC X:LINE\n1\ta\tb\tN\t_\t_\t_\t_\t_\t_\t7\tz\n\n", "conllu"); assert.equal(p.comes_back, true); assert.deepEqual(p.fields.filter((f) => Number(f.place) >= 10).map((f) => f.as), ["X:LINE", null]);
});
test("marks under another licence than their file's say so, field by field", () => {
  const f = cutFile(Buffer.from("id\tlemma\tsense\na\tb\t1.2\nc\td\t3\n"), "table", "s", [{ teller: "t", form: "table", fields: ["2"], status: "check" }]).schema.fields; assert.deepEqual(f.map((x) => x.status), [undefined, undefined, "check"]); assert.deepEqual(f[2].tellers, ["t"]);
});
test("bracketed trees, sentences in JSON, and one field to a file come back whole", () => {
  const tree = (i) => `( (META (ID a.${i}))\n  (S (${i % 2 ? "NP" : "QP"} (n dogs (lemma dog)))\n     (v ran)${i % 2 ? "" : " (v fell)"}))\n\n`, t = cutFile(Buffer.from([1, 2, 3, 4, 5].map(tree).join("")), "trees", "s"), col = (c, p) => c.rows.columns[c.schema.fields.findIndex((f) => f.place === p)];
  assert.equal(t.schema.comes_back, true); assert.equal(t.schema.n, 12); assert.equal(t.schema.sentences, 5); assert.deepEqual(col(t, "word").values, ["dogs", "ran", "fell"]); assert.deepEqual(col(t, "path").values, ["S/NP", "S", "S/QP"]); assert.deepEqual(col(t, "+/lemma").at.slice(0, 2), [0, -1]); assert.equal(t.schema.fields.find((f) => f.place === "#/ID").per, "sentence");
  const j = cutFile(Buffer.from('{"w": "a b  c .", "tag": "N V N", "says": "one two", "id": "1"}\n{"w": "d", "tag": "N", "says": "three four", "id": "2"}\n{"w": "e f", "tag": "N", "says": "five six seven", "id": "3"}\n'), "jsonl", "s"); assert.equal(j.schema.comes_back, true); assert.equal(j.schema.n, 5); assert.deepEqual(col(j, "tag").values, ["N", "V"]); assert.deepEqual(col(j, "uncut").at, [-1, -1, -1, -1, 0]); assert.ok(j.schema.fields.some((x) => x.place === "#/says"));
  // Windows line ends; a heading named otherwise for every text is one field
  const win = cutFile(Buffer.from(["X1", "X2", "X3"].map((x) => `# ${x} = text ${x}\r\n1\ta\ta\t_\tN\t_\t0\troot\t_\t_\r\n2\tb\tb\t_\tV\t_\t1\tdep\t_\t_\r\n\r\n`).join("")), "conllu", "s"); assert.equal(win.schema.comes_back, true); assert.equal(win.schema.sentences, 3); assert.deepEqual(win.schema.fields.filter((f) => f.place.startsWith("#")).map((f) => f.place), ["#/"]);
  const sl = cutFile(Buffer.from("p1/page.num a/n b//v <utt>\nc/n <utt>\n"), "slash", "s"); assert.equal(sl.schema.comes_back, true); assert.equal(sl.schema.n, 4); assert.equal(sl.schema.sentences, 2);
  // a file that names its own columns; a verb's roles, each a field that points at a word
  const up = cutFile(Buffer.from("# global.columns = ID UP:PRED UP:ARGHEADS\n" + [1, 2, 3].map((n) => `# sent_id = ${n}\n1\t_\t_\n2\t_\t_\n3\tlast.01\tA1:2|A2:1\n\n`).join("")), "conllu", "s"); assert.equal(up.schema.comes_back, true); assert.deepEqual(up.schema.fields.map((f) => f.as ?? f.place).filter((x) => /^(ID|UP|A\d)/.test(x)), ["ID", "UP:PRED", "UP:ARGHEADS", "A1", "A2"]);
  assert.equal(cutFile(Buffer.from("@config\n@fmt=x\n\n"), "tf", "s").schema.comes_back, true); // a Text-Fabric file that is all head
  const csv = cutFile(Buffer.from('ID,Words,Gloss,Says\r\n1,"a\tb","N\tV","he said ""go"", so"\r\n2,"c, d",N V,\r\n3,e,N,x\r\n'), "csv", "s"); assert.equal(csv.schema.comes_back, true); assert.equal(csv.schema.n, 5);
  // a field given twice shows nothing by agreeing with itself
  const copy = cutFile(Buffer.from('{"a": "one two three", "b": "one two three", "w": "x y", "g": "N V"}\n{"a": "four five", "b": "four five", "w": "x y z", "g": "N V N"}\n{"a": "six", "b": "six", "w": "u v", "g": "N V"}\n'), "jsonl", "s"); assert.equal(copy.schema.n, 7); assert.deepEqual(copy.schema.fields.filter((f) => !f.place.startsWith("#")).map((f) => f.place).sort(), ["g", "w"]);
  // a letter that only fills a place says nothing
  const tags = [..."sp"].flatMap((n) => [..."mfn"].flatMap((g) => [`n-${n}${g}-`, `a-${n}${g}-`, `a-${n}${g}c`]).concat([..."123"].map((q) => `v${q}${n}--`))), code = cutFile(Buffer.from("w\tpos\n" + tags.map((v, i) => `w${i}\t${v}\n`).join("")), "table", "s"), at2 = code.schema.fields.find((f) => f.place === "1@1"); assert.equal(code.schema.comes_back, true); assert.equal(at2.silent, "-"); assert.equal(code.rows.columns.find((c) => c.ref === at2.ref).at.filter((v) => v >= 0).length, 6);
  // tabs written out as a backslash and a t part the words only where the fields then agree better
  const tabs = Buffer.from('{"w": "a\\\\tb\\\\tc", "tag": "N\\\\tV\\\\tN"}\n{"w": "d\\\\te", "tag": "N\\\\tV"}\n{"w": "f", "tag": "N"}\n'), w = cutFile(tabs, "jsonl", "s"); assert.equal(w.schema.fields.length, 2); assert.equal(w.rows?.length ?? w.schema.n, 6);
  const f = cutFile(Buffer.from("@node\n@valueType=str\n\nx\ny\n7\tz\n"), "tf", "s"); assert.equal(f.schema.comes_back, true); assert.deepEqual(col(f, "value").values, ["x", "y", "z"]);
});
test("a word of ORACC's JSON: its form's fields and its own, its signs left where they are", () => {
  const b = Buffer.from(JSON.stringify({ textid: "P1", cdl: [{ node: "c", type: "sentence", cdl: [{ node: "l", frag: "a-na", id: "P1.1", f: { lang: "akk", form: "a-na", gdl: [{ v: "a" }, { v: "na" }], cf: "ana", gw: "to \"x\"" } }, { node: "d", type: "line" }, { node: "l", id: "P1.2", f: { form: "LUGAL" } }] }] }, null, 2)), { schema, rows } = cutFile(b, "cdl", "s");
  assert.equal(schema.comes_back, true); assert.equal(schema.n, 2); assert.equal(schema.sentences, 1); assert.deepEqual(schema.fields.map((f) => [f.place, f.filled]), [["node/frag", 1], ["node/id", 2], ["cf", 1], ["form", 2], ["gw", 1], ["lang", 1]].sort((x, y) => (x[0] < y[0] ? -1 : 1))); assert.deepEqual(rows.columns[schema.fields.findIndex((f) => f.place === "cf")].at, [0, -1]);
});
test("a word whose marks are tags inside it", () => {
  const { schema, rows } = cutFile(Buffer.from('<token id="t1">\n <dipl utf="Ge"/>\n <mod id="m1" ascii="Ge">\n  <lemma tag="gen" />\n  <pos tag="V" />\n </mod>\n</token>\n<token><mod id="m2" ascii="da"/></token>'), "cora", "s"); assert.equal(schema.comes_back, true); assert.equal(schema.n, 2);
  assert.deepEqual(schema.fields.map((f) => [f.place, f.filled]), [["ascii", 2], ["id", 2], ["lemma/tag", 1], ["pos/tag", 1]]); assert.deepEqual(rows.columns[2].values, ["gen"]);
});
test("a code of letters is cut into its letters; words that happen to be one length are not", () => {
  const rows = []; for (const x of "nvap") for (const y of "123-") for (const z of "sp-") rows.push(`r${rows.length}\t${x}${y}${z}\t${["Nom", "Gen", "Dat"][rows.length % 3]}`);
  const f = cutFile(Buffer.from(`id\tcode\tcase\n${rows.join("\n")}\n`), "table", "s").schema.fields; assert.deepEqual(f.map((x) => x.place), ["0", "1", "2", "1@0", "1@1", "1@2"]);
});
test("whose a mark is, field by field and book by book, and what is said of a whole sentence", () => {
  const two = Buffer.from("# source = Mark 1\n1\tab\ta\tN\t_\tCase=Nom\t0\troot\t_\t_\n\n# source = Homer 1\n1\tcd\tc\tN\t_\tCase=Acc\t0\troot\t_\t_\n2\tef\te\tN\t_\tCase=Gen\t1\tnmod\t_\t_\n\n"), { schema, rows } = cutFile(two, "conllu", "s", [{ teller: "t", form: "conllu", fields: ["2", "5/*"], where: { field: "#/source", starts: "Mark" } }]);
  const f = (place) => { const k = schema.fields.findIndex((x) => x.place === place); return [schema.fields[k], rows.columns[k]]; }; assert.deepEqual(rows.tellers, ["s", "t"]); assert.deepEqual(f("5/Case")[1].by, [[0, 1], [1, 0]]); assert.deepEqual(f("7")[1].by, [[0, 0]]); assert.deepEqual(f("2")[0].tellers, ["t", "s"]);
  assert.equal(f("#/source")[0].per, "sentence"); assert.deepEqual(f("#/source")[1].at, [0, 1, 1]);
  const verse = cutFile(Buffer.from('<verse osisID="G.1"><w lemma="7" id="a">xy</w> <w lemma="8" id="b">z</w></verse>'), "tags", "s"); assert.equal(verse.schema.comes_back, true); assert.ok(verse.schema.fields.some((x) => x.place === "." && x.filled === 2)); assert.ok(verse.schema.fields.some((x) => x.place === "#/osisID"));
});
test("a licence nobody read, or one that refuses, is folded in no mode; a non-commercial one only in its own", () => {
  for (const m of Object.keys(MODES)) { assert.equal(mayFold("open", m), true); assert.equal(mayFold("check", m), false); assert.equal(mayFold("refused", m), false); } assert.equal(mayFold("noncommercial"), true); assert.equal(mayFold("noncommercial", "commercial"), false); assert.throws(() => mayFold("open", "other"));
  for (const [l, s] of [["CC0 1.0", "open"], ["PD", "open"], ["CC BY-SA 4.0", "open"], ["CC BY-NC-SA 3.0", "noncommercial"], ["CC BY-NC-ND 4.0", "refused"], ["CC BY-ND 4.0", "refused"], ["LGPL-LR", "check"], ["", "check"], [undefined, "check"]]) assert.equal(statusOf(l), s, l);
  const all = sources(); for (const s of all.filter((x) => /-(proiel|torot|perseus)$/.test(x.id))) assert.ok(s.tellers?.some((t) => t.teller !== s.id), `${s.id}: made from another source, and does not say so`); assert.equal(new Set(all.map((s) => s.id)).size, all.length); for (const s of all) { assert.ok(["open", "noncommercial", "check", "refused"].includes(s.status), s.id); assert.ok(s.name && Array.isArray(s.languages) && s.marks.length && s.made && s.licence_read_from, s.id); if (s.status === "open") assert.ok(s.licence && !/NC|ND/.test(s.licence), s.id); if (/ND/.test(s.licence ?? "")) assert.equal(s.status, "refused"); } // regex-ok: a licence tag
});
test("the bytes are kept, loading again adds nothing, and a new cut rests on the old one", needs, async () => {
  const P = await import(lib), dir = mkdtempSync(join(tmpdir(), "marked-")), at = { P, dir, source: file({ tellers: [{ teller: "x", fields: ["2"], where: { file: "t" } }, { teller: "y", fields: ["2"], where: { file: "other" } }] }), name: "t", bytes: table };
  try { assert.equal(loadMarked(at).added, 3); assert.equal(loadMarked(at).added, 0); assert.equal(loadMarked({ ...at, source: file({ status: "check" }) }).gap, "licence_not_read");
    const seen = () => { const h = P.open("reading", { dir, writer: "panini", members: false }); return [h, P.entries(h)]; }, [h, all] = seen(), f = all.find((e) => e.kind === "panini.marked_file"); assert.ok(P.getBlob(h, f.body.bytes).equals(table));
    assert.deepEqual(all.find((e) => e.kind === "panini.marked_schema").body.fields[2].tellers, ["x"]);
    const old = all.find((e) => e.kind === "panini.marked_schema"); loadMarked({ ...at, form: "tags" }); const two = seen()[1].filter((e) => e.kind === "panini.marked_schema"); assert.equal(two.length, 2); assert.ok(two.find((e) => e.id !== old.id).of.includes(old.id));
    const other = loadMarked({ ...at, name: "u", keep: false, from: "where@commit" }); assert.equal(other.added, 2); const u = seen()[1].find((e) => e.kind === "panini.marked_file" && e.body.name === "u"), us = seen()[1].find((e) => e.id === other.schema); assert.equal(u.body.sha256.length, 64); assert.equal(u.body.bytes, undefined); assert.equal(us.body.rows, null); assert.equal(us.body.fields.length, 4);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// THE FRUIT OF THE POISON TREE (the owner, 2026-12-29): a source under a non-commercial licence says so in the words the log library's taint fold reads, and everything loaded from it rests on that;
// in commercial mode (the instance's PHAROS_MODE) it is not loaded at all
test("a non-commercial source marks its own entry, and its file and schema are found non-commercial; an open source marks nothing; commercial mode loads only the open one", needs, async () => {
  const P = await import(lib), dir = mkdtempSync(join(tmpdir(), "marked-nc-")), was = process.env.PHAROS_MODE, nc = file({ id: "n", licence: "CC BY-NC-SA 4.0", status: "noncommercial" }); if (typeof P.tainted !== "function") { rmSync(dir, { recursive: true, force: true }); return; }
  try { delete process.env.PHAROS_MODE; loadMarked({ P, dir, source: nc, name: "f", bytes: table }); loadMarked({ P, dir, source: file({ id: "o" }), name: "g", bytes: table });
    const all = P.entries(P.open("reading", { dir, writer: "looker", members: false })), T = P.tainted(all), of = (id, kind) => all.find((e) => e.kind === kind && (e.body.source === id || e.body.id === id));
    for (const k of ["panini.marks_source", "panini.marked_file", "panini.marked_schema"]) { assert.equal(T.get(of("n", k).id)?.[0].what, "marked source n", k); assert.equal(T.has(of("o", k).id), false, k); }
    process.env.PHAROS_MODE = "commercial"; assert.equal(loadMarked({ P, dir, source: nc, name: "h", bytes: table }).gap, "noncommercial_left_out_in_commercial_mode"); assert.ok(loadMarked({ P, dir, source: file({ id: "o" }), name: "h", bytes: table }).added > 0);
  } finally { if (was == null) delete process.env.PHAROS_MODE; else process.env.PHAROS_MODE = was; rmSync(dir, { recursive: true, force: true }); }
});
