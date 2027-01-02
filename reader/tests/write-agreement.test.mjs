// tests/write-agreement.test.mjs — THE SUBJECT'S PERSON AND NUMBER REACH THE FORM CHOICE. A finite word handed in with no person or number used to be written from whichever cell of
// the form table came first ("You has said", "We does not go", "Is I ready"). The way back now takes agreement from the subject row, and where nothing gives it, says what was left
// open. The first tests are a made-up language's table (nothing leans on English). The ratchet is English: it needs the priors handed in (KHORA_PRIORS_DIR, with
// ud-grammar-eng.json.gz); without them it is skipped, and says so.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib";
import { realizeRecord, realizeToken } from "../kernel/eot-realize.js";
import { toEot } from "../kernel/eot-rich.js";

const row = (id, lemma, upos, feats, head, deprel) => ({ id, form: lemma, lemma, upos, xpos: "_", feats, head, deprel, deps: "_", misc: "_" });
const record = (R, language) => toEot({ lines: R.map((r) => [r.id, r.form, r.lemma, r.upos, "_", r.feats, r.head, r.deprel, "_", "_"].join("\t")), text: R.map((r) => r.form).join(" ") + ".", sentId: "s", tokens: R, comments: [], multi: [], empty: [] }, { language });
const words = (t) => t.slice(0, -1).toLowerCase().split(" ");

// a made-up language: the verb "mira" is written by person and number in the present, and one way in the past
const made = new Map([["VERB|mira|Number=Sing|Person=1|Tense=Pres", "miro"], ["VERB|mira|Number=Sing|Person=2|Tense=Pres", "miras"], ["VERB|mira|Number=Sing|Person=3|Tense=Pres", "mirat"], ["VERB|mira|Number=Plur|Person=1|Tense=Pres", "miramu"], ["VERB|mira|Number=Plur|Person=3|Tense=Pres", "mirant"],
  ["VERB|mira|Number=Sing|Person=1|Tense=Past", "mirav"], ["VERB|mira|Number=Sing|Person=3|Tense=Past", "mirav"], ["VERB|mira|Number=Plur|Person=3|Tense=Past", "mirav"], ["VERB|mira|Number=Sing|Person=3|Tense=Pres|Typo=Yes", "mirta"],
  ["PRON|ti|Number=Sing|Person=2", "ti"], ["PRON|nu|Number=Plur|Person=1", "nu"], ["NOUN|kato|Number=Sing", "kato"], ["NOUN|kato|Number=Plur", "katoj"]]);
const say = (subject, verbFeats, gaps = []) => words(realizeRecord(record([subject, row(2, "mira", "VERB", verbFeats, 0, "root")], "xx"), { forms: made, gaps }));

