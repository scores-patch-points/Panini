// own-words.test.mjs: A WORD IS LOOKED UP IN WHAT A TABLE HOLDS, NEVER IN WHAT EVERY JAVASCRIPT OBJECT INHERITS. "constructor" and "__proto__" are words a text may say; `table[word]` handed back a function
// or Object.prototype for them, so a read could die ("Cannot read properties of undefined", predicateWitness, 2026-12-27) or carry a function where a count, a kind or a kāraka belongs.
import test from "node:test"; import assert from "node:assert/strict";
process.env.KHORA_NO_PHAROS_GATE = "1"; process.env.KHORA_ALLOW_DEGRADED = "1";
import { predicateWitness, helperMoods } from "../adapters/text/ud-parser.js";

const CL = ["NOUN", "VERB", "DET", "AUX", "PUNCT"], model = { tagger: { classes: CL, n: 5 }, lexicon: { form: { "close|VERB": "close\tVerbForm=Inf" }, suffix: {}, upos: { VERB: "VerbForm=Inf", NOUN: "Number=Sing" } } };
model.predicate = { scale: 0.1, close: { ".": [10, 90], "*": [100, 100] }, reading: { "VerbForm=Inf": [50, 50] }, pair: {}, opener: { "*": { "Number=Sing": 80, "Number=Plur": 20 } }, between: ["NOUN"], hangs: {}, helper: { "*": { helps: 90, alone: 10, right: 80, readings: { "VerbForm=Inf": 80 } }, will: { helps: 50, alone: 1, right: 50, readings: { "VerbForm=Inf": 50 } } } };
const sums = [[0, 0, 0, 9, 0], [9, 8, 0, 0, 0], [0, 0, 0, 0, 9]], witness = (aux, tag) => predicateWitness(model, [aux, "close", "."], [tag, "NOUN", "PUNCT"], sums);
const INHERITED = ["constructor", "__proto__", "toString", "valueOf", "hasOwnProperty"];

test("an auxiliary or a determiner named like an object's own machinery is read as any word the trees never met", () => {
  for (const tag of ["AUX", "DET"]) { const unmet = witness("qzvblorp", tag); assert.ok(unmet, `the toy sentence is one the witness speaks to (${tag})`); for (const w of INHERITED) assert.deepEqual(witness(w, tag), unmet, `${tag} ${w}`); }
});
test("a helper the counted table does not hold writes no mood, whatever it is called", () => {
  const H = { can: { hedge: true } };
  for (const w of INHERITED) { const rows = [{ id: 1, form: w, lemma: w, upos: "AUX", deprel: "aux", head: 2, feats: "VerbForm=Fin" }, { id: 2, form: "go", lemma: "go", upos: "VERB", deprel: "root", head: 0, feats: "VerbForm=Inf" }]; assert.deepEqual(helperMoods(H, rows), rows, w); }
});

// THE RATCHET over whole reads: a marker word is put where every object would inherit it, and no lookup made by the reader for that word may reach it.
const need = !process.env.KHORA_PRIORS_DIR && "no priors handed in (KHORA_PRIORS_DIR)";
test("no lookup by a word of the text reaches what objects inherit, through the read, the full read and a question", { skip: need }, async () => {
  const W = "qzvblorp", reached = new Set(), here = new URL("..", import.meta.url).href;
  const [R, F, G, V, A] = await Promise.all(["../reading.js", "../reading-full.js", "../adapters/text/grammar-ud.js", "../organs/void-hunt.js", "../adapters/text/asked-shape.js"].map((m) => import(m)));
  Object.defineProperty(Object.prototype, W, { configurable: true, enumerable: false, get() { const at = new Error().stack.split("\n")[2]?.trim() ?? ""; if (at.includes(here)) reached.add(at.slice(at.indexOf(here) + here.length).replace(/\)$/, "")); return undefined; }, set(v) { Object.defineProperty(this, W, { value: v, writable: true, enumerable: true, configurable: true }); } });
  try {
    const doc = `The ${W} said that the ${W} was ${W}. "I will not ${W}," he said to her. ${W} Smith, a ${W}, was born in ${W} in 1990. She told the ${W} about it. They ${W} him.\n\n"You ${W}," said ${W}. He is the ${W} of ${W}. Mr. ${W} and his ${W} went home. Can ${W} sing? Twenty ${W} men came. It costs five ${W} dollars.`;
    for (const [language, short] of [["eng", "en"], ["deu", "de"], ["fra", "fr"], ["spa", "es"]]) {
      await R.readDocument(doc, { language, allowDegraded: true });
      const g = await G.loadGrammar(language, { priors: process.env.KHORA_PRIORS_DIR }); if (g) for (const s of doc.split(/(?<=[.?]) /)) { g.rowsOf(s); g.claimsOf(s); }
      if (language === "eng" || language === "deu") await F.readFull(doc, { language: short, lexicon: false, read: { allowDegraded: true } });
    }
    const Q = await R.rowsOfFor("eng"); if (!Q.gap) for (const q of [`Where was ${W} born?`, `Who ${W} the ${W}?`, `When did the ${W} ${W}?`, `How many ${W} ${W}?`]) { A.askedShape(q, Q.rowsOf(q)); await V.huntVoid(V.voidOfQuestion(Q.rowsOf(q)), { read: (t) => Q.rowsOf(t), split: (t) => [t], sources: [{ name: "t", find: async () => [{ title: W, url: W, passages: [{ section: null, text: doc }] }] }] }); }
  } finally { delete Object.prototype[W]; }
  assert.deepEqual([...reached].sort(), []);
});
