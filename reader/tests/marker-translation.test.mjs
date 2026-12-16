// marker-translation.test.mjs — tables/marker-translation.json and the files that make it. Every hash in the table is recomputed here, from this repository's own files
// where they are here (the hand layers, the verbal tables) and from the table's own record where the source lives elsewhere.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sha, udFeaturePage, udFeatureList, unimorphCategories, csv, build } from "../../reading/marker-translation.mjs";
import { compose, MARKS, AXES, SLOTS, GRAINS, OPERATORS } from "../../reading/marker-layers.mjs";
import { CATEGORY, VALUE } from "../../reading/marker-crosswalk.mjs";
import { typeFigure, CARRIERS } from "../../reading/marker-typing.mjs";
import { CANDIDATES, statusOf } from "../../reading/marker-candidates.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const table = JSON.parse(fs.readFileSync(path.join(ROOT, "tables", "marker-translation.json"), "utf8"));
const rollup = (files) => sha([...files].sort((a, b) => (a.path < b.path ? -1 : 1)).map((f) => `${f.path}\t${f.sha256}`).join("\n"));

// ── fingerprints ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
test("the table's own fingerprint is the hash of the table without it", () => {
  const { fingerprint, ...rest } = table;
  assert.equal(fingerprint, sha(JSON.stringify(rest)));
});
test("each source's fingerprint is the hash of its own file list, and every source names a commit or says it has none, and a licence", () => {
  for (const s of table.sources) {
    assert.equal(s.fingerprint, rollup(s.fileHashes), s.id);
    assert.equal(s.files, s.fileHashes.length, s.id);
    assert.ok(s.licence, s.id);
    if (s.id !== "panini-featctx") assert.match(s.commit, /^[0-9a-f]{40}$/, s.id);
  }
});
test("every row names the file it came from, and that file's hash is the one the source recorded", () => {
  const by = new Map(table.sources.map((s) => [s.id, s]));
  for (const r of table.rows) {
    if (r.source.id === "marker-layers") { assert.equal(r.source.sha256, sha(fs.readFileSync(path.join(ROOT, "reading", "marker-layers.mjs"))), r.id); continue; }
    const f = by.get(r.source.id)?.fileHashes.find((x) => x.path === r.source.file);
    assert.ok(f, `${r.id}: ${r.source.file} is not in ${r.source.id}'s file list`);
    assert.equal(r.source.sha256, f.sha256, r.id);
  }
});
test("the hand layers are fingerprinted, and an edit to either without rebuilding is caught here", () => {
  for (const h of table.handLayers) assert.equal(h.sha256, sha(fs.readFileSync(path.join(ROOT, h.path))), `${h.path} changed since the table was built`);
});
test("the verbal tables the counts came from are the ones in this repository, byte for byte", () => {
  const p = table.sources.find((s) => s.id === "panini-featctx");
  assert.equal(p.files, table.languages.length);
  for (const f of p.fileHashes) assert.equal(f.sha256, sha(fs.readFileSync(path.join(ROOT, "tables", f.path))), `${f.path} changed: rebuild the table`);
});

