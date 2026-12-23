// eot-clauses.test.mjs — a question as the same thing with a hole in it, filled from a text, on rows built by hand (the reader's own marks, no parser needed).
import test from "node:test";
import assert from "node:assert/strict";
import { eot } from "./eot-clauses.js";

// mk("Where is it based ?", [[form, upos, head, deprel, { feats, karaka, lemma }], ...]) -> rows with ids 1.. and character offsets
function mk(sentence, specs) {
  let at = 0;
  return specs.map(([form, upos, head, deprel, o = {}], i) => { const start = sentence.indexOf(form, at); at = start + form.length; return { id: i + 1, form, lemma: o.lemma ?? form.toLowerCase(), upos, feats: o.feats ?? "_", head, deprel, karaka: o.karaka ?? null, ...(o.pr ? { paniniRoles: o.pr } : {}), start, end: at }; });
}
const reading = (table) => (text) => { const hit = table.get(text.trim()); if (!hit) throw new Error(`no rows for ${text}`); return [{ sentence: text.trim(), rows: hit }]; };
const E = (pairs) => eot(reading(new Map(pairs)));
const PART = "VerbForm=Part|Voice=Pass";

const qBased = ["Where is Westlake Devices based ?", mk("Where is Westlake Devices based ?", [["Where", "ADV", 5, "advmod", { feats: "PronType=Rel", karaka: "adhikaraṇa" }], ["is", "AUX", 5, "cop"], ["Westlake", "PROPN", 4, "flat"], ["Devices", "PROPN", 5, "nsubj"], ["based", "VERB", 0, "root", { feats: PART, lemma: "base" }], ["?", "PUNCT", 5, "punct"]])];
const sBased = ["Westlake Devices is based in Portland .", mk("Westlake Devices is based in Portland .", [["Westlake", "PROPN", 2, "flat"], ["Devices", "PROPN", 4, "nsubj:pass"], ["is", "AUX", 4, "aux:pass"], ["based", "VERB", 0, "root", { feats: PART, lemma: "base" }], ["in", "ADP", 6, "case"], ["Portland", "PROPN", 4, "obl", { karaka: "adhikaraṇa" }], [".", "PUNCT", 4, "punct"]])];

test("a where-question about a named thing is filled from the clause that says where it is", () => {
  const e = E([qBased, sBased]); const v = e.voidOf(qBased[0]);
  assert.equal(v.hole, "where");            // what callers show and compare: the question word
  assert.equal(v.slot, "adhikaraṇa");       // what the reader's own mark gives it, and what fill reads from the text
  assert.deepEqual(e.fill(v, sBased[0]).map((x) => x.filler.said), ["Portland"]);
});

test("a question that lost its subject to the parser names nothing to ask it of: a gap, never an answer from any clause with that verb", () => {
  const q = ["Where is Westlake based ?", mk("Where is Westlake based ?", [["Where", "ADV", 4, "advmod", { feats: "PronType=Rel", karaka: "adhikaraṇa" }], ["is", "AUX", 4, "cop"], ["Westlake", "PROPN", 4, "compound"], ["based", "VERB", 0, "root", { feats: PART, lemma: "base" }], ["?", "PUNCT", 4, "punct"]])];
  const v = E([q, sBased]).voidOf(q[0]);
  assert.ok(v.gap, "voidOf must refuse it");
});

test("two participants with one role in a clause are ambiguous: nothing is returned for that role", () => {
  const q = ["Where was Mara born ?", mk("Where was Mara born ?", [["Where", "ADV", 4, "advmod", { feats: "PronType=Rel", karaka: "adhikaraṇa" }], ["was", "AUX", 4, "cop"], ["Mara", "PROPN", 4, "nsubj"], ["born", "VERB", 0, "root", { feats: PART, lemma: "bear" }], ["?", "PUNCT", 4, "punct"]])];
  const s = ["Mara was born in Inverness in 1931 .", mk("Mara was born in Inverness in 1931 .", [["Mara", "PROPN", 3, "nsubj:pass"], ["was", "AUX", 3, "aux:pass"], ["born", "VERB", 0, "root", { feats: PART, lemma: "bear" }], ["in", "ADP", 5, "case"], ["Inverness", "PROPN", 3, "obl", { karaka: "adhikaraṇa" }], ["in", "ADP", 7, "case"], ["1931", "NUM", 3, "obl", { karaka: "adhikaraṇa" }], [".", "PUNCT", 3, "punct"]])];
  const e = E([q, s]); assert.deepEqual(e.fill(e.voidOf(q[0]), s[0]), []);
});

