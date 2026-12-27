// void-hunt.js — DECLARE THE VOID, THEN HUNT FOR WHAT FILLS IT, IN WHOLE DOCUMENTS, FROM MORE THAN ONE SOURCE.
//
//   voidOfQuestion(rows)                       -> the void the question declares: what kind of thing is missing (admits), which roles are
//                                                 already taken (the anchors it names), and the relation that ties them
//   huntVoid(void, { sources, read, split })   -> { void, trail, candidates, answer, unique, gap }
//
// The owner, 2026-11-23: "get the define voids to be able to do the hunt and seek for the answers, and we don't need to limit ourselves to only
// the intro Wikipedia." So the hunt is driven by the void and is not tied to an intro, a page or a site. A SOURCE is anything with
// `find(void) -> [{ title, url, passages: [{ section, text }] }]`: it returns whole documents, section by section, not a lead. The organ reads
// every candidate sentence through the reader (injected `read`), keeps only sentences that carry every anchor the question names (the document's
// own title counts as carrying the anchor it is named for: the Cast section of "Lethal Weapon" never says "Lethal Weapon"), and takes as fillers
// the things of the kind the void admits. Nothing is picked silently: every candidate is listed with HOW it was found (its basis tier), where
// (document, section, the sentence verbatim) and how much supports it, and an answer is named only if the top candidate is alone in the best tier
// by the evidence behind it.
//
// BASIS TIERS, best first, each one a different thing the reading can attest:
//   role      the sentence has the question's relation as a verb and the filler sits in a role the question left open
//   lifespan  (a question of when X was born or died) the lead's own structure: “X (22 April 1724 – 12 February 1804) was …”: the date before the dash is the birth, the one after it the death
//   copular   "the capital of X is Y" / "Y is the capital of X": the relation noun, the anchor under it, the filler on the other side
//   linked    the sentence has the relation and every anchor, and a filler of the right kind, but the parse does not give it the open role
//   identity  (a question with no relation, “Who is X?”) the sentence says what the anchor IS: a predicate noun (“X was a solicitor”), an apposition (“my friend and master, Professor X, of Amsterdam”)
//             or a title before the name; the answer is that description, read off the parse; several descriptions are said together, up to three, each with its sentence and address
//   comention every anchor and a filler of the right kind within two steps of an anchor, with no relation in the sentence at all (a cast list:
//             "Mel Gibson as Martin Riggs")
//
// PURE. No fetch, no fs, no DOM. Sources and the reader are injected. Imports only the question grammar's closed class.
import { entryOf } from "../kernel/entry-of.js";
import { INTERROGATIVE_ADMITS, ADMITS_KARAKA } from "../adapters/text/wh-narrow.js";
import { foldToken, nameNesting, NAME_PARTICLES as PARTICLES } from "../adapters/text/name-spans.js";   // Panini's own: one spelling of a name, and whether two names nest

export const HUNT_SCHEMA = "VoidHunt@1";
const lem = (r) => String(r?.lemma ?? r?.form ?? "").toLowerCase();
const low = (s) => String(s ?? "").toLowerCase();
const TIERS = Object.freeze(["role", "byline", "lifespan", "copular", "linked", "identity", "comention"]);
/** An identity description (“a solicitor”, “Professor”) is an answer only when at least this many DIFFERENT sentences say it: one sentence of a novel, a play or a heading can be a misparse, a quotation or a label, and a description said once is a lead.
 *  A declared dial, the least that "corroborated" can mean (more than one); the hunt's other tiers are judged by documents, which one document of a book cannot supply for a character. */
export const IDENTITY_MIN_SUPPORT = 2;
// the English reader's own small table: verbs whose doer is credited with “a NOUN by PERSON”. A stand-in for the induced class of verbs of making (the owner's own-hypernym work); until that is wired, a verb outside it gets no by-line.
export const MAKING = Object.freeze(["write", "compose", "paint", "direct", "create", "found", "build", "design", "invent", "discover", "make", "produce", "author", "draw", "sculpt", "compose", "publish", "develop"]);
const KIND_OK = Object.freeze({ person: ["PROPN"], place: ["PROPN"], thing: ["PROPN", "NOUN"], time: ["NUM"], quantity: ["NUM"] });
// the roles a gap of each kind can sit in; the roles the question's own anchors already hold are taken out of this at hunt time
const OPEN_ROLES = Object.freeze({ person: ["kartṛ", "karman", "sampradāna", "apādāna"], place: ["adhikaraṇa", "apādāna"], time: ["kāla", "adhikaraṇa"], thing: ["karman", "karaṇa", "kartṛ"], quantity: ["karman", "kāla"] });

// grammatical function with the voice taken out: who does and who is done to, however the sentence is built (“A directed B” and “B was directed by A”)
const featOf = (r, k) => String(r?.feats ?? "").split("|").map((x) => x.split("=")).find((p) => p[0] === k)?.[1] ?? null;
const verbAbove = (rows, node) => { const byId = new Map(rows.map((r) => [r.id, r])); let c = byId.get(node.head), n = 0; while (c && n++ < 40) { if (c.upos === "VERB") return c; c = byId.get(c.head); } return null; };
const passiveVerb = (rows, vb) => rows.some((r) => r.deprel === "aux:pass" && r.head === vb.id) || ((featOf(vb, "VerbForm") === "Part" || featOf(vb, "Tense") === "Past") && rows.some((r) => ["cop", "aux", "aux:pass"].includes(r.deprel) && lem(r) === "be" && (r.head === vb.id || r.head === vb.head)));   // “Where was X born?” hangs its “was” on the adverb; and “was … killed” is passive whether the reader called “killed” a participle or a past tense: English has no “be” before a plain past
export const functionOf = (rows, r) => { const vb = verbAbove(rows, r); if (!vb) return null; if (r.deprel === "obl:agent") return "agent"; if (r.deprel === "obj") return "patient"; if (r.deprel === "iobj") return "recipient"; if (r.deprel === "nsubj" || r.deprel === "nsubj:pass") return r.deprel === "nsubj:pass" || passiveVerb(rows, vb) ? "patient" : "agent"; return null; };
/** lower-case particles inside a name (“Leonardo da Vinci”), from name-spans.js */
export const NAME_PARTICLES = Object.freeze([...PARTICLES]);
const bridge = (rows, r) => NAME_PARTICLES.includes(low(r.form)) && r.upos !== "PROPN" && rows.find((x) => x.id === r.id - 1)?.upos === "PROPN" && rows.find((x) => x.id === r.id + 1)?.upos === "PROPN";
/** nouns that say what kind of place a name is (“the city of Stagira”, “the village of Röcken”): a closed class of the English grammar of places */
export const SETTLEMENT_NOUNS = Object.freeze(["city", "town", "village", "hamlet", "port", "island", "region", "province", "county", "district", "borough", "capital", "state", "kingdom"]);
export const PLACE_CASE = Object.freeze(["in", "at", "near", "on", "from", "outside", "inside", "into", "around", "within", "off"]);
/** of those, the ones that say a thing is NOT in the place but by it: “born near Vinh” is not born in Vinh */
export const BESIDE_CASE = Object.freeze(["near", "outside", "around", "off"]);
/** “the Valley of the Kings”, “the Palace of Westminster”: a capitalised noun inside a sentence, “of” (and “the”), and a capitalised word are one name -> the ids of its words. Not “the Kingdom of Prussia” or “the city of Delft”: there the noun says what kind of place the name is (SETTLEMENT_NOUNS); nor “the Dakahlia Governorate of Egypt”, a name already, and in Egypt; nor “the Ides of March” */
const ofNames = (rows, isTime = null) => { const ids = new Set(), cap = (r) => !!r && ["PROPN", "NOUN"].includes(r.upos) && isUpper([...String(r.form)][0]); rows.forEach((h, i) => { if (i === 0 || !cap(h) || SETTLEMENT_NOUNS.includes(lem(h)) || low(rows[i + 1]?.form) !== "of" || cap(rows[i - 1])) return; let k = i + 2; if (rows[k]?.form === "the") k++; if (!cap(rows[k]) || isTime?.(rows[k])) return; for (let j = i; j <= k; j++) ids.add(rows[j].id); }); return ids; };
const runsOf = (rows, ok, { of = true } = {}) => { const out = []; let cur = []; for (const r of rows) { if ((ok(r) || (cur.length && ok(cur.at(-1)) && bridge(rows, r) && (of || low(r.form) !== "of"))) && (!cur.length || r.id === cur.at(-1).id + 1)) cur.push(r); else { if (cur.length) out.push(cur); cur = ok(r) ? [r] : []; } } if (cur.length) out.push(cur); return out; };
// the extraction runs a link's display text into its target (“Dante AlighieriDante”): a word whose tail, from a capital after a lower-case letter, repeats an earlier word of the same name is that repeat and nothing else (“DiCaprio” has no such earlier word)
const defused = (w, before) => { const c = [...w]; for (let i = 1; i < c.length; i++) if (c[i - 1] !== c[i - 1].toUpperCase() && c[i] !== c[i].toLowerCase() && before.includes(c.slice(i).join(""))) return c.slice(0, i).join(""); return w; };
const defusedName = (t) => String(t).split(" ").map((w, i, all) => defused(w, all.slice(0, i))).join(" ");
const textOf = (run) => run.map((r) => r.form).join(" ").split(" 's ").join("'s ").split(" ’s ").join("’s ");

