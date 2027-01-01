// A HELPER SAYS WHICH FORMS ITS VERB CAN HAVE (ud-parser.js helpedReading; experiments/asked-passive/RESULT.md). Units on toy counts, then a ratchet on whole sentences read by the real English codec where this machine holds it.
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { helpedReading } from "../adapters/text/ud-parser.js";
const verbal = ["VerbForm", "Mood", "Tense", "Voice", "Aspect"], PAST = "Fin|Ind|Past||", PASS = "Part||Past|Pass|", ING = "Part||Pres||";
const fp = { verbal, end: { "|VERB": { [PAST]: 50, [PASS]: 30, [ING]: 20 }, "d|VERB": { [PAST]: 6, [PASS]: 4 }, "g|VERB": { [ING]: 9 }, "t|VERB": { [PAST]: 5 } }, wordN: {}, place: { "VERB|root~aux:pass,nsubj:pass": { [PASS]: 30 }, "VERB|root~aux,nsubj": { [ING]: 20 } } };
const T = { helper: { vas: { takes: { "Tense=Pres|VerbForm=Part": 30, "Tense=Past|VerbForm=Part|Voice=Pass": 30 } }, rar: { takes: { "Tense=Past|VerbForm=Part|Voice=Pass": 3 } } } };
const FIN = "Mood=Ind|Tense=Past|VerbForm=Fin", rows = (h, v, feats, rel = "cop", more = []) => [{ id: 1, form: h, lemma: h, upos: "AUX", feats: FIN, head: 3, deprel: rel }, { id: 2, form: "x", lemma: "x", upos: "NOUN", feats: "_", head: 3, deprel: "nsubj" }, { id: 3, form: v, lemma: v, upos: "VERB", feats, head: 0, deprel: "root" }, ...more];
test("a past tense its helper never takes becomes the form it does, and the copula a passive helper", () => { const r = helpedReading(T, fp, rows("vas", "paind", FIN)); assert.equal(r[2].feats, "Tense=Past|VerbForm=Part|Voice=Pass"); assert.equal(r[0].deprel, "aux:pass"); });
test("a form the helper does take stays, and the copula on it is a plain helper", () => { const r = helpedReading(T, fp, rows("vas", "paing", "Tense=Pres|VerbForm=Part")); assert.equal(r[2].feats, "Tense=Pres|VerbForm=Part"); assert.equal(r[0].deprel, "aux"); });
test("a clause something is said to be is left alone: a marker, or a second subject", () => { for (const rel of ["mark", "nsubj:outer"]) { const a = rows("vas", "paind", FIN, "cop", [{ id: 4, form: "y", lemma: "y", upos: "X", feats: "_", head: 3, deprel: rel }]); assert.deepEqual(helpedReading(T, fp, a), a); } });
test("a word that can be none of the forms, a helper hardly met, and a language with no counts are left alone", () => { for (const a of [rows("vas", "pait", FIN), rows("rar", "paind", FIN)]) assert.deepEqual(helpedReading(T, fp, a), a); const a = rows("vas", "paind", FIN); assert.equal(helpedReading(null, fp, a), a); assert.equal(helpedReading(T, null, a), a); });
test("a finite helper hung on a part of the verb is the verb's; on a part with its own subject it stays", () => {
  const a = [{ id: 1, form: "w", lemma: "w", upos: "ADV", feats: "_", head: 4, deprel: "advmod" }, { id: 2, form: "vas", lemma: "vas", upos: "AUX", feats: FIN, head: 1, deprel: "cop" }, { id: 3, form: "x", lemma: "x", upos: "NOUN", feats: "_", head: 4, deprel: "nsubj" }, { id: 4, form: "paind", lemma: "paind", upos: "VERB", feats: FIN, head: 0, deprel: "root" }];
  const r = helpedReading(T, fp, a); assert.equal(r[1].head, 4); assert.equal(r[1].deprel, "aux:pass"); const b = a.map((x) => (x.id === 3 ? { ...x, head: 1 } : x)); assert.deepEqual(helpedReading(T, fp, b), b);
});
const { rowsOfFor } = await import("../reading.js"); let p = null; try { p = await rowsOfFor("eng"); } catch { p = null; }
const real = p && !p.gap && p.grammar?.model?.predicate && p.grammar.model.featPlace ? p : null, set = (f) => JSON.parse(readFileSync(new URL(`../../experiments/asked-passive/${f}`, import.meta.url), "utf8"));
test("asked passives: the subject's verb is a participle with a passive helper; the sentences beside them keep theirs", { skip: real ? false : "the English codec is not on this machine" }, () => {
  const pass = (s) => { const r = real.rowsOf(s), v = r.find((x) => x.deprel === "root"); return v?.upos === "VERB" && r.some((k) => k.head === v.id && k.deprel === "aux:pass"); }, F = set("fresh.json"), got = F.slice(0, 18).filter(pass).length;
  assert.ok(got >= 17, `${got} of 18, the floor is 17`); assert.deepEqual(F.slice(18, 31).filter(pass), []);
});