// ── what the table holds ─────────────────────────────────────────────────────────────────────────────────────────────────────
test("every value UD's universal feature pages head is a row, and every UniMorph tag is a row exactly once", () => {
  assert.equal(table.rows.filter((r) => r.system === "Universal Dependencies" && r.kind === "value").length, 328);
  const tags = table.rows.filter((r) => r.unimorph).map((r) => `${r.unimorph.category}/${r.unimorph.tag}`);
  assert.equal(new Set(tags).size, tags.length, "a UniMorph tag appears on two rows");
  assert.equal(tags.length, 310);
});
test("a row carries marked, open or superposed on an axis and never inferred: inference arises when a figure is typed", () => {
  for (const r of table.rows) if (r.cube) for (const [a, v] of Object.entries(r.cube.axes)) {
    assert.ok(a in AXES); assert.ok(["marked", "open", "superposed"].includes(v.state), `${r.id} ${a}`);
    assert.equal(v.value === null, v.state !== "marked", `${r.id} ${a}`);
    if (v.state === "superposed") { assert.ok(v.values.length > 1, `${r.id} ${a}`); assert.ok(v.candidates.length > 0, `${r.id} ${a}`); }
  }
});
test("case endings sit on no axis; genitive and vocative type no role", () => {
  const cases = table.rows.filter((r) => r.types);
  assert.equal(cases.length, 8);
  for (const r of cases) for (const v of Object.values(r.cube.axes)) assert.equal(v.state, "open", r.id);
  assert.deepEqual(cases.filter((r) => r.types === "NO ROLE").map((r) => r.value).sort(), ["Gen", "Voc"]);
});
test("a placed row's basis is never silent, and the holocube holds only the cubes' own names", () => {
  for (const r of table.rows.filter((x) => x.cube)) {
    assert.ok(["meaning", "derived", "page", "rule", "open"].includes(r.cube.basis), r.id);
    const h = r.cube.holocube;
    assert.ok(h.slot === null || SLOTS.includes(h.slot), r.id); assert.ok(h.grain === null || GRAINS.includes(h.grain), r.id); assert.ok(h.operator === null || OPERATORS.includes(h.operator), r.id);
  }
});
test("the crosswalk names only codes the two sources hold: every pair resolved to a UD row and a UniMorph tag", () => {
  const n = Object.values(VALUE).reduce((k, v) => k + Object.keys(v).length, 0);
  assert.equal(table.rows.filter((r) => r.unimorph && r.system === "Universal Dependencies").length, n);
  for (const f of Object.keys(CATEGORY)) assert.ok(table.rows.some((r) => r.dimension === f), f);
});
test("the verbal paths nest: each is under the path with its last marked slot cleared, and the counts add up", () => {
  const set = new Set(table.paths.map((p) => p.tuple));
  for (const p of table.paths) { assert.equal(p.parentAttested, p.parent === null ? null : set.has(p.parent), p.tuple); assert.equal(p.codes.length, p.languages); }
  const v = table.verbal;
  assert.equal(v.attestedTuples, table.paths.length);
  assert.equal(v.possibleTuples, v.singleValues.reduce((n, d) => n * (d + 1), 1));
  assert.equal(table.languages.length, 38);
  assert.equal(v.conflicts, table.paths.filter((p) => p.conflicts.length).length);
});
test("WALS and Grambank features are listed and assigned to no dimension: that would be classification by name", () => {
  for (const t of table.typology) { assert.equal(t.features, t.list.length); assert.ok(t.list.every((x) => x.dimension === null)); }
});

// ── the parsers, on made-up input ────────────────────────────────────────────────────────────────────────────────────────────
test("a UD feature page gives its feature, its layer and every value it heads", () => {
  const p = udFeaturePage('---\ntitle: x\n---\n### <a name="Sing">`Sing`</a>: singular subject\n#### Examples\n### <a name="Plur">`Plur`</a>: plural subject\n', "_u-feat/Number-subj.md");
  assert.deepEqual(p, { feature: "Number", layer: "subj", values: [{ code: "Sing", gloss: "singular subject" }, { code: "Plur", gloss: "plural subject" }] });
});
test("UD's feature list merges a label listed twice and tells universal from language-specific", () => {
  const l = udFeatureList("- label: 'Number[subj]'\n  filename: 'x'\n  languages:\n  - label: 'u/feat'\n- label: 'Number[subj]'\n  filename: 'x'\n  languages:\n  - label: 'hu/feat'\n- label: 'Echo'\n  filename: 'y'\n  languages:\n  - label: 'hu/feat'\n  - label: 'cu/feat'\n");
  assert.deepEqual(l, [{ label: "Number[subj]", languages: ["hu"], universal: true }, { label: "Echo", languages: ["cu", "hu"], universal: false }]);
});
test("UniMorph's tags come out by category", () => {
  assert.deepEqual(unimorphCategories("\uFEFF# spec\ncategories:\n  Mood:\n    - IND\n    - SBJV\n  'Argument Marking':\n    - NO1S\nordering:\n  - x\n"), { Mood: ["IND", "SBJV"], "Argument Marking": ["NO1S"] });
});
test("a CSV with quoted commas, quotes and a newline inside a quote reads back whole", () => {
  assert.deepEqual(csv('ID,Name\n1,"a, b"\n2,"say ""hi"""\n3,"line\nbreak"\n'), [{ ID: "1", Name: "a, b" }, { ID: "2", Name: 'say "hi"' }, { ID: "3", Name: "line\nbreak" }]);
});
test("building from a folder that is not there refuses", () => { assert.throws(() => build({ ud: "/no/such", unimorph: "/no/such", wals: "/no/such/cldf", grambank: "/no/such/cldf" })); });

