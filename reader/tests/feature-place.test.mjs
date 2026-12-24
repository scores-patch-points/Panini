// feature-place: a word's verbal features come from the place it stands in, learned from a treebank; nothing is read without a table.
import test from "node:test"; import assert from "node:assert/strict";
import { applyPlace, misread, placeKey } from "../adapters/text/feature-place.js";
const table = { verbal: ["VerbForm", "Mood", "Tense", "Voice", "Aspect"], form: {}, word: {}, seen: {}, end3: { "red|VERB": ["Fin|Ind|Past||", "Part||Past|Pass|"] }, end2: {}, place: { "VERB|root~nsubj,obj": { "Fin|Ind|Past||": 9, "Part||Past|Pass|": 1 } }, uposAt: { "root~aux,nsubj": { VERB: 20 } } };
const row = (id, form, upos, head, deprel, feats = "_") => ({ id, form, lemma: form, upos, head, deprel, feats });
test("an unseen -ed form in a root with subject and object is read finite, by its ending's readings chosen by place", () => {
  const rows = [row(1, "Nadia", "PROPN", 2, "nsubj"), row(2, "watered", "VERB", 0, "root", "Tense=Past|VerbForm=Part|Voice=Pass"), row(3, "roses", "NOUN", 2, "obj")];
  assert.match(applyPlace(table, rows)[1].feats, /VerbForm=Fin/);
});
test("an ending's stray reading does not win because the place is fond of it: counts are weighed, and the longer ending outweighs the shorter", () => {
  const act = "Fin|Ind|Fut|Act|", pas = "Fin|Ind|Fut|Pass|", mid = "Fin|Ind|Pres|Mid|";
  const t = { verbal: table.verbal, form: {}, word: {}, seen: {}, wordN: {}, end: { "|VERB": { [act]: 500, [pas]: 80, [mid]: 120 }, "i|VERB": { [act]: 1, [pas]: 80, [mid]: 120 }, "ai|VERB": { [act]: 1, [pas]: 80, [mid]: 120 }, "tai|VERB": { [act]: 1, [pas]: 60, [mid]: 100 }, "ntai|VERB": { [act]: 1, [pas]: 50, [mid]: 60 }, "ontai|VERB": { [pas]: 43, [mid]: 19 } }, place: { "VERB|root~": { [act]: 40, [mid]: 21, [pas]: 12 } } };
  assert.match(applyPlace(t, [row(1, "blabontai", "VERB", 0, "root")])[0].feats, /Voice=Pass/);
});
test("with no table the rows are exactly as read (a typed gap, not a guess)", () => { const rows = [row(1, "x", "VERB", 0, "root", "VerbForm=Part")]; assert.deepEqual(applyPlace(null, rows), rows); });
test("a common noun with an auxiliary hanging from it was misread; a name was not retagged", () => {
  const rows = [row(1, "did", "AUX", 3, "aux"), row(2, "Nadia", "PROPN", 3, "nsubj"), row(3, "water", "NOUN", 0, "root")];
  assert.deepEqual(misread(table, rows), [2]); rows[2].upos = "PROPN"; assert.deepEqual(misread(table, rows), []);
});
test("the place key is the relation and the verbal relations beneath it, sorted", () => assert.equal(placeKey("root", ["obj", "nsubj", "punct", "nsubj"]), "root~nsubj,obj"));
test("a word the dictionary holds as its own lemma is not read by the ending it shares: the lemma forms' count and the place decide; without the count, or met in the trees, it reads as before", () => {
  const part = "Part||Pres||", fin = "Fin|Ind|Pres||", inf = "Inf||||";
  const t = { verbal: table.verbal, form: {}, word: {}, seen: {}, wordN: {}, end: { "|VERB": { [part]: 200, [fin]: 400, [inf]: 700 }, "g|VERB": { [part]: 200, [inf]: 4 }, "ng|VERB": { [part]: 200, [inf]: 3 }, "ing|VERB": { [part]: 200, [inf]: 2 }, "sing|VERB": { [part]: 90 } }, lemmaForm: { VERB: { [inf]: 700, [fin]: 250, [part]: 1 } }, place: { "VERB|root~nsubj": { [fin]: 80, [part]: 1 }, "VERB|xcomp~mark": { [inf]: 90, [fin]: 1 } } };
  const birds = () => [row(1, "Birds", "NOUN", 2, "nsubj"), row(2, "sing", "VERB", 0, "root")];
  assert.match(applyPlace(t, birds())[1].feats, /VerbForm=Part/);                                 // nobody says it is a lemma: the ending, as before
  assert.match(applyPlace(t, birds(), new Set([1]))[1].feats, /VerbForm=Fin/);                    // its own lemma, with a subject: finite
  assert.match(applyPlace(t, [row(1, "to", "PART", 2, "mark"), row(2, "sing", "VERB", 0, "xcomp")], new Set([1]))[1].feats, /VerbForm=Inf/);   // the same word after "to": the place still chooses
  const { lemmaForm, ...old } = t; assert.match(applyPlace(old, birds(), new Set([1]))[1].feats, /VerbForm=Part/);   // a table without the count
  assert.match(applyPlace({ ...t, seen: { "sing|VERB": 1 }, wordN: { "sing|VERB": { [part]: 1 } } }, birds(), new Set([1]))[1].feats, /VerbForm=Part/);   // met in the trees: its own count and ending, as before
});