test("a finite word with no person or number takes them from its subject row", () => {
  assert.ok(say(row(1, "ti", "PRON", "Number=Sing|Person=2", 2, "nsubj"), "Tense=Pres").includes("miras"));
  assert.ok(say(row(1, "nu", "PRON", "Number=Plur|Person=1", 2, "nsubj"), "Tense=Pres").includes("miramu"));
});
test("a subject that states no person is neither the speaker nor the one spoken to; its number is its own", () => {
  assert.ok(say(row(1, "kato", "NOUN", "Number=Sing", 2, "nsubj"), "Tense=Pres").includes("mirat"));
  assert.ok(say(row(1, "kato", "NOUN", "Number=Plur", 2, "nsubj"), "Tense=Pres").includes("mirant"));
});
test("where every person and number is written the same, a cell the table never met is not asked for", () => {
  assert.ok(say(row(1, "nu", "PRON", "Number=Plur|Person=1", 2, "nsubj"), "Tense=Past").includes("mirav"), "first person plural past is not in the table; the word's own past is");
});
test("what the row itself says is never overwritten by the subject", () => {
  assert.ok(say(row(1, "ti", "PRON", "Number=Sing|Person=2", 2, "nsubj"), "Number=Sing|Person=3|Tense=Pres").includes("mirat"));
});
test("a word given back as it was told keeps its form: no mark is lent to it by the subject, and no pattern is asked", () => {
  const forms = new Map([["ADJ|varo|Case=Dat|Number=Sing", "varon"], ["PROPN|Reko|Case=Dat|Number=Sing", "Reko"], ["AUX|esa|Number=Sing", "esat"]]), R = [row(1, "Reko", "PROPN", "Case=Dat|Number=Sing", 3, "nsubj"), row(2, "esat", "AUX", "Number=Sing", 3, "cop"), row(3, "varo", "ADJ", "Degree=Pos", 0, "root")]; R[1].lemma = "esa";
  assert.ok(words(realizeRecord(record(R, "xx"), { forms, met: true })).includes("varo"));
  R[2].form = "vara"; assert.ok(words(realizeRecord(record(R, "xx"), { forms, met: true })).includes("vara"), "the form is the teller's, not the lemma"); assert.ok(!words(realizeRecord(record(R, "xx"), { forms })).includes("vara"), "FALSIFIER: where it is not asked for as told, the teller's form is not used");
});
test("with no subject and nothing given, the open features are named, not silently filled", () => {
  const gaps = []; realizeToken({ upos: "VERB", lemma: "mira", feats: "Tense=Pres" }, made, { gaps });
  const g = gaps.find((x) => x.gap === "features_left_open"); assert.ok(g, "the gap is recorded"); assert.deepEqual(g.open, ["Number", "Person"]); assert.ok(g.forms.length > 1);
  const none = []; assert.equal(realizeToken({ upos: "VERB", lemma: "mira", feats: "Tense=Past" }, made, { gaps: none }), "mirav"); assert.ok(!none.some((x) => x.gap === "features_left_open"), "one form whatever is added: nothing was left open");
});
test("a mark this word is met with only one value of (a slip of the pen) is not taken for something left open", () => {
  const only = new Map([["NOUN|domo|Number=Sing|Typo=Yes", "dmoo"], ["NOUN|domo|Number=Plur", "domoj"]]), gaps = []; realizeToken({ upos: "NOUN", lemma: "domo", feats: "Number=Sing" }, only, { gaps });
  assert.ok(!gaps.some((g) => g.gap === "form_of_nearest_features"), "the slip is not offered as this word's own form for what was asked");
});

// THE RATCHET (English): I, you, he, she, it, we, they × have (helper and full verb), be, do (helper and full verb) × present, past: 70 built sentences, the finite word handed in with no person and no number
const dir = process.env.KHORA_PRIORS_DIR, at = dir && path.join(dir, "ud-grammar-eng.json.gz"), skip = !at || !fs.existsSync(at) ? "KHORA_PRIORS_DIR with ud-grammar-eng.json.gz is not handed in" : false;
const SUBJECTS = { I: "Case=Nom|Number=Sing|Person=1|PronType=Prs", you: "Case=Nom|Person=2|PronType=Prs", he: "Case=Nom|Gender=Masc|Number=Sing|Person=3|PronType=Prs", she: "Case=Nom|Gender=Fem|Number=Sing|Person=3|PronType=Prs", it: "Case=Nom|Gender=Neut|Number=Sing|Person=3|PronType=Prs", we: "Case=Nom|Number=Plur|Person=1|PronType=Prs", they: "Case=Nom|Number=Plur|Person=3|PronType=Prs" };
const third = new Set(["he", "she", "it"]), one = new Set(["I", "he", "she", "it"]);
const WANT = { have: (s, t) => (t === "Past" ? "had" : third.has(s) ? "has" : "have"), do: (s, t) => (t === "Past" ? "did" : third.has(s) ? "does" : "do"), be: (s, t) => (t === "Past" ? (one.has(s) ? "was" : "were") : s === "I" ? "am" : third.has(s) ? "is" : "are") };
const FRAMES = [["have", (s, f, F) => [row(1, s, "PRON", f, 3, "nsubj"), row(2, "have", "AUX", F, 3, "aux"), row(3, "go", "VERB", "Tense=Past|VerbForm=Part", 0, "root")]],
  ["have", (s, f, F) => [row(1, s, "PRON", f, 2, "nsubj"), row(2, "have", "VERB", F, 0, "root"), row(3, "time", "NOUN", "Number=Sing", 2, "obj")]],
  ["be", (s, f, F) => [row(1, s, "PRON", f, 3, "nsubj"), row(2, "be", "AUX", F, 3, "cop"), row(3, "ready", "ADJ", "Degree=Pos", 0, "root")]],
  ["do", (s, f, F) => [row(1, s, "PRON", f, 4, "nsubj"), row(2, "do", "AUX", F, 4, "aux"), row(3, "not", "PART", "Polarity=Neg", 4, "advmod"), row(4, "go", "VERB", "VerbForm=Inf", 0, "root")]],
  ["do", (s, f, F) => [row(1, s, "PRON", f, 2, "nsubj"), row(2, "do", "VERB", F, 0, "root"), row(3, "that", "PRON", "Number=Sing|PronType=Dem", 2, "obj")]]];
