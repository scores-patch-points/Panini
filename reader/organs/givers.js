// givers.js — WHO GIVES A CLAIM, AT THE LOWEST RUNG THAT IS KNOWN, with a ladder back up. (Owner, 2026-12-20: "we fall back to the lowest known level of giver; with a ladder
// we can climb back up.") A claim is never ownerless: the text itself is always there. Every higher rung is added to the ones under it, never in their place, so a later
// reading that names someone climbs, and one that is withdrawn comes back down to what is left.
//   0 the text        the writing itself
//   1 someone         something is reported or quoted here, and who is not said
//   2 pointed at      a pronoun (with its Person)
//   3 a kind          a common noun ("the manager")
//   4 a name          a proper noun
// From UD marks only, so it reads every language a parser exists for: no word lists. The nesting of who has the floor is Penelope's (organs/floors.mjs floorsOf); this
// hands her its input shape. TYPED GAPS: a giver named outside a clause frame ("according to X", a reporting particle) is not seen; saying, thinking and knowing are not
// told apart; a clause with no frame is the text's, so free indirect speech is the text's too.
import { readFileSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const base = (d) => String(d ?? "").split(":")[0];
const person = (r) => (String(r.feats ?? "").split("|").find((f) => f.startsWith("Person=")) ?? "").slice(7) || null;
export const rungOfRow = (r) => (!r ? 1 : r.upos === "PROPN" ? 4 : r.upos === "PRON" ? 2 : ["NOUN", "NUM"].includes(r.upos) ? 3 : 1);

/** one sentence's rows -> its frames: each verb (or predicate) that holds a clause as a complement or beside it, with who it gives the floor to and whom to */
export function framesOfRows(rows, { sentence = 0, offset = 0, saying = null } = {}) {
  const kids = (id) => rows.filter((r) => r.head === id), frames = [];
  for (const v of rows) {
    // a clause held by this verb: the two relations that say so, and also a second predication with its own subject that the parser hung some other way
    // (dep, obj, csubj, a clause hung on the object). adverbial, coordinated and relative clauses are not reports.
    const own_ = (r) => kids(r.id).some((k) => ["nsubj", "csubj", "cop"].includes(base(k.deprel)));
    const hung_ = kids(v.id).flatMap((r) => (["ccomp", "parataxis"].includes(base(r.deprel)) ? [r] : ["dep", "obj", "csubj", "xcomp", "nsubj"].includes(base(r.deprel)) && own_(r) ? [r] : base(r.deprel) === "obj" ? kids(r.id).filter((k) => base(k.deprel) === "acl" && !String(k.deprel).includes("relcl") && own_(k)) : []));
    // a bare number or symbol with no subject is not a clause: a footnote mark "[2]" is hung as a complement (FLOOROBJ-ERRATUM.md)
    const held = hung_.filter((r) => !(["NUM", "SYM", "PUNCT", "X"].includes(r.upos) && !own_(r)));
    const subj = kids(v.id).find((r) => ["nsubj", "csubj"].includes(base(r.deprel)));
    // "X, he said": the saying can hang under what was said, as parataxis, so the frame is then the lower verb and its content the head
    const hung = base(v.deprel) === "parataxis" && subj && ["VERB", "AUX"].includes(v.upos) ? rows.find((r) => r.id === v.head) : null;
    if (!held.length && !hung) continue;
    // a true complement (ccomp) is a clause the verb takes. anything hung more loosely gives the floor only when the verb is one the library shows people saying things with
    if (saying && !held.some((r) => base(r.deprel) === "ccomp") && !saying.has(String(v.lemma ?? v.form).toLowerCase())) continue;
    const to = kids(v.id).find((r) => base(r.deprel) === "iobj") ?? null, content = hung ? [hung.id] : held.map((r) => r.id);
    frames.push({ n: offset + frames.length, sentence, verb: String(v.lemma ?? v.form), row: v, subj: subj ?? null, to, content, unsaid: subj ? null : dropped(rows, v) });
  }
  return frames;
}

/** which frames a token sits inside, outermost first */
function inside(rows, frames, id) {
  const up = []; for (let x = rows.find((r) => r.id === id), i = 0; x && i < 40; x = rows.find((r) => r.id === x.head), i += 1) up.push(x.id);
  return frames.filter((f) => f.content.some((c) => up.includes(c) && !up.slice(0, up.indexOf(c)).includes(f.row.id))).sort((a, b) => up.indexOf(b.content.find((c) => up.includes(c))) - up.indexOf(a.content.find((c) => up.includes(c))));
}

/** a doer the language leaves out is still marked on the verb or its auxiliary: "noté que…" is the speaker's own */
const dropped = (rows, v) => [v, ...rows.filter((k) => k.head === v.id && ["aux", "cop"].includes(base(k.deprel)))].map(person).find(Boolean) ?? null;
// a listed form is not the speaker where the reader reads it as a verb there: the list holds "is" (a northern "us") and "will" (first-person future)
const isSelf = (r, mine) => !!r && (person(r) === "1" || (!!mine && !["VERB", "AUX", "PART"].includes(r.upos) && (mine.has(String(r.form).toLowerCase()) || mine.has(String(r.lemma ?? "").toLowerCase()))));
/** a verb marked as first person is the speaker's only if no one else is written as its doer: "Sally left" is not the teller's, whatever Person the parser guessed on "left".
 *  A plural is let through: "los españoles somos…" says a named many and the speaker among them. */
const speaks = (rows, r, mine) => {
  if (!isSelf(r, mine)) return false;
  if (!["VERB", "AUX"].includes(r.upos) || String(r.feats ?? "").split("|").includes("Number=Plur")) return true;
  const at = r.upos === "AUX" && ["aux", "cop"].includes(base(r.deprel)) ? r.head : r.id, doer = rows.find((k) => k.head === at && base(k.deprel) === "nsubj");
  return !doer || isSelf(doer, mine) || !(["NOUN", "PROPN"].includes(doer.upos) || ["2", "3"].includes(person(doer)));
};
const mention = (row, order) => (row ? { entry: `${order}.${row.id}`, order, row, person: person(row) ?? "3", form: row.form, rung: rungOfRow(row) } : null);

/** the ladder for the token `id` of one sentence (default: its root): [{ rung, who, basis }] from the text upward. A verb that reports with no subject still adds rung 1. */
export function ladderOf(rows, id = null, { text = "the text", attributors = null, mine = null, saying = null } = {}) {
  const frames = framesOfRows(rows, { saying }), at = id ?? rows.find((r) => r.head === 0)?.id, chain = [{ rung: 0, who: text, basis: "it is written here" }];
  // the root of a reporting sentence is the saying itself; what it gives is asked of what it holds
  const own = frames.find((f) => f.row.id === at), probe = own ? own.content[0] : at;
  for (const f of inside(rows, frames, probe)) {
    chain.push({ rung: 1, who: null, basis: `something is held under “${f.verb}”` });
    if (f.subj) chain.push({ rung: rungOfRow(f.subj), who: f.subj.form, basis: `the doer of “${f.verb}”`, person: isSelf(f.subj, mine) ? "1" : person(f.subj) });
    else if (f.unsaid) chain.push({ rung: 2, who: null, basis: `the doer of “${f.verb}” is left unsaid and marked on the verb`, person: f.unsaid });
    // no doer named, but the saying's own words are the speaker's (a listed form, or a first-person word hung on the verb: "мне кажется")
    else if (mine && [f.row, ...rows.filter((k) => k.head === f.row.id)].some((k) => isSelf(k, mine))) chain.push({ rung: 2, who: null, basis: `“${f.verb}” is said with the speaker's own word`, person: "1" });
  }
  // an attributing word (listed from the dictionary's own glosses, scripts/build-attributors.mjs): the being it marks, else someone
  if (attributors) for (const a of attributed(rows, attributors, mine)) chain.push(a);
  // a mark that the speaker did not see it for themself gives an unnamed someone, with or without a clause
  if (rows.some((r) => String(r.feats ?? "").split("|").some((x) => x === "Evident=Nfh" || x === "Mood=Qot")) && !chain.some((c) => c.rung > 0)) chain.push({ rung: 1, who: null, basis: "marked as not witnessed, or quoted" });
  // nothing else holds the floor and the sentence says I: the one telling is the holder ("an I that nothing re-defines stays the same"), not the bare text
  if (chain.length === 1 && rows.some((r) => speaks(rows, r, mine))) chain.push({ rung: 2, who: null, basis: "the speaker's own word stands here, and no one else holds the floor", person: "1" });
  return chain;
}

const low = (s) => String(s ?? "").toLowerCase();
/** where a listed word or phrase stands, and whom it marks: "según Ana" gives Ana; "по словам Ани" gives Аня; "kuulemma" gives someone */
export function attributed(rows, list, mine = null) {
  const out = [], by = (id) => rows.find((r) => r.id === id), kids = (id) => rows.filter((r) => r.head === id);
  for (const r of rows) {
    const fixed = [r, ...kids(r.id).filter((k) => base(k.deprel) === "fixed")].sort((a, b) => a.id - b.id), head = base(r.deprel) === "case" || base(r.deprel) === "mark" ? by(r.head) : null;
    const forms = [fixed.map((x) => low(x.form)).join(" "), low(r.form), low(r.lemma), ...(head ? [`${low(r.form)} ${low(head.form)}`] : [])];
    const hit = forms.find((f) => list.has(f)); if (!hit) continue;
    // whom: the nominal it sits on, or that nominal's own dependent when the listed phrase includes it
    let who = head ?? null; if (who && hit.includes(low(who.form))) who = kids(who.id).find((k) => ["nmod", "appos"].includes(base(k.deprel))) ?? null;
    // a listed word beside a first-person word is the speaker's own ("мне кажется", "according to me")
    const own = isSelf(who, mine) || (!!mine && [...kids(r.id), ...(r.head ? kids(r.head).filter((k) => k.upos === "PRON") : [])].some((k) => isSelf(k, mine)));
    out.push({ rung: who ? rungOfRow(who) : 1, who: who?.form ?? null, basis: `“${hit}” attributes`, person: own ? "1" : who ? person(who) : null });
  }
  return out.sort((a, b) => a.rung - b.rung);
}

/** the rows of a text's sentences, in reading order -> what Penelope organs/floors.mjs floorsOf takes: { mentions, frames } */
export function floorInput(sentences) {
  const mentions = [], frames = [];
  sentences.forEach((rows, s) => {
    for (const f of framesOfRows(rows, { sentence: s, offset: frames.length })) {
      const kartr = mention(f.subj, s), to = mention(f.to, s);
      frames.push({ n: f.n, order: s, row: f.row, verb: f.verb, kartr, to, parent: null });
      for (const m of [kartr, to]) if (m) mentions.push({ ...m, gov: null });
    }
  });
  return { mentions, frames };
}

// the dictionary's code for each parser stem (tables/ud-attributors.json.gz is keyed by the dictionary's)
const DICTIONARY = { eng: "en", spa: "es", rus: "ru", fin: "fi", tur: "tr", jpn: "ja", cmn: "zh", hin: "hi", heb: "he", arb: "ar" };
let listed = null;
/** the attributing words filed for a language (scripts/build-attributors.mjs), or null when none are: a typed gap, never another language's */
export function attributorsFor(stem) {
  listed ??= JSON.parse(gunzipSync(readFileSync(new URL("../../tables/ud-attributors.json.gz", import.meta.url))).toString("utf8")).words;
  const w = listed[DICTIONARY[stem] ?? stem]; return w ? new Set(w) : null;
}
let self = null;
/** the words that are the speaker (scripts/build-first-person.mjs), or null when none are filed for the language */
export function firstPersonFor(stem) {
  self ??= JSON.parse(gunzipSync(readFileSync(new URL("../../tables/ud-first-person.json.gz", import.meta.url))).toString("utf8")).words;
  const w = self[DICTIONARY[stem] ?? stem]; return w ? new Set(w) : null;
}
let said = null, saidWhy = null;
/** the verbs of saying learned from a library (tables/saying-verbs-eng.json, built by scripts/learn-saying.py): a loosely hung clause counts as someone's words only with one of them.
 *  THE LIST IS COUNTED OVER PERMITTED TEXTS ONLY (2026-12-25): library texts whose own front matter states public domain, CC0 or CC BY, less those whose label did not hold when checked (scripts/saying-sources.py, scripts/saying-licence-doubts.tsv; the texts and their licences are in
 *  tables/saying-verbs-eng.sources.tsv, the checksums in tables/saying-verbs-eng.sha256). The first list (20 Dec, tables/ud-saying-verbs.json) was counted over the whole library, of mixed licence; it is
 *  not in the repository, git ignores its path, and it is no longer read from there. Env PANINI_SAYING names another list; "off" is none. With no list this returns null and sayingVerbsLack() says
 *  which (a typed gap: every loose clause is then taken as held, and no row is marked reported). */
export function sayingVerbs() {
  const f = process.env.PANINI_SAYING; if (f === "off") { saidWhy = "off"; return null; }
  if (said) return said;
  const at = f || new URL("../../tables/saying-verbs-eng.json", import.meta.url);
  if (!f && !existsSync(at)) { saidWhy = "absent"; return null; }   // a list that is NAMED and cannot be read is a fault and throws; the default place being empty is a stated gap
  said = new Set(JSON.parse(readFileSync(at, "utf8")).verbs); saidWhy = null; return said;
}
/** why sayingVerbs() gave no list: { gap: "no_saying_verbs", why: "off" | "absent", detail }, or null when there is one */
export function sayingVerbsLack() {
  if (sayingVerbs()) return null;
  return { gap: "no_saying_verbs", why: saidWhy, detail: saidWhy === "off" ? "the learned verbs of saying are switched off (PANINI_SAYING=off)" : "the learned verbs of saying are not here: tables/saying-verbs-eng.json is missing; build one with scripts/learn-saying.py (see scripts/saying-sources.py), or name one in PANINI_SAYING" };
}
/** CoNLL-U lines -> the rows the ladder reads. Nothing is decided for a sentence with no rows. */
export const rowsOfLines = (lines) => (lines ?? []).map((l) => l.split("\t")).filter((c) => c.length >= 8 && !c[0].includes("-") && !c[0].includes(".")).map((c) => ({ id: Number(c[0]), form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: Number(c[6]), deprel: c[7] }));
/** the lists a language's ladder reads: its attributing words, its first-person words, and (English only: where the list was learned and tested) the verbs a loose clause needs. Another language keeps every loose clause: a typed gap. */
export function giverOptionsFor(stem) { return { attributors: attributorsFor(stem), mine: firstPersonFor(stem), saying: stem === "eng" ? sayingVerbs() : null }; }
/** ONE SENTENCE'S ROWS -> its giver at the lowest known rung, compact, for a caller that reads a line at a time (Bateson cuts a page into lines and has each line's rows). Same lists as a whole read; `lists` says which the language had, so a missing list is said, not hidden. */
export function giverOfRows(rows, stem) {
  const o = giverOptionsFor(stem), c = ladderOf(rows, null, o), t = c.at(-1);
  return { rung: t.rung, who: t.who ?? null, person: t.person ?? null, basis: t.basis, lists: { attributors: !!o.attributors, firstPerson: !!o.mine, saying: !!o.saying } };
}
/** every sentence of a read (its EOT records' CoNLL-U lines) -> its giver ladder, and the second reading's beside it when the record carries one (a guess, never in the first's place). */
export function givenBy(records, stem) {
  const opts = giverOptionsFor(stem);
  return (records ?? []).map((r) => {
    const rows = rowsOfLines(r.surface?.lines), second = rowsOfLines(r.second?.lines);
    return { sentence: r.sentId, ladder: rows.length ? ladderOf(rows, null, opts) : [{ rung: 0, who: "the text", basis: "it is written here" }],
      ...(second.length ? { second: { guess: true, forWhom: r.second.forWhom, ladder: ladderOf(second, null, opts) } } : {}) };
  });
}
