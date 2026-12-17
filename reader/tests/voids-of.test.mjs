// How many questions is a sentence, and which of them wait on which. Written before voids-of.js. The rows are UD (most are what the shipped codecs print for the sentence, trimmed); nothing here needs a codec.
// The unit is the VOID, not the clause: a conjunct with its own asking word opens another; a conjunct without one is another condition on the same void; a clause underneath is within it.
import test from "node:test";
import assert from "node:assert/strict";
import { voidsOf } from "../adapters/text/voids-of.js";

const rows = (spec) => spec.trim().split("\n").map((l) => { const [id, form, lemma, upos, head, deprel, feats] = l.trim().split(/\s+/); return { id: Number(id), form, lemma, upos, head: Number(head), deprel, feats }; });
const M = "Gender=Masc|Number=Sing", F = "Gender=Fem|Number=Sing";

const CASES = {
  "pl two questions, nothing shared": [`
    1 Kto kto PRON 2 nsubj PronType=Int|${M}
    2 napisał napisać VERB 0 root ${M}
    3 Hamleta Hamlet PROPN 2 obj ${M}
    4 i i CCONJ 6 cc _
    5 kto kto PRON 6 nsubj PronType=Int|${M}
    6 namalował namalować VERB 2 conj ${M}
    7 Guernikę Guernica PROPN 6 obj ${F}
    8 ? ? PUNCT 2 punct PunctType=Qest`, [{ waits: null }, { waits: null }]],
  "it two questions, nothing shared": [`
    1 Chi chi PRON 3 nsubj PronType=Int
    2 ha avere AUX 3 aux _
    3 scritto scrivere VERB 0 root ${M}
    4 Pinocchio Pinocchio PROPN 3 obj _
    5 e e CCONJ 8 cc _
    6 chi chi PRON 8 nsubj PronType=Int
    7 ha avere AUX 8 aux _
    8 dipinto dipingere VERB 3 conj ${M}
    9 Guernica Guernica PROPN 8 obj _
   10 ? ? PUNCT 3 punct _`, [{ waits: null }, { waits: null }]],
  "en two questions, the parser calls Who relative": [`
    1 Who who PRON 2 nsubj PronType=Rel
    2 wrote write VERB 0 root _
    3 Hamlet Hamlet PROPN 2 obj _
    4 and and CCONJ 6 cc _
    5 who who PRON 6 nsubj PronType=Rel
    6 painted paint VERB 2 conj _
    7 Guernica Guernica PROPN 6 obj _
    8 ? ? PUNCT 2 punct _`, [{ waits: null }, { waits: null }]],
  "pl pro-drop second question, masculine: waits on who": [`
    1 Kto kto PRON 2 nsubj PronType=Int|${M}
    2 odkrył odkryć VERB 0 root ${M}
    3 penicylinę penicylina NOUN 2 obj ${F}
    4 i i CCONJ 6 cc _
    5 kiedy kiedy ADV 6 advmod PronType=Int
    6 umarł umrzeć VERB 2 conj ${M}
    7 ? ? PUNCT 2 punct PunctType=Qest`, [{ waits: null }, { waits: 0 }]],
  "pl same first half, feminine: could be the penicillin or a woman, so it waits to see who": [`
    1 Kto kto PRON 2 nsubj PronType=Int|${M}
    2 odkrył odkryć VERB 0 root ${M}
    3 penicylinę penicylina NOUN 2 obj ${F}
    4 i i CCONJ 7 cc _
    5 kiedy kiedy ADV 7 advmod PronType=Int
    6 została zostać AUX 7 aux ${F}
    7 zatwierdzona zatwierdzić ADJ 2 conj ${F}|VerbForm=Part
    8 ? ? PUNCT 2 punct PunctType=Qest`, [{ waits: null }, { waits: 0 }]],
  "pl same first half, its own subject: nothing shared": [`
    1 Kto kto PRON 2 nsubj PronType=Int|${M}
    2 odkrył odkryć VERB 0 root ${M}
    3 penicylinę penicylina NOUN 2 obj ${F}
    4 i i CCONJ 6 cc _
    5 kiedy kiedy ADV 6 advmod PronType=Int
    6 zaczęła zacząć VERB 2 conj ${F}
    7 się się PRON 6 expl _
    8 wojna wojna NOUN 6 nsubj ${F}
    9 ? ? PUNCT 2 punct PunctType=Qest`, [{ waits: null }, { waits: null }]],
  "pro-drop with no agreement to go on: unresolved, never assumed": [`
    1 Kto kto PRON 2 nsubj PronType=Int
    2 odkrył odkryć VERB 0 root _
    3 penicylinę penicylina NOUN 2 obj _
    4 i i CCONJ 6 cc _
    5 kiedy kiedy ADV 6 advmod PronType=Int
    6 umarł umrzeć VERB 2 conj _
    7 ? ? PUNCT 2 punct PunctType=Qest`, [{ waits: null }, { waits: null, unresolved: true }]],
  "en he: waits on who": [`
    1 Who who PRON 2 nsubj PronType=Rel
    2 discovered discover VERB 0 root _
    3 penicillin penicillin NOUN 2 obj Number=Sing
    4 and and CCONJ 8 cc _
    5 when when ADV 8 advmod PronType=Int
    6 did do AUX 8 aux _
    7 he he PRON 8 nsubj Gender=Masc|Number=Sing|PronType=Prs
    8 die die VERB 2 conj _
    9 ? ? PUNCT 2 punct _`, [{ waits: null }, { waits: 0 }]],
  "en it: about the penicillin": [`
    1 Who who PRON 2 nsubj PronType=Rel
    2 discovered discover VERB 0 root _
    3 penicillin penicillin NOUN 2 obj Number=Sing
    4 and and CCONJ 8 cc _
    5 when when ADV 8 advmod PronType=Int
    6 was be AUX 8 aux:pass _
    7 it it PRON 8 nsubj:pass Gender=Neut|Number=Sing|PronType=Prs
    8 approved approve VERB 2 conj _
    9 ? ? PUNCT 2 punct _`, [{ waits: null }, { waits: null, about: "penicillin" }]],
  "pl one asking word over two clauses: one question, two conditions": [`
    1 Kto kto PRON 2 nsubj PronType=Int|${M}
    2 namalował namalować VERB 0 root ${M}
    3 słoneczniki słonecznik NOUN 2 obj _
    4 i i CCONJ 5 cc _
    5 odciął odciąć VERB 2 conj ${M}
    6 sobie siebie PRON 5 expl PronType=Prs|Reflex=Yes
    7 ucho ucho NOUN 5 obj Gender=Neut|Number=Sing
    8 ? ? PUNCT 2 punct PunctType=Qest`, [{ waits: null, clauses: 2 }]],
  "en one asking word over two clauses": [`
    1 Who who PRON 2 nsubj PronType=Rel
    2 painted paint VERB 0 root _
    3 the the DET 4 det _
    4 sunflowers sunflower NOUN 2 obj _
    5 and and CCONJ 6 cc _
    6 cut cut VERB 2 conj _
    7 off off ADP 6 compound:prt _
    8 his his PRON 9 nmod:poss PronType=Prs
    9 ear ear NOUN 6 obj _
   10 ? ? PUNCT 2 punct _`, [{ waits: null, clauses: 2 }]],
  "it one asking word over two clauses": [`
    1 Chi chi PRON 3 nsubj PronType=Int
    2 ha avere AUX 3 aux _
    3 dipinto dipingere VERB 0 root ${M}
    4 i il DET 5 det _
    5 girasoli girasole NOUN 3 obj _
    6 e e CCONJ 9 cc _
    7 si si PRON 9 expl PronType=Prs|Reflex=Yes
    8 è essere AUX 9 aux _
    9 tagliato tagliare VERB 3 conj ${M}
   10 un uno DET 11 det _
   11 orecchio orecchio NOUN 9 obj _
   12 ? ? PUNCT 3 punct _`, [{ waits: null, clauses: 2 }]],
  "pl a relative clause under the question: one question": [`
    1 Kto kto PRON 2 nsubj PronType=Int|${M}
    2 napisał napisać VERB 0 root ${M}
    3 książkę książka NOUN 2 obj ${F}
    4 , , PUNCT 6 punct _
    5 która który DET 6 nsubj PronType=Rel|${F}
    6 opowiada opowiadać VERB 3 acl _
    7 o o ADP 8 case _
    8 wielorybie wieloryb NOUN 6 obl _
    9 ? ? PUNCT 2 punct PunctType=Qest`, [{ waits: null, clauses: 1 }]],
  "en a relative clause under the question": [`
    1 Who who PRON 2 nsubj PronType=Rel
    2 wrote write VERB 0 root _
    3 the the DET 4 det _
    4 book book NOUN 2 obj _
    5 that that PRON 6 nsubj PronType=Rel
    6 concerns concern VERB 4 acl:relcl _
    7 whales whale NOUN 6 obj _
    8 ? ? PUNCT 2 punct _`, [{ waits: null, clauses: 1 }]],
  "it a relative clause under the question": [`
    1 Chi chi PRON 3 nsubj PronType=Int
    2 ha avere AUX 3 aux _
    3 scritto scrivere VERB 0 root _
    4 il il DET 5 det _
    5 libro libro NOUN 3 obj _
    6 che che PRON 7 nsubj PronType=Rel
    7 parla parlare VERB 5 acl:relcl _
    8 di di ADP 9 case _
    9 balene balena NOUN 7 obl _
   10 ? ? PUNCT 3 punct _`, [{ waits: null, clauses: 1 }]],
  "a sentence that asks nothing": [`
    1 My my PRON 2 nmod:poss PronType=Prs
    2 socks sock NOUN 4 nsubj _
    3 are be AUX 4 cop _
    4 wet wet ADJ 0 root _
    5 . . PUNCT 4 punct _`, []],
  "a statement with a relative pronoun is not a question": [`
    1 She she PRON 2 nsubj PronType=Prs
    2 wrote write VERB 0 root _
    3 the the DET 4 det _
    4 book book NOUN 2 obj _
    5 that that PRON 6 nsubj PronType=Rel
    6 won win VERB 4 acl:relcl _
    7 . . PUNCT 2 punct _`, []],
};