test("a time is said as its whole phrase, and a clause is no reason", () => {
  const q = ["When did Mara teach ?", mk("When did Mara teach ?", [["When", "ADV", 4, "advmod", { feats: "PronType=Int", karaka: "kāla" }], ["did", "AUX", 4, "aux"], ["Mara", "PROPN", 4, "nsubj"], ["teach", "VERB", 0, "root"], ["?", "PUNCT", 4, "punct"]])];
  const s = ["Mara taught for thirty years .", mk("Mara taught for thirty years .", [["Mara", "PROPN", 2, "nsubj"], ["taught", "VERB", 0, "root", { lemma: "teach" }], ["for", "ADP", 5, "case"], ["thirty", "NUM", 5, "nummod"], ["years", "NOUN", 2, "obl", { karaka: "kāla" }], [".", "PUNCT", 2, "punct"]])];
  const e = E([q, s]); assert.deepEqual(e.fill(e.voidOf(q[0]), s[0]).map((x) => x.filler.said), ["thirty years"]);
  const why = ["Why did Mara leave ?", mk("Why did Mara leave ?", [["Why", "ADV", 4, "advmod", { feats: "PronType=Int", karaka: "hetu" }], ["did", "AUX", 4, "aux"], ["Mara", "PROPN", 4, "nsubj"], ["leave", "VERB", 0, "root"], ["?", "PUNCT", 4, "punct"]])];
  const because = ["Mara left because it rained .", mk("Mara left because it rained .", [["Mara", "PROPN", 2, "nsubj"], ["left", "VERB", 0, "root", { lemma: "leave" }], ["because", "SCONJ", 5, "mark"], ["it", "PRON", 5, "nsubj"], ["rained", "VERB", 2, "advcl", { karaka: "hetu", lemma: "rain" }], [".", "PUNCT", 2, "punct"]])];
  const e2 = E([why, because]); assert.deepEqual(e2.fill(e2.voidOf(why[0]), because[0]), []);
});

test("a relative adverb inside a question asks nothing; a who-question still fills, active and passive", () => {
  const rel = ["Is the town where she lives nice ?", mk("Is the town where she lives nice ?", [["Is", "AUX", 7, "cop"], ["the", "DET", 3, "det"], ["town", "NOUN", 7, "nsubj"], ["where", "ADV", 6, "advmod", { feats: "PronType=Rel", karaka: "adhikaraṇa" }], ["she", "PRON", 6, "nsubj"], ["lives", "VERB", 3, "acl:relcl", { lemma: "live" }], ["nice", "ADJ", 0, "root"], ["?", "PUNCT", 7, "punct"]])];
  assert.ok(E([rel]).voidOf(rel[0]).gap);
  const q = ["Who founded the garden ?", mk("Who founded the garden ?", [["Who", "PRON", 2, "nsubj", { feats: "PronType=Int" }], ["founded", "VERB", 0, "root", { lemma: "found" }], ["the", "DET", 4, "det"], ["garden", "NOUN", 2, "obj"], ["?", "PUNCT", 2, "punct"]])];
  const a = ["Mara founded the garden .", mk("Mara founded the garden .", [["Mara", "PROPN", 2, "nsubj"], ["founded", "VERB", 0, "root", { lemma: "found" }], ["the", "DET", 4, "det"], ["garden", "NOUN", 2, "obj"], [".", "PUNCT", 2, "punct"]])];
  const p = ["The garden was founded by Mara .", mk("The garden was founded by Mara .", [["The", "DET", 2, "det"], ["garden", "NOUN", 4, "nsubj:pass"], ["was", "AUX", 4, "aux:pass"], ["founded", "VERB", 0, "root", { lemma: "found", feats: PART }], ["by", "ADP", 6, "case"], ["Mara", "PROPN", 4, "obl:agent"], [".", "PUNCT", 4, "punct"]])];
  const e = E([q, a, p]); const v = e.voidOf(q[0]);
  assert.deepEqual(e.fill(v, a[0]).map((x) => x.filler.said), ["Mara"]);
  assert.deepEqual(e.fill(v, p[0]).map((x) => x.filler.said), ["Mara"]);
});