/** readNamed(text, name, read) -> rows. A name of several words can break the reading of what stands round it (“Where did Sitting Bull die?”, “Peter the Great”): the same reader reads the line with one plain surname in its place, and the name's own words are put back as one name. Nothing is read twice in two ways: this IS the reading */
const STAND_IN = "Smith";
export function readNamed(text, name, read) {
  const t = String(text), letter = (c) => !!c && c.toLowerCase() !== c.toUpperCase(); if (!name.includes(" ") || t.includes(STAND_IN)) return read(t);
  let at = 0, out = "", hit = false; for (;;) { const i = t.indexOf(name, at); if (i < 0) break; const whole = !letter(t[i - 1]) && !letter(t[i + name.length]); out += t.slice(at, i) + (whole ? STAND_IN : name); hit ||= whole; at = i + name.length; } if (!hit) return read(t);
  const rows = read(out + t.slice(at)), words = name.split(" "); if (!rows?.length) return rows; const idOf = new Map(); let n = 0; for (const r of rows) { idOf.set(r.id, n + 1); n += r.form === STAND_IN ? words.length : 1; }
  return rows.flatMap((r) => { const id = idOf.get(r.id), head = r.head ? idOf.get(r.head) ?? r.head : r.head; return r.form !== STAND_IN ? [{ ...r, id, head }] : words.map((w, k) => ({ ...r, id: id + k, form: w, lemma: w, upos: "PROPN", ...(k ? { head: id, deprel: "flat" } : { head }) })); });
}
/** questionRows(text, read) -> the rows of a “where” question, its one name read as one name, and its last word as the verb it is in “Smith was …” (“shot” is a noun to the reader in “Where was Smith shot?”). Any other question as the reader reads it */
export function questionRows(text, read) {
  const words = String(text).trim().split("?").join("").split(" ").filter(Boolean), up = (w) => !!w && isUpper([...w][0]); if (low(words[0]) !== "where" || words.length < 4) return read(text);
  const i = words.findIndex((w, k) => k > 1 && up(w)); if (i < 0) return read(text); let j = i; for (let k = i + 1; k < words.length - 1; k++) { if (up(words[k])) j = k; else if (!(words[k] === "the" || NAME_PARTICLES.includes(words[k]))) break; }
  const own = words.slice(i, j + 1), name = own.join(" "); if (own.some((w) => w.endsWith("'s") || w.endsWith("’s")) || low(words[i - 1]) === "the") return read(text);
  const rows = readNamed(text, name, read), last = words.at(-1), row = rows.findLast((r) => r.form === last), did = low(words[1]) === "did"; if (!row || row.upos === "VERB" || up(last)) return rows;
  const said = (read(did ? `${STAND_IN} did not ${last}.` : `${STAND_IN} was ${last}.`) ?? []).find((r) => r.form === last); if (said?.upos !== "VERB") return rows;
  const first = rows.find((r) => r.form === own[0]); return rows.map((r) => (r === row ? { ...r, upos: "VERB", lemma: said.lemma, feats: said.feats, head: 0, deprel: "root" } : r === first ? { ...r, head: row.id, deprel: did ? "nsubj" : "nsubj:pass" } : r.head === 0 || (r.head && rows.find((x) => x.id === r.head)?.head === 0 && r.upos === "AUX") ? { ...r, head: row.id, ...(r.head === 0 && r !== first ? { deprel: "advmod" } : {}) } : r));
}

/** voidOfQuestion(rows) -> { admits, relation: { lemma, kind }, anchors: [{ text, tokens }], taken: [roles], ok, gap? } */
export function voidOfQuestion(asked) {
  // “Where did Vincent van Gogh die?” comes back with “van” as the verb: a name particle in lower case with a name on each side of it is part of the name
  const rows = asked.map((r, i) => (r.upos !== "PROPN" && r.form === low(r.form) && NAME_PARTICLES.includes(r.form) && asked[i - 1]?.upos === "PROPN" && asked[i + 1]?.upos === "PROPN" ? { ...r, upos: "PROPN", deprel: "flat" } : r));
  // “Alexander the Great”, “Martin Luther King”: the reader takes “Alexander” for a preposition and “Luther” for a conjunction. In a question typed with small letters, a capital after the first word is a name's, and NAME + “the” + a capital is one name
  if (rows.some((r, i) => i > 0 && r.upos !== "PUNCT" && r.form === low(r.form))) { const capital = (r) => !!r && r.id > 1 && isUpper([...String(r.form)][0]); rows.forEach((r, i) => { if (capital(r) && ["ADP", "SCONJ", "CCONJ", "ADV", "PART", "INTJ", "X"].includes(r.upos)) rows[i] = { ...r, upos: "PROPN", lemma: r.form, deprel: "nsubj" }; });
    rows.forEach((r, i) => { if (r.form === "the" && rows[i - 1]?.upos === "PROPN" && capital(rows[i + 1]) && ["ADJ", "NOUN", "PROPN"].includes(rows[i + 1].upos)) { rows[i] = { ...r, upos: "PROPN", deprel: "flat" }; rows[i + 1] = { ...rows[i + 1], upos: "PROPN" }; } }); }
  const wh = rows.find((r) => entryOf(INTERROGATIVE_ADMITS, lem(r)));
  if (!wh) return { ok: false, gap: { kind: "no_wh_word", detail: "the question does not declare what is missing" } };
  const admits = INTERROGATIVE_ADMITS[lem(wh)], root = rows.find((r) => r.head === 0 && r.upos !== "PUNCT");
  // “Where was X born?” has an adverb for a root: the relation is the verb under it. And English asks with “do” in front of the verb it asks about (“Who did X play?”): a reader that takes “did” for the root verb does not make it the relation, if there is another verb in the question (“What did Plato do?” has none, and keeps “do”)
  // (“Alan Turing” comes back with “Turing” as a verb: a capital in the middle of a question is a name)
  const verbRows = rows.filter((r) => r.upos === "VERB" && !(r.id > 1 && isUpper([...String(r.form)][0]))), lexical = verbRows.filter((r) => lem(r) !== "do"), mainVerb = verbRows.includes(root) && !(lem(root) === "do" && lexical.length) ? root : (lexical[0] ?? verbRows[0]);
  // a title is more than the words the tagger took for names. It tags the tail of “The Starry Night” as a common noun, the head of “the Divine Comedy” as the only name and “Divine” as an adjective, and the numeral of “World War I” as a pronoun. The English reader's cues, here and nowhere else:
  // a capitalised word in the middle of a question that sits right after a name (or right before one) is part of it, and a Roman numeral (capitals from the closed set I V X L C D M, at most four) right after a name is its number.
  const byId = new Map(rows.map((r) => [r.id, r])), capMid = (r) => !!r && r.id > 1 && ["NOUN", "ADJ", "VERB"].includes(r.upos) && /^\p{Lu}/u.test(String(r.form));   // regex-ok: a capital letter on a token, not language
  const romanOf = (r) => !!r && r.id > 1 && String(r.form).length <= 4 && [...String(r.form)].every((ch) => "IVXLCDM".includes(ch)), headsName = (r) => { const n = byId.get(r.id + 1); return !!n && (n.upos === "PROPN" || (capMid(n) && headsName(n))); };
  // “the Declaration of Independence”: a capitalised noun in the middle of a question, “of”, and a name are one name
  const ofTitle = (r) => { const of = lem(r) === "of" ? r : byId.get(r.id + 1), noun = of && byId.get(of.id - 1), name = of && byId.get(of.id + 1); return !!of && lem(of) === "of" && capMid(noun) && noun.upos === "NOUN" && name?.upos === "PROPN" && (r === of || r === noun); };
  const joined = runsOf(rows, (r) => r.upos === "PROPN" || (capMid(r) && (byId.get(r.id - 1)?.upos === "PROPN" || headsName(r))) || (romanOf(r) && byId.get(r.id - 1)?.upos === "PROPN") || ofTitle(r));
  const anchors = joined.map((run) => ({ text: textOf(run), tokens: run.map((r) => low(r.form)), forms: run.map((r) => r.form), roles: run.map((r) => r.karaka).filter(Boolean), fn: run.map((r) => functionOf(rows, r) ?? (r.deprel === "nsubj" && mainVerb ? (passiveVerb(rows, mainVerb) ? "patient" : "agent") : null)).find(Boolean) ?? null }));
  if (!anchors.length) {
    const things = rows.filter((r) => r.upos === "NOUN" && ["obj", "nsubj", "nsubj:pass", "obl"].includes(r.deprel) && !(root?.upos === "NOUN" && r === root));
    for (const r of things.slice(0, 2)) anchors.push({ text: r.form, tokens: [low(r.form)], roles: r.karaka ? [r.karaka] : [], fn: functionOf(rows, r) ?? null, common: true });
  }
  if (!anchors.length) return { ok: false, admits, gap: { kind: "no_anchor", detail: "the question names nothing the reader takes for a name, so there is nothing to look for the answer beside" } };
  const copular = root?.upos === "NOUN" && rows.some((r) => r.deprel === "cop" && r.head === root.id);
  const relation = !root ? null : copular && !mainVerb ? { lemma: lem(root), kind: "noun" } : mainVerb ? { lemma: lem(mainVerb), kind: "verb" } : null;
  // “War and Peace”: two names with only “and” between them may be one title. Which it is, the source says (a page named so), not the question.
  const joinable = []; for (let i = 0; i + 1 < joined.length; i++) { const a = joined[i], b = joined[i + 1], mid = rows.filter((r) => r.id > a.at(-1).id && r.id < b[0].id); if (mid.length === 1 && mid[0].upos === "CCONJ") joinable.push({ i, text: `${textOf(a)} ${mid[0].form} ${textOf(b)}`, tokens: [...a.map((r) => low(r.form)), low(mid[0].form), ...b.map((r) => low(r.form))], forms: [...a.map((r) => r.form), mid[0].form, ...b.map((r) => r.form)] }); }
  const taken = [...new Set(anchors.flatMap((a) => a.roles))], takenFns = [...new Set(anchors.map((a) => a.fn).filter(Boolean))];
  if (!OPEN_ROLES[admits]) return { ok: false, admits, anchors, relation, gap: { kind: "kind_not_huntable", detail: `a gap of kind “${admits}” is not one the hunt can recognise in a sentence yet` } };
  return { ok: true, admits, origin: rows.some((r) => lem(r) === "from"), relation, anchors, joinable, taken, takenFns, openRoles: OPEN_ROLES[admits].filter((x) => !taken.includes(x)), wh: lem(wh), karaka: ADMITS_KARAKA[admits] };
}

// ---------------------------------------------------------------------------------------------------------------- reading one sentence against the void

const isUpper = (c) => !!c && c !== c.toLowerCase() && c === c.toUpperCase();
const spanOf = (rows, tokens, { surnameOk = false, fn = null, forms = null, title = "", longer = [] } = {}) => {   // where an anchor's tokens stand in these rows: whole, or (only on a page named for it) as a bare surname
  const f = rows.map((r) => foldToken(r.form)); tokens = tokens.map(foldToken);   // “Garcia” asked, “García” written
  // what stands before the anchor must not make it part of ANOTHER person's name: a run of proper nouns and name particles before it (“Hans Albert Einstein”, “Christiane von Goethe”) is that person's name,
  // unless the whole run is the name this page is titled with (“Johann Wolfgang von Goethe”); a title the parser marks nmod:desc (“Professor Van Helsing”) is not a name part
  // (punctuation, such as a nickname in quotes in “Edward Baker “Eddie” Lincoln”, is looked through)
  const beforeOk = (i, n) => { let k = i - 1; const run = []; while (k >= 0 && (rows[k].upos === "PUNCT" || NAME_PARTICLES.includes(low(rows[k].form)) || (rows[k].upos === "PROPN" && rows[k].deprel !== "nmod:desc"))) { if (rows[k].upos !== "PUNCT") run.unshift(rows[k].form); k--; } if (!run.length) return true; return !!surnameOk && !!title && low(title).includes(low([...run, ...rows.slice(i, i + n).map((r) => r.form)].join(" "))); };
  for (let i = 0; i + tokens.length <= f.length; i++) if (tokens.every((t, k) => f[i + k] === t && (!isUpper(forms?.[k]?.[0]) || isUpper(String(rows[i + k].form)[0]))) && beforeOk(i, tokens.length) && (rows[i + tokens.length]?.upos !== "PROPN" || (tokens.length > 1 && ["jr", "jr."].includes(low(rows[i + tokens.length].form))))) return rows.slice(i, i + tokens.length + (tokens.length > 1 && ["jr", "jr."].includes(low(rows[i + tokens.length]?.form)) ? 1 : 0));   // “Martin Luther King Jr.” is who is meant by the name without it: “Sr.” is what is added to tell the elder apart, and is someone else
  for (const long of surnameOk ? longer : []) for (let i = 0; i + long.length <= f.length; i++) if (long.every((t, k) => f[i + k] === t) && beforeOk(i, 0) && rows[i + long.length]?.upos !== "PROPN") return rows.slice(i, i + long.length);   // “Wangari Muta Maathai”, as this page names its subject
  if (surnameOk && tokens.length > 1) {   // on a page named for the person, the person is also “Lincoln” or “Leonardo”: of the bare first or last name in the sentence, the one that stands as the anchor does in the question (“Leonardo was born in Vinci”)
    const bare = rows.filter((r, i) => (f[i] === tokens[0] || f[i] === tokens.at(-1)) && beforeOk(i, 1) && rows[i + 1]?.upos !== "PROPN");   // “John Quincy Adams” is not John Adams; “Edward Baker “Eddie” Lincoln” is not Lincoln
    const pick = (fn && bare.find((r) => functionOf(rows, r) === fn)) || (!fn ? bare[0] : null);
    if (pick) return [pick];
  }
  return null;
};
const hops = (rows, a, b) => { const byId = new Map(rows.map((r) => [r.id, r])), up = (r) => { const o = [r.id]; let c = r, n = 0; while (c && c.head && n++ < 40) { c = byId.get(c.head); if (c) o.push(c.id); } return o; }, A = up(a), B = up(b); const i = A.findIndex((x) => B.includes(x)); return i < 0 ? 99 : i + B.indexOf(A[i]); };
const under = (rows, node, root) => { const byId = new Map(rows.map((r) => [r.id, r])); let c = node, n = 0; while (c && n++ < 40) { if (c.id === root.id) return true; c = byId.get(c.head); } return false; };

