// fill-form.test.mjs — a form filled referent by referent, on rows built by hand (the reader's own marks; no parser).
import test from "node:test";
import assert from "node:assert/strict";
import { fillForm, framesOfRead, parseNumber, SAID_MAX } from "./fill-form.js";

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
const runP = (fields, over = {}) => run(fields, { usePronouns: true, ...over });   // the pronoun bindings are used only when asked for
const f = (id, question, type, extra = {}) => ({ id, question, type, ...extra });
const by = (r, id) => r.fields.find((x) => x.id === id);

test("a value that is a being is that REFERENT, found through the participants' referents (the question says 'Mara Quillfeather', the text says it twice)", () => {
  const x = by(run([f("founded", "What did Mara Quillfeather found ?", "string")]), "founded");
  assert.equal(x.status, "filled"); assert.equal(x.value, "Kew"); assert.equal(x.referent, "r:kew");
  assert.deepEqual(x.about.map((a) => [a.role, a.referent, a.via]), [["agent", "r:mara", "referent"]]);
  const [sa, sb] = x.evidence.sentenceAt.at; assert.equal(text.slice(sa, sb), S[0], "the sentence is found at its address");
});

test("a pronoun the read bound is its referent: 'She died in Edinburgh' answers 'Where did Mara Quillfeather die?'; unbound it is a typed gap", () => {
  const q = f("where", "Where did Mara Quillfeather die ?", "string");
  const ok = by(runP([q]), "where"); assert.equal(ok.value, "Edinburgh"); assert.equal(ok.referent, "r:edin"); assert.deepEqual(ok.restsOn, ["pronoun"], "an answer that rests on a pronoun binding says so");
  const no = by(runP([q], { pronouns: [] }), "where"); assert.equal(no.status, "gap"); assert.equal(no.reason, "unresolved_pronoun");
  const off = by(run([q]), "where"); assert.equal(off.status, "gap"); assert.equal(off.reason, "unresolved_pronoun", "pronoun bindings are NOT used unless asked: the binder is about 0.5 to 0.7 right");
});

test("a literal (a year) is a literal with an address, typed as a number; not a referent", () => {
  const x = by(runP([f("year", "When did Mara Quillfeather die ?", "integer")]), "year");
  assert.equal(x.value, 2004); assert.equal(x.referent, null);
  const [a, b] = x.evidence.address.at; assert.equal(text.slice(a, b), "2004"); assert.equal(x.evidence.address.bytes[1] - x.evidence.address.bytes[0], 4);
});

test("an enum field takes only a listed value", () => {
  const q = "Where did Mara Quillfeather die ?";
  assert.equal(by(runP([f("w", q, "enum", { enum: ["Leeds", "Edinburgh"] })]), "w").value, "Edinburgh");
  assert.equal(by(runP([f("w", q, "enum", { enum: ["Leeds"] })]), "w").reason, "not_in_enum");
});

test("a boolean is the polarity of the clause that says it: denied = false; no clause = no answer, never false", () => {
  const r = run([f("married", "Did Mara Quillfeather marry ?", "boolean"), f("taught", "Did Mara Quillfeather teach ?", "boolean")]);
  assert.equal(by(r, "married").value, false);
  assert.equal(by(r, "taught").status, "gap"); assert.equal(by(r, "taught").reason, "no_clause");
});

