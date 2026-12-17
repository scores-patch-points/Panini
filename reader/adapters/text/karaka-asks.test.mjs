// A question word holds one coordinate open. Which one is carried on its row as `asks`, from the sort its language's table already gives it.
// Only the four that were measured (hypercube/RESULT-CUBE-QUESTIONS.json, RESULT-CUBE-HOW.json, RESULT-CUBE-THUS.json): place and time open the Ground, reason opens what the clause is within,
// manner opens the Pattern of the predicate ("how did it run" is "what kind of", pointed at the verb). Anything else carries no `asks`: a typed gap, never a guess.
import test from "node:test"; import assert from "node:assert/strict";
import { karakaRows } from "./karaka-total.mjs";
const t = (slot, sort) => ({ slot, sort });
const whSlots = { "where|ADV": t("adhikaraṇa", "place"), "when|ADV": t("kāla", "time"), "why|ADV": t("hetu", "reason"), "how|ADV": t("kriyāviśeṣaṇa", "manner"), "howmuch|ADV": t("kriyāviśeṣaṇa", "degree"), "whence|ADV": t("apādāna", "source") };
const q = (wh, feats = "PronType=Int", headUpos = "VERB") => [{ id: 1, form: wh, lemma: wh, upos: "ADV", feats, head: 2, deprel: "advmod" }, { id: 2, form: "x", lemma: "x", upos: headUpos, feats: "_", head: 0, deprel: "root" }];
const asks = (...a) => karakaRows(q(...a), { stem: "eng", whSlots })[0].asks ?? null;
test("where and when open the Ground", () => { assert.deepEqual(asks("where"), { grain: "Ground" }); assert.deepEqual(asks("when"), { grain: "Ground" }); });
test("why opens what the clause is within", () => assert.deepEqual(asks("why"), { axis: "within" }));
test("how, over a verb, opens the Pattern of the predicate", () => assert.deepEqual(asks("how"), { grain: "Pattern", of: "predicate" }));
test("how, over an adjective, is not asking the manner of a doing", () => assert.equal(asks("how", "PronType=Int", "ADJ"), null));
test("a relative word asks nothing", () => { for (const w of ["where", "when", "why", "how"]) assert.equal(asks(w, "PronType=Rel"), null); });
test("a sort that was not measured carries no coordinate", () => { assert.equal(asks("howmuch"), null); assert.equal(asks("whence"), null); });
test("an ordinary word carries none", () => assert.equal(asks("where", "_"), null));
test("it comes off a shipped table, in a language that is not English", () => {
  const rows = karakaRows(q("bagaimana"), { stem: "ind" });
  assert.deepEqual(rows[0].asks, { grain: "Pattern", of: "predicate" });
});
