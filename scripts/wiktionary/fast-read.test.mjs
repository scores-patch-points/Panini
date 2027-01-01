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
test("a name and a place say what they are", () => { assert.equal(readGloss("{{surname|en|from=Old English}}").text, "a surname"); assert.equal(readGloss("{{given name|en|male}}").text, "a male given name"); assert.equal(readGloss("{{place|en|city|s/Ohio|c/USA}}").text, "A city in Ohio, United States"); });
test("a character's meanings are read, and a word that only points to another way of writing it does", () => {
  assert.deepEqual(readPage("水", "==Chinese==\n===Definitions===\n{{head|zh|hanzi}}\n\n# [[water]]\n")[0], { w: "水", n: "Chinese", p: "character", s: [{ g: ["water"] }] });
  assert.deepEqual(readPage("长", "==Chinese==\n===Definitions===\n{{zh-see|長}}\n")[0].s, [{ of: "長" }]); assert.deepEqual(readPage("殡", "==Chinese==\n{{zh-see|殯}}\n")[0].s, [{ of: "殯" }]);
  assert.deepEqual(readPage("学", "==Chinese==\n===Etymology 1===\n{{zh-see|學|sv}}\n===Etymology 2===\n{{zh-see|孛|v}}\n").map((e) => e.s[0].of), ["學", "孛"]);
});
test("a meaning the dictionary itself says is wanting is kept as wanting", () => assert.deepEqual(readPage("x", "==Pite Sami==\n===Noun===\n# {{rfdef|sje}}\n")[0].s, [{ g: [], tpl: ["rfdef"], gaps: 1 }]));
test("an origin told in steps is read step by step", () => { assert.deepEqual(readCame("{{ety|de|:inh|gmh:nāh<t:near><ety:inh<goh:nāh<id:towards>>>|tree=1}}"), [["inh", "gmh", "nāh", "near"], ["inh", "goh", "nāh"]]); assert.deepEqual(readCame("{{etymon|osp|:der<unc>|qsb-ibe:-}} {{doublet|en|dish|desk}}"), [["der", "qsb-ibe"], ["dbl", "en", "dish"], ["dbl", "en", "desk"]]); });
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
// Faults the second hand check found (~/nexus/dictionary-whole/RESULT-2.md, 2026-12-31).
const noun = (t, w = "x", n = "English") => readPage(w, `==${n}==\n${t}`)[0];
test("every related word is kept, however many; two spellings are two; links in one template are one term", () => {
  const many = Array.from({ length: 300 }, (_, i) => `|new${i}`).join("\n");
  assert.equal(noun(`===Noun===\n# A thing.\n====Derived terms====\n{{col4|en|title=places${many}}}\n{{col|en|Newhaven,New Haven<t:a port>|no, thanks}}\n`).rel.derived.length, 303);
  assert.deepEqual(noun("===Noun===\n# limit\n====Derived terms====\n* {{l-self|ajp|[[حدّ]] [[أدنى]]|tr=ḥadd ʔadna|t=minimum}}\n").rel.derived, ["حدّ أدنى"]);
  assert.deepEqual(noun("===Noun===\n# A thing.\n#: {{syn|en|a|;|b<q:rare>|c|q3=slang|Thesaurus:x}}\n#: {{cot|en|d#Noun}}\n").s[0], { g: ["A thing."], syn: ["a", ["b", "rare"], ["c", "slang"]], coord: ["d"] });
});
test("sounds of many kinds of speech, each by its letters; a legacy label on a recording", () => {
  assert.deepEqual(noun("===Pronunciation===\n{{zh-pron\n|m=jǐng\n|c=ging2\n|mc=y\n|cat=n\n}}\n===Noun===\n# view\n", "景", "Chinese").i, [["jǐng", "m", "zh-pron"], ["ging2", "c", "zh-pron"]]);
  assert.deepEqual(noun("===Pronunciation===\n* {{audio|en|a.oga|Audio (US)}}\n===Noun===\n# x\n").i, [["a.oga", "US", "file"]]);
});
test("a word turned from another; a quotation by position; borrowed said of the language; no footnotes", () => {
  assert.deepEqual(made("{{ety|en|:deverbal|pull down|text=+}}"), [["of", "en", "pull down"]]);
  assert.deepEqual(readQuote("{{RQ:izh:Lukukirja-1:1936|'''kynnykseel''' sytin.|I lit it '''on the doorstep'''.|page=12}}"), ["", "", "", "kynnykseel sytin.", "I lit it on the doorstep.", "RQ:izh:Lukukirja-1:1936"]);
  assert.deepEqual(noun("===Noun===\n# Saka\n====Descendants====\n* {{desc|akk|-|bor=1}}\n*: {{desc|akk-lbb|𒊕}}\n").d, [["akk-lbb", "𒊕", 2, "bor"]]);
  assert.deepEqual(noun("===Noun===\n# x\n====Usage notes====\nUsed in the west.<ref>[https://a.b c] at D</ref><!-- why? --> Captain{{'}}s word.\n").u, ["Used in the west. Captain's word."]);
});
test("a translation keeps how it is written in our letters, where the page says", () => assert.deepEqual(readPage("x", "==English==\n===Noun===\n# x\n====Translations====\n{{trans-top|x}}\n* Urdu: {{t|ur|الوداع|m|tr=alvidā}}\n{{trans-bottom}}\n")[0].t, [["ur", "الوداع", 0, "m", "", "alvidā"]]));
// What a count of everything marked on 775 seen pages showed never reached the output (2026-12-31).
test("which form of a word it is, its head line with gender and class, its endings, what a verb takes", () => {
  assert.deepEqual(readPage("sehe", "==German==\n===Verb===\n{{head|de|verb form}}\n\n# {{inflection of|de|sehen||1|s|pres}}\n")[0], { w: "sehe", n: "German", p: "verb", s: [{ of: "sehen", as: ["1", "s", "pres"] }] });
  assert.deepEqual(noun("===Noun===\n{{en-noun}}\n# {{plural of|en|cat}}\n# {{alt form|en|kat}}\n").s, [{ of: "cat", as: ["plural"] }, { of: "kat", as: ["alternative form"] }]);
  const e = noun("===Noun===\n{{de-noun|n|Häuser}} {{tlb|de|archaic}}\n# house\n====Declension====\n{{de-ndecl|n,^er}}\n", "Haus", "German"); assert.deepEqual([e.h, e.f], [[["de-noun", "n", "Häuser"], ["tlb", "de", "archaic"]], [["de-ndecl", "n,^er"]]]);
  assert.deepEqual(readGloss("{{lb|fi|rare}} to [[express]] {{+obj|fi|all}}"), { text: "to express", tags: ["rare", "+all"], of: null, gaps: 0, unread: [] });
});
test("a link shows its word, not its meaning; an old writer is quoted; what sounds alike", () => {
  assert.equal(readGloss("see {{m|ar|رَأْي|t=view|tr=raʔy}} and {{l|la||Sciolus}} and {{l|en|dog||an animal}}").text, "see رَأْي and Sciolus and dog");
  assert.deepEqual(readQuote("{{Q|la|Martialis|Epigrammata|4|2|quote='''papilla''' x|trans=y}}"), ["", "Martialis", "Epigrammata", "papilla x", "y"]);
  assert.deepEqual(noun("===Pronunciation===\n* {{homophones|en|scene|sin<a:pin–pen merger>}}\n===Noun===\n# x\n").i, [["scene", "", "homophone"], ["sin", "pin–pen merger", "homophone"]]);
});
test("a root, a shortening, and since when a word is known", () => assert.deepEqual(made("{{etydate|c|1697}} {{ety|ar|:root|ح د د}} {{ety|tl|:apheretic|bumalik}}"), [["date", "", "c 1697"], ["root", "ar", "ح د د"], ["of", "tl", "bumalik"]]));
test("an item not given is empty, not a fall", () => assert.deepEqual(noun("===Noun===\n# x\n====Derived terms====\n{{col|en|3=word}}\n").rel.derived, ["word"]));
// Faults the third hand check found (~/nexus/dictionary-whole/RESULT-3.md, 2026-12-31).
test("a translation is what the page shows, and the page it leads to stands beside it", () => assert.deepEqual(readPage("askance", "==English==\n===Adverb===\n# x\n====Translations====\n{{trans-top|x}}\n* Mandarin: {{t+|cmn|贊成|alt=不贊成地|tr=bù zànchéng de}} {{qualifier|disapprovingly}}\n* Irish: {{t|ga|Beirbhe|alt=an Bheirbhe|f}}, {{t|ga|x}}\n{{trans-bottom}}\n")[0].t, [["cmn", "不贊成地", 0, "", "disapprovingly", "bù zànchéng de", "贊成"], ["ga", "an Bheirbhe", 0, "f", "", "", "Beirbhe"], ["ga", "x", 0]]));
test("what stands in brackets after a related word is a note on it, never a word of its own", () => {
  assert.deepEqual(noun("===Noun===\n# x\n====Derived terms====\n{{col|en\n|[[monster tumbleweed]] ({{taxlink|Salsola ryanii|species}})\n|a (b) c}}\n").rel.derived, [["monster tumbleweed", "Salsola ryanii"], "a (b) c"]);
  assert.deepEqual(noun("===Verb===\n# x\n====Derived terms====\n{{col|is\n|{{l|is|sýna af sér kæti}} (to {{l|en|[[act]] [[cheerful]]}})}}\n* {{l|is|sýna fram á}} (to {{l|en|prove}}), {{l|is|sýnast}}\n").rel.derived, [["sýna af sér kæti", "to act cheerful"], "sýna fram á", "sýnast"]);
  assert.deepEqual(noun("===Noun===\n# x\n#: {{syn|ms|id:federasi}}\n").s[0].syn, ["federasi"]);
  assert.deepEqual(noun("===Noun===\n# x\n====Derived terms====\n{{col|ja|{{ja-r|苦%笑|にが%わらい}}|{{ja-r|もらい笑い}}}}\n").rel.derived, ["苦笑", "もらい笑い"]);
});
test("a class in angle brackets, a head line with nothing in it, a label that says how far it holds", () => {
  const e = noun("===Verb===\n{{bg-verb}}\n# {{lb|bg|chiefly|military}} x\n# {{lb|bg|except|US}} y\n====Conjugation====\n{{bg-conj|пле́сна<1.2.pf.tr>}}\n[[Category:Singlish]]\n[[Category:bg:Birds]]\n"); assert.deepEqual([e.h, e.f, e.o], [[["bg-verb"]], [["bg-conj", "пле́сна<1.2.pf.tr>"]], ["=Singlish", "Birds"]]); assert.deepEqual(e.s.map((s) => s.tags), [["chiefly", "military"], ["except US"]]);
});
test("a link to the web shows its words; two languages are two; a scientific name and an old Korean word are origins", () => {
  assert.equal(readGloss("see [https://a.b/c \"Top '''Moments'''\"]: x").text, 'see "Top Moments": x');
  assert.deepEqual(made("{{cog|fo,is|Einar}} {{taxfmt|Myrsine|genus}} {{ko-etym-native|ss|-ᄃᆞ록|-tolwok}} {{okm-l|-도록|-twolwok}}"), [["cog", "fo", "Einar"], ["cog", "is", "Einar"], ["men", "mul", "Myrsine"], ["inh", "okm", "-ᄃᆞ록"], ["men", "okm", "-도록"]]);
});
test("a common name as another spelling, a note that is only a template, a quotation with a link and no year, a word beside what came of it", () => {
  const e = noun("===Alternative forms===\n* {{vern|tumble weed}}\n===Noun===\n# x\n#* [https://a.b What is it?] Chamlin\n#*: A '''x''' offense.\n====Usage notes====\n{{es-unadapted}}\n====Descendants====\n* {{desc|nn|syna|t=to inspect}}; {{l|nn|synast}} ({{l|en|be seen}})\n");
  assert.deepEqual([e.a, e.u, e.s[0].q, e.d], [[["tumble weed"]], ["{{es-unadapted}}"], [["", "", "What is it? Chamlin", "A x offense."]], [["nn", "syna", 1, "", "to inspect"], ["nn", "synast", 1]]]);
});
// Faults the fourth hand check found (~/nexus/dictionary-whole/RESULT-4.md, 2026-12-31).
test("an origin said of one noun only says which; the editors' question is no origin; a language with no word; the shown form", () => {
  assert.deepEqual(made("Ultimately from {{der|id|poz-pro|*banua|t=land}}.\n* {{q|Noun 1}} From {{bor|id|nia|banua|t=village}}\n* {{q|Noun 2}} From {{bor|id|emb|banua}}"), [["der", "poz-pro", "*banua", "land"], ["bor", "nia", "banua", "village", "Noun 1"], ["bor", "emb", "banua", "", "Noun 2"]]);
  assert.deepEqual(made("A {{bor|be|trk}} borrowing: {{cog|tt|табын}}. {{bor|en|cmn-wadegiles|-}} {{rfe|en|Related to Ja {{m|ja|高句麗|tr=kokuri}}?}}"), [["bor", "trk"], ["cog", "tt", "табын"], ["bor", "cmn-wadegiles"]]);
  assert.deepEqual(made("{{ety|pt|:lbor|la:alterno<alt:alternāre>|text=+}} {{och-l|版|plank}} {{zh-l|搋|tr=caai1}}"), [["bor", "la", "alternāre"], ["men", "och", "版"], ["men", "zh", "搋"]]);
});
test("a label after a translation, a note in italics, a note on another spelling, what went to Japan, Korea and Vietnam, and 'also'", () => {
  const e = noun("===Alternative forms===\n* {{alt|cu|ⰱⰻⱄⱅⰵ}} {{i|Glagolitic}}\n===Noun===\n# {{lb|en|also|attributive}} x\n====Translations====\n{{trans-top|x}}\n* French: {{t|fr|plan|m}} {{lb|fr|CH}}\n* Russian: {{t+|ru|ость|f}} ''(grains)''\n{{trans-bottom}}\n====Descendants====\n{{CJKV||||sương}}\n");
  assert.deepEqual([e.a, e.s[0].tags, e.t, e.d], [[["ⰱⰻⱄⱅⰵ", "Glagolitic"]], ["also", "attributive"], [["fr", "plan", 0, "m", "CH"], ["ru", "ость", 0, "f", "grains"]], [["vi", "sương", 1, "bor"]]]);
});
test("a line that opens with a note it cannot take apart is read as it stands, and never for ever", () => {
  assert.deepEqual(readCame("* {{q|see {{m|en|x}}}} From {{bor|en|fr|mot}}.\n* {{q|Noun 1}} From {{bor|en|la|verbum}}."), [["men", "en", "x"], ["bor", "fr", "mot"], ["bor", "la", "verbum", "", "Noun 1"]]);
  assert.deepEqual(readCame("* {{q|Noun 1}}\n** {{q|by {{w|A}}}} {{inh|en|ang|word}}"), [["inh", "ang", "word"]]);
});

