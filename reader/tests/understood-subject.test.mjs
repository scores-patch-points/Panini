// THE SUBJECT A PREDICATE SHARES AND DOES NOT SAY IS ON ITS ROW (ud-parser.js understoodSubjects, subjectCandidates; tables/understood-subject.json; karaka-total.mjs, the doer understood).
// Units on trees written by hand, then a ratchet on sentences read by the real English codec where this machine holds it: 6 the fix was built from, 16 it was not (written before they were run, and run
// once), and 4 that must still carry none. The floors are what was measured on 2026-12-24; they may rise. Before the fix every one of the first 22 carried no subject.
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { understoodSubjects, subjectCandidates, understoodKeys } from "../adapters/text/ud-parser.js"; import { karakaRows } from "../adapters/text/karaka-total.mjs";
const row = (id, form, upos, head, deprel, feats = "_") => ({ id, form, lemma: form.toLowerCase(), upos, feats, head, deprel });
const T = { share: { conj: [9, 10], "xcomp:obj": [98, 100], "xcomp:nsubj": [60, 100], "xcomp:nsubj|xcomp:nsubj+xcomp:obj": [0, 50], relcl: [10, 10] } };
const und = (rows, id) => understoodSubjects(T, rows).find((r) => r.id === id).understood?.subject ?? null;
test("a joined verb carries the first verb's subject, as a word written elsewhere, with how it is reached and its counted share", () => {
  const rows = [row(1, "He", "PRON", 2, "nsubj"), row(2, "came", "VERB", 0, "root"), row(3, "and", "CCONJ", 4, "cc"), row(4, "spoke", "VERB", 2, "conj")];
  assert.deepEqual(und(rows, 4), [{ id: 1, via: "conj", of: 2, share: 0.9 }]); assert.equal(und(rows, 2), null); assert.equal(understoodSubjects(T, rows).length, 4);   // no row is added
});
test("rivals are kept: a complement under a verb with an object carries the object and the subject, each with its share", () => {
  const rows = [row(1, "They", "PRON", 2, "nsubj"), row(2, "made", "VERB", 0, "root"), row(3, "him", "PRON", 2, "obj"), row(4, "leave", "VERB", 2, "xcomp", "VerbForm=Inf")], s = und(rows, 4);
  assert.deepEqual(s.map((c) => [c.id, c.via]), [[3, "xcomp:obj"], [1, "xcomp:nsubj"]]); assert.ok(s[0].share > 0.9 && s[1].share < 0.1 && s[1].share >= 0);
});
test("a relative pronoun's noun is given, through the pronoun; a subject that is written is left alone", () => {
  const rows = [row(1, "men", "NOUN", 4, "nsubj", "Number=Plur"), row(2, "who", "PRON", 3, "nsubj", "PronType=Rel"), row(3, "came", "VERB", 1, "acl:relcl"), row(4, "left", "VERB", 0, "root")];
  assert.deepEqual(und(rows, 3), [{ id: 1, via: "relcl", of: 3, through: 2, share: 1 }]); assert.equal(und(rows, 4), null);
});
test("a place the enhanced layer does not write carries its candidate with no share: unspoken, not denied", () => {
  const rows = [row(1, "Born", "VERB", 3, "advcl", "VerbForm=Part"), row(2, "he", "PRON", 3, "nsubj"), row(3, "moved", "VERB", 0, "root")], s = und(rows, 1);
  assert.deepEqual(s, [{ id: 2, via: "advcl", of: 3 }]); assert.ok(!("share" in s[0]));
});
test("a chain is followed and says so; with no table nothing is carried; the same rows give the same bytes", () => {
  const rows = [row(1, "He", "PRON", 2, "nsubj"), row(2, "tried", "VERB", 0, "root"), row(3, "leave", "VERB", 2, "xcomp", "VerbForm=Inf"), row(4, "run", "VERB", 3, "conj", "VerbForm=Inf")];
  assert.equal(und(rows, 4)[0].via, "conj>xcomp:nsubj"); assert.equal(understoodSubjects(null, rows), rows); assert.equal(JSON.stringify(understoodSubjects(T, rows)), JSON.stringify(understoodSubjects(T, rows)));
  const kids = new Map(); for (const r of rows) (kids.get(r.head) ?? kids.set(r.head, []).get(r.head)).push(r); const C = subjectCandidates(rows, rows[2], kids); assert.deepEqual(understoodKeys(C[0], C, rows[2]), ["xcomp:nsubj", "xcomp:nsubj|xcomp:nsubj", "xcomp:nsubj|xcomp:nsubj|Inf"]);
});
test("the table holds only trees whose licence allows release, says where its counts came from, and holds shares only for what the enhanced layer writes", () => {
  const t = JSON.parse(readFileSync(new URL("../../tables/understood-subject.json", import.meta.url), "utf8")); assert.equal(t.schema, "UnderstoodSubject@1");
  for (const l of Object.values(t.languages)) { assert.match(l.licence, /^CC BY(-SA)? \d/); assert.ok(l.from); for (const [k, n] of Object.entries(l.share)) { assert.ok(["conj", "xcomp", "relcl"].includes(k.split("|")[0].split(":")[0]), k); assert.ok(n[0] <= n[1]); } }   // regex-ok: a licence tag
});