test("ratchet: 70 built sentences agree with their subject (I, you, he, she, it, we, they; have, be, do; present, past)", { skip }, () => {
  const G = JSON.parse(zlib.gunzipSync(fs.readFileSync(at))), forms = new Map(Object.entries(G.forms)), wrong = []; let n = 0;
  for (const tense of ["Pres", "Past"]) for (const [s, f] of Object.entries(SUBJECTS)) for (const [lemma, frame] of FRAMES) { n++;
    const text = realizeRecord(record(frame(s, f, `Mood=Ind|Tense=${tense}|VerbForm=Fin`), "eng"), { forms, params: G.order, pairs: G.pairs ?? null, context: G.context ?? null }), want = WANT[lemma](s, tense), said = words(text.replace(/n't\b/g, " not")); // "don't" is "do" and "not" written as one: read as the two it is
    if (!said.includes(want) || said.some((w) => w !== want && Object.values(WANT).some((fn) => Object.keys(SUBJECTS).some((x) => ["Pres", "Past"].some((t) => fn(x, t) === w))))) wrong.push(`${s} + ${lemma} (${tense}): wanted "${want}", wrote "${text}"`); }
  assert.equal(n, 70); assert.deepEqual(wrong, []);
});
test("ratchet: the sentence the fault was found in", { skip }, () => {
  const G = JSON.parse(zlib.gunzipSync(fs.readFileSync(at))), forms = new Map(Object.entries(G.forms));
  const R = [row(1, "you", "PRON", "Case=Nom|Person=2|PronType=Prs", 3, "nsubj"), row(2, "have", "AUX", "Mood=Ind|Tense=Pres|VerbForm=Fin", 3, "aux"), row(3, "say", "VERB", "Tense=Past|VerbForm=Part", 0, "root"), row(4, "2", "NUM", "NumType=Card", 5, "nummod"), row(5, "thing", "NOUN", "Number=Plur", 3, "obj")];
  assert.equal(realizeRecord(record(R, "eng"), { forms, params: G.order, pairs: G.pairs ?? null, context: G.context ?? null }), "You have said 2 things.");
});
test("a form merely met before what follows does not take the place of the teller's word; one measured to turn on it does", () => {
  const rows = [{ id: 1, form: "Bo", lemma: "Bo", upos: "PROPN", xpos: "_", feats: "_", head: 2, deprel: "nsubj" }, { id: 2, form: "grun", lemma: "grun", upos: "ADJ", xpos: "_", feats: "Degree=Pos", head: 0, deprel: "root" }], forms = new Map([["ADJ|grun|Degree=Pos", "grune"]]), key = "ADJ|grun|Degree=Pos>.";
  const write = (context, met) => { const r = record(rows, "xx"); r.surface.text = "Bo grun."; return realizeRecord(r, { forms, context, met }); };
  assert.ok(write({ next: {}, nextForms: { [key]: "grunen" } }, true).includes("grun."), "met there is no reason"); assert.ok(write({ next: {}, nextForms: { [key]: "grunen" } }, false).includes("grunen."), "where nobody told it, it still serves");
  assert.ok(write({ next: { [key]: "grunen" }, nextForms: {} }, true).includes("grunen."), "measured beyond chance: it goes by what follows");
  const two = [rows[0], { ...rows[1] }, { ...rows[1], id: 3, form: "gru'", head: 2, deprel: "conj" }], r = record(two, "xx"); r.surface.text = "Bo grun gru'."; // the teller wrote it both ways: which stands here is for the neighbour to say, among those two
  assert.ok(realizeRecord(r, { forms, context: { next: {}, nextForms: { [key]: "gru'" } }, met: true }).includes("gru'."));
});