/** the words of a phrase: the node and everything under it (case markers and punctuation left off), as the block of rows it covers */
const DASHES = new Set(["–", "—", "-", "‒", "−"]);   // typographic dash characters (the date phrases and the lifespan parenthetical)
const phraseOf = (rows, node) => {   // a date or a name phrase: the node and what is under it, cut at a verb, at a dash, and where the words stop touching (a “in Ajaccio” after “1769” is another phrase)
  const cut = rows.find((r) => DASHES.has(r.form) && r.id > node.id)?.id ?? Infinity;
  const sealed = (r) => { let c = r, n = 0; while (c && c.id !== node.id && n++ < 40) { if (c.upos === "VERB" || ["acl", "acl:relcl", "advcl", "parataxis"].includes(c.deprel)) return true; c = rows.find((x) => x.id === c.head); } return false; };
  const inside = rows.filter((r) => under(rows, r, node) && r.id < cut && !sealed(r) && r.deprel !== "case" && ["NUM", "PROPN", "NOUN", "PUNCT"].includes(r.upos) && !(r.upos === "PUNCT" && r.form !== ","));
  const keep = new Set([node.id]); let grew = true;
  while (grew) { grew = false; for (const r of inside) if (!keep.has(r.id) && (keep.has(r.id - 1) || keep.has(r.id + 1)) && (r.upos !== "PUNCT" || keep.has(r.id - 1))) { keep.add(r.id); grew = true; } }
  return rows.filter((r) => keep.has(r.id) && r.upos !== "PUNCT");
};

/** matchSentence(void, rows, title) -> [{ answer, tier, why }] : what in this sentence could fill the void, and by which tier */
/** is a document, by its title, NAMED FOR this anchor? the whole name, “The …”, or a one-word anchor that is the last word of a page named with more of the name (a page “Johann Wolfgang von Goethe” is named for “Goethe”) */
export const namedFor = (title, anchor) => { const bare = foldToken(title).split(" (")[0], t = foldToken((anchor.tokens ?? []).join(" ")); return !!bare && !!t && (bare === t || (bare.startsWith("the ") && bare.slice(4) === t) || (!t.includes(" ") && bare.endsWith(` ${t}`))); };   // a bare surname only: “Starry Starry Night” is not named for “Starry Night”
// ---------------------------------------------------------------------------------------------------------------- what the anchor IS
const IDENT_OK = new Set(["det", "det:poss", "amod", "compound", "nmod", "nmod:poss", "nmod:desc", "case", "nummod", "appos", "conj", "cc", "flat", "fixed"]);   // what a noun phrase is made of; a relative clause, an adverbial or a verb under it is not a description
// (the copula and the subject belong to the sentence, not to the description, so they are skipped; anything else outside the noun-phrase deprels makes the description unclean)
const subtreeOf = (rows, root, skip = new Set()) => { const kids = new Map(); for (const r of rows) { if (!kids.has(r.head)) kids.set(r.head, []); kids.get(r.head).push(r); } const out = [], q = [root]; let clean = true; while (q.length) { const n = q.shift(); out.push(n); for (const c of kids.get(n.id) ?? []) { if (skip.has(c.id) || c.deprel === "punct" || c.deprel === "cop") continue; if (!IDENT_OK.has(c.deprel)) { clean = false; continue; } q.push(c); } } out.clean = clean; return out.sort((a, b) => a.id - b.id); };
const headingLike = (rows) => { const w = rows.filter((r) => /\p{L}/u.test(r.form)); return w.length > 2 && w.filter((r) => r.form === r.form.toUpperCase()).length / w.length > 0.5; };   // regex-ok: a letter-class test on a token's characters (is it a word, is it in capitals), not language
/** identityOf(rows, anchorFound) -> [{ text, why }]: what the sentence says the anchor IS, from the parse alone: a predicate noun said OF the anchor (the anchor is the subject itself, not something inside it), an apposition (either way round), a title that stands before the name.
 *  Only noun phrases made of determiners, modifiers, compounds and nmods count; a sentence in capitals (a heading, a speaker's label) says nothing. */
export function identityOf(rows, f) {
  const span = f.span ?? []; if (!span.length || headingLike(rows)) return [];
  const ids = new Set(span.map((r) => r.id)), aroot = span.find((r) => !ids.has(r.head)) ?? span.at(-1), out = [], text = (rs) => rs.map((r) => r.form).join(" "), anchorLow = low(text(span));
  const own = (n) => { const o = new Set([n.id]); let grew = true; while (grew) { grew = false; for (const r of rows) if (!o.has(r.id) && o.has(r.head)) { o.add(r.id); grew = true; } } return o; };
  const add = (rs, why, { upos = ["NOUN"] } = {}) => { const top = rs.find((r) => !rs.some((x) => x.id === r.head)), t = text(rs).trim(); if (rs.length && rs.length <= 14 && rs.clean !== false && upos.includes(top?.upos) && low(t) !== anchorLow && !rs.some((r) => ids.has(r.id))) out.push({ text: t, why }); };
  // “X was a solicitor”, “X is the father of Y”: the predicate noun of a clause whose SUBJECT is the anchor
  for (const n of rows) if (n.upos === "NOUN" && rows.some((c) => c.deprel === "cop" && c.head === n.id)) { const subj = rows.find((c) => c.head === n.id && c.deprel === "nsubj" && (ids.has(c.id) || c.id === aroot.id)); if (subj) add(subtreeOf(rows, n, own(subj)), "the sentence says what the anchor is: a predicate noun after “is”"); }
  // “X, the Lord Chamberlain”: an apposition on the anchor
  for (const n of rows) if (n.deprel === "appos" && n.upos === "NOUN" && (ids.has(n.head) || n.head === aroot.id)) add(subtreeOf(rows, n), "an apposition on the anchor");
  // “my old friend and master, Professor Van Helsing”: the anchor is the apposition, the noun it stands beside is what it is
  if (aroot.deprel === "appos") { const H = rows.find((r) => r.id === aroot.head); if (H && H.upos === "NOUN") add(subtreeOf(rows, H, own(aroot)), "the anchor stands in apposition to this noun"); }
  // “Professor Van Helsing”: a title noun right before the name
  const first = Math.min(...span.map((r) => r.id)), title = rows.find((r) => r.id === first - 1 && ids.has(r.head) && ((r.upos === "NOUN" && ["compound", "flat"].includes(r.deprel)) || r.deprel === "nmod:desc"));
  if (title) add([title], "a title before the name", { upos: ["NOUN", "PROPN"] });
  return out;
}

/** the two doings that bound a life: what they are said of is a being. TYPED GAP: English lemmas */
export const LIFE = Object.freeze(["bear", "die"]);
/** lifespanOf(rows, span) -> { born, died } | null: right after the anchor, “( DATE – DATE )”, read from the rows' own punctuation: the segment before the dash is the birth and the one after it the death (an en dash may sit inside one number token: “384–322”, with a unit after it: “BC”) */
export function lifespanOf(rows, span) {
  const last = span?.at(-1); if (!last) return null; const open = rows.find((r) => r.id === last.id + 1); if (!open || open.form !== "(") return null;
  const inside = []; for (const r of rows) { if (r.id <= open.id) continue; if (r.form === ")") break; inside.push(r); } if (!inside.length) return null;
  const at = inside.findIndex((r) => DASHES.has(r.form)), text = (rs) => rs.map((r) => r.form).join(" ").trim();
  if (at >= 0) { const a = inside.slice(0, at), b = inside.slice(at + 1); return a.length && b.length ? { born: text(a), died: text(b) } : null; }
  const j = inside.findIndex((r) => r.upos === "NUM" && [...String(r.form)].some((c) => DASHES.has(c)));   // “384–322 BC”
  if (j < 0) return null; const ch = [...String(inside[j].form)], k = ch.findIndex((c) => DASHES.has(c)), unit = text(inside.slice(j + 1));
  return { born: `${ch.slice(0, k).join("")}${unit ? ` ${unit}` : ""}`, died: `${ch.slice(k + 1).join("")}${unit ? ` ${unit}` : ""}` };
}