test("a participle that only modifies a noun is not read as a passive clause", () => {
  const s = ["The tree planted by Mara grew .", mk("The tree planted by Mara grew .", [["The", "DET", 2, "det"], ["tree", "NOUN", 6, "nsubj"], ["planted", "VERB", 2, "acl", { feats: PART, lemma: "plant" }], ["by", "ADP", 5, "case"], ["Mara", "PROPN", 3, "obl:agent"], ["grew", "VERB", 0, "root", { lemma: "grow" }], [".", "PUNCT", 6, "punct"]])];
  assert.deepEqual(E([s]).clauses(s[0]).map((c) => c.pred), ["grow"]);
});

// ---- reading the level-aware Pāṇini labels (rows from rowsOfWithPaniniRoles carry `paniniRoles`)
const PLACE_RULE = [{ name: "adhikaraṇa", level: 1, sutra: "1.4.45", status: "rule" }];
const YEAR = [{ name: "adhikaraṇa", level: 1, sutra: "1.4.45", status: "interpretive" }, { name: "kāla", level: 2, sutra: "2.3.36", status: "interpretive" }];
const qDie = (word, karaka) => [`${word} did Emily Dickinson die ?`, mk(`${word} did Emily Dickinson die ?`, [[word, "ADV", 5, "advmod", { feats: "PronType=Int", karaka }], ["did", "AUX", 5, "aux"], ["Emily", "PROPN", 4, "flat"], ["Dickinson", "PROPN", 5, "nsubj"], ["die", "VERB", 0, "root"], ["?", "PUNCT", 5, "punct"]])];
const sDie = ["Emily Dickinson died in Amherst in 1886 .", mk("Emily Dickinson died in Amherst in 1886 .", [["Emily", "PROPN", 2, "flat"], ["Dickinson", "PROPN", 3, "nsubj"], ["died", "VERB", 0, "root", { lemma: "die" }], ["in", "ADP", 5, "case"], ["Amherst", "PROPN", 3, "obl", { karaka: "kāla", pr: PLACE_RULE }], ["in", "ADP", 7, "case"], ["1886", "NUM", 3, "obl", { karaka: "kāla", pr: YEAR }], [".", "PUNCT", 3, "punct"]])];

test("with the Pāṇini labels, the place is the place and the year is the time (karaka-total marked both time)", () => {
  const qWhen = qDie("When", "kāla"), qWhere = qDie("Where", "adhikaraṇa"); const e = E([qWhen, qWhere, sDie]);
  assert.deepEqual(e.fill(e.voidOf(qWhen[0]), sDie[0]).map((x) => x.filler.said), ["1886"]);
  assert.deepEqual(e.fill(e.voidOf(qWhere[0]), sDie[0]).map((x) => x.filler.said), ["Amherst"]);
});

test("a year never beats a place for 'where': an interpretive label loses to a rule for the same role", () => {
  const q = ["Where was Mara born ?", mk("Where was Mara born ?", [["Where", "ADV", 4, "advmod", { feats: "PronType=Rel", karaka: "adhikaraṇa" }], ["was", "AUX", 4, "cop"], ["Mara", "PROPN", 4, "nsubj"], ["born", "VERB", 0, "root", { feats: PART, lemma: "bear" }], ["?", "PUNCT", 4, "punct"]])];
  const w = ["When was Mara born ?", mk("When was Mara born ?", [["When", "ADV", 4, "advmod", { feats: "PronType=Int", karaka: "kāla" }], ["was", "AUX", 4, "cop"], ["Mara", "PROPN", 4, "nsubj"], ["born", "VERB", 0, "root", { feats: PART, lemma: "bear" }], ["?", "PUNCT", 4, "punct"]])];
  const s = ["Mara was born in 1931 in Inverness .", mk("Mara was born in 1931 in Inverness .", [["Mara", "PROPN", 3, "nsubj:pass"], ["was", "AUX", 3, "aux:pass"], ["born", "VERB", 0, "root", { feats: PART, lemma: "bear" }], ["in", "ADP", 5, "case"], ["1931", "NUM", 3, "obl", { karaka: "adhikaraṇa", pr: YEAR }], ["in", "ADP", 7, "case"], ["Inverness", "PROPN", 3, "obl", { karaka: "adhikaraṇa", pr: PLACE_RULE }], [".", "PUNCT", 3, "punct"]])];
  const e = E([q, w, s]);
  assert.deepEqual(e.fill(e.voidOf(q[0]), s[0]).map((x) => x.filler.said), ["Inverness"]);
  assert.deepEqual(e.fill(e.voidOf(w[0]), s[0]).map((x) => x.filler.said), ["1931"]);
});

