// what is learned is kept and taken back unchanged, and a changed file is refused
import run from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { pathToFileURL } from "node:url";
import { admission } from "./admission.mjs";
import { store } from "./habits-store.mjs";
// admission learns over khora's judgment of who takes part: a khora checkout is handed in (KHORA_HOME), with no default; without it these tests are skipped
const KHORA = process.env.KHORA_HOME;
const { beingsOf } = KHORA ? await import(pathToFileURL(path.join(path.resolve(KHORA), "spine/beings.mjs")).href) : {};
const test = KHORA ? run : (name) => run(name, { skip: "no khora checkout given (KHORA_HOME)" }, () => {});
const row = (id, form, upos, head, deprel, feats = "_") => ({ id, form, lemma: form, upos, feats, head, deprel });
const sentences = [{ order: 0, rows: [row(1, "dogs", "NOUN", 2, "nsubj"), row(2, "chase", "VERB", 0, "root", "VerbForm=Fin"), row(3, "cats", "NOUN", 2, "obj"), row(4, "today", "ADV", 2, "advmod")] }];
const d = { sents: [{ text: "dogs chase cats today", toks: [], lines: ["1\tdogs\t_\t_\t_\t_\t_\t_\t_\tEntity=(e1--1)", "2\tchase\t_\t_\t_\t_\t_\t_\t_\t_", "3\tcats\t_\t_\t_\t_\t_\t_\t_\tEntity=(e2--1)", "4\ttoday\t_\t_\t_\t_\t_\t_\t_\t_"] }] };
d.sents[0].toks = d.sents[0].lines.map((l) => { const f = l.split("\t"); return { id: f[0], form: f[1] }; });
const words = (list) => list.map((m) => m.row).join(",");

test("the marked heads are learned as mentions, and a saved habit admits the same", () => {
  const A = admission(beingsOf), h = A.learn(Array(20).fill({ sentences, d }));
  assert.equal(words(h.admit(sentences, "x")), "1,3");
  assert.deepEqual(A.load(JSON.parse(JSON.stringify(h.saved()))).admit(sentences, "x"), h.admit(sentences, "x"));
});

test("a kept habit names its licence and is refused when its bytes change", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "habits-")), corpus = path.join(root, "CorpusX"); fs.mkdirSync(corpus); fs.writeFileSync(path.join(corpus, "README.md"), "License: CC BY-NC-SA 4.0\n");
  const S = store(path.join(root, "kept"), corpus), e = S.save("verbs", { verbs: ["say"] }, { train: "t", heldOut: [4], from: "x" });
  assert.equal(e.status, "withheld"); assert.deepEqual(S.load("verbs").value, { verbs: ["say"] });
  fs.appendFileSync(path.join(S.dir, e.file), "x"); assert.throws(() => S.load("verbs"), /sha256/);
  fs.rmSync(root, { recursive: true });
});