export function matchSentence(v, rows, title = "", { aliases = new Set(), collect = null, subjectGender = null, recentOther = null, longer = [], isTime = null } = {}) {
  const titleLow = low(title), out = [];
  // a full stop or a comma is never what a word hangs from; the real parser sometimes hangs a sentence-final phrase from the full stop (“… died at noon on 25 August.”: 25 under “.”). It hangs from the verb before it.
  { const byId = new Map(rows.map((r) => [r.id, r])); if (rows.some((r) => r.upos !== "PUNCT" && byId.get(r.head)?.upos === "PUNCT")) rows = rows.map((r) => { if (r.upos === "PUNCT" || byId.get(r.head)?.upos !== "PUNCT") return r; const vb = [...rows].reverse().find((x) => x.upos === "VERB" && x.id < r.id); return vb ? { ...r, head: vb.id, deprel: String(r.deprel).startsWith("acl") ? "obl" : r.deprel } : r; }); }
  // every anchor must be carried by the sentence or be the document's own subject
  const found = v.anchors.map((a) => { const bare = titleLow.split(" (")[0], isTitle = !!titleLow && namedFor(titleLow, a); return { a, span: spanOf(rows, a.tokens, { surnameOk: isTitle, fn: a.fn, forms: a.forms, title, longer }), isTitle }; });
  if (found.some((f) => !f.span && !f.isTitle)) return out;
  // “Alexander the Great died in Babylon”: the reader hangs each word of the name from the verb as something else and finds no subject. The question says these words are one name; right before a verb that has no subject, that name is its subject
  for (const f of found) if (f.span?.length > 1) { const ids = new Set(f.span.map((r) => r.id)), out_ = new Set(f.span.filter((r) => !ids.has(r.head)).map((r) => r.head)), vb = out_.size === 1 ? rows.find((r) => out_.has(r.id) && r.upos === "VERB" && r.id > f.span.at(-1).id) : null;
    if (!vb || rows.some((r) => r.id > f.span.at(-1).id && r.id < vb.id && !["AUX", "ADV", "PART"].includes(r.upos)) || rows.some((r) => r.head === vb.id && ["nsubj", "nsubj:pass"].includes(r.deprel) && !ids.has(r.id)) || f.span.some((r) => ["nsubj", "nsubj:pass"].includes(r.deprel) && r.upos === "PROPN")) continue;
    const first = f.span[0].id; rows = rows.map((r) => (!ids.has(r.id) ? r : r.id === first ? { ...r, upos: "PROPN", deprel: passiveVerb(rows, vb) ? "nsubj:pass" : "nsubj", head: vb.id } : { ...r, upos: "PROPN", deprel: "flat", head: first })); f.span = rows.filter((r) => ids.has(r.id)); }
  collect?.(rows);   // the sentence carries every anchor: what verbs it has is what the relation may be said as (the relation stand-in in huntVoid)
  const inAnchor = new Set(found.flatMap((f) => (f.span ?? []).map((r) => r.id)));
  // “Kant's Critique of Pure Reason”, “Shakespeare's Hamlet”: for a verb of making, the name that possesses the work is the one who made it (the possessor hangs from the work as nmod:poss on the reader's rows)
  if (v.relation?.kind === "verb" && MAKING.includes(v.relation.lemma) && v.admits === "person" && found.length && found.every((f) => f.span)) {
    for (const pr of rows.filter((r) => r.deprel === "nmod:poss" && r.upos === "PROPN" && inAnchor.has(r.head) && !inAnchor.has(r.id))) { const name = defusedName( rows.filter((x) => x.id === pr.id || (x.head === pr.id && ["flat", "compound"].includes(x.deprel))).sort((a, b) => a.id - b.id).map((x) => x.form).join(" ")); out.push({ answer: name, peers: [], tier: "byline", why: `“${name}’s ${found.map((f) => textOf(f.span)).join(" ")}”: the possessor of a work is its maker, and the question's “${v.relation.lemma}” is a verb of making` }); }
  }
  if (v.admits === "time" && LIFE.includes(v.relation?.lemma) && v.anchors.length === 1 && found[0].span) { const ls = lifespanOf(rows, found[0].span); if (ls) { const d = v.relation.lemma === "bear" ? ls.born : ls.died; out.push({ answer: d, peers: [], tier: "lifespan", why: `the lead gives the lifespan “( ${ls.born} – ${ls.died} )” after the name: the date before the dash is the birth, after it the death` }); return out; } }
  if (!v.relation && v.admits === "person" && v.anchors.length === 1 && found[0].span) { for (const d of identityOf(rows, found[0])) out.push({ answer: d.text, peers: [], tier: "identity", why: d.why }); return out; }   // “Who is X?”: names beside X are not what is asked; what X is, is
  // “signed in August”, “on the 14th of March, in London”: a time word is not a place, nor a place that holds one (the class is injected: karaka-total.mjs isTimeNoun)
  // “New Orleans”, “Upper Silesia”: an adjective written with a capital right before the name it hangs from is part of that name (“Orleans” is another town)
  const partOfPlaceName = (r) => { const i = rows.indexOf(r), n = rows[i + 1]; return i > 0 && r.upos === "ADJ" && isUpper([...String(r.form)][0]) && n?.upos === "PROPN" && r.head === n.id; };
  const whole = v.admits === "place" ? ofNames(rows, isTime) : new Set(), marks = (c) => PLACE_CASE.includes(c) && (c !== "from" || v.origin !== false);   // “died from Lupus”: “from” marks a place only where the question asks for an origin (“Where did X come from?”)
  // “in Holy Trinity Church”, “at Ford's Theatre”: capitals in a row right after a place's preposition (and “the”) are one name, whatever each was tagged, and so is NAME's NAME
  if (v.admits === "place") rows.forEach((c, i) => { if (!marks(low(c.form))) return; let k = i + 1; if (rows[k]?.form === "the") k++; const cap = (r) => !!r && isUpper([...String(r.form)][0]) && ["PROPN", "NOUN", "ADJ"].includes(r.upos) && !inAnchor.has(r.id) && !isTime?.(r); const from = k; while (cap(rows[k])) k++;
    if (k === from + 1 && ["'s", "’s"].includes(rows[k]?.form) && cap(rows[k + 1])) { k += 2; for (let j = from; j < k; j++) whole.add(rows[j].id); } else if (k - from > 1 && rows.slice(from, k).some((r) => r.upos !== "PROPN") && rows[k - 1].upos !== "ADJ") for (let j = from; j < k; j++) whole.add(rows[j].id); });
  // “Tamay al-Zahayra”: a word whose small first part is tied by a hyphen to a capital goes with the name before it
  if (v.admits === "place") rows.forEach((x, i) => { const [a, b] = String(x.form).split("-"), p = rows[i - 1]; if (b && a === low(a) && isUpper([...b][0]) && p?.upos === "PROPN" && !inAnchor.has(p.id)) { whole.add(p.id); whole.add(x.id); } });
  const kinds = KIND_OK[v.admits] ?? [], fillers = v.admits === "time"
    ? rows.filter((r) => rows.find((h) => h.id === r.head)?.upos === "VERB" && !inAnchor.has(r.id) && r.upos !== "PUNCT" && r.deprel !== "case" && !["nsubj", "nsubj:pass", "obj", "iobj", "csubj", "xcomp", "ccomp", "parataxis", "conj"].includes(r.deprel) && rows.some((c) => c.upos === "NUM" && under(rows, c, r))).map((r) => [r])   // the phrase under the verb that holds the date
    : runsOf(rows, (r) => whole.has(r.id) && !inAnchor.has(r.id) || (kinds.includes(r.upos) || (v.admits === "place" && partOfPlaceName(r))) && !(v.admits === "place" && (isTime?.(r) || (r.form === low(r.form) && r.form !== r.form.toUpperCase()))) && !inAnchor.has(r.id) && !(v.relation?.kind === "noun" && lem(r) === v.relation.lemma) && !(r.upos === "PROPN" && rows.find((h) => h.id === r.head)?.upos === "NUM"), { of: v.admits !== "place" });   // a name hanging from a number is part of a date (“7 November”), not a person or a place
  if (!fillers.length) return out;
  const firstWord = rows.find((r) => r.upos !== "PUNCT" && r.upos !== "NUM")?.id ?? 0, titleWord = (r) => isUpper(String(r.form)[0]) && r.id > firstWord;   // a capital in mid-sentence is a name or a title word, whatever the tagger made of it
  const verbs = v.relation?.kind === "verb" ? rows.filter((r) => r.upos === "VERB" && lem(r) === v.relation.lemma && !titleWord(r)) : [];
  const nouns = v.relation?.kind === "noun" ? rows.filter((r) => r.upos === "NOUN" && lem(r) === v.relation.lemma) : [];
  // the anchors must stand in the sentence as they stand in the question: under the same verb, in the same role. A passive lead (“X is a film directed by Y”) puts X under “directed”
  // through the noun the participle modifies.
  // a sentence about the page's subject that names neither the anchor nor a “he/she/it” for it is about someone else (“Eddie Lincoln, born in 1846”, on Lincoln's page)
  const mainClause = (r) => { const vb = verbAbove(rows, r); return !vb || ["root", "conj", "parataxis"].includes(vb.deprel); };   // “… until he died in 1751”, “… when he was two”: a pronoun in a subordinate clause means someone the main clause named, not the page's subject
  const agrees = (r) => mainClause(r) && !(recentOther && ["nsubj", "nsubj:pass"].includes(r.deprel)) && (!subjectGender || !featOf(r, "Gender") || featOf(r, "Gender") === subjectGender);   // and “She died when Dante was ten” is not said of Dante: the pronoun must have the page subject's own gender
  const present = found.every((f) => f.span || (f.isTitle && rows.some((r) => r.upos === "PRON" && ["3", null].includes(featOf(r, "Person")) && [null, "Sing"].includes(featOf(r, "Number")) && agrees(r) && ["nsubj", "nsubj:pass", "obj", "nmod:poss"].includes(r.deprel))));
  const holdsAnchorsUnder = (verb) => found.every(({ a, span, isTitle }) => {
    if (!a.fn) return true;
    const own = rows.filter((r) => verbAbove(rows, r) === verb && functionOf(rows, r) === a.fn);
    const hasSubject = rows.some((r) => r.head === verb.id && (r.deprel === "nsubj" || r.deprel === "nsubj:pass"));
    // “Founded in 1975 by A and B, Microsoft rose”, “Born in a cabin on 12 February 1809, Lincoln was raised”: a verb with no subject of its own is said of the subject of the clause it is joined to, whichever of the two the parser made the root
    const joined = hasSubject ? [] : rows.filter((vb) => vb.upos === "VERB" && vb !== verb && (verb.head === vb.id || (vb.head === verb.id && ["parataxis", "advcl", "conj", "ccomp", "xcomp"].includes(vb.deprel))));
    const holder = own.length || !joined.length ? own : rows.filter((r) => joined.some((vb) => verbAbove(rows, r) === vb) && ["nsubj", "nsubj:pass"].includes(r.deprel));
    if (holder.some((r) => (span ?? []).some((x) => x.id === r.id) || (isTitle && r.upos === "PRON" && ["nsubj", "nsubj:pass", "obj", "iobj", "obl:agent"].includes(r.deprel) && [null, "Sing"].includes(featOf(r, "Number")) && agrees(r)))) return true;
    const N = verb.deprel?.startsWith("acl") || (verb.deprel === "dep" && rows.find((r) => r.id === verb.head)?.upos === "NOUN") ? rows.find((r) => r.id === verb.head) : null;   // a film directed by Y: the film is the anchor, and it is what was directed (the real parser leaves “directed” hanging from the noun by its unspecified label, and a participle under a noun with no other label modifies it)
    return !!N && a.fn === "patient" && ((span ?? []).some((x) => x.id === N.id || x.head === N.id || N.head === x.id) || (isTitle && rows.some((c) => c.head === N.id && c.deprel === "nsubj")));
  });
  // two names joined by a conjunction that says “and” are an answer together (“founded by A and B”); two joined by a comma alone are a place and what contains it (“Warsaw, Russian Empire”): the first is the answer and the second is its context, not a rival
  const joinedTo = (run, o) => o.some((r) => r.deprel === "conj" && run.some((x) => x.id === r.head)) || run.some((r) => r.deprel === "conj" && o.some((x) => x.id === r.head));
  const chain = (run) => { const ids = new Set(run.map((r) => r.id)); let grew = true; while (grew) { grew = false; for (const r of rows) if (r.deprel === "conj" && ids.has(r.head) && !ids.has(r.id)) { ids.add(r.id); grew = true; } else if (r.deprel === "conj" && ids.has(r.id) && !ids.has(r.head)) { ids.add(r.head); grew = true; } } return ids; };
  const saidAnd = (run) => rows.some((r) => r.deprel === "cc" && chain(run).has(r.head));
  const afterComma = (run, o) => v.admits === "place" && o[0].id === run.at(-1).id + 2 && rows.find((r) => r.id === run.at(-1).id + 1)?.form === ",";   // “Tuskegee, Alabama”: what holds it, not a second place, whatever “and” comes later in the sentence
  const holders = (run) => { const o = fillers.find((x) => afterComma(run, x)); return o ? [answerText(o), ...holders(o)] : []; };
  const peersOf = (run) => fillers.filter((o) => o !== run && joinedTo(run, o) && saidAnd(run) && !afterComma(run, o) && !afterComma(o, run)).map((o) => answerText(o));
  const elaborates = (run) => fillers.some((o) => o !== run && joinedTo(run, o) && !saidAnd(run) && o[0].id < run[0].id);   // a later name listed after a comma, under an earlier one
  const anchorText = v.anchors.map((a) => a.tokens.join(" "));
  const isAnchorName = (run) => { const t = low(textOf(run)); return anchorText.some((a) => t === a || t.includes(a) || (t.includes(" ") && a.includes(t))); };   // a bare “Vinci” inside “Leonardo da Vinci” is a place; “Starry Night” inside “The Starry Night” is the thing itself
  const nextTo = (run, upos) => rows.some((r) => r.upos === upos && (r.id === run[0].id - 1 || r.id === run.at(-1).id + 1));
  const caseOf = (run) => rows.filter((c) => c.deprel === "case" && run.some((r) => r.id === c.head)).map((c) => low(c.form));
  // “born in the city of Stagira”: the locative is on the noun the name is of (a place-kind noun, a closed class of the English grammar of places), not on the name
  const placeHead = (run) => { const n = rows.find((x) => x.id === run[0].head); return !!n && n.upos === "NOUN" && SETTLEMENT_NOUNS.includes(lem(n)) && caseOf([n]).some(marks); };
  // a name hanging in front of a common noun that has its own name after it (“the Dutch town of Delft”, “the Vienna suburb of Hernals”)
  const describesPlace = (run) => { const n = rows.find((x) => x.id === run.at(-1).head); return !!n && n.upos === "NOUN" && run.at(-1).id < n.id && ["compound", "amod", "nmod"].includes(run.at(-1).deprel) && rows.some((r) => r.head === n.id && r.id > n.id && ["nmod", "appos", "flat"].includes(r.deprel) && nameLike(r) && rows.some((c) => c.head === r.id && c.deprel === "case" && lem(c) === "of")); };
  const beside = (run) => { const c = low(rows.find((x) => x.id === run[0].id - 1)?.form); return BESIDE_CASE.includes(c) ? c : null; };
  const placed = (run) => caseOf(run).some(marks) || marks(low(rows.find((x) => x.id === run[0].id - 1)?.form)) || placeHead(run);   // marked as a place: a locative preposition on it, or right before it whatever the parser tagged it
  const unfused = (t) => { const c = [...t]; for (let i = 1; i + 1 < c.length; i++) if (c[i] === "." && c[i - 1] !== c[i - 1].toUpperCase() && c[i + 1] === c[i + 1].toUpperCase() && c[i + 1] !== c[i + 1].toLowerCase()) return c.slice(0, i).join(""); return t; };   // a lower-case letter, a full stop, a capital with no space: two sentences run together by the extraction
  // a day and a month with no year, in a sentence that gave the year before it (“in mid-August 1900, he suffered a stroke and died at noon on 25 August”), is said with that year: the nearest one before it in the same sentence
  const allDigits = (t, n) => String(t).length >= 1 && String(t).length <= n && [...String(t)].every((ch) => ch >= "0" && ch <= "9"), nameLike = (r) => !!r && isUpper([...String(r.form)][0]);
  const withYear = (run, t) => { if (hasYear(t)) return t; const ph = phraseOf(rows, run[0]); if (!ph.some((r, i) => allDigits(r.form, 2) && (nameLike(ph[i + 1]) || nameLike(ph[i - 1])))) return t; const y = [...rows].reverse().find((r) => r.id < ph[0].id && String(r.form).length === 4 && allDigits(r.form, 4)); return y ? `${t} ${y.form}` : t; };
  const answerText = (run) => (v.admits === "time" ? withYear(run, unfused(phraseOf(rows, run[0]).map((r) => r.form).join(" "))) : defusedName(textOf(run)));
  const anchorHeads = found.filter((f) => f.span).map((f) => f.span.at(-1));
  const depthTo = (run, verb) => { const byId = new Map(rows.map((r) => [r.id, r])); let c = run.find((r) => !run.some((x) => x.id === r.head)) ?? run[0], d = 0, n = 0; while (c && c.id !== verb.id && n++ < 40) { if (!["conj", "flat", "compound", "case"].includes(c.deprel)) d++; c = byId.get(c.head); } return c ? d : 99; };
  const inRow = (run, verb) => { let c = rows.find((x) => x.id === run.find((r) => !run.some((y) => y.id === r.head))?.head), n = 0; while (c && c.id !== verb.id && n++ < 40) { if (c.upos !== "PROPN" && !SETTLEMENT_NOUNS.includes(lem(c))) return false; c = rows.find((x) => x.id === c.head); } return !!c; };
  const hasYear = (t) => { const x = String(t); let n = 0; for (let i = 0; i < x.length; i++) { const c = x[i]; if (c >= "0" && c <= "9") n++; else { if (n === 3 && ["BC", "AD", "CE", "BCE"].some((e) => x.slice(i).includes(e))) return true; n = 0; } if (n === 4) return true; } return n === 3 && ["BC", "AD", "CE", "BCE"].some((e) => x.includes(e)); };   // a year: four digits, or three with an era (BC, AD): the 221 of a page number is not one
  for (const run of fillers) {
    if (v.admits === "time" && !hasYear(answerText(run))) continue;
    if (v.admits === "place" && run.length > 1 && run.some((r) => v.anchors.some((an) => an.tokens.includes(low(r.form)) && low(r.form).length > 3))) continue;   // “Villa Wittgenstein”, “Goethe House”: named for the person, not where he was born   // “two”, “age”, “ten years old”, “14” are not dates
    if (v.admits === "place" && describesPlace(run)) continue;   // “the Dutch town of Delft”: what the town is called comes after it; the name in front only says what kind of town
    if (isAnchorName(run) && v.admits !== "time") continue;                                  // what the question names is never its own answer, in whatever sentence it recurs
    if (v.admits !== "time" && nextTo(run, "NUM")) continue;                                  // “18 June”: a month is a date part, not a person or a place
    if (v.admits === "place" && caseOf(run).length && !caseOf(run).some(marks) && !placeHead(run)) continue;   // “born to Caterina” is a person, “born in Vinci” a place
    if (v.admits !== "time" && elaborates(run)) continue;   // its context, not a candidate
    // A person fills the role the anchors left open (who did it, who it was done to). A place or a time is an adjunct: the parser's labels for those vary too much to trust (“born in Ulm” gives Ulm the object's label), so what counts is that it hangs from the relation verb, and the nearest to the verb wins.
    const fnOfRun = run.map((r) => functionOf(rows, r)).find(Boolean), adjunct = v.admits === "place" || v.admits === "time";
    const role = adjunct ? "adjunct" : run.map((r) => r.karaka).find((k) => k && v.openRoles.includes(k)) ?? (v.admits === "person" && fnOfRun && !v.takenFns.includes(fnOfRun) ? "open" : null);
    const chainOf = (vb) => { const ids = new Set([vb.id]); let grew = true; while (grew) { grew = false; for (const r of rows) if (r.upos === "VERB" && r.deprel === "conj" && ids.has(r.head) && !ids.has(r.id)) { ids.add(r.id); grew = true; } else if (r.upos === "VERB" && ids.has(r.id) && r.deprel === "conj" && !ids.has(r.head)) { ids.add(r.head); grew = true; } } return ids; };
    const verb = verbs.find((vb) => run.some((r) => { const a = verbAbove(rows, r); return a === vb || (a && !rows.some((x) => x.head === vb.id && ["obl:agent", "nsubj", "nsubj:pass"].includes(x.deprel)) && chainOf(vb).has(a.id)) || (v.admits === "time" && r.head === vb.id); }));   // the nearest verb above it, not any verb it hangs from: “directed by A and written by B” gives B to “written”
    // a by-line: the anchor is what a noun is (“X is a novel by Y”), and Y is credited with it. Only for a verb of making, and only where the anchor is the thing made.
    const byCase = v.relation?.kind === "verb" && MAKING.includes(v.relation.lemma) && v.anchors.every((a) => !a.fn || a.fn === "patient") && v.admits === "person"
      ? rows.find((c) => c.deprel === "case" && lem(c) === "by" && run.some((r) => under(rows, r, rows.find((x) => x.id === c.head) ?? r))) : null;
    const byX = byCase && rows.find((x) => x.id === byCase.head);
    if (byCase && byX && byX.deprel === "nmod" && rows.find((x) => x.id === byX.head)?.upos === "NOUN") {   // the “by” hangs from a noun (“a novel by …”), not from a verb (“directed by …”, which the role tier reads)
      const X = byX, pred = (() => { let c = rows.find((x) => x.id === X?.head), n = 0; while (c && n++ < 6) { if (c.upos === "NOUN" && rows.some((k) => k.head === c.id && (k.deprel === "nsubj" || k.deprel === "cop"))) return c; c = rows.find((x) => x.id === c.head); } return null; })();
      const subjectIsAnchor = pred && (found.every((f) => f.span ? rows.some((k) => k.head === pred.id && k.deprel === "nsubj" && (f.span.some((s) => s.id === k.id) || under(rows, k, rows.find((z) => z.id === f.span.at(-1).id) ?? k))) : (f.isTitle && rows.some((k) => k.head === pred.id && k.deprel === "nsubj" && (k.upos === "PRON" || aliases.has(lem(k)))))));   // on a page named for the anchor, only “it” or the page's own word for its subject (“the novel”) stands for it: “the libretto” or “a musical adaptation” is another thing
      if (subjectIsAnchor && !isAnchorName(run)) { out.push({ answer: answerText(run), peers: peersOf(run), tier: "byline", why: `“${textOf(run)}” is credited as the maker in “${pred.form} by …”, said of the anchor, and the question's “${v.relation.lemma}” is a verb of making` }); continue; }
    }
    // “suffered a stroke at Tsarskoye Selo and died”, “when he died, … a researcher at The University of Adelaide told …”: another verb that is said of someone stands between the doing and the place, so the line does not say the doing was done there
    const between = v.admits === "place" && verb && (() => { const own = run.some((r) => verbAbove(rows, r) === verb), [a, b] = verb.id < run[0].id ? [verb.id, run[0].id] : [run.at(-1).id, verb.id]; if (own && verb.id > run[0].id) return false; return rows.some((r) => r.id > a && r.id < b && r.upos === "VERB" && (!own || featOf(r, "VerbForm") === "Fin")) || (!own && rows.some((r) => r.id === verbAbove(rows, run[0])?.id && r !== verb)); })();
    if (between) { out.push({ answer: answerText(run), tier: "comention", why: "another verb stands between the doing and the place" }); continue; }
    if (verb && role && present && holdsAnchorsUnder(verb) && (v.admits !== "place" || placed(run))) { out.push({ ...(v.admits === "place" && beside(run) ? { beside: beside(run) } : {}), _d: v.admits === "place" && inRow(run, verb) ? 1 : depthTo(run, verb), _row: inRow(run, verb), _in: holders(run), _pos: run[0].id, answer: answerText(run), peers: peersOf(run), tier: "role", why: `${run.map((r) => r.form).join(" ")} is the ${role} of “${lem(verb)}”, with every anchor in the sentence` }); continue; }
    const noun = nouns.find((n) => anchorHeads.some((h) => under(rows, h, n) && h !== n) || (found.some((f) => f.isTitle) && rows.some((c) => c.head === n.id && c.deprel === "nmod:poss" && (c.upos === "PRON" || aliases.has(lem(c))))));
    if (noun) {
      const cop = rows.some((r) => r.deprel === "cop" && r.head === noun.id), subj = rows.find((r) => r.head === noun.id && r.deprel === "nsubj"), onNoun = under(rows, run[0], noun) && run[0].id !== noun.id && !run.some((r) => r.deprel === "nsubj" && r.head === noun.id) && !anchorHeads.some((h) => under(rows, run[0], h));
      const predicate = run.find((r) => rows.some((c) => c.head === r.id && c.deprel === "cop"));   // “… is Paris”: the name carries the “is”
      const sideB = (cop && subj && run.some((r) => r === subj || under(rows, r, subj))) || (!cop && rows.some((r) => r.head === 0 && r.upos === "PROPN" && run.includes(r))) || (!!predicate && (predicate.head === noun.id || noun.head === predicate.id || noun.head === 0));
      const appos = noun.deprel === "appos" ? rows.find((r) => r.id === noun.head) : null;
      if (appos && run.some((r) => r.id === appos.id)) { out.push({ answer: answerText(run), peers: peersOf(run), tier: "copular", why: `“${run.map((r) => r.form).join(" ")}, the ${v.relation.lemma} of the anchor”` }); continue; }
      if (sideB && (!onNoun || predicate)) { out.push({ answer: answerText(run), peers: peersOf(run), tier: "copular", why: `the ${v.relation.lemma} of the anchor, said as “${run.map((r) => r.form).join(" ")}” on the other side of “is”` }); continue; }
    }
    if (present && (v.admits !== "place" || placed(run)) && verbs.some((vb) => run.some((r) => verbAbove(rows, r) === vb || (v.admits === "time" && r.head === vb.id)) && holdsAnchorsUnder(vb))) { out.push({ answer: answerText(run), peers: peersOf(run), tier: "linked", why: `the sentence has “${v.relation.lemma}” and every anchor, and ${run.map((r) => r.form).join(" ")} is of the kind asked for, but the parse gives it no open role` }); continue; }
    // a name coordinated with an anchor ("Gibson and Glover") is its peer, not something it is related to
    const partOfAnchor = run.some((r) => ["compound", "flat", "amod"].includes(r.deprel) && found.some((f) => f.span?.some((a) => a.id === r.head)));
    const peer = partOfAnchor || run.some((r) => r.deprel === "conj" && found.some((f) => f.span?.some((a) => a.id === r.head))) || found.some((f) => f.span?.some((a) => a.deprel === "conj" && run.some((r) => r.id === a.head)));
    if (!peer && v.relation?.kind !== "noun" && run.every((r) => r.upos === "PROPN" || v.admits === "time") && anchorHeads.length) { const near = Math.min(...anchorHeads.map((h) => hops(rows, h, run[0]))); if (near <= 2) out.push({ answer: answerText(run), tier: "comention", why: `${run.map((r) => r.form).join(" ")} stands ${near} step${near === 1 ? "" : "s"} from the anchor, and the sentence names no relation` }); }
  }
  // “born near Vinh (more specifically in the village of Kim Lien)”: where a sentence says both, what it is in answers and what it is near does not
  if (out.some((o) => o.tier === "role" && !o.beside)) for (let i = out.length - 1; i >= 0; i--) if (out[i].beside) out.splice(i, 1);
  // among the fillers that hang from the same verb, the ones directly on it answer; the ones nested under them (“in Ulm … in the German Empire”) are their context
  const direct = Math.min(...out.filter((o) => o.tier === "role").map((o) => o._d), Infinity);
  // … when nothing but places stands between them and the verb: in “born in British-ruled India into a family in Erode” Erode is the family's, and says nothing about containing India
  const nested = out.filter((o) => o.tier === "role" && o._d > direct && (v.admits !== "place" || o._row)).map((o) => o.answer);
  // “born in Königsberg in the Kingdom of Prussia”, “in the city of Stagira in Chalkidiki”: places said in a row after one verb narrow from the first to the containers that follow; the first is the answer and the later ones are its context
  const firstPlace = v.admits === "place" ? Math.min(...out.filter((o) => o.tier === "role" && o._d === direct).map((o) => o._pos ?? Infinity), Infinity) : null;
  const sameSentenceLater = v.admits === "place" ? out.filter((o) => o.tier === "role" && o._d === direct && (o._pos ?? Infinity) > firstPlace).map((o) => o.answer) : [];
  return out.filter((o) => (o.tier !== "role" || o._d === direct) && !(v.admits === "place" && o.tier === "role" && (o._pos ?? Infinity) > firstPlace)).map(({ _d, _pos, _row, _in, ...rest }) => (rest.tier === "role" && (nested.length || sameSentenceLater.length || _in?.length) ? { ...rest, contexts: [...nested, ...sameSentenceLater, ...(_in ?? [])] } : rest));
}