// ── places, as Wiktionary's own page shows them (each answer below was taken from its page, 2026-12-31) ──
test("a place says what it is and where, in the words of its page", () => { const said = (x) => readGloss(x).text;
  assert.equal(said("{{senseid|en|Q142}}{{place|en|A <<country>> located primarily in <<r/Western Europe>>|caplc=Paris|official=French Republic}}."), "A country located primarily in Western Europe. Official name: French Republic. Capital and largest city: Paris.");
  assert.equal(said("{{place|zh|t=Jiamusi|prefecture-level city|p/Heilongjiang|c/China}}"), "Jiamusi (a prefecture-level city of Heilongjiang, China)"); // the English name was left out before
  assert.equal(said("{{place|zh|t=Kokyar|t2=Kekeya|township|county/Yutian|prefecture/Hotan|autonomous region/Xinjiang|country/China}}"), "Kokyar, Kekeya (a township in Yutian, Hotan prefecture, Xinjiang autonomous region, China)");
  assert.equal(said("{{place|en|One of 64 <<counties>> in <<s/Colorado>>, <<c/USA>>|seat=Hot Sulphur Springs}}"), "One of 64 counties in Colorado, United States. County seat: Hot Sulphur Springs");
  assert.equal(said("{{place|pt|@abbr of:Piauí|state|c/Brazil}}"), "abbreviation of Piauí: a state of Brazil");
  assert.equal(said("{{place|en|city|/Algeria}}"), "A city in Algeria"); // the kind left out: 37 pages and four whole days were lost by it (2026-12-31)
  assert.equal(said("{{place|zh|t={{w|Happy Valley, Hong Kong|Happy Valley}}|residential area|sar/Hong Kong}}"), "Happy Valley (a residential area of Hong Kong)");
  assert.equal(said("{{place|en|An <<ancient>> Greek <<city>> on the Mediterranean coast in <<autonomous community/Catalonia>>, founded 575 {{BCE}}}}"), "An ancient Greek city on the Mediterranean coast in Catalonia, founded 575 BCE"); });