test("two participants that are both a rule for the same role stay ambiguous", () => {
  const q = qDie("Where", "adhikaraṇa");
  const s = ["Emily Dickinson died in Amherst in Boston .", mk("Emily Dickinson died in Amherst in Boston .", [["Emily", "PROPN", 2, "flat"], ["Dickinson", "PROPN", 3, "nsubj"], ["died", "VERB", 0, "root", { lemma: "die" }], ["in", "ADP", 5, "case"], ["Amherst", "PROPN", 3, "obl", { pr: PLACE_RULE }], ["in", "ADP", 7, "case"], ["Boston", "PROPN", 3, "obl", { pr: PLACE_RULE }], [".", "PUNCT", 3, "punct"]])];
  const e = E([q, s]); assert.deepEqual(e.fill(e.voidOf(q[0]), s[0]), []);
});

test("rows without Pāṇini labels keep karaka-total's mark (the old behaviour)", () => {
  const plain = ["Emily Dickinson died in Amherst .", mk("Emily Dickinson died in Amherst .", [["Emily", "PROPN", 2, "flat"], ["Dickinson", "PROPN", 3, "nsubj"], ["died", "VERB", 0, "root", { lemma: "die" }], ["in", "ADP", 5, "case"], ["Amherst", "PROPN", 3, "obl", { karaka: "adhikaraṇa" }], [".", "PUNCT", 3, "punct"]])];
  const q = qDie("Where", "adhikaraṇa"); const e = E([q, plain]);
  assert.deepEqual(e.fill(e.voidOf(q[0]), plain[0]).map((x) => x.filler.said), ["Amherst"]);
});

// ---- referents: participants are the same when their referent ids are; words only where an id is missing
const ref = (table) => (row) => table[row.form] ?? null;
test("referent ids decide when both sides have one: same words, different referents are different; different words, one referent are the same", () => {
  const q = ["Who founded Kew ?", mk("Who founded Kew ?", [["Who", "PRON", 2, "nsubj", { feats: "PronType=Int" }], ["founded", "VERB", 0, "root", { lemma: "found" }], ["Kew", "PROPN", 2, "obj"], ["?", "PUNCT", 2, "punct"]])];
  const s = ["Mara founded Kew .", mk("Mara founded Kew .", [["Mara", "PROPN", 2, "nsubj"], ["founded", "VERB", 0, "root", { lemma: "found" }], ["Kew", "PROPN", 2, "obj"], [".", "PUNCT", 2, "punct"]])];
  const same = eot(reading(new Map([q, s])), { refOf: ref({ Kew: "r:kew" }) }), other = eot(reading(new Map([q, s])), { refOf: (row, n, ctx) => (row.form === "Kew" ? (ctx.sentence.startsWith("Who") ? "r:kew" : "r:another-kew") : null) });
  assert.deepEqual(same.fill(same.voidOf(q[0]), s[0]).map((x) => x.filler.said), ["Mara"]);
  assert.deepEqual(other.fill(other.voidOf(q[0]), s[0]), []);   // the same word "Kew", two referents
  const one = eot(reading(new Map([q, s])), { refOf: (row, n, ctx) => (row.form === "Kew" ? "r:kew" : null) });
  assert.deepEqual(one.fill(one.voidOf(q[0]), s[0]).map((x) => x.filler.said), ["Mara"]);
});