// ---------------------------------------------------------------------------------------------------------------- the hunt

function longerName(v, doc, split, read) {
  const a = v.anchors.find((an) => an.tokens.length > 1 && namedFor(doc.title, an)); if (!a) return [];
  const first = foldToken(a.tokens[0]), last = foldToken(a.tokens.at(-1)); let seen = 0;
  for (const p of doc.passages ?? []) for (const line of String(p.text ?? "").split("\n")) for (const sent of split(line)) {
    if (seen++ > 120) return []; const t = foldToken(sent); if (!t.includes(first) || !t.includes(last)) continue;
    const rows = read(String(sent).trim()) ?? []; if (!rows.some((r) => r.upos === "VERB" || r.upos === "AUX")) continue;   // a heading or a menu is not where a page introduces anyone
    for (const run of runsOf(rows, (r) => r.upos === "PROPN")) {   // whether one name is the other with more in it is nameNesting's to say ("prefix"); that it is the same person, which the names alone cannot say, is the page's: it is the first it names
      const n = nameNesting(a.text, textOf(run)); if (n.level === "full") return []; if (n.level === "prefix" && n.longer === "b") return [run.map((r) => foldToken(r.form))];
    }
  }
  return [];
}
/** WHICH PLACE HOLDS WHICH, read off one sentence: “in Ihithe, Nyeri District, Kenya”, “in the village of Mvezo in Umtata”. Names in a row after a place's preposition, with only a comma or “in” between, each held by the next.
 *  A pair is one vote; what the pages say most often stands (as in adapters/text/nest-from-read.js, which needs a whole read and its cast; this has only rows). No list of places. */