for (const [name, [spec, want]] of Object.entries(CASES)) {
  test(name, () => {
    const got = voidsOf(rows(spec)).voids;
    assert.equal(got.length, want.length, "how many questions");
    want.forEach((w, i) => {
      assert.equal(got[i].waits, w.waits, `what question ${i + 1} waits on`);
      assert.equal(!!got[i].unresolved, !!w.unresolved, `whether question ${i + 1} has a referent nobody settled`);
      if (w.about !== undefined) assert.equal(got[i].about, w.about);
      if (w.clauses !== undefined) assert.equal(got[i].clauses.length, w.clauses);
    });
  });
}

import { notationOf } from "../adapters/text/voids-of.js";
test("notation: prefix, no brackets, and a filler reaches the void that waited on it", () => {
  const r = rows(CASES["pl pro-drop second question, masculine: waits on who"][0]);
  assert.equal(notationOf(r), "?x ?t ∧ odkryć x penicylina umrzeć x t");
  assert.equal(notationOf(r, ["Fleming"]), "?t ∧ odkryć Fleming penicylina umrzeć Fleming t");
  assert.equal(notationOf(rows(CASES["pl a relative clause under the question: one question"][0])), "?x napisać x ιu ∧ książka u opowiadać u wieloryb");
});

// a question hung off the second clause instead of the first (what the Polish codec does with three in a row). found by the cube session on a sentence this was not built from.
const THREE = `
    1 Kto kto PRON 2 nsubj PronType=Int|${M}
    2 napisał napisać VERB 0 root ${M}
    3 Lalkę Lalka PROPN 2 obj ${F}
    4 i i CCONJ 6 cc _
    5 gdzie gdzie ADV 6 advmod PronType=Int
    6 mieszkał mieszkać VERB 2 conj ${M}
    7 i i CCONJ 9 cc _
    8 kiedy kiedy ADV 9 advmod PronType=Int
    9 umarł umrzeć VERB 6 conj ${M}
   10 ? ? PUNCT 2 punct PunctType=Qest`;
