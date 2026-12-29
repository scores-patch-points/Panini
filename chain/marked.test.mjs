// a file someone else marked goes on the log whole, its fields nameless, and only where its licence was read and allows it
import test from "node:test"; import assert from "node:assert/strict"; import { mkdtempSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
import { cutFile, loadMarked, mayFold, sources, MODES } from "./marked.mjs";
const lib = process.env.PHAROS_LIB, needs = { skip: lib ? false : "PHAROS_LIB is not set" }, table = Buffer.from("k\tw\tc\tto\nn1\tab\tx\t\nn2\tcd\t\tn1\nn3\tab\ty\tn2\n");
const conllu = Buffer.from("# sent_id = 1\n1\tab\ta\tN\t_\tCase=Nom|Number=Sing\t2\tnsubj\t_\tSpaceAfter=No|odd\n2\tcd\tc\tV\t_\t_\t0\troot\t_\t_\n\n1\tab\ta\tN\t_\tNumber=Plur\t0\troot\t_\t_\n\n");
const tags = Buffer.from(`<t>\n <sentence id="1">\n  <word id="1" form="a &amp; b" postag="ns"/>\n  <word id="2" form="c" postag="vp"></word></sentence></t>\n`);
const file = (e) => ({ id: "s", name: "S", licence: "CC BY 4.0", status: "open", ...e });
test("each form comes back byte for byte, and one that does not says so", () => {
  for (const [f, b] of [["table", table], ["conllu", conllu], ["tags", tags]]) assert.equal(cutFile(b, f, "s").schema.comes_back, true, f);
  assert.equal(cutFile(Buffer.from(`<word id='1' form="a"/>`), "tags", "s").schema.comes_back, false); assert.throws(() => cutFile(table, "unheard-of", "s"));
});
test("a field is known by where it stands and how it behaves, never by what the file calls it", () => {
  const F = (b) => cutFile(b, "table", "s").schema.fields, a = F(table), b = F(Buffer.from(table.toString().replace("k\tw\tc\tto", "q\tr\ts\tt"))); assert.deepEqual(a.map((x) => x.ref), b.map((x) => x.ref)); assert.deepEqual(a.map((x) => x.names), [1, 0, 0, 0]); assert.equal(a[3].points, 1); assert.equal(a[2].filled, 2);
});
test("a code of letters is cut into its letters; words that happen to be one length are not", () => {
  const rows = []; for (const x of "nvap") for (const y of "123-") for (const z of "sp-") rows.push(`r${rows.length}\t${x}${y}${z}\t${["Nom", "Gen", "Dat"][rows.length % 3]}`);
  const f = cutFile(Buffer.from(`id\tcode\tcase\n${rows.join("\n")}\n`), "table", "s").schema.fields; assert.deepEqual(f.map((x) => x.place), ["0", "1", "2", "1@0", "1@1", "1@2"]);
});
test("a licence nobody read, or one that refuses, is folded in no mode; a non-commercial one only in its own", () => {
  for (const m of Object.keys(MODES)) { assert.equal(mayFold("open", m), true); assert.equal(mayFold("check", m), false); assert.equal(mayFold("refused", m), false); } assert.equal(mayFold("noncommercial"), true); assert.equal(mayFold("noncommercial", "commercial"), false); assert.throws(() => mayFold("open", "other"));
  const all = sources(); assert.equal(new Set(all.map((s) => s.id)).size, all.length); for (const s of all) { assert.ok(["open", "noncommercial", "check", "refused"].includes(s.status), s.id); assert.ok(s.name && Array.isArray(s.languages) && s.marks.length && s.made && s.licence_read_from, s.id); if (s.status === "open") assert.ok(s.licence && !/NC|ND/.test(s.licence), s.id); if (/ND/.test(s.licence ?? "")) assert.equal(s.status, "refused"); } // regex-ok: a licence tag
});
test("the bytes are kept, loading again adds nothing, and a new cut rests on the old one", needs, async () => {
  const P = await import(lib), dir = mkdtempSync(join(tmpdir(), "marked-")), at = { P, dir, source: file(), name: "t", bytes: table };
  try { assert.equal(loadMarked(at).added, 3); assert.equal(loadMarked(at).added, 0); assert.equal(loadMarked({ ...at, source: file({ status: "check" }) }).gap, "licence_not_read");
    const seen = () => { const h = P.open("reading", { dir, writer: "panini", members: false }); return [h, P.entries(h)]; }, [h, all] = seen(), f = all.find((e) => e.kind === "panini.marked_file"); assert.ok(P.getBlob(h, f.body.bytes).equals(table));
    const old = all.find((e) => e.kind === "panini.marked_schema"); loadMarked({ ...at, form: "tags" }); const two = seen()[1].filter((e) => e.kind === "panini.marked_schema"); assert.equal(two.length, 2); assert.ok(two.find((e) => e.id !== old.id).of.includes(old.id));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
