// fast-read.mjs — a structural reader for Wiktionary wikitext: a first pass without template expansion.
//
// A page is a tree: `==Language==` › `===Part of speech===` › `#` senses (nested by `##`), with `{{t|fr|chat}}` translation
// pairs under `====Translations====`. This reads that tree directly. Templates are COLLAPSED TO TOKENS, not expanded:
//   {{lb|en|archaic|slang}} {{q|…}}    → the qualifiers of the sense (where and when it holds), kept, not lost in the gloss
//   {{plural of|en|cat}} {{… of|…}}    → a form-of pointer {of: cat}
//   {{n-g|x}} {{l|en|x}}               → their text;  {{gloss|x}} → (x), as the page shows it;  {{tcl|de|x}} → x, and a gap
// Anything else it cannot read is counted per sense (`gaps`): a typed gap, so a page it did not fully read is known and can
// be sent to wiktextract, the exact path. It never guesses a gloss. No word has one definition and none holds everywhere, so
// every sense is kept, in order, with its qualifiers.
//
// Output entries mirror the slim record shape of project.mjs, with `n` (language NAME). The language CODE comes from a
// name→code table built from wiktextract's own output (`--codes`), because the names are on the page and the codes are not.
import { placeSaid, fromPlace } from "./place.mjs";
/** raised when a page is read otherwise than before, so a dictionary made by an older reader is known and made again (said by instance/page-reader.mjs, gone by in the library). 2 (2026-12-30): an explanation keeps its brackets, {{tcl}} is read.
 *  3 (2026-12-31): what a dictionary says beside the meaning is read too, and who says it: where the word came from (`e`), who used it, when, and in what words (`s[].q`), examples (`s[].x`), its sound (`i`), other spellings (`a`), what came of it in
 *  other languages (`d`), its fields (`o`), notes on its use (`u`); a translation says which meaning it is of and its gender, and the ones on pages of their own ("water/translations") and in {{tt}} are kept.
 *  4 (2026-12-31, after two hand checks and a count of what never reached the output): every related word, not the first eighty; which form of a word it is (`s[].as`: ["plural"], ["1", "s", "pres"]); the line at the head of the entry, with its gender and class, as it stands (`h`);
 *  its tables of endings as they stand (`f`), their class with them; each kind of speech's sound from {{zh-pron}}; what sounds alike; the case a verb takes ("+acc" among `tags`) */
export const READER = 6; // 6: a reference that opens inside a template no longer swallows the sections after it, pages kept in parts, a form with no meaning of its own (2027-01-01); a dictionary read so is published, so machines take that copy. Raise it only once such a copy is out: before that, every machine would read all of Wiktionary again
const POS = new Set(["Noun", "Proper noun", "Verb", "Adjective", "Adverb", "Pronoun", "Preposition", "Postposition", "Conjunction", "Interjection",
  "Determiner", "Article", "Particle", "Numeral", "Number", "Prefix", "Suffix", "Infix", "Circumfix", "Interfix", "Affix", "Phrase", "Proverb", "Idiom",
  "Prepositional phrase", "Contraction", "Abbreviation", "Initialism", "Acronym", "Symbol", "Letter", "Character", "Han character", "Hanzi", "Kanji", "Hanja",
  "Classifier", "Counter", "Root", "Combining form", "Diacritical mark", "Punctuation mark", "Syllable", "Ideophone", "Participle", "Romanization", "Verb form", "Definitions" /* where the meanings of a single Chinese character stand: unknown to readers 1 and 2, so 水 had none in Chinese (found 2026-12-31) */]);
// Wiktionary heading → wiktextract's part-of-speech name, so the two readers' entries can be compared and merged
const POS_NAME = { "Proper noun": "name", Adjective: "adj", Adverb: "adv", Preposition: "prep", Postposition: "postp", Conjunction: "conj", Interjection: "intj",
  Pronoun: "pron", Determiner: "det", Numeral: "num", Number: "num", Abbreviation: "abbrev", Initialism: "abbrev", Acronym: "abbrev", Letter: "character", Character: "character",
  "Han character": "character", Hanzi: "character", Kanji: "character", Hanja: "character", Definitions: "character", "Prepositional phrase": "prep_phrase", "Combining form": "combining_form",
  "Verb form": "verb", Participle: "verb", "Diacritical mark": "diacritical", "Punctuation mark": "punct" };
const LABEL = /^(?:lb|lbl|label|tlb|a|accent|q|qual|qualifier|i|qf|qualifier-form|sense|s)$/i;
const SKIP_LABEL = new Set(["and", "or", "_", ",", ";", "with"]);
// a form-of template is named "<kind> of" ("plural of", "alternative form of", "past participle of") or one of a few short names
const isOfTemplate = (name) => /(?:^|[ -])of$/.test(name) || /^(?:infl of|alt form|alt sp|altform|alt-form|form of|alter)$/.test(name);

// form-of templates by other names: what each says of the word it names, and where that word stands in it
const OF_TOO = { "short for": ["short for", 2], altspell: ["alternative spelling", 2], "alt spell": ["alternative spelling", 2], "euph form": ["euphemistic form", 2], femeq: ["female equivalent", 2], "tl-bay": ["Baybayin spelling", 1], "ceb-bad": ["Badlit spelling", 1], "ms-jawi": ["Jawi spelling", 1], "pt-pre-reform": ["pre-reform spelling", 1], "nn-former": ["alternative form", 1], "pi-sc": ["script form", 2] };

const unxml = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

function splitArgs(inner) {
  const out = []; let depth = 0, cur = "";
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i], two = inner.substr(i, 2);
    if (two === "{{" || two === "[[") { depth++; cur += two; i++; continue; }
    if (two === "}}" || two === "]]") { depth--; cur += two; i++; continue; }
    if (c === "|" && depth === 0) { out.push(cur); cur = ""; continue; }
    cur += c;
  }
  out.push(cur); return out;
}