test("pl three questions, the third hung off the second", () => {
  const got = voidsOf(rows(THREE)).voids;
  assert.deepEqual(got.map((v) => v.head), [2, 6, 9]);
  assert.deepEqual(got.map((v) => v.waits), [null, 0, 0]);
});
test("nothing vanishes: every predicate coordinated with the root, however deep, is a void or a condition on one", () => {
  for (const depth of [1, 2, 3, 4, 5]) {
    const lines = ["1 Kto kto PRON 2 nsubj PronType=Int", "2 a a VERB 0 root _"];
    for (let k = 1; k <= depth; k += 1) lines.push(`${k + 2} v${k} v${k} VERB ${k + 1} conj _`);
    lines.push(`${depth + 3} ? ? PUNCT 2 punct _`);
    assert.equal(voidsOf(rows(lines.join("\n"))).voids.flatMap((v) => v.clauses).length, depth + 1, `depth ${depth}`);
  }
});

// an asking word is grammatically masculine whoever the answer turns out to be, so agreement with it says nothing. who "she" is cannot be decided until the hole is filled. found by the cube session.
const then = (object, lemma, objGender, verb, verbGender) => rows(`
    1 Kto kto PRON 2 nsubj PronType=Int|${M}
    2 odkrył odkryć VERB 0 root ${M}
    3 ${object} ${lemma} NOUN 2 obj ${objGender}
    4 i i CCONJ 6 cc _
    5 kiedy kiedy ADV 6 advmod PronType=Int
    6 ${verb} umrzeć VERB 2 conj ${verbGender}
    7 ? ? PUNCT 2 punct PunctType=Qest`);
