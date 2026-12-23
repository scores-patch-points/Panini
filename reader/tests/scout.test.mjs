// The look ahead finds the host and where another language stands, and does not see one in a name.
import test from "node:test"; import assert from "node:assert/strict"; import { scout } from "../the-fold/scout.mjs"; import { heldRoots } from "../the-fold/codec-regions.mjs"; import { composeCodec } from "../the-fold/composed-codec.mjs";
const EN = "The old man walked slowly down the road to the village, and nobody in the house said a word to him about the letter that had come in the morning. ", FR = "Je ne sais pas ce que vous voulez dire, mais il faut que nous parlions de cette affaire avant que le roi ne soit de retour dans la ville. ";
let codes = []; try { codes = heldRoots(); } catch { /* none handed in */ }
const skip = ["eng", "fra"].every((c) => codes.includes(c)) ? false : "no English and French codecs handed in";
test("a French passage in an English text is found where it stands", { skip }, () => {
  const head = EN.repeat(20), r = scout(head + FR.repeat(3) + EN.repeat(20), { codes }); assert.equal(r.host, "eng"); assert.deepEqual(r.awake.map((a) => a.code), ["fra"]);
  const s = r.stretches[0], end = head.length + FR.length * 3; assert.ok(s.at >= head.length - 40 && s.at < head.length + 60 && Math.abs(s.end - end) < 60, JSON.stringify(s));
});
test("English alone wakes nothing", { skip }, () => { const r = scout((EN + "Then Anna and Peter left. ").repeat(20), { codes }); assert.equal(r.host, "eng"); assert.deepEqual(r.awake, []); });
test("a run of French names may wake French, and the sentence is still read as English", { skip }, async () => {
  const s = "Then Hélène and Monsieur Dupont left the house.", t = (EN + s + " ").repeat(20), r = scout(t, { codes }), c = await composeCodec(t, { load: async () => ({ rowsOf: () => [] }), codes: [r.host, ...r.awake.map((a) => a.code)] });
  assert.equal(c.rowsOf(s).language, "eng");
});
test("a text with no letters is a gap", () => assert.equal(scout("… 12 —", { codes }).gap?.gap, "no_letters"));