const { rowsOfFor } = await import("../reading.js"); let p = null; try { p = await rowsOfFor("eng"); } catch { p = null; }
const real = p && !p.gap && p.grammar?.model?.understood ? p : null, SET = readFileSync(new URL("./data/understood-subject.tsv", import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => l.split("\t"));
const FLOOR = { "built-from": 6, "held-out": 15, "must-still-work": 4 };   // of 6, 16 and 4
test("sentences read by the English codec: the first understood subject is the one meant; a verb with its own subject, and a command, carry none", { skip: real ? false : "the English codec or its table is not on this machine" }, () => {
  const got = { "built-from": 0, "held-out": 0, "must-still-work": 0 }, missed = [];
  for (const [s, w, want, part] of SET) { const rows = real.rowsOf(s), r = rows.find((x) => x.form === w), u = r?.understood?.subject ?? null, top = u ? rows.find((x) => x.id === u[0].id)?.form : "-"; if (top === want) got[part]++; else missed.push(`${s} [${w}: ${top}]`); }
  for (const k in FLOOR) assert.ok(got[k] >= FLOOR[k], `${k}: ${got[k]} right, the floor is ${FLOOR[k]}; missed: ${missed.join("; ")}`);
});
test("the one spoken to is not read as the doer where the doer is understood; a passive's agent still is", { skip: real ? false : "the English codec or its table is not on this machine" }, () => {
  const role = (s, w) => real.rowsOf(s).findLast((x) => x.form === w)?.karaka;
  for (const [s, w] of [["He came and spoke to her.", "her"], ["He promised to speak to her.", "her"], ["He turned and spoke to them.", "them"], ["She tried to talk to him.", "him"]]) assert.notEqual(role(s, w), "kartṛ", s);
  assert.equal(role("The letter was signed and sent by him.", "him"), "kartṛ"); assert.equal(role("He spoke to her.", "He"), "kartṛ");
});
test("the doer understood: the doer's weight on another word is what the understood subject leaves, nothing is struck out (units, no table needed)", () => {
  const rows = [row(1, "He", "PRON", 2, "nsubj"), row(2, "came", "VERB", 0, "root"), row(3, "spoke", "VERB", 2, "conj"), row(4, "her", "PRON", 3, "obl")];
  const a = karakaRows(rows, { stem: "eng" }), b = karakaRows(understoodSubjects(T, rows), { stem: "eng" }); assert.equal(a.length, b.length); assert.deepEqual(b[2].understood.subject[0].id, 1);
});