export function heldIn(rows, isTime = null) {
  const whole = ofNames(rows, isTime), names = runsOf(rows, (r) => whole.has(r.id) || (r.upos === "PROPN" || (r.upos === "ADJ" && isUpper([...String(r.form)][0]) && rows.find((x) => x.id === r.id + 1)?.upos === "PROPN" && r.head === r.id + 1)) && !isTime?.(r)), out = [];
  const after = (run) => rows.find((r) => r.id === run.at(-1).id + 1), before = (run) => low(rows.find((r) => r.id === run[0].id - 1)?.form);
  let chain = false;
  names.forEach((a, i) => { const b = names[i + 1], sep = after(a), next = !!b && b[0].id === a.at(-1).id + 2, of = before(a) === "of" && SETTLEMENT_NOUNS.includes(lem(rows.find((r) => r.id === a[0].id - 2)));
    const isPlace = chain || PLACE_CASE.includes(before(a)) || of; chain = isPlace && next && (sep?.form === "," || low(sep?.form) === "in"); if (chain) out.push([textOf(a), textOf(b)]); });
  return out;
}
/** the key an answer is counted under: “Coyoacán” and “Coyoacan” are one place in two spellings */
const keyOf = foldToken;

/**
 * huntVoid(v, { sources, read, split, maxSentences, perSource }) -> Promise<{ void, trail, candidates, answer, unique, gap }>
 *   sources  [{ name, find(v) -> [{ title, url, passages: [{ section, text }] }] }]  whole documents, in the order the source judges best
 *   read     (sentence) -> rows       the reader, one sentence
 *   split    (text) -> [sentence]     the reader's own splitter
 */