test("where either side has no referent the words decide, as before; no refOf at all is the old behaviour", () => {
  const q = ["Who founded Kew ?", mk("Who founded Kew ?", [["Who", "PRON", 2, "nsubj", { feats: "PronType=Int" }], ["founded", "VERB", 0, "root", { lemma: "found" }], ["Kew", "PROPN", 2, "obj"], ["?", "PUNCT", 2, "punct"]])];
  const s = ["Mara founded Kew .", mk("Mara founded Kew .", [["Mara", "PROPN", 2, "nsubj"], ["founded", "VERB", 0, "root", { lemma: "found" }], ["Kew", "PROPN", 2, "obj"], [".", "PUNCT", 2, "punct"]])];
  const half = eot(reading(new Map([q, s])), { refOf: (row, n, ctx) => (row.form === "Kew" && !ctx.sentence.startsWith("Who") ? "r:kew" : null) });
  assert.deepEqual(half.fill(half.voidOf(q[0]), s[0]).map((x) => x.filler.said), ["Mara"]);
  const none = eot(reading(new Map([q, s]))); assert.deepEqual(none.fill(none.voidOf(q[0]), s[0]).map((x) => x.filler.said), ["Mara"]);
  assert.equal(none.clauses(s[0])[0].roles.patient.ref, null);
});

test("two places in one clause stay ambiguous for fill, and fillAll hands back every candidate, flagged, for a caller that holds containment", () => {
  const q = qDie("Where", "adhikaraṇa");
  const s = ["Emily Dickinson died in Amherst in Massachusetts .", mk("Emily Dickinson died in Amherst in Massachusetts .", [["Emily", "PROPN", 2, "flat"], ["Dickinson", "PROPN", 3, "nsubj"], ["died", "VERB", 0, "root", { lemma: "die" }], ["in", "ADP", 5, "case"], ["Amherst", "PROPN", 3, "obl", { pr: PLACE_RULE }], ["in", "ADP", 7, "case"], ["Massachusetts", "PROPN", 3, "obl", { pr: PLACE_RULE }], [".", "PUNCT", 3, "punct"]])];
  const e = eot(reading(new Map([q, s])), { refOf: ref({ Amherst: "r:amherst", Massachusetts: "r:ma" }) }); const v = e.voidOf(q[0]);
  assert.deepEqual(e.fill(v, s[0]), []);
  const all = e.fillAll(v, s[0]); assert.equal(all.length, 1); assert.equal(all[0].ambiguous, true);
  assert.deepEqual(all[0].candidates.map((c) => [c.said, c.ref]), [["Amherst", "r:amherst"], ["Massachusetts", "r:ma"]]);
});

// ---- wrong values found by an independent review, each pinned
const Rn = (id, who) => [`${who} ?`, 0];   // (unused helper kept out of the way)
test("D2: a year is time, not place: 'Where was Elena Rossi born?' is not answered by '1931'; 'When' is", () => {
  const where = ["Where was Elena Rossi born ?", mk("Where was Elena Rossi born ?", [["Where", "ADV", 5, "advmod", { feats: "PronType=Rel", karaka: "adhikaraṇa" }], ["was", "AUX", 5, "cop"], ["Elena", "PROPN", 4, "flat"], ["Rossi", "PROPN", 5, "nsubj"], ["born", "VERB", 0, "root", { feats: PART, lemma: "bear" }], ["?", "PUNCT", 5, "punct"]])];
  const when = ["When was Elena Rossi born ?", mk("When was Elena Rossi born ?", [["When", "ADV", 5, "advmod", { feats: "PronType=Int", karaka: "kāla" }], ["was", "AUX", 5, "cop"], ["Elena", "PROPN", 4, "flat"], ["Rossi", "PROPN", 5, "nsubj"], ["born", "VERB", 0, "root", { feats: PART, lemma: "bear" }], ["?", "PUNCT", 5, "punct"]])];
  const s = ["Elena Rossi was born in 1931 .", mk("Elena Rossi was born in 1931 .", [["Elena", "PROPN", 2, "flat"], ["Rossi", "PROPN", 5, "nsubj:pass"], ["was", "AUX", 5, "aux:pass"], ["in", "ADP", 6, "case"], ["born", "VERB", 0, "root", { feats: PART, lemma: "bear" }], ["1931", "NUM", 5, "obl", { pr: YEAR }], [".", "PUNCT", 5, "punct"]])];
  const e = E([where, when, s]);
  assert.deepEqual(e.fill(e.voidOf(where[0]), s[0]), [], "a year (a level-2 time) is not the place");
  assert.deepEqual(e.fill(e.voidOf(when[0]), s[0]).map((x) => x.filler.said), ["1931"]);
});