// ── nesting, and the three states ────────────────────────────────────────────────────────────────────────────────────────────
const at = (feature, code) => MARKS.find((m) => m.feature === feature && m.code === code);
test("two atoms that pull one axis opposite ways conflict, and the nested marker then fixes nothing on it", () => {
  const c = compose([at("Mood", "Ind"), at("Tense", "Fut")]);
  assert.deepEqual(c.conflicts, ["possible_actual"]); assert.deepEqual(c.fixes, {});
  assert.deepEqual(compose([at("Mood", "Ind"), at("Tense", "Past")]), { fixes: { possible_actual: 1 }, conflicts: [] });
});
const rows = new Map(table.rows.map((r) => [r.id, r]));
const look = (id) => rows.get(id);
test("no mark and no inference leaves every axis open, not blank and not guessed", () => {
  const t = typeFigure({}, look);
  for (const v of Object.values(t.axes)) assert.deepEqual(v, { state: "open", value: null, from: null });
});
test("an inference fills an open axis and says where it came from", () => {
  const t = typeFigure({ inferred: [{ axis: "possible_actual", value: 1, carrier: "default", rule: "a bare declarative reads as stated" }] }, look);
  assert.deepEqual(t.axes.possible_actual, { state: "inferred", value: 1, from: null, carrier: "default", rule: "a bare declarative reads as stated" });
});
test("a mark beats an inference: a contradicting inference is dropped and kept, an agreeing one is not needed", () => {
  const t = typeFigure({ marks: ["UD:Tense=Fut"], inferred: [{ axis: "possible_actual", value: 1, carrier: "default", rule: "r" }, { axis: "possible_actual", value: -1, carrier: "default", rule: "r" }] }, look);
  assert.equal(t.axes.possible_actual.state, "marked"); assert.equal(t.axes.possible_actual.value, -1);
  assert.deepEqual(t.dropped.map((d) => d.why), ["contradicts a mark", "already marked"]);
});
test("two inferences that disagree are both dropped and the axis stays open", () => {
  const t = typeFigure({ inferred: [{ axis: "one_many", value: 1, carrier: "word", rule: "a" }, { axis: "one_many", value: -1, carrier: "paradigm", rule: "b" }] }, look);
  assert.equal(t.axes.one_many.state, "open"); assert.equal(t.dropped.length, 2);
});
test("two marks that conflict leave the axis open and name both", () => {
  const t = typeFigure({ marks: ["UD:Mood=Ind", "UD:Tense=Fut"] }, look);
  assert.deepEqual(t.axes.possible_actual, { state: "open", value: null, from: null, conflict: ["UD:Mood=Ind", "UD:Tense=Fut"] });
});
test("an inference must name a carrier of meaning and the rule that made it", () => {
  assert.throws(() => typeFigure({ inferred: [{ axis: "one_many", value: 1, carrier: "vibes", rule: "x" }] }, look), /not a carrier/);
  assert.throws(() => typeFigure({ inferred: [{ axis: "one_many", value: 1, carrier: "word" }] }, look), /rule/);
  assert.equal(Object.keys(CARRIERS).length, 5);
});

