// fill-form.test.mjs — a form filled referent by referent, on rows built by hand (the reader's own marks; no parser).
import test from "node:test";
import assert from "node:assert/strict";
import { fillForm } from "./fill-form.js";

function mk(sentence, specs) {
  let at = 0;
  return specs.map(([form, upos, head, deprel, o = {}], i) => { const start = sentence.indexOf(form, at); at = start + form.length; return { id: i + 1, form, lemma: o.lemma ?? form.toLowerCase(), upos, feats: o.feats ?? "_", head, deprel, karaka: o.karaka ?? null, ...(o.pr ? { paniniRoles: o.pr } : {}), start, end: at }; });
}
const PART = "VerbForm=Part|Voice=Pass";
const RULE = [{ name: "adhikaraṇa", level: 1, status: "rule" }], YEAR = [{ name: "adhikaraṇa", level: 1, status: "interpretive" }, { name: "kāla", level: 2, status: "interpretive" }];
const S = ["Mara Quillfeather founded Kew.", "She died in Edinburgh in 2004.", "Mara Quillfeather never married."];
const text = S.join(" "), off = [0, S[0].length + 1, S[0].length + S[1].length + 2];
const rows = [
  mk(S[0], [["Mara", "PROPN", 2, "flat"], ["Quillfeather", "PROPN", 3, "nsubj"], ["founded", "VERB", 0, "root", { lemma: "found" }], ["Kew", "PROPN", 3, "obj"], [".", "PUNCT", 3, "punct"]]),
  mk(S[1], [["She", "PRON", 2, "nsubj"], ["died", "VERB", 0, "root", { lemma: "die" }], ["in", "ADP", 4, "case"], ["Edinburgh", "PROPN", 2, "obl", { pr: RULE }], ["in", "ADP", 6, "case"], ["2004", "NUM", 2, "obl", { pr: YEAR }], [".", "PUNCT", 2, "punct"]]),
  mk(S[2], [["Mara", "PROPN", 2, "flat"], ["Quillfeather", "PROPN", 4, "nsubj"], ["never", "ADV", 4, "advmod", { feats: "PronType=Neg" }], ["married", "VERB", 0, "root", { lemma: "marry" }], [".", "PUNCT", 4, "punct"]]),
];
const parse = S.map((t, i) => ({ order: i, offset: off[i], text: t, rows: rows[i] }));
const at = (needle, from = 0) => { const a = text.indexOf(needle, from); return [a, a + needle.length]; };
const cast = [
  { ref: "r:mara", surface: "Mara Quillfeather", allSurfaces: ["Mara Quillfeather", "Quillfeather"], mentionSpans: [at("Mara Quillfeather"), at("Mara Quillfeather", off[2])] },
  { ref: "r:kew", surface: "Kew", allSurfaces: ["Kew"], mentionSpans: [at("Kew")] },
  { ref: "r:edin", surface: "Edinburgh", allSurfaces: ["Edinburgh"], mentionSpans: [at("Edinburgh")] },
];
const pronouns = [{ pronoun: "She", at: [off[1], off[1] + 3], ref: "r:mara" }];
const Q = new Map([
  ["What did Mara Quillfeather found ?", mk("What did Mara Quillfeather found ?", [["What", "PRON", 5, "obj", { feats: "PronType=Int" }], ["did", "AUX", 5, "aux"], ["Mara", "PROPN", 4, "flat"], ["Quillfeather", "PROPN", 5, "nsubj"], ["found", "VERB", 0, "root"], ["?", "PUNCT", 5, "punct"]])],
  ["Where did Mara Quillfeather die ?", mk("Where did Mara Quillfeather die ?", [["Where", "ADV", 5, "advmod", { feats: "PronType=Int", karaka: "adhikaraṇa" }], ["did", "AUX", 5, "aux"], ["Mara", "PROPN", 4, "flat"], ["Quillfeather", "PROPN", 5, "nsubj"], ["die", "VERB", 0, "root"], ["?", "PUNCT", 5, "punct"]])],
  ["When did Mara Quillfeather die ?", mk("When did Mara Quillfeather die ?", [["When", "ADV", 5, "advmod", { feats: "PronType=Int", karaka: "kāla" }], ["did", "AUX", 5, "aux"], ["Mara", "PROPN", 4, "flat"], ["Quillfeather", "PROPN", 5, "nsubj"], ["die", "VERB", 0, "root"], ["?", "PUNCT", 5, "punct"]])],
  ["Did Mara Quillfeather marry ?", mk("Did Mara Quillfeather marry ?", [["Did", "AUX", 4, "aux"], ["Mara", "PROPN", 3, "flat"], ["Quillfeather", "PROPN", 4, "nsubj"], ["marry", "VERB", 0, "root"], ["?", "PUNCT", 4, "punct"]])],
  ["Did Mara Quillfeather teach ?", mk("Did Mara Quillfeather teach ?", [["Did", "AUX", 4, "aux"], ["Mara", "PROPN", 3, "flat"], ["Quillfeather", "PROPN", 4, "nsubj"], ["teach", "VERB", 0, "root"], ["?", "PUNCT", 4, "punct"]])],
  ["Did Mara Quillfeather not marry ?", mk("Did Mara Quillfeather not marry ?", [["Did", "AUX", 5, "aux"], ["Mara", "PROPN", 3, "flat"], ["Quillfeather", "PROPN", 5, "nsubj"], ["not", "PART", 5, "advmod", { feats: "Polarity=Neg" }], ["marry", "VERB", 0, "root"], ["?", "PUNCT", 5, "punct"]])],
  ["Kew ?", mk("Kew ?", [["Kew", "PROPN", 0, "root"], ["?", "PUNCT", 1, "punct"]])],
]);
const rowsOfQuestion = (t) => { if (!Q.has(t)) throw new Error(`no rows for ${t}`); return Q.get(t); };
const run = (fields, over = {}) => fillForm({ form: { id: "t", fields }, text, parse, cast, pronouns, rowsOfQuestion, ...over });
const f = (id, question, type, extra = {}) => ({ id, question, type, ...extra });
const by = (r, id) => r.fields.find((x) => x.id === id);