test("D3: a denial that also says where is SCOPED: 'Paolo did not die in Rome' is not a 'no' to 'Did Paolo die?'", () => {
  const q = ["Did Paolo Bianchi die ?", mk("Did Paolo Bianchi die ?", [["Did", "AUX", 4, "aux"], ["Paolo", "PROPN", 3, "flat"], ["Bianchi", "PROPN", 4, "nsubj"], ["die", "VERB", 0, "root"], ["?", "PUNCT", 4, "punct"]])];
  const s = ["Paolo Bianchi did not die in Rome .", mk("Paolo Bianchi did not die in Rome .", [["Paolo", "PROPN", 2, "flat"], ["Bianchi", "PROPN", 5, "nsubj"], ["did", "AUX", 5, "aux"], ["not", "PART", 5, "advmod", { feats: "Polarity=Neg" }], ["die", "VERB", 0, "root"], ["in", "ADP", 7, "case"], ["Rome", "PROPN", 5, "obl", { pr: PLACE_RULE }], [".", "PUNCT", 5, "punct"]])];
  const plain = ["Paolo Bianchi never died .", mk("Paolo Bianchi never died .", [["Paolo", "PROPN", 2, "flat"], ["Bianchi", "PROPN", 4, "nsubj"], ["never", "ADV", 4, "advmod", { feats: "PronType=Neg" }], ["died", "VERB", 0, "root", { lemma: "die" }], [".", "PUNCT", 4, "punct"]])];
  const e = E([q, s, plain]), v = e.askedOf(q[0]);
  const c = e.check(v, s[0]); assert.equal(c.no.length, 0); assert.equal(c.scoped.length, 1); assert.equal(c.yes.length, 0);
  const c2 = e.check(v, plain[0]); assert.equal(c2.no.length, 1, "a plain denial (nothing else said) is still a no");
});

test("D4: a common noun is compared by its WHOLE phrase: 'Paolo's sister' is not 'Elena's sister'; 'the farmer from Rome' is not 'the farmer from Turin'", () => {
  const s = ["Elena Rossi's sister sold a horse .", mk("Elena Rossi's sister sold a horse .", [["Elena", "PROPN", 2, "flat"], ["Rossi", "PROPN", 4, "nmod:poss"], ["'s", "PART", 2, "case"], ["sister", "NOUN", 5, "nsubj"], ["sold", "VERB", 0, "root", { lemma: "sell" }], ["a", "DET", 7, "det"], ["horse", "NOUN", 5, "obj"], [".", "PUNCT", 5, "punct"]])];
  const same = ["Did Elena Rossi's sister sell a horse ?", mk("Did Elena Rossi's sister sell a horse ?", [["Did", "AUX", 6, "aux"], ["Elena", "PROPN", 3, "flat"], ["Rossi", "PROPN", 5, "nmod:poss"], ["'s", "PART", 3, "case"], ["sister", "NOUN", 6, "nsubj"], ["sell", "VERB", 0, "root"], ["a", "DET", 8, "det"], ["horse", "NOUN", 6, "obj"], ["?", "PUNCT", 6, "punct"]])];
  const other = ["Did Paolo Bianchi's sister sell a horse ?", mk("Did Paolo Bianchi's sister sell a horse ?", [["Did", "AUX", 6, "aux"], ["Paolo", "PROPN", 3, "flat"], ["Bianchi", "PROPN", 5, "nmod:poss"], ["'s", "PART", 3, "case"], ["sister", "NOUN", 6, "nsubj"], ["sell", "VERB", 0, "root"], ["a", "DET", 8, "det"], ["horse", "NOUN", 6, "obj"], ["?", "PUNCT", 6, "punct"]])];
  const e = E([same, other, s]);
  assert.equal(e.check(e.askedOf(same[0]), s[0]).yes.length, 1); assert.equal(e.check(e.askedOf(other[0]), s[0]).yes.length, 0, "another person's sister is not this sister");
});