const man = { name: "Fleming", gender: "Masc", number: "Sing" }, woman = { name: "Skłodowska", gender: "Fem", number: "Sing" };
const second = (r, fillers = []) => { const v = voidsOf(r, fillers).voids[1]; return { waits: v.waits, about: v.about, unresolved: v.unresolved }; };
const WAIT = { waits: 0, about: null, unresolved: false }, STUCK = { waits: null, about: null, unresolved: true };
const BINDINGS = {
  "feminine verb, feminine object, nobody found yet: not the radioactivity": [then("promieniotwórczość", "promieniotwórczość", F, "umarła", F), [], WAIT],
  "feminine verb, feminine object, a woman found: both fit, so she says so": [then("promieniotwórczość", "promieniotwórczość", F, "umarła", F), [woman], STUCK],
  "feminine verb, feminine object, a man found: then it is the object": [then("promieniotwórczość", "promieniotwórczość", F, "umarła", F), [man], { waits: null, about: "promieniotwórczość", unresolved: false }],
  "feminine verb, masculine object, a woman found: it is her": [then("rad", "rad", M, "umarła", F), [woman], WAIT],
  "feminine verb, masculine object, a man found: nothing fits": [then("rad", "rad", M, "umarła", F), [man], STUCK],
  "masculine verb, masculine object, nobody found yet: wait": [then("rad", "rad", M, "umarł", M), [], WAIT],
  "masculine verb, masculine object, a man found: both fit": [then("rad", "rad", M, "umarł", M), [man], STUCK],
  "masculine verb, feminine object, a man found: it is him": [then("penicylinę", "penicylina", F, "umarł", M), [man], WAIT],
  "somebody found whose gender is not known, and an object competes: stuck": [then("promieniotwórczość", "promieniotwórczość", F, "umarła", F), [{ name: "X" }], STUCK],
  "somebody found whose gender is not known, and nothing competes: them": [then("penicylinę", "penicylina", F, "umarł", M), [{ name: "X" }], WAIT],
};
for (const [name, [r, fillers, want]] of Object.entries(BINDINGS)) test(name, () => assert.deepEqual(second(r, fillers), want));
test("an undecided subject prints as _, never as a guess", () => {
  assert.equal(notationOf(then("promieniotwórczość", "promieniotwórczość", F, "umarła", F)), "?x ?t ∧ odkryć x promieniotwórczość umrzeć _ t");
  assert.equal(notationOf(then("rad", "rad", M, "umarła", F), [woman]), "?t ∧ odkryć Skłodowska rad umrzeć Skłodowska t");
});

