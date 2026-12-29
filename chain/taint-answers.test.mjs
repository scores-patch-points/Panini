// taint-answers.test.mjs: THE FRUIT OF THE POISON TREE in the reader's answers to other parts (chain/saying-read.mjs answerAsks). An answer made with a grammar learned from non-commercial trees says
// so; in commercial mode it is refused, and says why. The grammar file is made by hand: nothing here says how well anything is said.
import test from "node:test"; import assert from "node:assert/strict"; import { spawnSync } from "node:child_process"; import { mkdtempSync, writeFileSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import path from "node:path"; import { gzipSync } from "node:zlib"; import { fileURLToPath } from "node:url";
const lib = process.env.PHAROS_LIB, needs = { skip: lib ? false : "PHAROS_LIB is not set" }, HERE = fileURLToPath(new URL(".", import.meta.url));
const code = `const P = await import(process.env.PHAROS_LIB), { answerAsks } = await import("./saying-read.mjs"), dir = process.env.DIR, h = P.open("khora", { dir, writer: "penelope", members: false });
for (const k of ["penelope.to_agree"]) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: "kind:" + k, body: { name: k, cell: "INS·Figure" } });
const ask = (language) => P.weave(h, { cell: "INS·Figure", kind: "penelope.to_agree", addr: "ask:" + language, body: { language, rows: [{ id: 1, form: "a", upos: "NOUN", feats: "_", head: 0, deprel: "root" }], subject: 1 } }).id, a = ask("hbx"), b = ask("opx");
answerAsks({ P, dir }); const all = P.entries(P.open("khora", { dir, writer: "looker", members: false })), T = typeof P.tainted === "function" ? P.tainted(all) : new Map(), of = (id) => all.find((e) => e.body?.ask === id);
console.log(JSON.stringify({ nc: { said: of(a).body.noncommercial?.[0]?.what ?? null, refused: of(a).body.refused ?? null, tainted: T.has(of(a).id) }, open: { said: of(b).body.noncommercial ?? null, refused: of(b).body.refused ?? null, tainted: T.has(of(b).id) } }));`;
function run(mode) { const dir = mkdtempSync(path.join(tmpdir(), "taint-ans-")), priors = mkdtempSync(path.join(tmpdir(), "taint-pri-")); try {
  for (const [c, tb] of [["hbx", "UD_Hebrew-HTB"], ["opx", "UD_English-EWT"]]) writeFileSync(path.join(priors, `ud-grammar-${c}.json.gz`), gzipSync(JSON.stringify({ schema: "x", code: c, treebank: tb, order: {}, forms: {}, constructions: {} })));
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", code], { cwd: HERE, encoding: "utf8", env: { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !["PHAROS_MODE", "PANINI_MODE", "PHAROS_MEMBERS"].includes(k))), DIR: dir, KHORA_PRIORS_DIR: priors, FOLD_UD_CODECS: priors, ...(mode ? { PHAROS_MODE: mode } : {}) } });
  assert.equal(r.status, 0, r.stderr.slice(-600)); return JSON.parse(r.stdout.trim().split("\n").at(-1)); } finally { rmSync(dir, { recursive: true, force: true }); rmSync(priors, { recursive: true, force: true }); } }
test("non-commercial mode: an answer made with a grammar learned from non-commercial trees says so and is found tainted; one from trees that may be released says nothing", needs, () => {
  const r = run(null); assert.deepEqual(r.nc, { said: "grammar learned from UD_Hebrew-HTB", refused: null, tainted: true }); assert.deepEqual(r.open, { said: null, refused: null, tainted: false });
});
test("commercial mode: the first is refused, and says why; the second is answered as before", needs, () => {
  const r = run("commercial"); assert.match(r.nc.refused, /left out in commercial mode: grammar learned from UD_Hebrew-HTB/); assert.equal(r.nc.said, null); assert.deepEqual(r.open, { said: null, refused: null, tainted: false }); // regex-ok: our own message
});
