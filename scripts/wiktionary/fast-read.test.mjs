// The lines are the shapes Wiktionary's own pages have for a meaning with an explanation beside it.
import test from "node:test"; import assert from "node:assert/strict"; import { readGloss, readPage, readCame, readQuote, giveBack } from "./fast-read.mjs";
test("an explanation in brackets stays in brackets, so where the meaning ends is not lost", () => {
  assert.deepEqual(readGloss("{{lb|de|transitive}} to [[drink]] {{gloss|to drink liquids (in bottles, glasses) by mouth}}"), { text: "to drink (to drink liquids (in bottles, glasses) by mouth)", tags: ["transitive"], of: null, gaps: 0, unread: [] });
  assert.equal(readGloss("[[before]] {{gl|earlier than}}").text, "before (earlier than)"); assert.equal(readGloss("[[dog]] {{gloss|}}").text, "dog"); assert.equal(readGloss("{{n-g|Used to ask}}").text, "Used to ask");
});
test("a meaning borrowed from the English word's own page is that word, and says it was not all read", () => {
  const g = readGloss("{{tcl|es|dog|id=animal}}"); assert.equal(g.text, "dog"); assert.equal(g.gaps, 1);
  assert.deepEqual(readPage("perro", "==Spanish==\n===Noun===\n{{es-noun}}\n# {{tcl|es|dog|id=animal}}\n")[0].s, [{ g: ["dog"], gaps: 1 }]);
});
const PAGE = `==French==
===Alternative forms===
* {{alt|fr|châ||archaic}}
===Etymology 1===
{{inh+|fr|frm|chat}}, from {{inh|fr|la|cattus||cat}}. Cognate with {{cog|en|cat}}.
====Pronunciation====
* {{IPA|fr|/ʃa/}}
====Noun====
{{fr-noun|m}}
# [[cat]]
#: {{ux|fr|Le '''chat''' dort.|t=The cat sleeps.}}
#* {{quote-book|fr|year=1668|author=[[w:Jean de La Fontaine|Jean de La Fontaine]]|title=Fables
|passage=Un '''chat''', nommé Rodilardus|t=A cat named Rodilardus}}
#* '''1883''', Someone, ''A Book'':
#*: Le chat noir.
# {{lb|fr|slang}} [[guy]]
=====Descendants=====
* {{desc|ht|chat}}
** {{desc|xx|sha|bor=1}}
=====Usage notes=====
* Said of ''[[animal]]s''.
=====Translations=====
{{trans-top|animal}}
* German: {{t+|de|Katze|f}}, {{tt|de|[[Haus|Haus]][[katze]]|f}}
{{trans-bottom}}
{{trans-top|guy}}
* Spanish: {{tt+|es|tipo|m}}
{{trans-bottom}}
{{C|fr|Cats|Mammals}}
===Etymology 2===
{{bor|fr|en|chat}}
====Noun====
# [[chat]] {{gloss|online}}
`;
const [one, two] = readPage("chat", PAGE);
test("what stands ahead of the parts of speech goes with the ones it is over, and a new etymology ends the last", () => {
  assert.deepEqual(one.e, [["inh", "frm", "chat"], ["inh", "la", "cattus", "cat"], ["cog", "en", "cat"]]); assert.deepEqual(one.i, [["/ʃa/"]]); assert.deepEqual(one.a, [["châ", "archaic"]]);
  assert.deepEqual(two.e, [["bor", "en", "chat"]]); assert.equal(two.i, undefined); assert.deepEqual(two.a, [["châ", "archaic"]]);
});
test("who used it so, when, and in what words, is kept with the meaning it is of", () => {
  assert.deepEqual(one.s[0].q, [["1668", "Jean de La Fontaine", "Fables", "Un chat, nommé Rodilardus", "A cat named Rodilardus"], ["1883", "", "Someone, A Book:", "Le chat noir."]]);
  assert.deepEqual(one.s[0].x, [["Le chat dort.", "The cat sleeps."]]); assert.equal(one.s[1].q, undefined);
  assert.deepEqual(readQuote("{{RQ:Shakespeare Hamlet|act=III|passage=To be, or not to be}}"), ["", "", "", "To be, or not to be", "", "RQ:Shakespeare Hamlet"]);
});
test("a translation says which meaning it is of, and its gender, and is plain words", () => { assert.deepEqual(one.ts, ["animal", "guy"]); assert.deepEqual(one.t, [["de", "Katze", 0, "f"], ["de", "Hauskatze", 0, "f"], ["es", "tipo", 1, "m"]]); });
test("what came of it, what it is about, how it is used", () => { assert.deepEqual(one.d, [["ht", "chat", 1], ["xx", "sha", 2, "bor"]]); assert.deepEqual(one.o, ["Cats", "Mammals"]); assert.deepEqual(one.u, ["Said of animals."]); });
test("a word made of parts names them", () => assert.deepEqual(readCame("{{af|en|un-|happy|t2=glad}}"), [["of", "en", "un-"], ["of", "en", "happy", "glad"]]));
test("translations on a page of their own go back to the word", () => {
  const subs = readPage("water/translations", "==English==\n===Noun===\n====Translations====\n{{multitrans|data=\n{{trans-top|clear liquid}}\n* Abkhaz: {{tt|ab|аӡы}} {{q|here}}\n* French: {{tt+|fr|eau|f}}\n{{trans-bottom}}\n}}\n"); assert.deepEqual(subs, [{ w: "water", n: "English", p: "noun", t: [["ab", "аӡы", 0, "", "here"], ["fr", "eau", 0, "f"]], ts: ["clear liquid"], sub: true }]);
  const word = readPage("water", "==English==\n===Noun===\n# A liquid.\n====Translations====\n{{see translation subpage|Noun}}\n"); assert.equal(giveBack(word, subs), 2); assert.deepEqual(word[0].t, [["ab", "аӡы", 0, "", "here"], ["fr", "eau", 0, "f"]]);
});
test("a name and a place say what they are", () => { assert.equal(readGloss("{{surname|en|from=Old English}}").text, "a surname"); assert.equal(readGloss("{{given name|en|male}}").text, "a male given name"); assert.equal(readGloss("{{place|en|city|s/Ohio|c/USA}}").text, "city, Ohio, USA"); });
test("a character's meanings are read, and a word that only points to another way of writing it does", () => {
  assert.deepEqual(readPage("水", "==Chinese==\n===Definitions===\n{{head|zh|hanzi}}\n\n# [[water]]\n")[0], { w: "水", n: "Chinese", p: "character", s: [{ g: ["water"] }] });
  assert.deepEqual(readPage("长", "==Chinese==\n===Definitions===\n{{zh-see|長}}\n")[0].s, [{ of: "長" }]); assert.deepEqual(readPage("殡", "==Chinese==\n{{zh-see|殯}}\n")[0].s, [{ of: "殯" }]);
  assert.deepEqual(readPage("学", "==Chinese==\n===Etymology 1===\n{{zh-see|學|sv}}\n===Etymology 2===\n{{zh-see|孛|v}}\n").map((e) => e.s[0].of), ["學", "孛"]);
});
test("a meaning the dictionary itself says is wanting is kept as wanting", () => assert.deepEqual(readPage("x", "==Pite Sami==\n===Noun===\n# {{rfdef|sje}}\n")[0].s, [{ g: [], tpl: ["rfdef"], gaps: 1 }]));
test("an origin told in steps is read step by step", () => { assert.deepEqual(readCame("{{ety|de|:inh|gmh:nāh<t:near><ety:inh<goh:nāh<id:towards>>>|tree=1}}"), [["inh", "gmh", "nāh", "near"], ["inh", "goh", "nāh"]]); assert.deepEqual(readCame("{{etymon|osp|:der<unc>|qsb-ibe:-}} {{doublet|en|dish|desk}}"), [["dbl", "en", "dish"], ["dbl", "en", "desk"]]); });
// Faults the first hand check found (~/nexus/dictionary-whole/RESULT-1.md, 2026-12-31), each by the shape of the page it was found on.
const made = (t) => readCame(t);
test("an origin made in the language itself, a clipping, and a word only named", () => {
  assert.deepEqual(made("{{ety|pl|:af|rogal|-ik<id:nominal>|text=+}}"), [["of", "pl", "rogal"], ["of", "pl", "-ik"]]); assert.deepEqual(made("{{ety|es|:clipping|microbús}}"), [["clip", "es", "microbús"]]);
  assert.deepEqual(made("From {{m|en|micro-}}, from {{der|en|grc|μικρός||small}}, see {{m|grc|μικρός}}"), [["men", "en", "micro-"], ["der", "grc", "μικρός", "small"]]);
  assert.deepEqual(made("{{suffix|en|warp|like}} {{prefix|en|un|do}} {{confix|en|neuro|genic}}").map((x) => x[2]), ["warp", "-like", "un-", "do", "neuro-", "-genic"]);
});
test("a sound says whose it is, and one the page leaves to a program is given as it stands", () => {
  const P = (t, w = "x") => readPage(w, `==English==\n===Pronunciation===\n${t}\n===Noun===\n# A thing.\n`)[0].i;
  assert.deepEqual(P("* {{IPA|en|/ˈfɛɹi/|a1=GA|/ˈfeəɹi/|a2=RP}}\n* {{audio|en|x.wav|a=Southern England}}\n* {{rhymes|en|ɛɹi|s=2}}"), [["/ˈfɛɹi/", "GA"], ["/ˈfeəɹi/", "RP"], ["x.wav", "Southern England", "file"], ["ɛɹi", "", "rhyme"]]);
  assert.deepEqual(P("* {{ru-IPA|древосто́й}}"), [["древосто́й", "", "ru-ipa"]]); assert.deepEqual(P("{{fi-p}}", "Blinnikka"), [["Blinnikka", "", "fi-p"]]);
});
test("a bare heading among what came of a word is no parent", () => assert.deepEqual(readPage("Praha", "==Old Czech==\n===Proper noun===\n# Prague\n====Descendants====\n* {{desc|zlw-opl|Praga|bor=1}}\n** {{desc|pl|Praga}}\n* Sorbian:\n** {{desc|dsb|Praga|bor=1}}\n* {{desc|ar|||tr=frāga}}\n")[0].d, [["zlw-opl", "Praga", 1, "bor"], ["pl", "Praga", 2], ["dsb", "Praga", 1, "bor"], ["ar", "frāga", 1]]));
test("a translation keeps its note, and a table that sends you elsewhere says where", () => { const e = readPage("regarding", "==English==\n===Preposition===\n# About.\n====Translations====\n{{trans-top-see|concerning|with regard to|about}}\n* German: {{t+|de|bezüglich}} {{qualifier|+ genitive case}}, {{t|de|betreffs}}\n{{trans-bottom}}\n")[0]; assert.deepEqual(e.t, [["de", "bezüglich", 0, "", "+ genitive case"], ["de", "betreffs", 0]]); assert.deepEqual(e.tv, [[0, "with regard to", "about"]]); });
test("a direction is not a word, a worked-out form is not guessed, a mark-up in a name is not kept", () => {
  assert.deepEqual(readPage("teahouse", "==English==\n===Noun===\n# A place.\n#: {{syn|en|tearoom|''see also'' [[Thesaurus:pub]]}}\n")[0].s[0].syn, ["tearoom"]);
  assert.deepEqual(readPage("requirera", "==Interlingua==\n===Verb===\n# {{ia-form of|requir|era}}\n")[0].s, [{ g: [], tpl: ["ia-form of"], gaps: 1 }]);
  assert.equal(readGloss("[[w:John Dryden|[John] Dryden]]'s R&#91;x&#93;").text, "[John] Dryden's R[x]"); assert.deepEqual(readGloss("{{lb|en|now also <<Commonwealth>>}} broke").tags, ["now also Commonwealth"]);
});