async function huntCore0(v, { sources = [], read, split, maxSentences = 600, budgetMs = 60000, now = () => Date.now(), isTime = null, placeOf = null, _state = null } = {}) {
  if (!v?.ok) return { void: v, trail: [], candidates: [], answer: null, unique: false, gap: v?.gap ?? { kind: "no_void", detail: "no void to hunt" } };
  if (typeof read !== "function" || typeof split !== "function") throw new TypeError("huntVoid: read and split must be supplied");
  const trail = [], found = new Map(), votes = new Map(), deadline = now() + budgetMs;
  // a title the source knows by its full name is one anchor: “War and Peace” is a page, “War” and “Peace” are two other pages
  for (const j of v.joinable ?? []) {
    for (const src of sources) { let ok = false; try { ok = typeof src.exists === "function" && await src.exists(j.text, { deadline }); } catch { ok = false; }
      if (ok) { const a = v.anchors[j.i], b = v.anchors[j.i + 1]; v = { ...v, anchors: [...v.anchors.slice(0, j.i), { text: j.text, tokens: j.tokens, forms: j.forms, roles: [...new Set([...a.roles, ...b.roles])], fn: a.fn ?? b.fn }, ...v.anchors.slice(j.i + 2)], joinable: [] }; trail.push({ step: "anchors", joined: j.text, by: src.name }); break; } }
  }
  for (const src of sources) {
    let docs = [];
    if (now() > deadline) { trail.push({ source: src.name, error: "time budget spent before this source was asked" }); continue; }
    try { docs = (await src.find(v, { note: (n) => trail.push({ source: src.name, ...n }), deadline })) ?? []; _state?.docs.set(src.name, docs); } catch (e) { trail.push({ source: src.name, error: String(e?.message ?? e).slice(0, 120) }); continue; }
    for (const doc of docs) {
      let read_ = 0, matched = 0;
      // a page named for the thing asked about is cited first (its evidence is ordered so)
      // what the page calls its own subject: “Japan is an island COUNTRY”, so “the country's capital” is Japan's
      const aliases = new Set();
      for (const sent of split(String(doc.passages?.find((p) => !p.section)?.text ?? "").split("\n")[0] ?? "").slice(0, 3)) {
        const rows = read(String(sent).trim()) ?? [], root = rows.find((r) => r.head === 0 && r.upos === "NOUN" && rows.some((c) => c.deprel === "cop" && c.head === r.id));
        if (root && rows.some((c) => c.head === root.id && c.deprel === "nsubj")) aliases.add(lem(root));
      }
      // the gender of the page's subject, from the page's OWN recurring pronouns (a prior is overcome by the text's recurring evidence): the commoner of he / she / it among the singular third-person subjects and possessors of its first sentences, when it is clearly the commoner
      let subjectGender = null;
      if (v.anchors.some((an) => namedFor(doc.title, an))) { const tally = { Masc: 0, Fem: 0, Neut: 0 }; let seen = 0; for (const p of doc.passages ?? []) { for (const sent of split(String(p.text ?? ""))) { if (seen++ >= 120) break; for (const r of read(String(sent).trim()) ?? []) if (r.upos === "PRON" && featOf(r, "Person") === "3" && featOf(r, "Number") === "Sing" && ["nsubj", "nsubj:pass", "nmod:poss"].includes(r.deprel) && tally[featOf(r, "Gender")] !== undefined) tally[featOf(r, "Gender")]++; } if (seen >= 120) break; } const top = Object.entries(tally).sort((a, b) => b[1] - a[1]); if (top[0][1] >= 3 && top[0][1] >= 2 * top[1][1]) subjectGender = top[0][0]; }
      // the fuller name the page gives its subject the FIRST time it names them (“Alan Mathison Turing was born …”): the asked name with more names inside it. Only the first: “John Quincy Adams” further down John Adams's page is someone else
      const longer = longerName(v, doc, split, read);
      let lastOther = null, sentenceNo = 0;   // the named subject of the previous sentence, if it is not what the question is about: “Rudolf … . But he died in 1902” is Rudolf's, not the page subject's
      for (const p of doc.passages ?? []) {
        for (const line of String(p.text ?? "").split("\n")) for (const sent of split(line)) {
          if (read_ >= maxSentences) break;
          const s = String(sent).trim(); if (!s) continue;
          read_++;
          const named = v.admits === "place" ? v.anchors.map((a) => a.text).find((x) => x.includes(" ") && s.includes(x)) : null, plainly = read(s), broke = named && plainly?.some((r) => named.split(" ").includes(r.form) && r.upos !== "PROPN"), rows = broke ? readNamed(s, named, read) : plainly; if (!rows?.length) continue;   // only where the name was not read as a name: a line the reader read well is left as it is
          if (v.admits === "place") for (const [a, b] of heldIn(rows, isTime)) { const k = `${keyOf(a)}|${keyOf(b)}`; if (!votes.has(k)) votes.set(k, new Set()); votes.get(k).add(`${src.name}:${doc.title}`); }
          // a piece that cannot stand as a sentence (no verb, or it begins in lower case: the splitter cut “… crying "Wrong! Wrong!" | when two brass bands …”) is the rest of the sentence before it, not a sentence: it neither ages nor clears what that sentence made the subject
          const firstAlpha = [...String(s)].find((ch) => ch !== ch.toUpperCase() || ch !== ch.toLowerCase()), fragment = !rows.some((r) => r.upos === "VERB" || r.upos === "AUX") || (!!firstAlpha && !isUpper(firstAlpha) && firstAlpha !== firstAlpha.toUpperCase());
          if (!fragment) sentenceNo++; const recentOther = lastOther && sentenceNo - lastOther.at === (fragment ? 0 : 1) ? lastOther.text : null;
          if (!fragment) { const subj = rows.find((r) => r.upos === "PROPN" && ["nsubj", "nsubj:pass"].includes(r.deprel)); lastOther = subj && !v.anchors.some((an) => an.tokens.some((t) => low(subj.form) === t || low(subj.lemma ?? "") === t)) ? { at: sentenceNo, text: subj.form } : null; }
          for (const m of matchSentence(v, rows, doc.title, { aliases, subjectGender, recentOther, longer, isTime, collect: _state ? (rws) => { for (const r of rws) if (r.upos === "VERB") _state.verbs.add(lem(r)); } : null })) {
            matched++;
            const key = keyOf(m.answer), cur = found.get(key) ?? { answer: m.answer, tier: m.tier, support: [], docs: new Set(), sources: new Set(), peers: new Set(), contexts: new Set(), beside: m.beside ?? null };
            if (!m.beside) cur.beside = null;   // one line that says “in” it is enough
            for (const q of m.peers ?? []) cur.peers.add(q);
            for (const q of m.contexts ?? []) cur.contexts.add(keyOf(q));
            if (TIERS.indexOf(m.tier) < TIERS.indexOf(cur.tier)) { cur.tier = m.tier; cur.why = m.why; }
            cur.why ??= m.why; cur.support.push({ source: src.name, title: doc.title, url: doc.url ?? null, section: p.section ?? null, sentence: s, tier: m.tier });
            cur.docs.add(`${src.name}:${doc.title}`); cur.sources.add(src.name); found.set(key, cur);
          }
        }
      }
      trail.push({ source: src.name, title: doc.title, url: doc.url ?? null, sentencesRead: read_, matched });
    }
  }
  // “Shakespeare” and “William Shakespeare” are one candidate: the shorter is folded into the longer that contains it, with its support (names only: the year “1951” is not the family name of “25 April 1951”, which another sentence says of another event; and Leipzig is not Bach-Archiv Leipzig, nor York New York)
  const all = [...found.values()].sort((a, b) => b.answer.split(" ").length - a.answer.split(" ").length);
  for (const c of ["time", "place"].includes(v.admits) ? [] : all) { const longer = all.filter((d) => d !== c && c.answer.split(" ").length === 1 && d.answer.split(" ").length > 1 && keyOf(d.answer).split(" ").at(-1) === keyOf(c.answer) && found.has(keyOf(d.answer))), big = longer.length === 1 ? longer[0] : null; if (big && found.has(keyOf(c.answer))) { big.support.push(...c.support); c.docs.forEach((x) => big.docs.add(x)); c.sources.forEach((x) => big.sources.add(x)); if (TIERS.indexOf(c.tier) < TIERS.indexOf(big.tier)) { big.tier = c.tier; big.why = c.why; } found.delete(keyOf(c.answer)); } }
  // IS IT A PLACE? The reading nominates and the giver ratifies (placeOf, injected; adapters/text/place-giver.js). “no” (things of that name, none a place) takes a name out; a name nobody could settle stays, unsettled. Only the names that lead are asked about
  if (v.admits === "place" && typeof placeOf === "function") { const rank = (c) => TIERS.indexOf(c.tier), lead = [...found.values()].filter((c) => c.tier !== "comention").sort((x, y) => rank(x) - rank(y) || y.docs.size - x.docs.size).slice(0, 6), told = []; for (const c of lead) told.push(await Promise.resolve(placeOf(c.answer)).catch(() => null));
    lead.forEach((c, i) => { c.place = told[i]; if (told[i] === "no") found.delete(keyOf(c.answer)); }); trail.push({ step: "is_it_a_place", told: lead.map((c, i) => [c.answer, told[i]]) }); }
  const candidates = [...found.values()].map((c) => ({ answer: c.answer, place: c.place ?? null, ...(c.beside ? { beside: c.beside } : {}), tier: c.tier, why: c.why, support: c.support.length, sentences: new Set(c.support.map((x) => x.sentence)).size, documents: c.docs.size, sources: [...c.sources], evidence: [...c.support].sort((x, y) => TIERS.indexOf(x.tier) - TIERS.indexOf(y.tier) || Number(!v.anchors.some((an) => namedFor(x.title, an))) - Number(!v.anchors.some((an) => namedFor(y.title, an)))).slice(0, 4), inOwnPage: c.support.some((x) => v.anchors.some((an) => namedFor(x.title, an))), corroborated: c.docs.size > 1 }))
    .sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier) || Number(b.tier === "identity" && b.sentences >= IDENTITY_MIN_SUPPORT) - Number(a.tier === "identity" && a.sentences >= IDENTITY_MIN_SUPPORT) || b.documents - a.documents || b.support - a.support);
  const peerKey = (c) => new Set([keyOf(c.answer), ...[...(found.get(keyOf(c.answer))?.peers ?? [])].map(keyOf)]);
  const inTier = candidates.filter((c) => c.tier === candidates[0]?.tier), sameTier = inTier.some((c) => !c.beside) ? inTier.filter((c) => !c.beside) : inTier, best = sameTier.some((c) => c.inOwnPage) && sameTier.some((c) => !c.inOwnPage) ? sameTier.filter((c) => c.inOwnPage) : sameTier;   // what the page named for the subject says about the subject outranks what another document says in the same tier
  const containersEarly = new Set([...found.values()].flatMap((c) => [...c.contexts]));
  // names that were said together in a sentence (“founded by Bill Gates and Paul Allen”) answer together: they are one set, not rivals
  // a place that another candidate sits inside (“Ulm … in the German Empire”) is that candidate's container: the more specific answer leads
  const containers = new Set([...found.values()].flatMap((c) => [...c.contexts]));
  const specific = best.filter((c) => !containers.has(keyOf(c.answer)));
  // PLACES OF DIFFERENT SIZES ARE NOT RIVALS: of two candidates where the pages say one holds the other, the held one answers, and the holder is said with it
  const says = (x, y) => (votes.get(`${x}|${y}`)?.size ?? 0) > (votes.get(`${y}|${x}`)?.size ?? 0), holdersOf = (k) => { const got = new Set(), q = [k]; while (q.length) { const c = q.shift(); for (const p of votes.keys()) { const [x, y] = p.split("|"); if (x === c && y !== k && !got.has(y) && says(x, y)) { got.add(y); q.push(y); } } } return got; };
  const heldBy = v.admits === "place" ? new Map(candidates.filter((c) => c.tier === candidates[0]?.tier).map((c) => [c, holdersOf(keyOf(c.answer))])) : new Map(), sizes = new Set([...heldBy.values()].flatMap((h) => [...h]));
  const smallest = (specific.length ? specific : best).filter((c) => !sizes.has(keyOf(c.answer)));
  let raced = smallest.length ? smallest : specific.length ? specific : best;
  let top = v.admits === "place" ? raced[0] : best.find((c) => !containersEarly.has(keyOf(c.answer))) ?? best[0];
  // the page named for the thing asked about decided between places that as many other pages put elsewhere. If the place it gives is one that holds places (“in a village in Vietnam”) and the others are not, its title is no reason to take the wider one: the others race. Otherwise it stands, and the others are said with it
  const holds = (y) => [...votes.keys()].map((p) => p.split("|")).filter(([x, z]) => z === y && says(x, y)).map(([x]) => x);
  const othersThan = (t) => sameTier.filter((c) => !best.includes(c) && c.documents >= t.documents && !containers.has(keyOf(c.answer)) && !holdersOf(keyOf(c.answer)).has(keyOf(t.answer)) && !holdersOf(keyOf(t.answer)).has(keyOf(c.answer)));
  // a smaller name that nobody could settle as a place, on fewer pages than a settled place that holds it (“Schwesterhaus … in Zurich”), is a cut or misread name until more pages say it
  if (top && v.admits === "place" && top.place === null) { const held = holdersOf(keyOf(top.answer)), big = sameTier.filter((c) => c !== top && c.place === "place" && c.documents > top.documents && held.has(keyOf(c.answer))); if (big.length) { raced = [big[0]]; top = big[0]; } }
  if (top && v.admits === "place") { const others = othersThan(top), narrow = holds(keyOf(top.answer)).length ? others.filter((c) => !holds(keyOf(c.answer)).length) : []; if (narrow.length) { raced = narrow; top = narrow[0]; } else top.elsewhere = others; }
  if (top && heldBy.has(top)) { top.within = [...heldBy.keys()].filter((c) => c !== top && heldBy.get(top).has(keyOf(c.answer))).sort((a, b) => Number(heldBy.get(b).has(keyOf(a.answer))) - Number(heldBy.get(a).has(keyOf(b.answer))) || 0).reverse().map((c) => c.answer);
    // a place that holds places which hold places (“Kenya” holds Nyeri, which holds Ihithe), with nothing smaller said of the anchor: the answer is true and wide, and says so
    const k = keyOf(top.answer); top.wide = holds(k).some((x) => holds(x).length > 0); }
  const members = top ? raced.filter((c) => c === top || peerKey(top).has(keyOf(c.answer)) || peerKey(c).has(keyOf(top.answer))) : [], rest = raced.filter((c) => !members.includes(c)), second = rest[0];
  if (top && members.length > 1) { top.set = members.map((c) => c.answer); top.documents = Math.max(...members.map((c) => c.documents)); }
  // alone in the best tier, or in strictly more documents than the next: nothing else is a judgement call
  const identity = top?.tier === "identity", unique = !!top && top.tier !== "comention" && (identity ? top.sentences >= IDENTITY_MIN_SUPPORT : (!second || top.documents > second.documents));   // descriptions of what a thing is are not rivals: they are said together   // a name seen next to the anchors, with no sentence that says the relation, is a lead and never an answer
  if (unique && top.set) top.answerText = top.set.length > 1 ? `${top.set.slice(0, -1).join(", ")} and ${top.set.at(-1)}` : top.answer;
  if (unique && identity) { top.set = candidates.filter((c) => c.tier === "identity" && c.sentences >= IDENTITY_MIN_SUPPORT).slice(0, 3).map((c) => c.answer); top.answerText = top.set.join("; "); }
  const limited = trail.filter((t) => ["rate limit", "429", "time budget"].some((x) => String(t.error ?? "").includes(x)));
  if (!candidates.length && limited.length) return { void: v, trail, candidates, answer: null, unique: false, gap: { kind: "source_rate_limited", detail: `${limited.length} request${limited.length === 1 ? "" : "s"} refused as too many; nothing was read, so nothing can be said about the answer` } };
  if (!candidates.length) return { void: v, trail, candidates, answer: null, unique: false, gap: { kind: "nothing_fills_the_void", detail: `${trail.filter((t) => t.sentencesRead != null).reduce((n, t) => n + t.sentencesRead, 0)} sentences read in ${trail.filter((t) => t.sentencesRead != null).length} documents; none carries every anchor with a filler of the kind asked for` } };
  return { void: v, trail, candidates, answer: unique ? top : null, lead: top ?? null, unique, gap: unique ? null : top?.tier === "identity" ? { kind: "uncorroborated", detail: `said by one sentence only, so a lead and not an answer: ${best.slice(0, 3).map((c) => c.answer).join("; ")}` } : top?.tier === "comention" ? { kind: "relation_not_attested", detail: `${best.slice(0, 3).map((c) => c.answer).join(", ")} stand next to ${v.anchors.map((a) => a.text).join(" and ")}, but no sentence says “${v.relation?.lemma ?? "the relation"}”` } : { kind: "several_fill_the_void", detail: best.slice(0, 4).map((c) => `${c.answer} (${c.tier}, ${c.support})`).join("; ") } };
}

