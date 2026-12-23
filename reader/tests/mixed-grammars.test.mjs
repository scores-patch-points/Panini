// A sentence that changes language is parsed by the grammars it is heard in; one that does not is parsed exactly as before.
import test from "node:test"; import assert from "node:assert/strict"; import { composeCodec } from "../the-fold/composed-codec.mjs"; import { heldRoots } from "../the-fold/codec-regions.mjs"; import { rowsOfFor } from "../reading.js"; import { codecTrail } from "../the-fold/codec-trail.mjs";
const EN = "The old man walked slowly down the road to the village, and nobody in the house said a word to him about the letter that had come in the morning. ", FR = "Je ne sais pas ce que vous voulez dire, mais il faut que nous parlions de cette affaire avant que le roi ne soit de retour dans la ville. ", MIX = "“Il ne faut pas parler de cette affaire,” said the old man to the king.";
let codes = []; try { codes = heldRoots(); } catch { /* none handed in */ } const skip = ["eng", "fra"].every((c) => codes.includes(c)) ? false : "no English and French codecs handed in";
test("two grammars share one sentence, and each one's own reading is kept", { skip }, async () => {
  const c = await composeCodec(EN.repeat(4) + FR.repeat(2) + EN + MIX + " " + EN, { load: (x) => rowsOfFor(x) }), rows = c.rowsOf(MIX), at = (w) => rows.find((r) => r.form === w);
  assert.equal(rows.readings[0].codec, "eng+fra"); assert.equal(rows.readings[0].guess, true); assert.deepEqual(rows.readings.slice(1).map((r) => r.codec).sort(), ["eng", "fra"]);
  assert.equal(at("faut").upos, "VERB"); assert.equal(at("said").upos, "VERB"); assert.equal(rows.find((r) => r.id === at("man").head)?.form, "said"); assert.equal(at("pas").upos, "ADV");
  const one = c.rowsOf(EN.trim()); assert.ok(!(one.readings ?? []).some((r) => r.codec.includes("+"))); assert.deepEqual(one.map((r) => [r.form, r.upos, r.head]), (await rowsOfFor("eng")).rowsOf(EN.trim()).map((r) => [r.form, r.upos, r.head]));
});
test("a cry said three times moves the mix no further than once", { skip }, () => { const T = EN.repeat(3) + "Hurrah! Hurrah! Hurrah! " + EN, t = codecTrail(T), eng = t.codes.indexOf("eng"); for (const k of t.tokens) assert.ok(k.shares.every(([i, q]) => i === eng || q < 0.5), T.slice(k.at, k.end)); });
