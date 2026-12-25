// The role board's own parts (eval/roles): made-up trees only, no treebank and no priors. What it must refuse is planted here: a labeller that copies the surface relation, and a dealt table.
import test from "node:test"; import assert from "node:assert/strict";
import { readConllu, goldOf, align, kidsOf, treePassive, interval, shapeOf, cutTable, dealTable, RUNGS, alternationVerdict, baseOf } from "../../eval/roles/lib.mjs";
import { karakaRows, roleKeys, roleAsked, roleTableOf, UD_RELATIONS } from "../adapters/text/karaka-total.mjs";
const T = (lines) => lines.map((l) => l.join("\t")).join("\n") + "\n\n";
const ARGTEM = "# sent_id = a\n# text = Se vendieron casas al vecino ayer\n" + T([
  ["1", "Se", "él", "PRON", "_", "_", "2", "expl:pass", "_", "_"], ["2", "vendieron", "vender", "VERB", "_", "_", "0", "root", "_", "_"], ["3", "casas", "casa", "NOUN", "_", "_", "2", "nsubj", "_", "ArgTem=arg1:pat"],
  ["4-5", "al", "_", "_", "_", "_", "_", "_", "_", "_"], ["4", "a", "a", "ADP", "_", "_", "6", "case", "_", "_"], ["5", "el", "el", "DET", "_", "_", "6", "det", "_", "_"], ["6", "vecino", "vecino", "NOUN", "_", "_", "2", "obl", "_", "ArgTem=arg2:ben"],
  ["7", "ayer", "ayer", "ADV", "_", "_", "2", "advmod", "_", "ArgTem=argM:tmp"]]);
const PROPBANK = "# sent_id = b\n# text = She opened the door quietly\n" + T([
  ["1", "She", "she", "PRON", "_", "_", "2", "nsubj", "_", "_", "_", "ARG0"], ["2", "opened", "open", "VERB", "_", "_", "0", "root", "_", "_", "open.01", "V"], ["3", "the", "the", "DET", "_", "_", "4", "det", "_", "_", "_", "_"],
  ["4", "door", "door", "NOUN", "_", "_", "2", "obj", "_", "_", "_", "ARG1"], ["5", "quietly", "quietly", "ADV", "_", "_", "2", "advmod", "_", "_", "_", "ARGM-MNR"]]);
