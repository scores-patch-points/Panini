// what a doing owes: made-up rows in no language; the key never sees a filler, the back-off never says "nothing owed", and owed, missed and empty stay apart
import test from "node:test"; import assert from "node:assert/strict";
import { doingKey, owed, notSeen, SLOTS } from "../adapters/text/owed.mjs"; import { slotStates } from "../../eval/owed/states.mjs"; import { karakaRows } from "../adapters/text/karaka-total.mjs"; import { buildOwed } from "../../scripts/build-owed.mjs"; import { rng } from "../../eval/roles/lib.mjs";
const row = (id, form, upos, head, deprel, feats = "_") => ({ id, form, lemma: form, upos, feats, head, deprel });
const can = { named: new Set(SLOTS), passives: true };
const S = [row(1, "a", "NOUN", 2, "nsubj"), row(2, "v", "VERB", 0, "root", "VerbForm=Fin"), row(3, "x", "PRON", 2, "expl"), row(4, "b", "NOUN", 2, "obj"), row(5, "h", "AUX", 2, "aux")];
test("the key is the same with every filler and its double taken out", () => { const kids = S.filter((r) => r.head === 2), bare = kids.filter((r) => r.deprel === "aux"); assert.deepEqual(doingKey(S[1], kids), doingKey(S[1], bare)); });
test("filled, empty, cannot tell", () => {
  const L = karakaRows(S, { stem: "zzz" }), a = slotStates(L, 2, can).slots; assert.equal(a["kartṛ"], "1"); assert.equal(a["karman"], "1"); assert.equal(a["kāla"], "0");
  const U = karakaRows([...S, row(6, "p", "ADP", 7, "case"), row(7, "n", "NOUN", 2, "obl")], { stem: "zzz" }), u = slotStates(U, 2, can).slots; assert.equal(u["kāla"], "?", "a filled place with no name could be the time"); assert.equal(u["karman"], "1");
  assert.equal(slotStates(L, 2, { named: new Set(["kartṛ", "karman"]), passives: true }).slots["kāla"], "?", "a slot this source never names is unknown, not empty");
  const V = karakaRows([S[0], S[1]], { stem: "zzz" }); assert.equal(slotStates(V, 2, { ...can, passives: false }).slots["kartṛ"], "?", "trees that never mark a passive do not settle whose slot a lone subject fills"); });
const made = () => { const r = rng("made"), out = {}; for (const st of ["aaa", "bbb"]) { out[st] = []; for (let i = 0; i < 1500; i++) { const w = `w${Math.floor(r() * 40)}`, take = +w.slice(1) % 2 ? 0.9 : 0.05; out[st].push({ s: `${i % 700}`.padStart(4, "0"), i: 1, w, f: "-|Fin|-|root", c: "Fin|-|root", t: `${r() < 0.7 ? 1 : 0}${r() < take ? 1 : 0}0000000`.slice(0, 9) }); } } return out; };
test("doings that take a slot are told from doings that do not; the same bytes twice", () => {
  const T = buildOwed(made(), { pull: 1 }), k = (w) => ({ word: w, form: "-|Fin|-|root", coarse: "Fin|-|root" }); assert.ok(owed(T, "aaa", k("w1"))["karman"].share > 0.7); assert.ok(owed(T, "aaa", k("w2"))["karman"].share < 0.2);
  assert.equal(JSON.stringify(T), JSON.stringify(buildOwed(made(), { pull: 1 })));
  const never = owed(T, "aaa", k("never-met"))["karman"].share, abroad = owed(T, "ccc", k("w1"))["karman"].share; for (const x of [never, abroad]) assert.ok(x > 0.05 && x < 0.95, "back-off, never nothing owed"); });
test("not seen is split into missed and truly empty", () => { const a = notSeen(0.8, 0.25), b = notSeen(0.8, 0); assert.ok(Math.abs(a.missed + a.empty - 1) < 1e-12); assert.equal(b.missed, 0); assert.ok(a.surprise < b.surprise, "a reader that misses fillers makes a gap less surprising"); });
test("with no table: a typed gap", () => assert.equal(owed(null, "aaa", {}).gap, "no_owed_table"));
import { owedOfRecords, owedTable, sayOwed } from "../organs/owed-step.mjs"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const line = (r) => [r.id, r.form, r.lemma, r.upos, "_", r.feats, r.head, r.deprel, "_", "_"].join("\t"), rec = { surface: { lines: S.map(line) } };
test("the shipped table: a doing is named by its place, a word never met is still owed something, a slot that failed its test says so", () => {
  const T = owedTable(); assert.ok(T, "tables/owed.json.gz is here"); assert.equal(T.standing.subject, "tested_failed"); assert.equal(T.standing.object, undefined);
  for (const language of ["eng", "zzz"]) { const x = owedOfRecords([rec], { language }); assert.equal(x.doings.length, 1); assert.equal(x.doings[0].place, "s0t2"); assert.equal(x.counted, language === "eng"); for (const o of Object.values(x.doings[0].slots)) assert.ok(o.share > 0 && o.share < 1); for (const m of Object.values(x.missed[0].slots)) assert.ok(m >= 0 && m <= 1); }
  assert.equal(owedOfRecords([rec], {}).gap, "no_language"); });
test("on a log: two entries a document, resting on khôra's; run again it adds nothing", { skip: process.env.PHAROS_LIB ? false : "PHAROS_LIB (the log library) is not handed in" }, async () => {
  const P = await import(process.env.PHAROS_LIB.startsWith("file:") ? process.env.PHAROS_LIB : `file://${process.env.PHAROS_LIB}`), dir = fs.mkdtempSync(path.join(os.tmpdir(), "owed-"));
  try { const k = P.open("reading", { dir, writer: "khora" }); P.weave(k, { cell: "DEF·Figure", kind: "kind", addr: "kind:observation", body: { name: "observation", cell: "INS·Figure" } }); const o = P.weave(k, { cell: "INS·Figure", kind: "observation", addr: "obs:d", body: { doc: "d", language: "eng", records: [rec] } });
    assert.deepEqual(sayOwed({ P, dir }).map((x) => x.wrote), [1, 1]); assert.deepEqual(sayOwed({ P, dir }).map((x) => x.wrote), [0, 0]);
    const all = P.entries(P.open("reading", { dir, writer: "looker" })), e = all.find((x) => x.kind === "panini.owed"); assert.equal(e.by, "panini"); assert.equal(e.cell, "EVA·Ground"); assert.ok(e.of.includes(o.id ?? all.find((x) => x.kind === "observation").id)); assert.equal(e.body.said_by.obj, "object"); } finally { fs.rmSync(dir, { recursive: true, force: true }); } });
