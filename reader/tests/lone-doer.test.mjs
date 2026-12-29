// THE ONLY ONE THERE IS, IS THE DOER (ud-parser.js loneArgument, loneDoer; tables/lone-argument.json)
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import { loneArgument, loneDoer } from "../adapters/text/ud-parser.js";
const said = (rel, more = [], feats = "VerbForm=Fin") => [{ id: 1, form: "a", upos: "PROPN", feats: "_", head: 2, deprel: rel }, { id: 2, form: "b", upos: "VERB", feats, head: 0, deprel: "root" }, ...more], T = { places: { "PROPN|before": [275, 0], "NOUN|after": [677, 14] } };
test("a verb's only noun is its doer where the trees nearly always have it so", () => { assert.equal(loneDoer(T, said("obj"))[0].deprel, "nsubj"); assert.deepEqual(loneArgument(said("obj")), { at: 1, key: "PROPN|before", rel: "obj" }); });
test("not where another stands beside it, nor in a command, nor where the trees are divided or silent", () => {
  assert.equal(loneDoer(T, said("obj", [{ id: 3, form: "c", upos: "NOUN", feats: "_", head: 2, deprel: "nsubj" }]))[0].deprel, "obj"); assert.equal(loneDoer(T, said("obj", [], "Mood=Imp|VerbForm=Fin"))[0].deprel, "obj");
  assert.equal(loneDoer({ places: { "PROPN|before": [35, 2] } }, said("obj"))[0].deprel, "obj"); assert.equal(loneDoer(null, said("obj"))[0].deprel, "obj");
  const after = [{ id: 1, form: "b", upos: "VERB", feats: "VerbForm=Fin", head: 0, deprel: "root" }, { id: 2, form: "a", upos: "NOUN", feats: "_", head: 1, deprel: "obj" }]; assert.equal(loneDoer(T, after)[1].deprel, "obj");
});
test("the table holds only trees whose licence allows release", () => { for (const l of Object.values(JSON.parse(readFileSync(new URL("../../tables/lone-argument.json", import.meta.url), "utf8")).languages)) assert.match(l.licence, /^CC BY(-SA)? \d/); });   // regex-ok: a licence tag