// the same voids in EOT (operator(target, operand), experientialontology.org "EO Notation"). the operator comes from whoever calls: here a stub for the act prior.
import { eotOf, actFromPrior } from "../adapters/text/voids-of.js";
const acts = actFromPrior({ forms: {
  discover: { op: "SIG", standing: "unanimous" },
  die: { standing: "contested", candidates: [{ op: "NUL" }, { op: "EVA" }, { op: "SEG" }, { op: "SYN" }] },
  approve: { standing: "contested", candidates: [{ op: "EVA" }, { op: "NUL" }] },
  paint: { op: "INS" }, cut: { op: "SEG" }, write: { op: "INS" }, concern: { op: "CON" },
} });
const of = (name) => rows(CASES[name][0]);
const EOT = {
  "a question and one that waits on it": [of("en he: waits on who"), [], "+SYN(\n  SIG(penicillin+, ▢x),\n  NUL∥EVA∥SEG∥SYN(▢x, ▢t)\n)"],
  "the answer reaches the one that waited": [of("en he: waits on who"), ["Fleming"], "+SYN(\n  SIG(penicillin+, Fleming+),\n  NUL∥EVA∥SEG∥SYN(Fleming+, ▢t)\n)"],
  "about the thing, nothing to wait for": [of("en it: about the penicillin"), [], "+SYN(\n  SIG(penicillin+, ▢x),\n  EVA∥NUL(penicillin+, ▢t)\n)"],
  "one hole over two clauses": [of("en one asking word over two clauses"), [], "+SYN(\n  INS(sunflower+, ▢x),\n  SEG(ear+, ▢x)\n)"],
  "two holes": [rows(`
    1 Who who PRON 2 nsubj PronType=Rel
    2 wrote write VERB 0 root _
    3 Hamlet Hamlet PROPN 2 obj _
    4 and and CCONJ 6 cc _
    5 who who PRON 6 nsubj PronType=Rel
    6 painted paint VERB 2 conj _
    7 Guernica Guernica PROPN 6 obj _
    8 ? ? PUNCT 2 punct _`), [], "+SYN(\n  INS(Hamlet+, ▢x),\n  INS(Guernica+, ▢y)\n)"],
  "one clause takes no SYN, and a two-word name stays whole": [rows(`
    1 Who who PRON 2 nsubj PronType=Rel
    2 wrote write VERB 0 root _
    3 Moby Moby PROPN 2 obj _
    4 Dick Dick PROPN 3 flat _
    5 ? ? PUNCT 2 punct _`), [], "INS(Moby Dick+, ▢x)"],
  "a relative clause is inside the target": [of("en a relative clause under the question"), [], "INS(+SYN(book+, CON(whale+, book+)), ▢x)"],
  "a verb the prior does not know keeps its lemma": [of("pl pro-drop second question, masculine: waits on who"), [], "+SYN(\n  odkryć(penicylina+, ▢x),\n  umrzeć(▢x, ▢t)\n)"],
  "an open subject is printed as open, never guessed": [then("promieniotwórczość", "promieniotwórczość", F, "umarła", F), [], "+SYN(\n  odkryć(promieniotwórczość+, ▢x),\n  NUL∥EVA∥SEG∥SYN(▢?, ▢t)\n)"],
  "a subject nobody could settle stays unsettled after the answer": [then("promieniotwórczość", "promieniotwórczość", F, "umarła", F), [woman], "+SYN(\n  odkryć(promieniotwórczość+, Skłodowska+),\n  NUL∥EVA∥SEG∥SYN(▢?, ▢t)\n)"],
  "nothing asked, nothing printed": [of("a sentence that asks nothing"), [], ""],
};
for (const [name, [r, fillers, want]] of Object.entries(EOT)) {
  test(`eot: ${name}`, () => assert.equal(eotOf(name.includes("open subject") || name.includes("unsettled") ? r.map((t) => (t.id === 6 ? { ...t, lemma: "die" } : t)) : r, fillers, acts), want));
}

// some codecs tag a question adverb Rel too ("Where did Napoleon die?", "Gdzie umarł Napoleon?"). standing directly under the predicate of a sentence that asks, it asks.
test("en where, tagged relative, asks", () => assert.equal(voidsOf(rows(`
    1 Where where ADV 4 advmod PronType=Rel
    2 did do AUX 4 aux _
    3 Napoleon Napoleon PROPN 4 nsubj _
    4 die die VERB 0 root _
    5 ? ? PUNCT 4 punct _`)).voids.length, 1));
test("pl gdzie in the middle of three is its own question", () => assert.deepEqual(voidsOf(rows(THREE.replace("gdzie gdzie ADV 6 advmod PronType=Int", "gdzie gdzie ADV 6 advmod PronType=Rel"))).voids.map((v) => v.head), [2, 6, 9]));
test("a statement with a relative where asks nothing", () => assert.equal(voidsOf(rows(`
    1 He he PRON 2 nsubj PronType=Prs
    2 died die VERB 0 root _
    3 where where ADV 5 advmod PronType=Rel
    4 he he PRON 5 nsubj PronType=Prs
    5 lived live VERB 2 advcl _
    6 . . PUNCT 2 punct _`)).voids.length, 0));
test("a relative where inside a clause under the question opens nothing of its own", () => assert.equal(voidsOf(rows(`
    1 Did do AUX 3 aux _
    2 he he PRON 3 nsubj PronType=Prs
    3 die die VERB 0 root _
    4 where where ADV 6 advmod PronType=Rel
    5 he he PRON 6 nsubj PronType=Prs
    6 lived live VERB 3 advcl _
    7 ? ? PUNCT 3 punct _`)).voids.length, 0));

// a personal pronoun whose person was named in an earlier message: the caller says who, and the printer puts them where the pronoun stands. nobody given: it stays open.
const cold = rows(`
    1 When when ADV 4 advmod PronType=Int
    2 did do AUX 4 aux _
    3 he he PRON 4 nsubj Gender=Masc|Number=Sing|Person=3|PronType=Prs
    4 die die VERB 0 root _
    5 ? ? PUNCT 4 punct _`);
test("eot: a pronoun nobody has settled prints open", () => assert.equal(eotOf(cold, [], acts), "NUL∥EVA∥SEG∥SYN(▢?, ▢t)"));
test("eot: a pronoun settled from outside the sentence prints as that person", () => assert.equal(eotOf(cold, [], acts, { outside: "Fleming" }), "NUL∥EVA∥SEG∥SYN(Fleming+, ▢t)"));