test("a living thing's name stays in the sentence, and one from a place says from where", () => {
  assert.equal(readGloss("[[sedge]] {{gloss|any plant of the genus {{taxfmt|Carex|genus}}}}").text, "sedge (any plant of the genus Carex)");
  assert.equal(readGloss("{{taxon|genus|family|Ciconiidae|[[stork]]s}}").text, "A taxonomic genus within the family Ciconiidae – storks");
  assert.equal(readGloss("{{demonym-noun|es|the <<city:pref/Kinshasa>>, <<capital>> of the <<c/Democratic Republic of the Congo>>|t=Kinois|t2=Kinshasan|g=m}}").text, "Kinois, Kinshasan (native or inhabitant of the city of Kinshasa, capital of the Democratic Republic of the Congo) (usually male)");
  assert.deepEqual([readGloss("{{ms-jawi|kilat}}"), readGloss("{{short for|zh|土星|t=[[Saturn]]}}")].map((x) => [x.of, x.as]), [["kilat", "Jawi spelling"], ["土星", "short for"]]); });

test("a note written inside a template is no tag: what follows it is read", () => {
  const E = readPage("la", "==French==\n===Etymology===\n{{ety|fr|from|la|illa<ref:{{cite-book|fr|last=Dauzat}}>|tree=1}}\n===Article===\n{{fr-art}}\n# [[the]]\n==Spanish==\n===Article===\n{{es-art}}\n# [[the]]\n==Swedish==\n===Adverb===\n{{sv-adv}}\n# [[well]]<ref name=\"x\">A note.</ref>\n==Xhosa==\n===Noun===\n{{xh-noun}}\n# [[sun]]<ref name=\"x\" />\n"); assert.deepEqual(E.map((e) => e.n), ["French", "Spanish", "Swedish", "Xhosa"]); assert.deepEqual(E.slice(2).map((e) => e.s[0].g[0]), ["well", "sun"], "a real note is still left out"); });
test("a part of a long page is the word's, and a form with no meaning of its own says what it is a form of", () => {
  const E = readPage("a/languages A to L", "==French==\n===Verb===\n{{head|fr|verb form}}\n# {{inflection of|fr|avoir||3|s|pres|ind}}\n"); assert.equal(E[0].w, "a"); assert.equal(readPage("a/b", "==English==\n===Noun===\n# [[x]]\n")[0].w, "a/b");
  assert.deepEqual(readPage("al", "==Polish==\n===Noun===\n{{pl-head|noun form|ala|g=f}}\n")[0].s, [{ of: "ala" }]); });