// ── superposition and the evidence ──────────────────────────────────────────────────────────────────────────────────────────
const placed = table.rows.filter((r) => r.cube);
test("every placed row has its own placement as candidate 0, and a status computed from its evidence alone", () => {
  for (const r of placed) {
    const c = r.cube.candidates; assert.equal(c[0].id, "original", r.id);
    for (const x of c) assert.equal(x.status, statusOf(x.evidence), `${r.id} ${x.id}`);
    assert.equal(r.cube.status, c[0].status, r.id);
  }
});
test("every piece of evidence says its direction, its kind and where it came from; literature is never recorded as a measure", () => {
  for (const [id, e] of Object.entries(CANDIDATES)) for (const x of [...e.original, ...e.alternatives.flatMap((a) => a.evidence)]) {
    assert.ok(["for", "against", "neutral"].includes(x.direction), id); assert.ok(["repo-measure", "literature"].includes(x.kind), id);
    assert.ok(x.ref && x.claim, id);
    if (x.kind === "repo-measure") assert.match(x.ref, /UD-INDEPENDENCE-PREREG/, id);
    if (x.kind === "literature") assert.match(x.ref, /not read in the primary literature/, id);
  }
  assert.equal(statusOf([]), "untested");
  assert.equal(statusOf([{ direction: "for" }, { direction: "against" }]), "mixed");
});
test("a candidate table entry names a row that exists and is placed", () => {
  const ids = new Set(placed.map((r) => r.id));
  for (const id of Object.keys(CANDIDATES)) assert.ok(ids.has(id), `${id} is not a placed row`);
});
test("an axis the live candidates disagree on is superposed, including a candidate that says nothing on it; one they agree on is not", () => {
  const imp = table.rows.find((r) => r.id === "UD:Mood=Imp").cube;
  assert.deepEqual(imp.axes.possible_actual, { state: "superposed", value: null, from: null, values: [-1, null], candidates: ["original"] });
  assert.equal(imp.axes.inside_outside.state, "open");
  const sing = table.rows.find((r) => r.id === "UD:Number=Sing").cube;
  assert.equal(sing.axes.one_many.state, "marked"); assert.equal(sing.candidates.length, 1);
});
test("eleven rows hold live alternatives, and each has evidence against its original", () => {
  const multi = placed.filter((r) => r.cube.candidates.length > 1);
  assert.equal(multi.length, 11);
  for (const r of multi) assert.ok(r.cube.candidates[0].evidence.some((x) => x.direction === "against"), r.id);
});
test("Clusivity is derived, not meaning, and fixes many as well as inside or outside", () => {
  for (const [code, io] of [["In", -1], ["Ex", 1]]) {
    const m = MARKS.find((x) => x.feature === "Clusivity" && x.code === code);
    assert.equal(m.basis, "derived"); assert.deepEqual(m.fixes, { inside_outside: io, one_many: 1 });
  }
});
test("a superposed row types as open on the axis and names the rows whose candidates would narrow it; a mark on the axis still wins", () => {
  const t = typeFigure({ marks: ["UD:Person=1"] }, look);
  assert.deepEqual(t.axes.inside_outside, { state: "open", value: null, from: null, superposed: ["UD:Person=1"] });
  const t2 = typeFigure({ marks: ["UD:Person=1", "UD:Number=Plur"] }, look);
  assert.equal(t2.axes.one_many.state, "marked"); assert.equal(t2.axes.inside_outside.state, "open");
  const t3 = typeFigure({ marks: ["UD:Tense=Past"], inferred: [{ axis: "inside_outside", value: 1, carrier: "default", rule: "r" }] }, look);
  assert.equal(t3.axes.inside_outside.state, "inferred");
});