test("a tree's words carry their place in the text; the words of one written token share its place", () => {
  const [s] = readConllu(ARGTEM); assert.equal(s.rows.length, 7); assert.deepEqual([s.rows[2].start, s.rows[2].end], [13, 18]);
  assert.deepEqual([s.rows[3].start, s.rows[3].inRange, s.rows[4].start, s.rows[4].rangeIndex], [19, true, 19, 1]); assert.equal(s.rows[5].start, 22);
});
test("role marks are mapped by the declared map; a mark the map does not hold has no kāraka", () => {
  const a = goldOf(readConllu(ARGTEM)[0]); assert.equal(a.kind, "argtem"); assert.deepEqual(a.marks.map((m) => m.want), ["karman", "sampradāna", "kāla"]);
  const b = goldOf(readConllu(PROPBANK)[0]); assert.equal(b.kind, "propbank"); assert.deepEqual(b.marks.map((m) => [m.id, m.want]), [[1, "kartṛ"], [4, "karman"], [5, null]]);
});
test("a word is found again by its place, never by its form alone; a word the reader does not have is not found", () => {
  const [s] = readConllu(PROPBANK), reader = [{ id: 1, form: "She", start: 0, end: 3 }, { id: 2, form: "opened", start: 4, end: 10 }, { id: 3, form: "the", start: 11, end: 14 }, { id: 4, form: "doorquietly", start: 15, end: 27 }];
  const al = align(s, reader); assert.equal(al.get(2).id, 2); assert.equal(al.get(4), null); assert.equal(al.get(5), null);
});
test("a subject beside any passive-marked child is done-to; the planted labeller that copies the relation calls it the doer", () => {
  const [s] = readConllu(ARGTEM), kids = kidsOf(s.rows); assert.equal(treePassive(kids, 2), true);
  const live = karakaRows(s.rows, { stem: "xx", roles: null }).find((r) => r.id === 3).panini, copier = UD_RELATIONS[baseOf(s.rows[2].deprel)];
  assert.equal(live, "karman"); assert.equal(copier, "kartṛ");
});
test("alternation: an object and a passive subject of one verb hold one slot; the relation copier fails; an unsettled side is no claim", () => {
  const act = [{ id: 1, form: "She", lemma: "she", upos: "PRON", feats: "_", head: 2, deprel: "nsubj" }, { id: 2, form: "opened", lemma: "open", upos: "VERB", feats: "_", head: 0, deprel: "root" }, { id: 3, form: "doors", lemma: "door", upos: "NOUN", feats: "_", head: 2, deprel: "obj" }];
  const pas = [{ id: 1, form: "Doors", lemma: "door", upos: "NOUN", feats: "_", head: 3, deprel: "nsubj:pass" }, { id: 2, form: "were", lemma: "be", upos: "AUX", feats: "_", head: 3, deprel: "aux:pass" }, { id: 3, form: "opened", lemma: "open", upos: "VERB", feats: "_", head: 0, deprel: "root" }];
  const lab = (rows, id) => karakaRows(rows, { stem: "xx", roles: null }).find((r) => r.id === id).panini;
  assert.equal(alternationVerdict(lab(act, 3), lab(pas, 1)), "same");
  assert.equal(alternationVerdict(UD_RELATIONS.obj, UD_RELATIONS.nsubj), "differs");
  assert.equal(alternationVerdict("kāraka", "sampradāna"), "no claim"); assert.equal(alternationVerdict("sambandha", "sambandha"), "differs");
});
test("the ladder cuts a table by key shape; a deal keeps every key and every count within its shape, and is the same for the same seed", () => {
  const table = { obl: { kāla: 3 }, obj: { karman: 9 }, "obl|en": { adhikaraṇa: 5 }, "obl|a": { sampradāna: 2 }, "obl|de": { apādāna: 1 }, "V|dar|obl|a": { sampradāna: 4 }, "V|ir|obl|a": { karman: 2 }, "ADV|ayer|VERB": { kāla: 6 }, "ADV|aquí|VERB": { adhikaraṇa: 6 } };
  assert.deepEqual(Object.keys(cutTable(table, RUNGS["relation and marker"])).sort(), ["obj", "obl", "obl|a", "obl|de", "obl|en"]);
  const d1 = dealTable(table, "s"), d2 = dealTable(table, "s"); assert.deepEqual(d1, d2); assert.deepEqual(Object.keys(d1).sort(), Object.keys(table).sort());
  for (const sh of new Set(Object.keys(table).map(shapeOf))) assert.deepEqual(Object.keys(table).filter((k) => shapeOf(k) === sh).map((k) => JSON.stringify(d1[k])).sort(), Object.keys(table).filter((k) => shapeOf(k) === sh).map((k) => JSON.stringify(table[k])).sort());
});
test("a role table handed in is asked for an argument and never for a subject or a function word; its keys are the labeller's own", () => {
  const [s] = readConllu(ARGTEM), byId = new Map(s.rows.map((r) => [r.id, r])), kids = kidsOf(s.rows), none = new Set();
  assert.equal(roleAsked(byId.get(3), byId.get(2), none), false); assert.equal(roleAsked(byId.get(4), byId.get(6), none), false); assert.equal(roleAsked(byId.get(6), byId.get(2), none), true);
  const k = roleKeys(byId.get(6), byId.get(2), kids(6), { passive: true }); assert.deepEqual(k.keys.slice(-2), ["obl|a", "obl"]); assert.equal(k.keys[1], "V|vender|obl|a"); assert.equal(roleKeys(byId.get(7), byId.get(2), kids(7)).own, "ADV|ayer|VERB");
  const roles = roleTableOf({ schema: "RoleTable@1", table: { "obl|a": { sampradāna: 5, defer: 1 }, "ADV|ayer|VERB": { kāla: 4 }, advmod: { defer: 9 } } }), out = karakaRows(s.rows, { stem: "xx", roles });
  assert.deepEqual([out[5].panini, out[6].panini, out[2].panini], ["sampradāna", "kāla", "karman"]); assert.match(out[5].karakaVia, /^learned-role:obl\|a$/);   // regex-ok: a route name
  assert.equal(karakaRows(s.rows, { stem: "xx", roles: null })[5].panini, "kāraka");
});
test("an interval is the same bytes twice", () => { const items = Array.from({ length: 40 }, (_, i) => ({ sent: i % 9, right: i % 3 ? 1 : 0 })); assert.deepEqual(interval(items), interval(items)); assert.equal(interval(items).n, 40); });
// THE PASSIVE THE PARSE DOES NOT MARK: a made-up table and made-up rows. The table decides by what the reader sees on the head; a feature alone decides nothing.
import { voiceKeys, passiveShare } from "../adapters/text/karaka-total.mjs";
const built = [{ id: 1, form: "casa", lemma: "casa", upos: "NOUN", feats: "_", head: 3, deprel: "nsubj" }, { id: 2, form: "fue", lemma: "ser", upos: "AUX", feats: "_", head: 3, deprel: "aux" }, { id: 3, form: "construida", lemma: "construir", upos: "VERB", feats: "VerbForm=Part", head: 0, deprel: "root" }];
const arrived = [{ id: 1, form: "tren", lemma: "tren", upos: "NOUN", feats: "_", head: 3, deprel: "nsubj" }, { id: 2, form: "es", lemma: "ser", upos: "AUX", feats: "_", head: 3, deprel: "aux" }, { id: 3, form: "llegado", lemma: "llegar", upos: "VERB", feats: "VerbForm=Part", head: 0, deprel: "root" }];
const voice = { table: { "*": { pass: 10, plain: 190 }, "Part|-": { pass: 10, plain: 12 }, "aux:ser|Part|-": { pass: 10, plain: 6 }, "llegar|aux:ser|Part|-": { plain: 6 }, "construir|aux:ser|Part|-": { pass: 4 } } };
test("the passive table: keys are what the reader sees on the head, fullest first", () => assert.deepEqual(voiceKeys(built[2], built.slice(1, 2)), ["construir|aux:ser|Part|-", "aux:ser|Part|-", "Part|-", "*"]));
test("a plain subject is done-to where the table reads its head as likelier passive, and the share rides on the row", () => {
  const r = karakaRows(built, { stem: "xx", roles: null, voice })[0]; assert.equal(r.panini, "karman"); assert.equal(r.karakaVia, "voice:learned:construir|aux:ser|Part|-"); assert.ok(r.karakaVoice.karman > r.karakaVoice["kartṛ"]);
});
test("the same marks on a verb the table knows as plain leave its subject the doer, with the passive share beside it", () => {
  const r = karakaRows(arrived, { stem: "xx", roles: null, voice })[0]; assert.equal(r.panini, "kartṛ"); assert.equal(r.karakaVia, "relation:nsubj"); assert.ok(r.karakaVoice.karman > 0 && r.karakaVoice.karman < r.karakaVoice["kartṛ"]);
  assert.ok(passiveShare(voice, arrived[2], arrived.slice(1, 2)).plain > 0.5);
});
test("with no passive table nothing changes: the subject is the doer and carries no share", () => { const r = karakaRows(built, { stem: "xx", roles: null, voice: null })[0]; assert.equal(r.panini, "kartṛ"); assert.equal(r.karakaVoice, undefined); });
test("a head the parse itself marks passive is not asked of the table", () => { const rows = built.map((x) => (x.id === 2 ? { ...x, deprel: "aux:pass" } : x)), r = karakaRows(rows, { stem: "xx", roles: null, voice })[0]; assert.equal(r.karakaVia, "voice:passive-subject"); assert.equal(r.karakaVoice, undefined); });
