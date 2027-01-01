// WHAT THE VERB SAYS AND WHAT THE THING SAYS ARE TWO WITNESSES (karaka-total.mjs; experiments/verb-and-thing/RESULT.md). Toy counts: the verb "vend" is met with places far oftener than times; "in, a time" is a time.
import test from "node:test"; import assert from "node:assert/strict"; import { karakaRows } from "../adapters/text/karaka-total.mjs";
const row = (id, form, upos, head, deprel) => ({ id, form, lemma: form, upos, feats: "_", head, deprel }), rows = (v, x) => [row(1, v, "VERB", 0, "root"), row(2, "en", "ADP", 3, "case"), row(3, x, "NOUN", 1, "obl")];
const base = { obl: { "adhikaraṇa": 50, "kāla": 50 }, "obl|en": { "adhikaraṇa": 50, "kāla": 50 }, "obl|en|time": { "kāla": 45, "adhikaraṇa": 2 }, "obl|en|place": { "adhikaraṇa": 48, "kāla": 2 }, "V|vend|obl|en": { "adhikaraṇa": 14, "kāla": 6 } };
const roles = (more = {}) => ({ table: { ...base, ...more }, kinds: { mai: "time", oslo: "place" }, actions: new Set() }), of = (v, x, r) => karakaRows(rows(v, x), { stem: "xx", roles: r }).find((y) => y.id === 3).panini;
test("a time stays a time with a verb met oftener with places; a place stays a place", () => { assert.equal(of("vend", "mai", roles()), "kāla"); assert.equal(of("vend", "oslo", roles()), "adhikaraṇa"); });
test("a thing of no known kind still takes what the verb says", () => { assert.equal(of("vend", "qqq", roles()), "adhikaraṇa"); });
test("a count of that verb with that kind of thing is a finer mark, and wins", () => { assert.equal(of("vend", "mai", roles({ "V|vend|obl|en|time": { "adhikaraṇa": 400 } })), "adhikaraṇa"); });
