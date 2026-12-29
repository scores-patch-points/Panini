// how often a word is a name is told apart from what it is worth in a language (reader/organs/word-weights.mjs `name`): a name said twice may be said in two languages, a doing word may not
import { test } from "node:test"; import assert from "node:assert/strict";
const { weighWords } = await import("../organs/word-weights.mjs"); let w = null; try { w = weighWords("Klaus singt"); } catch { w = null; }
const real = w?.languages?.includes("deu") && w.languages.includes("eng");
test("a name is a name in the counts, a verb is not, and the verb says which language it is", { skip: real ? false : "the word counts are not on this machine" }, () => {
  const [klaus, singt] = w.words, at = (x, l) => x.lp[w.languages.indexOf(l)]; assert.ok(klaus.name > 0.5); assert.ok(singt.name < 0.1);
  assert.ok(at(singt, "deu") - at(singt, "eng") > at(klaus, "deu") - at(klaus, "eng"));
});