async function huntCore(v, opts = {}) {
  const state = { docs: new Map(), verbs: new Set() }, r = await huntCore0(v, { ...opts, _state: state });
  Object.defineProperty(r, "_docs", { value: state.docs, enumerable: false }); Object.defineProperty(r, "pool", { value: { verbs: [...state.verbs] }, enumerable: false });
  return r;
}

// ---------------------------------------------------------------------------------------------------------------- the hunt, with a memory in the environment

/** what was asked, as a key the environment can hold a trail under: the relation, the kind, and the names, before any source has had a say */
export const huntHead = (v) => `ask:${v?.relation?.lemma ?? "-"}:${v?.admits ?? "-"}:${(v?.anchors ?? []).map((a) => a.tokens.join(" ")).join("+")}`;
const routeOf = (e) => `${e.source}|${e.title}|${e.section ?? ""}`;

/**
 * huntVoid(v, { sources, read, split, trails, ... }) -> { ...hunt, head, routes, via }
 *   trails  a trail store (trail-store.mjs): the environment this hunt reads before it spends a request and writes after it succeeds.
 * A man with a notebook looks in the notebook first: the page and section that settled this question before are tried first, alone, and if they settle
 * it again that is the answer (via: "trail"), with one request and not seven. If they do not, he hunts as if he had never looked, and what he finds leaves a
 * new trail; the old one is never deleted by this file, it evaporates, unless the caller raises an alarm (trails.veto(head, route)) because it was wrong.
 */
async function huntVoidBase(v, opts = {}) {
  const { trails = null, sources = [], now = () => Date.now() } = opts;
  if (!trails || !v?.ok) return huntCore(v, opts);
  const head = huntHead(v), t0 = now();
  // the remembered pages, the one named for the thing asked about first: a trail that reinforces itself drifts toward whatever it already follows (the army-ant mill), so the page that is the subject leads
  const named = (x) => Number(!(v.anchors ?? []).some((an) => namedFor(x[1], an)));
  const remembered = trails.known(head).map((r) => r.split("|")).filter((x) => x.length >= 2).sort((a, b) => named(a) - named(b)).slice(0, 2);
  if (remembered.length) {
    const pseudo = sources.filter((src) => typeof src.page === "function" && remembered.some(([n]) => n === src.name)).map((src) => ({ name: src.name, exists: src.exists, find: async (_v, o) => (await Promise.all(remembered.filter(([n]) => n === src.name).map(([, title]) => src.page(title, o)))).filter(Boolean) }));
    if (pseudo.length) {
      const r = await huntCore(v, { ...opts, sources: pseudo });
      if (r.unique) { const routes = [...new Set(r.answer.evidence.map(routeOf))]; for (const x of routes) trails.deposit(head, x, true, now() - t0); return { ...r, head, routes, via: "trail", trail: [{ step: "trail", used: remembered.map((x) => x.join("|")) }, ...r.trail] }; }
    }
  }
  const r = await huntCore(v, opts), routes = r.unique ? [...new Set(r.answer.evidence.map(routeOf))] : [];
  for (const x of routes) trails.deposit(head, x, true, now() - t0);
  return { ...r, head, routes, via: "hunt" };
}

/**
 * huntVoid(v, { ..., equivalents }) — THE RELATION STAND-IN. A man with a notebook who is asked who "founded" something and reads "Genghis Khan established the Mongol Empire" does not say the notebook is
 * silent. When the exact relation finds no answer, and the caller injects `equivalents(lemma, pool) -> [{ verb, similarity, near_miss }]` (organs/verb-equivalents.js over a frozen embedder; async, so it is
 * the caller's, not this file's), the verbs of the sentences that carry every anchor are the pool, and the hunt is run again under each near verb (the same documents, already fetched): a near verb stands
 * in only WITHIN A DMD: the answers under every near verb that has one must be the same (organs/verb-equivalents.js standsIn); different answers pick none and are listed, an answer under a near miss is said beside the
 * answer and never decides. The exact verb is always tried first; nothing here replaces an answer the exact verb found. The trail says what was done: { step: "relation_stand_in", asked, near, verdict, readAs, agreed, also }.
 */
export async function huntVoid(v, opts = {}) {
  const r = await huntVoidBase(v, opts), eq = opts.equivalents;
  if (r.unique || typeof eq !== "function" || !v?.ok || v.relation?.kind !== "verb" || !(r.pool?.verbs?.length)) return r;
  const { standsIn } = await import("./verb-equivalents.js"), asked = v.relation.lemma;
  let near = []; try { near = (await eq(asked, r.pool.verbs.filter((x) => x !== asked))) ?? []; } catch (e) { r.trail.push({ step: "relation_stand_in", asked, gap: { kind: "equivalents_unavailable", why: String(e?.message ?? e).slice(0, 100) } }); return r; }
  if (!near.length) return r;
  const memo = (opts.sources ?? []).map((src) => ({ ...src, exists: undefined, page: undefined, find: async () => r._docs?.get(src.name) ?? [] })), ran = new Map();
  const asUnder = async (lemma) => { if (!ran.has(lemma)) ran.set(lemma, await huntVoidBase({ ...v, relation: { ...v.relation, lemma } }, { ...opts, trails: null, equivalents: null, sources: memo })); const r2 = ran.get(lemma); return r2.unique ? [low(r2.answer.answerText ?? r2.answer.answer)] : null; };
  const d = await standsIn(near, asUnder), step = { step: "relation_stand_in", asked, near: near.map((x) => ({ verb: x.verb, similarity: x.similarity, near_miss: !!x.near_miss })), verdict: d.verdict, readAs: d.chosen?.verb ?? null, agreed: d.agreeing, also: d.alsoSays };
  if (d.verdict === "same") { const best = ran.get(d.chosen.verb); return { ...best, trail: [...r.trail, step, ...best.trail], via: r.via ?? "hunt", readAs: d.chosen.verb, alsoSays: d.alsoSays }; }
  if (d.verdict === "other") return { ...r, trail: [...r.trail, step], gap: { kind: "several_fill_the_void", detail: `under near verbs the answers differ: ${d.answers.map((a) => `“${a.verb}” → ${a.answer.join(" / ")}`).join("; ")}; none is picked` } };
  r.trail.push(step); return r;
}