test("D6: unresolved_pronoun only where the pronoun is the ONLY thing that does not meet the question", () => {
  const s = ["He married Anna Berg .", mk("He married Anna Berg .", [["He", "PRON", 2, "nsubj"], ["married", "VERB", 0, "root", { lemma: "marry" }], ["Anna", "PROPN", 2, "obj"], ["Berg", "PROPN", 3, "flat"], [".", "PUNCT", 2, "punct"]])];
  const qRight = ["Did Paolo Bianchi marry Anna Berg ?", mk("Did Paolo Bianchi marry Anna Berg ?", [["Did", "AUX", 4, "aux"], ["Paolo", "PROPN", 3, "flat"], ["Bianchi", "PROPN", 4, "nsubj"], ["marry", "VERB", 0, "root"], ["Anna", "PROPN", 4, "obj"], ["Berg", "PROPN", 5, "flat"], ["?", "PUNCT", 4, "punct"]])];
  const qWrong = ["Did Paolo Bianchi marry Karl Holm ?", mk("Did Paolo Bianchi marry Karl Holm ?", [["Did", "AUX", 4, "aux"], ["Paolo", "PROPN", 3, "flat"], ["Bianchi", "PROPN", 4, "nsubj"], ["marry", "VERB", 0, "root"], ["Karl", "PROPN", 4, "obj"], ["Holm", "PROPN", 5, "flat"], ["?", "PUNCT", 4, "punct"]])];
  const e = E([qRight, qWrong, s]);
  assert.equal(e.why(e.askedOf(qRight[0]), s[0]), "unresolved_pronoun", "the clause marries Anna Berg and only its subject is a pronoun");
  assert.equal(e.why(e.askedOf(qWrong[0]), s[0]), "no_clause", "the clause marries someone else: the pronoun is not the reason");
});

test("D7: an adverbial clause under a subordinator ('If Paolo died in Rome, ...') is not the page's own claim", () => {
  const q = ["Where did Paolo Bianchi die ?", mk("Where did Paolo Bianchi die ?", [["Where", "ADV", 5, "advmod", { feats: "PronType=Int", karaka: "adhikaraṇa" }], ["did", "AUX", 5, "aux"], ["Paolo", "PROPN", 4, "flat"], ["Bianchi", "PROPN", 5, "nsubj"], ["die", "VERB", 0, "root"], ["?", "PUNCT", 5, "punct"]])];
  const s = ["If Paolo Bianchi died in Rome , Elena would inherit .", mk("If Paolo Bianchi died in Rome , Elena would inherit .", [["If", "SCONJ", 4, "mark"], ["Paolo", "PROPN", 3, "flat"], ["Bianchi", "PROPN", 4, "nsubj"], ["died", "VERB", 10, "advcl", { lemma: "die" }], ["in", "ADP", 6, "case"], ["Rome", "PROPN", 4, "obl", { pr: PLACE_RULE }], [",", "PUNCT", 10, "punct"], ["Elena", "PROPN", 10, "nsubj"], ["would", "AUX", 10, "aux"], ["inherit", "VERB", 0, "root"], [".", "PUNCT", 10, "punct"]])];
  const e = E([q, s]); assert.deepEqual(e.fill(e.voidOf(q[0]), s[0]), []); assert.equal(e.why(e.voidOf(q[0]), s[0]), "held");
});

test("a cyclic parse does not hang the module", () => {
  const s = ["a b .", mk("a b .", [["a", "NOUN", 2, "nsubj"], ["b", "VERB", 1, "root"], [".", "PUNCT", 2, "punct"]])];   // a is b's child and b is a's child
  assert.doesNotThrow(() => E([s]).clauses(s[0]));
});