test("a negated question and a question with no hole are typed gaps, and every empty field says why", () => {
  const r = runP([f("n", "Did Mara Quillfeather not marry ?", "boolean"), f("u", "Kew ?", "string"), f("year", "When did Mara Quillfeather die ?", "string")]);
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

// ---- frames: computed once, kept as JSON, answered from with no read
const ALL = [f("founded", "What did Mara Quillfeather found ?", "string"), f("where", "Where did Mara Quillfeather die ?", "string"), f("year", "When did Mara Quillfeather die ?", "integer"),
  f("married", "Did Mara Quillfeather marry ?", "boolean"), f("taught", "Did Mara Quillfeather teach ?", "boolean"), f("w2", "Where did Mara Quillfeather die ?", "enum", { enum: ["Leeds"] }), f("u", "Kew ?", "string")];

test("the result from frames that went through JSON (the log) equals the result from the parse, field for field", () => {
  const fresh = runP(ALL), base = framesOfRead({ text, parse, cast, pronouns, usePronouns: true });
  const viaLog = fillForm({ form: { id: "t", fields: ALL }, frames: JSON.parse(JSON.stringify(base)), rowsOfQuestion });
  assert.deepEqual(viaLog, fresh);
  assert.ok(fresh.summary.filled >= 4, "the comparison is not vacuous: several fields are filled");
});

test("the frames hold no sentence of the document, and every participant has an address", () => {
  const base = framesOfRead({ text, parse, cast, pronouns }), json = JSON.stringify(base);
  for (const sentence of S) assert.ok(!json.includes(sentence.slice(0, 20)), `a sentence is in the frames: ${sentence}`);
  assert.equal(base.sentences.length, 3); assert.equal(base.crlf, false);
  const founded = base.frames.find((x) => x.pred === "found"); assert.equal(founded.roles.agent.ref, "r:mara"); assert.equal(text.slice(...founded.roles.patient.address.at), "Kew");
  assert.deepEqual(base.cast.map((c) => c.ref), ["r:mara", "r:kew", "r:edin"]);
});

test("a phrase over SAID_MAX characters is not written into a frame: its address is, and a string field says so", () => {
  const long = "Mara lived in a " + Array.from({ length: 24 }, (_, i) => `quiet${i}`).join(" ") + " village.";
  const toks = [["Mara", "PROPN", 2, "nsubj"], ["lived", "VERB", 0, "root", { lemma: "live" }], ["in", "ADP", 29, "case"], ["a", "DET", 29, "det"], ...Array.from({ length: 24 }, (_, i) => [`quiet${i}`, "ADJ", 29, "amod"]), ["village", "NOUN", 2, "obl", { pr: RULE }], [".", "PUNCT", 2, "punct"]];
  const rows1 = mk(long, toks);
  const q = mk("Where did Mara live ?", [["Where", "ADV", 4, "advmod", { feats: "PronType=Int", karaka: "adhikaraṇa" }], ["did", "AUX", 4, "aux"], ["Mara", "PROPN", 4, "nsubj"], ["live", "VERB", 0, "root"], ["?", "PUNCT", 4, "punct"]]);
  const base = framesOfRead({ text: long, parse: [{ order: 0, offset: 0, text: long, rows: rows1 }], cast: [{ ref: "r:m", surface: "Mara", allSurfaces: ["Mara"], mentionSpans: [[0, 4]] }], pronouns: [] });
  const part = base.frames.find((x) => x.pred === "live").roles.adhikaraṇa;
  assert.equal(part.said, null); assert.ok(part.address.at[1] - part.address.at[0] > SAID_MAX);
  const r = fillForm({ form: { id: "t", fields: [f("w", "Where did Mara live ?", "string")] }, frames: base, rowsOfQuestion: () => q });
  assert.equal(r.fields[0].reason, "phrase_too_long");
});

// ---- a document with CRLF: the parse reads normalised text, the cast and the log are in raw offsets
test("CRLF (even a line wrap inside a sentence): the same referents, and addresses that find the words in the RAW text", () => {
  const N = ["Mara Quillfeather\nfounded Kew.", S[1], S[2]], R0 = "Mara Quillfeather\r\nfounded Kew.";
  const textC = [R0, N[1], N[2]].join("\r\n"), off1 = R0.length + 2, off2 = off1 + N[1].length + 2;
  const rowsC = [
    mk(N[0], [["Mara", "PROPN", 2, "flat"], ["Quillfeather", "PROPN", 3, "nsubj"], ["founded", "VERB", 0, "root", { lemma: "found" }], ["Kew", "PROPN", 3, "obj"], [".", "PUNCT", 3, "punct"]]), rows[1], rows[2]];
  const parseC = N.map((t, i) => ({ order: i, offset: [0, off1, off2][i], text: t, rows: rowsC[i] }));
  const castC = [{ ref: "r:mara", surface: "Mara Quillfeather", allSurfaces: ["Mara Quillfeather", "Quillfeather"], mentionSpans: [[0, 17], [textC.indexOf("Mara Quillfeather", off2), textC.indexOf("Mara Quillfeather", off2) + 17]] },
    { ref: "r:kew", surface: "Kew", allSurfaces: ["Kew"], mentionSpans: [[textC.indexOf("Kew"), textC.indexOf("Kew") + 3]] }, { ref: "r:edin", surface: "Edinburgh", allSurfaces: ["Edinburgh"], mentionSpans: [[textC.indexOf("Edinburgh"), textC.indexOf("Edinburgh") + 9]] }];
  const she = textC.indexOf("She"), pr = [{ pronoun: "She", at: [she, she + 3], ref: "r:mara" }];
  const base = framesOfRead({ text: textC, parse: parseC, cast: castC, pronouns: pr, usePronouns: true }); assert.equal(base.crlf, true);
  assert.equal(textC.slice(...base.sentences[0].at), R0, "the first sentence is found at its address in the raw text");
  const r = fillForm({ form: { id: "t", fields: [f("founded", "What did Mara Quillfeather found ?", "string"), f("where", "Where did Mara Quillfeather die ?", "string"), f("year", "When did Mara Quillfeather die ?", "integer")] }, text: textC, parse: parseC, cast: castC, pronouns: pr, usePronouns: true, rowsOfQuestion });
  assert.deepEqual(r.fields.map((x) => [x.status, x.value, x.referent]), [["filled", "Kew", "r:kew"], ["filled", "Edinburgh", "r:edin"], ["filled", 2004, null]]);
  assert.equal(textC.slice(...r.fields[0].evidence.address.at), "Kew"); assert.equal(textC.slice(...r.fields[2].evidence.address.at), "2004");
  assert.deepEqual(r.fields[1].about.map((a) => a.via), ["referent"], "the pronoun was bound: matched by referent, not by word");
});

test("`via` says word when the text's side has no referent, and is null when no clause met the question", () => {
  const noMara = cast.filter((c) => c.ref !== "r:mara");   // the cast does not know Mara
  const r = run([f("founded", "What did Mara Quillfeather found ?", "string"), f("u", "Kew ?", "string")], { cast: noMara });
  assert.equal(r.fields[0].status, "filled"); assert.equal(r.fields[0].about[0].referent, null); assert.equal(r.fields[0].about[0].via, "word");
  assert.equal(r.fields[1].status, "gap"); assert.equal(r.fields[1].about, undefined);
  const g = run([f("where", "Where did Mara Quillfeather die ?", "string")], { pronouns: [] }).fields[0]; assert.equal(g.reason, "unresolved_pronoun"); assert.deepEqual(g.about.map((a) => a.via), [null]);
});

test("a gap's detail is short (never a long passage of the document), and the form's author rides the result", () => {
  const r = fillForm({ form: { id: "t", author: "me", fields: [f("w", "Where did Mara Quillfeather die ?", "enum", { enum: ["Leeds"] })] }, text, parse, cast, pronouns, usePronouns: true, rowsOfQuestion });
  assert.equal(r.author, "me"); assert.ok(r.fields[0].detail.length <= SAID_MAX);
});

// ---- one bad field is that field's gap, never the form's
test("a field with no id, a repeated id, no question, or a question the parser throws on is its own gap; the good fields are still filled", () => {
  const throwing = (t) => { if (t === "Boom ?") throw new Error("the parser fell over"); return rowsOfQuestion(t); };
  const r = fillForm({ form: { fields: [f("ok", "What did Mara Quillfeather found ?", "string"), { question: "What did Mara Quillfeather found ?", type: "string" }, f("ok", "What did Mara Quillfeather found ?", "string"), { id: "nq", type: "string" }, f("boom", "Boom ?", "string")] }, text, parse, cast, pronouns, rowsOfQuestion: throwing });
  assert.match(r.form, /^form-[0-9a-f]{8}$/, "an unnamed form is named by its questions");
  assert.deepEqual(r.fields.map((x) => [x.id, x.status, x.reason ?? null]), [["ok", "filled", null], ["field1", "filled", null], ["ok#2", "gap", "duplicate_field_id"], ["nq", "gap", "unreadable_question"], ["boom", "gap", "question_failed"]]);
  assert.equal(r.fields[0].value, "Kew"); assert.equal(r.fields[4].detail, "the parser fell over");
  assert.equal(fillForm({ form: { fields: [f("a", "What did Mara Quillfeather found ?", "string")] }, text, parse, cast, pronouns, rowsOfQuestion }).form, fillForm({ form: { fields: [f("b", "What did Mara Quillfeather found ?", "string")] }, text, parse, cast, pronouns, rowsOfQuestion }).form, "the name comes from the questions, not the ids");
});

// ---- wrong values found by an independent review, each pinned
test("D8: numbers are read strictly: a thousands point is ambiguous, a leading zero or a sign or a range is not a number, words are words", () => {
  const T = { "1,200": 1200, "2.9": 2.9, "-5": -5, "0": 0, "0.5": 0.5, "12": 12 };
  for (const [said, n] of Object.entries(T)) assert.deepEqual(parseNumber(said), { n }, said);
  const R = { "1.000": "number_ambiguous", "12.345.678": "number_ambiguous", "0012": "not_a_number", "+7": "not_a_number", "10 000": "not_a_number", "1.5e3": "not_a_number", "1931-1935": "not_a_number", "the 1930s": "not_a_number", "thirty": "number_word", "June 1931": "not_a_number" };
  for (const [said, reason] of Object.entries(R)) assert.deepEqual(parseNumber(said), { reason }, said);
});

test("D9: the value of a string field is the words as written, whatever the cast's own surface is; the referent says which being", () => {
  const lower = cast.map((c) => (c.ref === "r:mara" ? { ...c, surface: "mara quillfeather" } : c));
  const q = ["Who founded Kew ?", mk("Who founded Kew ?", [["Who", "PRON", 2, "nsubj", { feats: "PronType=Int" }], ["founded", "VERB", 0, "root", { lemma: "found" }], ["Kew", "PROPN", 2, "obj"], ["?", "PUNCT", 2, "punct"]])];
  const r = fillForm({ form: { id: "t", fields: [f("who", "Who founded Kew ?", "string")] }, text, parse, cast: lower, pronouns, rowsOfQuestion: (t) => (t === "Who founded Kew ?" ? q[1] : rowsOfQuestion(t)) });
  assert.equal(r.fields[0].value, "Mara Quillfeather"); assert.equal(r.fields[0].referent, "r:mara");
});

test("D5: a participant whose first name opens the sentence (outside the cast's span) is still the being its surname lies in", () => {
  const T = "Anna Berg was born in Oslo."; const rows = mk(T, [["Anna", "PROPN", 4, "nsubj:pass"], ["Berg", "PROPN", 1, "flat"], ["was", "AUX", 4, "aux:pass"], ["born", "VERB", 0, "root", { feats: PART, lemma: "bear" }], ["in", "ADP", 6, "case"], ["Oslo", "PROPN", 4, "obl", { pr: RULE }], [".", "PUNCT", 4, "punct"]]);
  const q = mk("Where was Berg born ?", [["Where", "ADV", 4, "advmod", { feats: "PronType=Int", karaka: "adhikaraṇa" }], ["was", "AUX", 4, "cop"], ["Berg", "PROPN", 4, "nsubj"], ["born", "VERB", 0, "root", { feats: PART, lemma: "bear" }], ["?", "PUNCT", 4, "punct"]]);
  const c = [{ ref: "r:berg", surface: "Berg", allSurfaces: ["Berg"], mentionSpans: [[5, 9]] }, { ref: "r:oslo", surface: "Oslo", allSurfaces: ["Oslo"], mentionSpans: [[T.indexOf("Oslo"), T.indexOf("Oslo") + 4]] }];
  const x = fillForm({ form: { id: "t", fields: [f("w", "Where was Berg born ?", "string")] }, text: T, parse: [{ order: 0, offset: 0, text: T, rows }], cast: c, pronouns: [], rowsOfQuestion: () => q }).fields[0];
  assert.equal(x.value, "Oslo"); assert.equal(x.referent, "r:oslo"); assert.deepEqual(x.about.map((a) => [a.referent, a.via]), [["r:berg", "referent"]], "met by referent, not by word");
});