test("a value that is a being is that REFERENT, found through the participants' referents (the question says 'Mara Quillfeather', the text says it twice)", () => {
  const x = by(run([f("founded", "What did Mara Quillfeather found ?", "string")]), "founded");
  assert.equal(x.status, "filled"); assert.equal(x.value, "Kew"); assert.equal(x.referent, "r:kew");
  assert.deepEqual(x.about.map((a) => [a.role, a.referent, a.by]), [["agent", "r:mara", "referent"]]);
  const [sa, sb] = x.evidence.sentenceAt.at; assert.equal(text.slice(sa, sb), S[0], "the sentence is found at its address");
});

test("a pronoun the read bound is its referent: 'She died in Edinburgh' answers 'Where did Mara Quillfeather die?'; unbound it is a typed gap", () => {
  const q = f("where", "Where did Mara Quillfeather die ?", "string");
  const ok = by(run([q]), "where"); assert.equal(ok.value, "Edinburgh"); assert.equal(ok.referent, "r:edin");
  const no = by(run([q], { pronouns: [] }), "where"); assert.equal(no.status, "gap"); assert.equal(no.reason, "unresolved_pronoun");
});

test("a literal (a year) is a literal with an address, typed as a number; not a referent", () => {
  const x = by(run([f("year", "When did Mara Quillfeather die ?", "integer")]), "year");
  assert.equal(x.value, 2004); assert.equal(x.referent, null);
  const [a, b] = x.evidence.address.at; assert.equal(text.slice(a, b), "2004"); assert.equal(x.evidence.address.bytes[1] - x.evidence.address.bytes[0], 4);
});

test("an enum field takes only a listed value", () => {
  const q = "Where did Mara Quillfeather die ?";
  assert.equal(by(run([f("w", q, "enum", { enum: ["Leeds", "Edinburgh"] })]), "w").value, "Edinburgh");
  assert.equal(by(run([f("w", q, "enum", { enum: ["Leeds"] })]), "w").reason, "not_in_enum");
});

test("a boolean is the polarity of the clause that says it: denied = false; no clause = no answer, never false", () => {
  const r = run([f("married", "Did Mara Quillfeather marry ?", "boolean"), f("taught", "Did Mara Quillfeather teach ?", "boolean")]);
  assert.equal(by(r, "married").value, false);
  assert.equal(by(r, "taught").status, "gap"); assert.equal(by(r, "taught").reason, "no_clause");
});

test("a negated question and a question with no hole are typed gaps, and every empty field says why", () => {
  const r = run([f("n", "Did Mara Quillfeather not marry ?", "boolean"), f("u", "Kew ?", "string"), f("year", "When did Mara Quillfeather die ?", "string")]);
  assert.equal(by(r, "n").reason, "negated_question"); assert.equal(by(r, "u").reason, "unreadable_question");
  assert.ok(r.fields.filter((x) => x.status === "gap").every((x) => x.reason), "no silent empties");
  assert.equal(r.summary.filled, 1); assert.deepEqual(r.summary.gaps, { negated_question: 1, unreadable_question: 1 });
});

test("a number word is not converted: a typed gap", () => {
  const t2 = "Mara taught for thirty years.";
  const rows2 = mk(t2, [["Mara", "PROPN", 2, "nsubj"], ["taught", "VERB", 0, "root", { lemma: "teach" }], ["for", "ADP", 5, "case"], ["thirty", "NUM", 5, "nummod"], ["years", "NOUN", 2, "obl", { pr: [{ name: "kāla", level: 2, status: "rule" }] }], [".", "PUNCT", 2, "punct"]]);
  const q = mk("When did Mara teach ?", [["When", "ADV", 4, "advmod", { feats: "PronType=Int", karaka: "kāla" }], ["did", "AUX", 4, "aux"], ["Mara", "PROPN", 4, "nsubj"], ["teach", "VERB", 0, "root"], ["?", "PUNCT", 4, "punct"]]);
  const castM = [{ ref: "r:m", surface: "Mara", allSurfaces: ["Mara"], mentionSpans: [[0, 4]] }];
  const r = fillForm({ form: { id: "t", fields: [f("d", "When did Mara teach ?", "integer")] }, text: t2, parse: [{ order: 0, offset: 0, text: t2, rows: rows2 }], cast: castM, pronouns: [], rowsOfQuestion: () => q });
  assert.equal(by(r, "d").reason, "number_word"); assert.equal(by(r, "d").detail, "thirty years");
});