/** which form of the word named: {{plural of|en|cat}} ["plural"]; {{inflection of|de|sehen||1|s|pres}} ["1", "s", "pres"], in the dictionary's own short names ("//": either, ";": or else) */
const formOf = (name, a) => { const said = a.slice(1).filter((v) => !/^[\w-]+=/.test(v)); return /^(?:infl|inflection|form|\w+ form) of$/.test(name) && said.length > 3 ? said.slice(3).filter(Boolean) : [name.replace(/ of$/, "").replace(/^alt(?:[- ]?)(form|sp)$/, (_, x) => (x === "sp" ? "alternative spelling" : "alternative form"))]; };
/** One gloss line → {text, tags, of, gaps}. Templates collapse to tokens; unreadable ones are counted. */
export function readGloss(raw) {
  const tags = [], st = { of: null, as: null, gaps: 0, unread: [] };
  let s = raw, prev;
  for (let guard = 0; guard < 8 && s !== prev; guard++) {   // innermost templates first
    prev = s;
    s = s.replace(/\{\{([^{}]*)\}\}/g, (_, inner) => {
      const a = splitArgs(inner).map((x) => x.trim()); const name = (a[0] || "").toLowerCase();
      if (name === "'" || name === "=" || name === "!") return name === "!" ? "|" : name; // {{'}} is an apostrophe
      if (LABEL.test(name)) { let but = false; for (const t of a.slice(2)) { const v = t.replace(/^\w+=.*$/, "").replace(/<<([^<>]*)>>/g, "$1").trim(); if (v === "except") { but = true; continue; } if (v && !SKIP_LABEL.has(v)) { tags.push(but ? `except ${v}` : v); but = false; } } return ""; } /* "chiefly", "often" stand before what they are said of; "except US" is one thing, for it is not "US" */
      // the page shows {{gloss|…}} in brackets: without them "to drink (to drink liquids)" ran together as "to drink to drink liquids" (a fifth or more of the verbs of many languages, 2026-12-30)
      if (/^(?:gloss|gl)$/.test(name)) { const x = a.slice(1).filter((v) => !/^\w+=/.test(v)).at(-1) ?? ""; return x ? `(${x})` : ""; }
      // {{tcl|de|dog|id=…}}: the meaning is the English word named; the explanation it fetches from that word's own page is not here, and that is counted
      if (/^(?:tcl|transclude|transclude sense)$/.test(name)) { st.gaps++; return a.slice(2).find((v) => v && !/^\w+=/.test(v)) ?? ""; }
      if (/^(?:n-g|non-gloss|ng|nongloss|def-date|vern|w|pedia|pedlink|l|link|m|mention|ll|m-self|l-self|1|small)$/.test(name)) { const x = a.slice(1).filter((v) => !/^[\w-]+=/.test(v)); return /^(?:l|link|m|mention|ll|m-self|l-self)$/.test(name) ? x[2] || x[1] || x[0] || "" : x.at(-1) ?? ""; } // {{l|en|dog||an animal|tr=…}} shows the word, not its meaning or its letters
      // species and other names of living things stood in the middle of a sentence and were left out of it: "of the genus {{taxfmt|Carex|genus}}" (reader 4)
      if (name === "lang") return a[2] ?? "";
      if (/^(?:taxfmt|taxlink)$/.test(name)) return a[1] ?? "";
      if (name === "taxon") return `A taxonomic ${a[1] ?? ""} within the ${a[2] ?? ""} ${a[3] ?? ""}${a[4] && !/^\w+=/.test(a[4]) ? ` – ${a[4]}` : ""}`;
      if (name === ",") return ","; if (/^(?:ngd|glossary)$/.test(name)) return a.slice(1).filter((v) => v && !/^\w+=/.test(v)).at(-1) ?? ""; if (name === "qlit") return a[1] ? `(literally, “${a[1]}”)` : "";
      if (name === "+aux") { const x = a.slice(2).filter((v) => v && !/^\w+=/.test(v)); if (x.length) tags.push(`auxiliary ${x.join(" or ")}`); return ""; }
      if (/^demonym-(?:noun|adj)$/.test(name)) try { return fromPlace(name === "demonym-noun", a.slice(1)); } catch { st.gaps++; st.unread.push(name); return ""; }
      if (/^name (?:translit|respelling)$/.test(name)) { const o = Object.fromEntries(a.filter((v) => /^\w+=/.test(v)).map((v) => [v.slice(0, v.indexOf("=")), v.slice(v.indexOf("=") + 1)])), x = a.slice(3).filter((v) => v && !/^\w+=/.test(v)).map((v) => v.replace(/<[^<>]*>/g, "")); return `a ${name === "name translit" ? "transliteration" : "respelling"} of the ${o.type ?? "name"} ${x.join(", ")}${o.eq ? `, equivalent to ${o.eq}` : ""}`; }
      if (name === "&lit") { const x = a.slice(2).filter((v) => v && !/^\w+=/.test(v)); return `Used other than figuratively or idiomatically${x.length ? `: see ${x.join(", ")}` : ""}`; }
      if (name === "iso 639" && a[2] && !/^\w+=/.test(a.at(-1))) return `ISO 639-${a[1].replace(/&/g, " & ISO 639-")} language code for ${a.at(-1)}`;
      if (Object.hasOwn(OF_TOO, name)) { const [as, at] = OF_TOO[name], w = (a[at] ?? "").replace(/^\w+=.*$/, "").replace(/#.*$|\s*\/\/.*$|<[^<>]*>/g, "").trim(); if (w) { if (!st.of) { st.of = w; st.as = as; } } else { st.gaps++; st.unread.push(name); } return ""; }
      if (name === "+obj") { const x = a.slice(2).filter((v) => v && !/^\w+=/.test(v)).map((v) => v.replace(/<[^>]*>/g, "")); if (x.length) tags.push(`+${x.join(" ")}`); return ""; }
      // {{surname|en}}, {{given name|en|male}}, {{place|en|city|s/Ohio}}: the whole meaning is in the template, and these say it as the page does; `s/Ohio` names what sort of place Ohio is
      if (name === "surname" || name === "given name") return `a ${[...a.slice(2).filter((v) => v && !/^\w+=/.test(v)), name].join(" ")}`;
      if (/^(?:b?ce|ad|bc)$/.test(name)) return /^b/.test(name) ? "BCE" : "CE"; /* its page shows these two for all four */ if (/^(?:b\.c\.e\.|c\.e\.)$/.test(name)) return name.toUpperCase();
      if (name === "place") try { return placeSaid(a.slice(1)); } catch { st.gaps++; st.unread.push(name); return ""; } /* one entry that cannot be read never takes its page with it */ // in the words its page shows (place.mjs)
      if (name === "ia-form of") { st.gaps++; st.unread.push(name); return ""; } /* a stem and an ending: which word that is, the page's own program works out */
      if (isOfTemplate(name)) { if (!st.of) st.of = [name === "it-compound of" ? a.find((x) => /^inf=/.test(x))?.slice(4) : null, a[2], a[1]].map((x) => (x ?? "").replace(/^\w+=.*$/, "")).find(Boolean) ?? ""; if (!st.of) { st.gaps++; st.unread.push(name); } else st.as ??= formOf(name, a); return ""; }
      if (/^(?:senseid|ref|rfv|rfc|attention|rfquote-sense|uxi|ux|usex|quote|syn|ant|hyper|hypo|cln|c|topics|catlangname|cat|categories|catlangcode|top\d?|c2|c3|ws|wikipedia|wp|enum|desc|unk|sup|sub|ib)$/.test(name)) return "";
      if (/-(?:verb|noun|adj|adjective) form$/.test(name)) { st.gaps++; st.unread.push(name); return ""; } // which form, of which word, is worked out by the page's own program from the word's spelling: named, not guessed
      st.gaps++; if (st.unread.length < 4 && name) st.unread.push(name); return "";
    });
  }
  s = s.replace(/\[\[(?:[^\[\]|]*\|)?((?:(?!\]\]).)*)\]\]/g, "$1").replace(/'''?/g, "").replace(/\[https?:\/\/[^\s\]]+\s*([^\]]*)\]/g, "$1").replace(/<[^>]+>/g, "").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&(nbsp|thinsp|hellip|ndash|mdash);/g, (_, n) => ({ nbsp: " ", thinsp: " ", hellip: "…", ndash: "–", mdash: "—" })[n]).replace(/&amp;/g, "&").replace(/\s+/g, " ").replace(/\s+([,;:.])/g, "$1").trim();
  return { text: s.replace(/^[,;:\s]+/, ""), tags: [...new Set(tags)], of: st.of, ...(st.as ? { as: st.as } : {}), gaps: st.gaps, unread: st.unread };
}


// ── related words: synonyms, antonyms, hypernyms, hyponyms ──────────────────────────────────────────────────────────────
// Per sense, from `#: {{syn|en|a|b}}` lines under a sense (and the same templates inline in a gloss line); per entry, from the
// ====Synonyms==== / ====Antonyms==== / ====Hypernyms==== / ====Hyponyms==== sections, where a `{{sense|x}}` label says which sense a
// bullet is about (kept as the qualifier). A word is a string, or [word, qualifier] where one is given (`word<q:rare>`, `{{q|…}}`, a sense label).
/** a word that is only another way to write a word points to it: {{zh-see|長}}, {{ja-see|熱烈}} */
const SEES = /^(?:zh|ja|ko|vi|th|okm)-(?:see|gv|see-kango)$/, seen = (text) => [...templates(text)].filter((x) => SEES.test(x.name)).flatMap((x) => (x.name.startsWith("ja") ? x.a : x.a.slice(0, 1))).filter(Boolean).map((w) => ({ of: bare(w) }));
const REL_KEY = { syn: "syn", synonym: "syn", synonyms: "syn", ant: "ant", antonym: "ant", antonyms: "ant", hyper: "hyper", hypernym: "hyper", hypernyms: "hyper", hypo: "hypo", hyponym: "hypo", hyponyms: "hypo",
  holonym: "holo", holonyms: "holo", meronym: "mero", meronyms: "mero", "derived terms": "derived", compounds: "derived", "coordinate terms": "coord", "related terms": "kin", "see also": "see" };
const addRel = (into, kind, word, q) => {
  word = String(word ?? "").replace(/#.*$/, "").trim(); if (!word || word.includes("''") /* "''see also'' …" is a direction, not a word */ || /^(?:Category|File|Image|Thesaurus|w|wikipedia):/i.test(word)) return; // a page of another kind is not a word
  if (!/[\p{L}\p{N}]/u.test(word)) return; // a separator or markup that leaked in as a "word"
  const list = (into[kind] ??= []); // every one: a limit here lost most of what the page for "new" gives
  if (!list.some((x) => (Array.isArray(x) ? x[0] : x) === word)) list.push(q ? [word, q] : word);
};
/** Relation templates in one line → {syn?, ant?, hyper?, …}. `{{syn|lang|w1|w2<q:x>|q1=…}}`: positional args after the language code. */
const REL_SAID = { syn: "syn", syns: "syn", synonyms: "syn", ant: "ant", ants: "ant", antonyms: "ant", hyper: "hyper", hypernyms: "hyper", hypo: "hypo", hyponyms: "hypo", cot: "coord", "coordinate terms": "coord", mer: "mero", mero: "mero", meronyms: "mero", hol: "holo", holo: "holo", holonyms: "holo" };
export function readRel(text) {
  const out = {};
  for (const { name, a, o } of templates(String(text))) { const kind = Object.hasOwn(REL_SAID, name) ? REL_SAID[name] : null; if (!kind) continue;
    let n = 0; for (const arg of a.slice(1)) { if (arg.includes("''")) continue; const w = wordSaid(arg)[0]; if (!/[\p{L}\p{N}]/u.test(w)) continue; n++; addRel(out, kind, w, bare(/<qq?:([^>]*)>/.exec(arg)?.[1] ?? o[`q${n}`] ?? o[`qq${n}`])); } }
  return out;
}
const mergeRel = (into, rel) => { for (const [k, list] of Object.entries(rel)) for (const x of list) addRel(into, k, Array.isArray(x) ? x[0] : x, Array.isArray(x) ? x[1] : null); };
/** One bullet of a Synonyms/Antonyms/… section → [word, qualifier?] list. */
function bulletWords(line) {
  const sense = /\{\{\s*(?:sense|s|sens)\s*\|([^{}|]*)/i.exec(line)?.[1]?.trim() || null;
  const q = /\{\{\s*(?:q|qual|qualifier|i)\s*\|([^{}]*)\}\}/i.exec(line)?.[1]?.split("|").join(", ") || null;
  const out = [];
  const inBrackets = new Set(); let own = null; // "{{l|is|sýna fram á}} (to {{l|en|prove}})": the word in brackets, in another language, says what the first means
  for (const m of line.matchAll(/(?<=[\]}]\s*)\(((?:[^()]|\([^()]*\))*)\)/g)) for (const x of templates(m[1])) inBrackets.add(`${x.a[0]}|${x.a[1]}`);
  for (const { name, a, within } of templates(line)) { if (within && !/^(?:zh|ja|ko|vi)-(?:l|r)$/.test(name)) continue; /* a table's own reading cannot open {{ja-r|…}} */
    if (/^(?:l|link|m|mention|ll|l-self|m-self)$/.test(name)) { if (own && a[0] !== own && inBrackets.has(`${a[0]}|${a[1]}`)) continue; own ??= a[0]; out.push(term(a[1] || a[2])); } // links inside one template are one term: {{l|ar|[[حدّ]] [[أدنى]]}}
    else if (/^(?:zh|ja|ko|vi)-(?:l|r)$/.test(name)) out.push(term(a[0]).replace(/^\*/, "").replace(/%/g, "").split("/")[0]); // "苦%笑": where the word is cut for its reading
    else if (name === "taxlink" || name === "taxfmt") out.push(term(a[0]));
    else if (COLS.test(name)) for (const x of a.slice(1)) { const w = wordSaid(x); if (w[1]) out.push(w); else out.push(...x.replace(/<[a-z]+:[^>]*>/gi, "").split(/,(?!\s)/).map((y) => wordSaid(y)[0])); } // "Newhaven,New Haven": two spellings
  }
  if (!out.length) for (const m of line.matchAll(/\[\[([^\]|#]+)(?:\|[^\]]*)?\]\]/g)) out.push(m[1].trim());
  return { words: out, q: sense || q };
}

/** a table of words: each thing it is given is one word, and what is linked inside that thing is none of its own */
const COLS = /^(?:col|der|rel|cot|top|syn|ant|hyp|mer|hol)(?:\d|-auto)?(?:-u)?$/;
/** "[[monster tumbleweed]] ({{taxlink|Salsola ryanii}})", "id:federasi": the word, and what stands in brackets after it → [word, note?] */
const wordSaid = (x) => { const y = String(x).replace(/<[a-z]+:[^>]*>/gi, "").replace(/^\s*[a-z]{2,3}(?:-[a-z]{3})*:(?=\S)/, ""), m = /^([\s\S]*(?:\]\]|\}\}))\s+\(([\s\S]*)\)\s*$/.exec(y); return m ? [term(m[1]), bare(m[2].replace(/\{\{(?:taxlink|taxfmt)\|([^|{}]*)[^{}]*\}\}/g, "$1"))] : [term(y)]; };

// ── what stands beside the meaning ─────────────────────────────────────────────────────────────────────────────────────
/** every template of a text, the ones inside others too: { name, a: [in order], o: { by name } } */
export function* templates(text) {
  for (let i = text.indexOf("{{"); i >= 0; i = text.indexOf("{{", i)) {
    let depth = 0, j = i; for (; j < text.length; j++) { if (text.startsWith("{{", j)) { depth++; j++; } else if (text.startsWith("}}", j)) { depth--; j++; if (!depth) break; } }
    if (depth) { i += 2; continue; } // never closed
    const inner = text.slice(i + 2, j - 1), [n, ...rest] = splitArgs(inner), a = [], o = {};
    for (const x of rest) { const m = /^\s*([\w-]+)\s*=([\s\S]*)$/.exec(x); if (m && /^\d+$/.test(m[1])) a[+m[1] - 1] = m[2].trim(); else if (m) o[m[1]] = m[2].trim(); else a.push(x.trim()); }
    for (let k = 0; k < a.length; k++) a[k] ??= ""; // {{col|en|3=word}}: the second was not given
    const name = n.trim().toLowerCase(); yield { name, said: n.trim(), a, o }; if (inner.includes("{{")) { if (COLS.test(name)) for (const x of templates(inner)) { x.within = true; yield x; } else yield* templates(inner); } i = j + 1;
  }
}
/** a template written over several lines is one line, so a line can be read as one */
const oneLine = (text) => { let depth = 0, out = ""; for (let i = 0; i < text.length; i++) { const two = text.substr(i, 2); if (two === "{{" || two === "}}") { depth = Math.max(0, depth + (two === "{{" ? 1 : -1)); out += two; i++; } else out += text[i] === "\n" && depth ? " " : text[i]; } return out; };
const bare = (x) => (x ? readGloss(String(x).replace(/<br\s*\/?>/gi, " ").replace(/^:?(?:w|s|wikt|en):(?=\S)/, "")).text : ""), term = (x) => bare(String(x ?? "").replace(/<[a-z]+:[^>]*>/gi, "")).replace(/^\*?-$/, ""), trim = (L) => { while (L.length && (L.at(-1) == null || L.at(-1) === "")) L.pop(); return L.map((x) => x ?? ""); };
const CAME = { inh: "inh", inherited: "inh", bor: "bor", borrowed: "bor", lbor: "bor", "learned borrowing": "bor", slbor: "bor", ubor: "bor", obor: "bor", der: "der", derived: "der", uder: "der", cal: "cal", calque: "cal", clq: "cal", sl: "cal", "semantic loan": "cal", psm: "bor", translit: "bor" };
/** made from another word of the language by turning it into another kind of word, or by leaving some of it out */
const TURNED = /^(?:deverbal|denominal|denom|deadjectival|deadj|nominalization|nominalisation|nom|ellipsis|ellip|contraction|contr|apheretic|aphetic|syncopic|apocopic|reduplication|rdp|redup)(?: (?:of|verb|noun|from))?$/;
const MADE = new Set(["af", "affix", "com", "compound", "suffix", "suf", "prefix", "pre", "confix", "con", "surf", "blend", "univerbation", "univ"]);
/** the editors asking one another is not the page telling: {{rfe|en|Related to {{m|ja|高句麗}}?}} */
const unasked = (text) => { let out = text; for (let i = out.search(/\{\{\s*rf[a-z]/i); i >= 0; i = out.search(/\{\{\s*rf[a-z]/i)) { let depth = 0, j = i; for (; j < out.length; j++) { if (out.startsWith("{{", j)) { depth++; j++; } else if (out.startsWith("}}", j)) { depth--; j++; if (!depth) break; } } if (depth) break; out = out.slice(0, i) + out.slice(j + 1); } return out; };
/** Etymology → [[how, language, word, meaning?, of which only]], a language with no word where none is named ("borrowed from Turkic"); of which only: "* {{q|Noun 1}} From …" is said of that one noun: inh(erited), bor(rowed), der(ived), cal(qued), cog(nate), of (made of these parts), root, clip, back, dbl (twin), date (since when it is known), men(tioned: "From {{m|en|micro-}}", how is in the prose). Its prose is not read: `gap` where it has prose and nothing marked */
export function readCame(text) {
  text = unasked(text); if (/^[*:]+\s*\{\{(?:q|qual|qualifier|i|sense|s)\|/m.test(text)) return text.split("\n").reduce((all, l) => { const q = /^[*:]+\s*\{\{(?:q|qual|qualifier|i|sense|s)\|([^{}]*)\}\}([\s\S]*)$/.exec(l), only = q && bare(q[1].split("|").filter((x) => !/^(?:[a-z]{2,3}$|\w+=)/.test(x)).join(", ")); return all.concat(cameIn(q ? q[2] : l).map((x) => (only ? [...x, ...Array(Math.max(0, 4 - x.length)).fill(""), only] : x))); }, []);
  return cameIn(text);
}
/** the origins marked in one stretch, a line that says "of this noun only" having been taken apart above: never goes back up, so a line it cannot take apart is read as it stands */
function cameIn(text) {
  const out = []; let own = null;
  for (const { name, a, o } of templates(text)) { const n = name.replace(/\+$/, "");
    if (CAME[n]) out.push([CAME[n], a[1], term(o.alt || a[3] || a[2]), bare(o.t || o.gloss || a[4])]);
    /* {{ety|de|:inh|gmh:nāh<t:near><ety:inh<goh:nāh>>}}: steps named by a colon, each "language:word", what stands in angle brackets being said of the word, its own origin among it */
    else if (n === "ety" || n === "etymon") { let how = null; for (const x of a.slice(1)) { if (!x) continue; if (x.startsWith(":")) { how = x.slice(1).replace(/<.*$/, ""); continue; } const from = (h, y) => { const k = CAME[h] ?? (MADE.has(h) || TURNED.test(h) ? "of" : h === "cog" ? "cog" : h === "root" ? "root" : /^clip/.test(h) ? "clip" : /^(?:back-?form|bf$)/.test(h) ? "back" : null), m = /^([\w-]+):(?!\s)([^<>]*)([\s\S]*)$/.exec(y) ?? (["of", "clip", "back", "root"].includes(k) ? ((z) => z && [y, a[0], z[1], z[2]])(/^([^<>]*)([\s\S]*)$/.exec(y)) : null); /* what is made in the language itself names no language: {{ety|pl|:af|rogal|-ik}} */ if (!m || !k) return; out.push([k, m[1], term(/<alt:([^<>]*)>/.exec(m[3].split("<ety:")[0])?.[1] ?? m[2]), bare(/<t:([^<>]*)>/.exec(m[3])?.[1])]); const i = m[3].indexOf("<ety:"); if (i >= 0) { const z = /^<ety:([\w-]+)<([\s\S]*)$/.exec(m[3].slice(i)); if (z) from(z[1], z[2]); } }; from(how, x); } }
    else if (n === "doublet" || n === "dbt") for (const w of a.slice(1)) w && out.push(["dbl", a[0], term(w)]);
    else if (n === "cog" || n === "cognate") out.push(["cog", a[0], term(a[2] || a[1]), bare(o.t || a[3])]);
    else if (n === "etydate") { const when = a.filter(Boolean).map(bare).join(" "); if (when) out.push(["date", "", when]); } // {{etydate|c|1697}}: since when it is known
    else if (n === "root") for (const w of a.slice(2)) w && out.push(["root", a[1], term(w)]);
    else if (MADE.has(n)) { own = a[0]; a.slice(1).forEach((w, i) => { if (!w) return; const m = /^([\w-]+):(?!\/)(.+)$/.exec(w); const W = term(m ? m[2] : w), last = a.slice(1).filter(Boolean).at(-1) === w; out.push(["of", m ? m[1] : own, W && ((/^suf/.test(n) && i > 0) || (n.startsWith("con") && last)) && !W.startsWith("-") ? "-" + W : W && ((/^pre/.test(n) && !last) || (n.startsWith("con") && !i)) && !W.endsWith("-") ? W + "-" : W, bare(o[`t${i + 1}`] || o[`gloss${i + 1}`] || /<t:([^>]*)>/.exec(w)?.[1])]); }); }
    else if (["clipping", "clip", "clipping of", "back-formation", "back-form", "bf"].includes(n) && a[1]) out.push([n.startsWith("clip") ? "clip" : "back", a[0], term(a[1])]);
    else if (TURNED.test(n) && a[1]) out.push(["of", a[0], term(a[1]), bare(o.t || a[3])]);
    else if (/^(?:och|ltc|zh|ja|ko|vi|okm)-(?:l|r)$/.test(n) && a[0]) out.push(["men", { och: "och", ltc: "ltc", okm: "okm" }[n.split("-")[0]] ?? n.split("-")[0], term(a[0]).replace(/^\*/, "").replace(/%/g, "").split("/")[0]]); // {{och-l|版}}, {{zh-l|搋}}
    else if (n === "ko-etym-native" && a[1]) out.push(["inh", "okm", term(a[1])]); // named by the old book it is first met in
    else if ((n === "taxfmt" || n === "taxlink") && a[0]) out.push(["men", "mul", term(a[0])]);
    else if (n === "m" || n === "mention") out.push(["men", a[0], term(a[2] || a[1]), bare(o.t || o.gloss || a[3])]);
  }
  out.splice(0, out.length, ...out.flatMap((x) => (String(x[1]).includes(",") ? x[1].split(",").map((c) => [x[0], c.trim(), ...x.slice(2)]) : [x]))); // {{cog|fo,is|Einar}}: two languages
  const told = new Set(out.filter((x) => x[0] !== "men").map((x) => `${x[1]} ${x[2]}`)); return out.filter((x) => (x[1] || x[0] === "date") && (x[2] || ["inh", "bor", "der", "cal"].includes(x[0])) && !(x[0] === "men" && told.has(`${x[1]} ${x[2]}`))).map(trim);
}
/** one `#*` line → [year, author, title, passage, in English, by which template] | null; the year is as it stands on the page, "" where none is given */
export function readQuote(line) {
  for (const { name, said, a, o } of templates(line)) if (said === "Q") { const at = a.findIndex((x) => x?.includes("'''")); return trim([bare(o.year || o.date), bare(a[1]), bare(a[2]), bare(o.quote || o.text || o.passage || a[at]), bare(o.t || o.trans || o.translation)]); } // {{Q|la|Martialis|Epigrammata|…}}: the old writers
    else if (/^(?:quote-|quote$|rq:|cite-)/.test(name)) {
    const y = o.year || o.date || o.year_published || "", who = o.author || [o.first, o.last].filter(Boolean).join(" ") || o.by || o.artist || o.director || "", what = o.title || o.chapter || o.journal || o.work || o.newspaper || "", at = o.passage || o.text || o.quote ? -1 : a.findIndex((x) => x?.includes("'''")), words = o.passage || o.text || o.quote || a[at] || ""; // the word quoted is in bold: that is where the passage stands
    return trim([bare(y), bare(who), bare(what), bare(words), bare(o.t || o.translation || o.gloss || (at < 0 ? "" : a[at + 1])), /^rq:/.test(name) ? said : ""]);
  }
  const m = /'{3}\s*(?:a\.|c\.|circa|ante)?\s*([^']{0,24}?\d{3,4}[^']{0,12})'{3}[,:]?\s*(.*)$/.exec(line); return m ? trim([bare(m[1]), "", bare(m[2])]) : null;
}
/** one `#:` line → [sentence, in English?] | null */
export function readExample(line) {
  for (const { name, a, o } of templates(line)) if (/^(?:ux|uxi|uxa|usex|eg|coi|co|collocation|zh-x|zh-co|zh-q|ja-usex|th-x|quote)$/.test(name)) { const zh = name.startsWith("zh-") || name === "ja-usex", x = bare(zh ? a[0] : a[1]); return x ? trim([x, bare(o.t || o.translation || (name === "ja-usex" ? a.at(-1) : zh ? a[1] : a[2]))]) : null; }
  const m = /^''(?!')(.+?)''(?!')(?:\s*[―—–-]\s*(.*))?$/.exec(line.trim()); return m ? trim([bare(m[1]), bare(m[2])]) : null;
}
/** Translations → [language code, word, which meaning, gender, note, in our letters where the page gives it, the word whose page it leads to where that is another: "不贊成地" leads to 贊成, which by itself says the opposite] and the meanings they are sorted under, as the page words them; see: [which meaning, the words whose translations it sends you to] */
const NOTE = /^(?:q|qual|qualifier|i|qf)$/, partsOf = (line) => { const out = []; let depth = 0, cur = ""; for (let i = 0; i < line.length; i++) { const two = line.substr(i, 2); if (two === "{{" || two === "}}") { depth = Math.max(0, depth + (two === "{{" ? 1 : -1)); cur += two; i++; } else if (!depth && (line[i] === "," || line[i] === ";")) { out.push(cur); cur = ""; } else cur += line[i]; } out.push(cur); return out; };
export function readTranslations(text, before = { t: [], ts: [] }) {
  const t = before.t, ts = before.ts, see = before.see ?? []; let at = "";
  /* a note stands beside its word, before or after, with no comma between: {{t|de|mit Bezug auf}} {{qualifier|+ accusative}} */
  for (const piece of text.replace(/\{\{\s*multitrans\s*\|\s*data\s*=/g, "") /* one wrapper round the whole table */.split(/\n|\s(?=\*)/).flatMap(partsOf)) { const T = [...templates(piece)], note = [...T.filter((x) => NOTE.test(x.name)).map((x) => bare(x.a.join(", "))), ...T.filter((x) => /^(?:lb|lbl|label)$/.test(x.name)).map((x) => bare(x.a.slice(1).join(", "))), ...[...piece.matchAll(/\}\}\s*(?:''\(([^(){}]+)\)''|\(''([^(){}]+)''\))/g)].map((m) => bare(m[1] ?? m[2]))].filter(Boolean).join("; "); for (const { name, a, o } of T) {
    if (name === "trans-top" || name === "trans-top-also" || name === "checktrans-top" || name === "trans-top-see") { const l = name === "checktrans-top" ? "?" : bare(a[0]); at = ts.indexOf(l); if (at < 0) at = ts.push(l) - 1; if (name === "trans-top-see" || name === "trans-top-also") { const W = a.slice(1).map(term).filter(Boolean); if (W.length) see.push([at, ...W]); } }
    else if (name === "trans-see" && (a[1] || a[0])) { const l = bare(a[0]); let k = ts.indexOf(l); if (k < 0) k = ts.push(l) - 1; see.push([k, ...(a.length > 1 ? a.slice(1) : a).map(term).filter(Boolean)]); }
    else if (/^tt?\+?$|^tt?[+-]check$/.test(name) && a[0] && a[1]) { const page = term(a[1]), w = term(o.alt) || page; if (w) t.push(trim([a[0], w, at, a.slice(2).filter((x) => x && /^[a-z?-]+$/.test(x)).join(" "), note, bare(o.tr), w === page ? "" : page])); }
  } }
  return { t, ts, see };
}
/** Pronunciation → [what stands there, whose speech, what it is when it is not a sound written out]: "rhyme", "hyph", "enpr", "file", or the name of the template whose own program works the sound out from what is given here ("ru-ipa": "древосто́й"; nothing given: from the spelling) */
function soundsOf(text, title) {
  const out = [], whose = (x, o, i) => bare(String(/<a:([^>]*)>/.exec(x)?.[1] ?? o[`a${i}`] ?? o.a ?? o.aa ?? "").replace(/<<([^<>]*)>>/g, "$1"));
  for (const { name, a, o } of templates(text)) {
    if (name === "ipa") a.slice(1).filter(Boolean).forEach((x, i) => out.push([term(x), whose(x, o, i + 1)]));
    else if (name === "rhymes" || name === "rhyme") a.slice(1).filter(Boolean).forEach((x, i) => out.push([term(x), whose(x, o, i + 1), "rhyme"]));
    else if (name === "enpr") a.filter(Boolean).forEach((x, i) => out.push([term(x), whose(x, o, i + 1), "enpr"]));
    else if (name === "hyph" || name === "hyphenation") { const w = a.slice(1).filter(Boolean).map(term).join("‧"); if (w) out.push([w, "", "hyph"]); }
    else if (name === "homophones" || name === "homophone" || name === "hmp") a.slice(1).filter(Boolean).forEach((x, i) => out.push([term(x), whose(x, o, i + 1), "homophone"]));
    else if (name === "audio" && a[1]) out.push([a[1], whose(a[2] ?? "", o, 1) || bare(/\(([^()]*)\)/.exec(a[2] ?? "")?.[1]), "file"]);
    /* {{zh-pron|m=jǐng|c=ging2|…}}: one sound for each kind of speech, by the letters the template gives it; mc and oc are worked out by its program */
    else if (name === "zh-pron" || name === "egy-pr") { const said = Object.entries(o).filter(([k, v]) => v && v !== "-" && !/^(?:cat|mc|oc|a|aa|only_cat|dial)$|note/.test(k)); for (const [k, v] of said) out.push([/\.(?:og[ga]|wav|mp3|flac)$/i.test(v) ? v : bare(v), k, /\.(?:og[ga]|wav|mp3|flac)$/i.test(v) ? "file" : name]); if (!said.length) out.push([title, "", name]); }
    else if (/^[a-z]{2,3}(?:-[a-z]+)*-(?:ipa|pr|pron|p)$/.test(name)) { const w = a.map(term).filter(Boolean); for (const x of w.length ? w : [title]) out.push([x, whose("", o, 1), name]); }
  }
  return out.filter((x) => x[0]).map(trim);
}
/** a template as it stands: [its name, what it is given in order, then "name=…"]; what it works out from that is its own program's */
const stands = (x) => bare(String(x ?? "").replace(/<(?!\/?(?:br|sup|sub|small|big|nowiki|span|i|b)\b)([^<>]*)>/gi, "\u2039$1\u203a")).replace(/\u2039([^\u2039\u203a]*)\u203a/g, "<$1>"); // {{bg-conj|пле́сна<1.2.pf.tr>}}: the class of the word
const asItStands = ({ name, a, o }) => [name, ...trim(a.map(stands)), ...Object.entries(o).filter(([k, v]) => v && !/^(?:sort|nolinkhead|id|title)$/.test(k)).map(([k, v]) => `${k}=${stands(v)}`)];
/** what stands on those lines and says nothing of the word's form */
const BESIDE = /^(?:l|link|m|mention|ll|wikipedia|wp|swp|slim-wikipedia|pedia|c|c2|c3|topics?|top\d?|bottom|mid\d?|cln|catlangname|catlangcode|also|ja-kanjitab|zh-forms|ko-hanjatab|multiple images|number box|elements|anchor|senseid|sense|attention|rfi|rfinfl|was wotd|was fwotd|wikispecies|commonscat|gloss|q|qualifier|sup|sub|small|w|r:.*)$/;
const TOPIC = /^(?:c|topics?|top|catlangcode)$/, KINDS = /^(?:cln|catlangname)$/;

/** the translations that stand on a page of their own, given back to the word they are of: same language, same part of speech, the entry that sends there first */
export function giveBack(entries, subs) { let given = 0; for (const x of subs) { const of = entries.filter((e) => e.w === x.w && e.n === x.n && e.p === x.p), to = of.find((e) => !e.t) ?? of[0]; if (!to) continue; const T = { t: to.t ?? [], ts: to.ts ?? [] }, m = (x.ts ?? []).map((l) => { const i = T.ts.indexOf(l); return i < 0 ? T.ts.push(l) - 1 : i; }); for (const [c, w, k, ...g] of x.t) T.t.push(trim([c, w, typeof k === "number" ? m[k] : "", ...g])); to.t = T.t; to.ts = T.ts; given += x.t.length; } return given; }
const SUB = /\/translations$/, PART = /\/languages \p{Lu} to \p{Lu}$/u; // the longest pages stand in parts: "a", and "a/languages A to L" (regex-ok: how Wiktionary names a part of a page)
/** the word a page is a part of, or null */
export const partOf = (title) => (PART.test(title) ? title.replace(PART, "") : null);
/** a form whose page gives no meaning, only what it is a form of, at its head: {{pl-head|noun form|ala}} */
const headForm = (text) => [...templates(text)].filter((x) => /-head$/.test(x.name) && / form$/.test(x.a[0] ?? "") && bare(x.a[1] ?? "")).slice(0, 1).map((x) => ({ of: bare(x.a[1]) })); // regex-ok: the names of its templates

/** wikitext of one page → entries [{w, n, p, s:[{g|of, tags?, gaps?, q?, x?}], t?, ts?, e?, i?, a?, d?, o?, u?}]. A page "word/translations" gives { w: word, sub: true, t, ts } for giveBack */
export function readPage(title, wikitext, codes = {}) {
  wikitext = wikitext.replace(/<!--[\s\S]*?-->/g, "").replace(/<ref(?=[\s\/>])[^>]*\/>|<ref(?=[\s\/>])[^>]*>[\s\S]*?<\/ref>/gi, ""); // "<ref:" inside a template is no tag: taken for one, it swallowed the page as far as the next note ("la" lost 48 of its languages, Spanish and Italian with them; 2027-01-01). Footnotes and the editors' own remarks are not what the page says
  const entries = [], sub = SUB.test(title); if (sub) title = title.replace(SUB, ""); title = partOf(title) ?? title;
  const langs = wikitext.split(/^==(?!=)\s*([^=\n]+?)\s*==\s*$/m);
  for (let i = 1; i < langs.length; i += 2) {
    const name = langs[i], body = langs[i + 1] || "";
    const parts = body.split(/^(={3,6})\s*([^=\n]+?)\s*\1\s*$/m);
    const only = seen(parts[0] ?? ""); if (only.length) entries.push({ w: title, n: name, p: "character", ...(codes[name] ? { c: codes[name] } : {}), s: only }); // no heading at all, only where to look
    let cur = null, curDeep = 0, before = []; // what is said ahead of the parts of speech, and how deep: a new etymology ends the last one, and what stood under it
    const ahead = (deep, key, val) => { if (!val.length) return; if (cur && deep > curDeep) cur[key] = (cur[key] ?? []).concat(val); else before.push({ deep, key, val }); };
    for (let j = 1; j < parts.length; j += 3) {
      const head = parts[j + 1], text = oneLine(parts[j + 2] || ""), deep = parts[j].length;
      if (/^Etymology(?: \d+)?$/i.test(head)) { before = before.filter((x) => x.key !== "e" && x.deep <= deep); ahead(deep, "e", readCame(text)); cur = null; curDeep = 0; const s = seen(text); if (s.length) entries.push({ w: title, n: name, p: "character", ...(codes[name] ? { c: codes[name] } : {}), s }); }
      else if (/^Pronunciation(?: \d+)?$/i.test(head)) ahead(deep, "i", soundsOf(text, title));
      else if (/^Alternative (?:forms|spellings)$/i.test(head)) ahead(deep, "a", text.split("\n").flatMap((l) => [...templates(l)].flatMap(({ name, a }) => { if (["alt", "alter"].includes(name)) { const beside = [...templates(l)].filter((x) => /^(?:q|qual|qualifier|i|qf)$/.test(x.name)).flatMap((x) => x.a), one = [...templates(l)].filter((x) => ["alt", "alter"].includes(x.name)).length === 1, end = a.indexOf("", 1), q = (end < 0 ? [] : a.slice(end + 1)).concat(one ? beside : []).filter(Boolean).join(", "); return a.slice(1, end < 0 ? undefined : end).map((w) => trim([term(w), bare(q)])); } return ["l", "link"].includes(name) && a[1] ? [trim([term(a[1])])] : name === "vern" && a[0] ? [[term(a[0])]] : []; })).filter((x) => x[0]));
      else if (/^Descendants$/i.test(head) && cur) { const over = [], d = text.split("\n").flatMap((l) => { const raw = /^[*:]+/.exec(l)?.[0].length ?? 1; if (!l.trim()) return []; while (over.length && over.at(-1).raw >= raw) over.pop(); /* "Sorbian:" alone is a heading: what stands under it comes of what the heading stands under */ const own = [...templates(l)].some((x) => /^desc/.test(x.name)), deepAt = (over.at(-1)?.to ?? 0) + 1; const lent = [...templates(l)].some((x) => /^desc/.test(x.name) && (x.o.bor || x.o.lbor) && !x.a.slice(1).some((w) => w && w !== "-")), from = over.at(-1)?.lent; over.push({ raw, to: own ? deepAt : deepAt - 1, lent }); /* "Akkadian: (borrowed)" with the word under it */ const first = [...templates(l)].find((x) => /^desc/.test(x.name))?.a[0]; const cjkv = [...templates(l)].find((x) => x.name === "cjkv"); if (cjkv) return ["ja", "ko", "vi"].map((c, i) => [c, term(cjkv.a[i + 1]), 1, "bor"]); /* {{CJKV||さう|상|sương}} */ return [...templates(l)].filter((x) => ["desc", "descendant", "desctree", "descendants tree"].includes(x.name) || (first && ["l", "link"].includes(x.name) && x.a[0] === first)).flatMap(({ name: by, a, o }) => (by[0] === "l" ? [[a[0], term(a[1]), deepAt]] :  (a.slice(1).some(Boolean) ? a.slice(1).filter(Boolean) : [o.tr ?? ""]).map((w) => trim([a[0], term(w), deepAt, o.bor || o.lbor || from ? "bor" : "", bare(o.t || o.gloss)])))); }).filter((x) => x[0] && x[1]); if (d.length) cur.d = (cur.d ?? []).concat(d); }
      else if (/^Usage notes$/i.test(head) && cur) { const u = text.split("\n").map((l) => { const x = l.replace(/^[*:#]+\s*/, ""); return bare(x) || (/^\{\{[a-z]{2,3}-[^{}]+\}\}$/.test(x.trim()) ? x.trim() : ""); }).filter(Boolean); /* {{es-unadapted}}: its words are its own program's, so it is named */ if (u.length) cur.u = (cur.u ?? []).concat(u); }
      else if (/^(?:Declension|Conjugation|Inflection)(?: \d+)?$/i.test(head) && cur) { const T = [...templates(text)].filter((x) => !BESIDE.test(x.name)).map(asItStands); if (T.length) cur.f = (cur.f ?? []).concat(T); }
      if (POS.has(head)) {
        cur = { w: title, n: name, p: POS_NAME[head] ?? head.toLowerCase(), s: [] };
        if (codes[name]) cur.c = codes[name]; curDeep = deep; for (const { key, val } of before) cur[key] = (cur[key] ?? []).concat(val);
        const top = [...templates(text.split(/^#/m)[0])].filter((x) => !BESIDE.test(x.name)).map(asItStands).filter((x) => x[0] !== "head" || x.length > 3); /* {{en-noun}} with nothing in it says that the word goes the common way */ const table = [...templates(text.split(/^#/m).slice(1).join("\n#").replace(/^[#*:].*$/gm, ""))].filter((x) => /-(?:[a-z]?decl|conj|infl|declension|conjugation|inflection)(?:-|$)/.test(x.name)).map(asItStands); if (table.length) cur.f = table; if (top.length) cur.h = top; // {{de-noun|n|Häuser}}, {{head|la|noun form|g=m}}, {{tlb|en|archaic}}
        let parent = [];
        for (const line of text.split("\n")) {
          // `#: {{syn|en|…}}` under a sense: that sense's related words
          const rl = /^#+:\s*(.*)$/.exec(line);
          if (rl && cur.s.length) { const r = readRel(rl[1]), last = cur.s.at(-1); if (Object.keys(r).length) mergeRel(last, r); else { const x = readExample(rl[1]); if (x) (last.x ??= []).push(x); } continue; }
          // `#* {{quote-book|…}}`: somebody who used the word so, when, and in what words; `#*: …` goes on with the words of the one above
          const ql = /^#+\*(:?)\s*(.*)$/.exec(line);
          if (ql && cur.s.length) { const last = cur.s.at(-1); if (!ql[1]) { const q = readQuote(ql[2]) ?? (/\[https?:/.test(ql[2]) ? ["", "", bare(ql[2])] : null); /* by hand, with a link and no year */ if (q?.some(Boolean)) (last.q ??= []).push(q); } else if (last.q?.length && !last.q.at(-1)[3]) { const q = last.q.at(-1), x = readExample(ql[2]), w = x?.[0] ?? bare(ql[2]); if (w) { while (q.length < 3) q.push(""); q[3] = w; if (x?.[1]) q[4] = x[1]; } } continue; }
          const m = /^(#+)(?![#*:])\s*(.*)$/.exec(line); if (!m) continue;
          const depth = m[1].length, g = readGloss(m[2]), inlineRel = readRel(m[2]);
          parent = parent.slice(0, depth - 1); parent[depth - 1] = g.text;
          // a sense whose whole gloss is a template this reader cannot expand ({{place}}, {{surname}}, {{letter}} …) still EXISTS:
          // keep it as a typed gap that names the templates, never drop the sense (and with it the whole language entry)
          if (!g.text && !g.of && !g.unread.length) continue;
          const sense = g.of ? { of: g.of, ...(g.as ? { as: g.as } : {}) } : (g.text ? { g: [...new Set(parent.filter(Boolean))].slice(-3) } : { g: [], tpl: g.unread });
          if (g.tags.length) sense.tags = g.tags; if (g.gaps) sense.gaps = g.gaps;
          if (Object.keys(inlineRel).length) mergeRel(sense, inlineRel);
          cur.s.push(sense);
        }
        if (!cur.s.length) cur.s.push(...seen(text)); if (!cur.s.length) cur.s.push(...headForm(text)); entries.push(cur);
      } else if (/^(?:Synonyms|Antonyms|Hypernyms|Hyponyms|Holonyms|Meronyms|Derived terms|Compounds|Coordinate terms|Related terms|See also)$/i.test(head) && cur) {
        const kind = REL_KEY[head.toLowerCase()], rel = (cur.rel ??= {});
        for (const line of text.split("\n")) { if (!/^\s*[*:]/.test(line) && !/\{\{\s*(?:col|der|rel|cot|top)\d?/i.test(line)) continue; const { words, q } = bulletWords(line); for (const w of words) Array.isArray(w) ? addRel(rel, kind, w[0], w[1]) : addRel(rel, kind, w, q); }
        if (!Object.keys(cur.rel).length) delete cur.rel;
      } else if (/^Translations$/i.test(head) && cur) {
        const T = readTranslations(text, { t: cur.t ?? [], ts: cur.ts ?? [], see: cur.tv ?? [] }); if (T.t.length) cur.t = T.t; if (T.see.length) cur.tv = T.see; if (T.ts.length && (T.t.length || T.see.length)) cur.ts = T.ts;
      }
      if (cur) for (const { name: n, a } of templates(text)) if ((TOPIC.test(n) || KINDS.test(n)) && a.length > 1) cur.o = [...new Set([...(cur.o ?? []), ...a.slice(1).map((x) => (KINDS.test(n) ? "=" : "") + bare(x)).filter((x) => x.length > 1)])]; if (cur) { const C = [...text.matchAll(/\[\[Category:([^\]|]+)/g)].map(([, c]) => (/^[a-z-]+:/.test(c) ? c.replace(/^[a-z-]+:/, "") : `=${c}`).trim()); if (C.length) cur.o = [...new Set([...(cur.o ?? []), ...C])]; } // "=" marks a kind of word ("=transitive verbs"), the rest what it is about. They stand at the end of a language's part, so they fall to its last entry
    }
  }
  if (sub) return entries.filter((e) => e.t?.length).map(({ w, n, p, c, t, ts }) => ({ w, n, p, ...(c ? { c } : {}), t, ...(ts ? { ts } : {}), sub: true }));
  return entries.filter((e) => e.s.length);
}

/** Stream a MediaWiki export XML file → pages (ns 0 only). */
export function* pagesOf(xml) {
  const re = /<page>([\s\S]*?)<\/page>/g; let m;
  while ((m = re.exec(xml))) {
    const b = m[1]; if (!/<ns>0<\/ns>/.test(b) || /<redirect /.test(b)) continue;
    const title = /<title>([^<]*)<\/title>/.exec(b)?.[1], tx = /<text[^>]*>([\s\S]*?)<\/text>/.exec(b)?.[1];
    if (title && tx) yield { title: unxml(title), text: unxml(tx) };
  }
}

if (process.argv[1]?.endsWith("fast-read.mjs")) {
  const { readFileSync } = await import("node:fs");
  const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
  if (arg("wikitext")) { console.log(JSON.stringify(readPage(arg("title", "x"), readFileSync(arg("wikitext"), "utf8")), null, 1)); }
  else {
    const xml = readFileSync(arg("xml"), "utf8"); const t0 = Date.now(); let pages = 0, entries = 0, senses = 0, gaps = 0, gapSenses = 0;
    for (const p of pagesOf(xml)) { pages++; for (const e of readPage(p.title, p.text)) { entries++; for (const s of e.s) { senses++; if (s.gaps) { gaps += s.gaps; gapSenses++; } } } }
    const sec = (Date.now() - t0) / 1000;
    console.log(`${pages} pages, ${entries} entries, ${senses} senses in ${sec.toFixed(1)} s = ${(pages / sec).toFixed(0)} pages/s; ${gapSenses} senses (${(100 * gapSenses / senses).toFixed(1)}%) hit an unread template`);
  }
}
