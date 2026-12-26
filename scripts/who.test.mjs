// what is learned is kept and taken back unchanged, and a changed file is refused
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { admission } from "./admission.mjs";
import { store } from "./habits-store.mjs";
// admission learns over khora's word on who takes part. Hers is read as she writes it on the log, off entries recorded once (who.test.khora.json: the command that made them, and at which khora)
const told = JSON.parse(fs.readFileSync(new URL("./who.test.khora.json", import.meta.url), "utf8"));
const beingsOf = () => ({ mentions: told.entries.filter((e) => e.kind === "khora.mention" && e.body.standing === "possible").map((e) => { const [order, mark] = e.addr.slice(e.addr.indexOf("#s") + 2).split("t"), id = mark.split(":")[0]; return { order: +order, id: +id, ...e.body }; }) });
const sentences = told.sentences;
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
