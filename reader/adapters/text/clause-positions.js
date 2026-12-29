// clause-positions.js — WHERE A UNIT SITS on the cube's cuts, and how that is known.
//   partWhole (one per referent)  partial | holonic | holistic
//   modality                      actual | possible | both
//   strength                      partial | holistic: HOW MUCH OF THE POSSIBLE (2026-12-29). Only where modality is possible. "shall", "must", a command: the whole of it (in every
//                                 case); "may", "might": a part of it (in some case). Read from a mood that says which (Nec, Imp, Jus: holistic; Pot: partial; the other unreal moods say
//                                 neither), or from a mood-less helper by its codec's own counted table and the pack's hedge flag (tables/helper-mood.json: a hedge is partial, a helper that
//                                 is no hedge holistic, one whose hedges are unread says nothing). The same cut as partWhole, taken of the clause's own possibility; yes/no is not in it:
//                                 a denial is a sign on a position, so a ban is holistic and denied, and "may not" is partial with a denial whose reach is not settled here.
//                                 The placing is a judgement (owner agreed to several cuts at once, not to this one by name); codecs behave differently, and only English has hedge flags.
//                                 NOT SHOWN OUTSIDE ENGLISH (2026-12-29, rule written first, 17 languages never read for it, the Declaration's bans): strength was said for 0 of 51 bans.
//                                 No mood on those verbs says which, and no codec but English has hedge flags; 17 of the 51 bans sat at "actual" (the word that forbids is a full verb there).
//                                 What is missing is each codec's own count of its demand and permission words, not another rule here.
//   place                         part | holon | whole | alone: is this clause part of another, does it hold others, both, neither
//   number (one per referent)     one | two | three | few | many, only where the word itself marks it. "many" is the plural mark: more than one, or more than two where the language
//                                 also has a mark for two. A plural is never read as two, nor two as many (experiments/one-two-many).
// and two things that are not cuts of their own yet:
//   within     EVERY CONTAINER IT IS PART OF, NAMED: a clause (that it hangs in), words (someone's, `by` whom when that is known), a doing (the doer is also the done-to).
//              This replaces inside/outside (2026-12-28): "inside" is being part of something, so it says nothing until it says of what; "outside" is being part of nothing in view.
//   standpoint witnessed | heard, where a language marks it (Evident=Fh, Nfh)
// Every position carries `basis`: "marked" (a mark says it), "inferred" (read off the grammar with no mark that says it), "unsaid" (value null). Unsaid is not "both",
// and nothing is filled in by default.
// `asked`: a question mark says a question is one (marked); PronType=Int or a helper before its subject suggests it (inferred). None of them is the test: a question can
// stand with no sign at all ("really tho"), so null means "not said", never "not asked". An asked clause has modality unsaid.
// `suggests` holds readings that sit ACROSS words ("men betray": a general habit). They are guesses with a named rule, of unmeasured accuracy, and never replace a position.
// TRANSCLUSION: `at` points at the record in the log and copies nothing; the annotations stay there, all of them.
// UNITS LARGER THAN THE CLAUSE (readingPositions): a sentence, a quotation running over sentences, the whole reading. A unit does not get its position by adding up its
// parts: it `holds` what its parts took, and has a position of its own only where something at its own size says it (the named speaker of a running quotation).
// Which mark goes to which position is a judgement (2026-12-27/28), not measured.
import { rowsOfRecord, quoted } from "./clause-respects.js";
import { PACKS } from "./grammar-packs.js";
import { whole } from "./negators.mjs";
import { quotedStretches, QUOTE_TABLES } from "./quote-frames.js";
import { readFileSync } from "node:fs";
let _helpers; const helperTable = () => { if (_helpers === undefined) { try { _helpers = JSON.parse(readFileSync(process.env.FOLD_HELPER_MOOD || new URL("../../../tables/helper-mood.json", import.meta.url), "utf8")).languages ?? null; } catch { _helpers = null; } } return _helpers; };

const PACK_OF = { eng: "en", spa: "es", fra: "fr", deu: "de", jpn: "ja" };
const val = (r, k) => (String(r?.feats ?? "").split("|").find((f) => f.startsWith(`${k}=`)) ?? "").slice(k.length + 1).split(",").filter(Boolean);
const dep = (r) => String(r.deprel).split(":")[0];
const pos = (value, basis, found = []) => ({ value, basis: value == null ? "unsaid" : basis, from: found.map(([r, mark]) => ({ id: r.id, mark })) });
const hits = (rows, key, values) => rows.flatMap((r) => val(r, key).filter((v) => values.includes(v)).map((v) => [r, `${key}=${v}`]));
const COUNT = { Sing: "one", Dual: "two", Tri: "three", Pauc: "few", Plur: "many" };
/** how many a referent's own word says; two marks at once ("Plur,Sing") settle nothing */
const numberOf = (r) => { const found = hits([r], "Number", Object.keys(COUNT)); return found.length === 1 ? pos(COUNT[val(r, "Number").find((v) => COUNT[v])], "marked", found) : pos(null, null, found); };
const UNREAL = ["Cnd", "Pot", "Sub", "Jus", "Opt", "Des", "Nec", "Adm", "Imp"];
// a "-self" word that only stresses someone ("he did it himself") fills no place in the doing
const fillsAPlace = (r) => ["obj", "iobj", "obl", "obl:arg"].includes(r.deprel) || dep(r) === "expl";
const recordAt = (record) => ({ source: record.source ?? null, sentId: record.sentId ?? null });

/** the rows of a sentence, with what is shared by every clause in it */
function sentenceOf(record) {
  const rows = rowsOfRecord(record), byId = new Map(rows.map((r) => [r.id, r]));
  return { rows, byId, byKey: new Map(rows.map((r) => [r.key, r])), kids: (r) => rows.filter((k) => k.head === r.id), quotedIds: quoted(rows), report: PACKS[PACK_OF[record.language] ?? record.language]?.report };
}
const HELD = new Set(["ccomp", "xcomp", "advcl", "acl", "csubj"]), CLAUSAL = new Set([...HELD, "root", "conj", "parataxis"]);
const headsClause = (S, r) => CLAUSAL.has(dep(r)) && (["VERB", "AUX"].includes(r.upos) || S.kids(r).some((k) => ["aux", "cop"].includes(dep(k))));
/** the clause a held row hangs in: the nearest row above it that heads one */
function holderOf(S, r) { const seen = new Set([r.id]); let h = S.byId.get(r.head); while (h && !seen.has(h.id) && !headsClause(S, h)) { seen.add(h.id); h = S.byId.get(h.head); } return h ?? null; }
/** who the words in quotation marks are given to, from this sentence: the subject of the nearest verb outside them that they hang in, or of a reporting verb hung beside */
function speakersOf(S, f) {
  const seen = new Set(); let h = f, outer = null;
  while (h && !seen.has(h.id)) {
    seen.add(h.id); if (!S.quotedIds.has(h.id)) { outer = h; break; }
    const beside = S.kids(h).find((k) => dep(k) === "parataxis" && !S.quotedIds.has(k.id) && S.report?.has(String(k.lemma).toLowerCase()));
    if (beside) { outer = beside; break; }
    h = S.byId.get(h.head);
  }
  return outer ? S.kids(outer).filter((k) => dep(k) === "nsubj" && !S.quotedIds.has(k.id)) : [];
}

export function clausePositions(clause, record, { sentence = sentenceOf(record), helperTable: given = undefined } = {}) {   // helperTable: the language's entry of tables/helper-mood.json when the caller holds it; else read here
  const S = sentence, pred = clause.meaning.arcs.find((a) => !a.from)?.to, f = S.byKey.get(pred);
  if (!f) return null;
  // a coordinated verb with no helper and no mood of its own shares its head's ("may rise and fall")
  const helping = (r) => S.kids(r).filter((k) => ["aux", "cop"].includes(dep(k)));
  let bearer = f; while (dep(bearer) === "conj" && !helping(bearer).length && !val(bearer, "VerbForm").includes("Fin") && S.byId.has(bearer.head)) bearer = S.byId.get(bearer.head);
  const helpers = helping(bearer), said = [f, ...helpers];
  const chain = []; for (let h = f; h && !chain.includes(h); h = S.byId.get(h.head)) chain.push(h);
  let top = f; while (dep(top) === "conj" && S.byId.has(top.head)) top = S.byId.get(top.head);

  const subject = S.kids(f).find((k) => dep(k) === "nsubj");
  // the mark counts for the clauses on its own side of the quotation marks
  const asksBy = [
    ...S.rows.filter((r) => /[?？؟]/.test(r.form) && S.quotedIds.has(r.id) === S.quotedIds.has(f.id)).map((r) => [r, "question mark"]),
    ...[...said, ...S.kids(f)].filter((r) => val(r, "PronType").includes("Int") && dep(r) !== "det").map((r) => [r, "PronType=Int"]),
    ...helpers.filter((h) => subject && h.id < subject.id && val(h, "VerbForm").includes("Fin")).map((r) => [r, "helper before subject"]),
  ];
  const asked = asksBy.length ? pos(true, asksBy.some(([, m]) => m === "question mark") ? "marked" : "inferred", asksBy) : pos(null);
  const habit = [...hits(said, "Aspect", ["Hab"]), ...hits(said, "Mood", ["Gen"])];
  const unreal = [...hits(said, "Mood", UNREAL), ...hits(said, "Tense", ["Fut"])];
  const bare = said.filter((h) => h.upos === "AUX" && val(h, "VerbForm").includes("Fin") && !val(h, "Mood").length);
  // under "if", "that he ...", a relative and the like, an indicative does not show the thing is so
  const bound = !["root", "ccomp", "parataxis"].includes(dep(top));
  const indicative = hits(said, "Mood", ["Ind"]);
  const modality = habit.length ? pos("both", "marked", habit)
    : asked.value ? pos(null)
    : unreal.length ? pos("possible", "marked", unreal)
    : bare.length ? pos("possible", "inferred", bare.map((r) => [r, "a helper with no mood"]))
    : indicative.length && !bound ? pos("actual", "marked", indicative) : pos(null);

  // how much of the possible: by a mood that says so, else by the mood-less helper's entry in its codec's table
  const H = given === undefined ? helperTable()?.[record.language]?.helpers ?? null : given, flagged = bare.map((r) => [r, H?.[String(r.lemma).toLowerCase()]?.hedge]);
  const all = [...hits(said, "Mood", ["Nec", "Imp", "Jus"]), ...flagged.filter(([, h]) => h === false).map(([r]) => [r, "a helper that is no hedge"])], some = [...hits(said, "Mood", ["Pot"]), ...flagged.filter(([, h]) => h === true).map(([r]) => [r, "a helper the pack takes as a hedge"])];
  const strength = modality.value !== "possible" ? pos(null) : all.length && !some.length ? pos("holistic", all.some(([, m]) => m.startsWith("Mood=")) ? "marked" : "inferred", all) : some.length && !all.length ? pos("partial", some.some(([, m]) => m.startsWith("Mood=")) ? "marked" : "inferred", some) : pos(null, null, [...all, ...some]);

  const self = [...hits(said, "Voice", ["Mid", "Rcp"]), ...hits([...helpers, ...S.kids(f).filter(fillsAPlace)], "Reflex", ["Yes"])];
  const inQuotes = S.quotedIds.has(f.id), speakers = inQuotes ? speakersOf(S, f) : [];
  const reported = S.rows.filter((k) => dep(k) === "parataxis" && S.report?.has(String(k.lemma).toLowerCase()) && chain.some((h) => h.id === k.head));
  const within = [];
  if (HELD.has(dep(top)) && S.byId.has(top.head)) {
    const h = holderOf(S, top) ?? S.byId.get(top.head);
    const by = S.kids(top).filter((k) => dep(k) === "mark" || val(k, "PronType").includes("Rel"));
    within.push({ what: "clause", row: h.id, basis: by.length ? "marked" : "inferred", from: by.length ? by.map((r) => ({ id: r.id, mark: "subordinator" })) : [{ id: top.id, mark: dep(top) }] });
  }
  const teller = (v) => S.kids(v).filter((k) => dep(k) === "nsubj").map((r) => ({ ...recordAt(record), row: r.id }));
  if (inQuotes) within.push({ what: "words", by: speakers.length ? speakers.map((r) => ({ ...recordAt(record), row: r.id })) : null, basis: "marked", from: [{ id: f.id, mark: "quoted" }] });
  else {
    // told without quotation marks: under a verb of telling, or with one hung beside it
    const under = chain.find((h) => dep(h) === "ccomp" && S.report?.has(String(S.byId.get(h.head)?.lemma).toLowerCase())), verb = under ? S.byId.get(under.head) : reported[0];
    if (verb) within.push({ what: "words", by: teller(verb).length ? teller(verb) : null, basis: "inferred", from: [{ id: verb.id, mark: "a verb of telling" }] });
  }
  if (self.length) within.push({ what: "doing", row: f.id, basis: "marked", from: self.map(([r, mark]) => ({ id: r.id, mark })) });
  const parts = S.rows.filter((r) => HELD.has(dep(r)) && holderOf(S, r)?.id === f.id).map((r) => r.id), inClause = within.some((w) => w.what === "clause");
  const place = { value: inClause ? (parts.length ? "holon" : "part") : parts.length ? "whole" : "alone", basis: "inferred", holds: parts };
  const standpoint = hits(said, "Evident", ["Nfh"]).length ? pos("heard", "marked", hits(said, "Evident", ["Nfh"])) : pos(hits(said, "Evident", ["Fh"]).length ? "witnessed" : null, "marked", hits(said, "Evident", ["Fh"]));

  const suggests = [];
  const partWhole = clause.meaning.arcs.filter((a) => a.from === pred && S.byKey.has(a.to)).map((a) => {
    const r = S.byKey.get(a.to), mods = S.kids(r), own = [r, ...mods.filter((k) => ["det", "amod", "nummod"].includes(dep(k)))];
    const found = [["holonic", hits([r], "Number", ["Coll"])], ["holistic", hits(own, "PronType", ["Tot"])], ["partial", [...hits([r], "Case", ["Par"]), ...hits(own, "PronType", ["Ind"])]]].filter(([, h]) => h.length);
    // a bare plural subject of a plain present: the kind, not some and not every one ("men betray")
    if (!found.length && dep(r) === "nsubj" && r.upos === "NOUN" && val(r, "Number").includes("Plur") && !mods.some((k) => ["det", "nummod", "nmod", "acl"].includes(dep(k)))
      && modality.value === "actual" && said.some((w) => val(w, "Tense").includes("Pres")) && !helpers.length)
      suggests.push({ cut: "partWhole", key: a.to, value: "holonic", rule: "bare plural subject of a plain present" }, { cut: "modality", value: "both", rule: "bare plural subject of a plain present" });
    // "three of the students": a number or a pronoun ranged over a noun is some of it (the reader's own `whole`, negators.mjs); "none of" is a denial, not a part
    // only on a counting word or pronoun: `whole` also answers for a verb with a "to …" or "in …" beside it
    const of = !found.length && ["NUM", "PRON", "DET"].includes(r.upos) && !val(r, "PronType").some((t) => ["Neg", "Dem", "Rel", "Int", "Prs"].includes(t)) ? whole(S.rows, r) : null;
    if (of) return { key: a.to, karaka: a.panini ?? null, ...pos("partial", "inferred", [[of, "ranged over"]]) };
    // two different marks on one referent ("some of them all") are not settled here
    return { key: a.to, karaka: a.panini ?? null, ...(found.length === 1 ? pos(found[0][0], "marked", found[0][1]) : pos(null, null, found.flatMap(([, h]) => h))) };
  });

  const number = clause.meaning.arcs.filter((a) => a.from === pred && S.byKey.has(a.to)).map((a) => ({ key: a.to, karaka: a.panini ?? null, ...numberOf(S.byKey.get(a.to)) }));

  return { predicate: pred, at: { ...recordAt(record), row: f.id }, asked, modality, strength, place, within, standpoint, partWhole, number, suggests };
}

/** what a set of clauses took, per cut: how many at each value, unsaid counted */
function holds(clauses) {
  const n = { modality: {}, strength: {}, place: {}, within: {}, standpoint: {}, partWhole: {}, number: {} }, add = (cut, p) => (n[cut][p.value ?? "unsaid"] = (n[cut][p.value ?? "unsaid"] ?? 0) + 1);
  for (const c of clauses) { add("modality", c.modality); add("strength", c.strength); add("place", c.place); add("standpoint", c.standpoint); for (const w of c.within) add("within", { value: w.what }); for (const x of c.partWhole) add("partWhole", x); for (const x of c.number) add("number", x); }
  return n;
}
/** the clauses of a record by its own rows: each verb (or a word with a helper or copula) heading one, with the arcs that leave it. A caller with janus's cut hands that in instead */
export function clausesInRecord(record) {
  const rows = rowsOfRecord(record), heads = ["root", "conj", "ccomp", "xcomp", "advcl", "acl", "csubj", "parataxis"];
  return rows.filter((r) => r.key && heads.includes(dep(r)) && (["VERB", "AUX"].includes(r.upos) || rows.some((k) => k.head === r.id && ["aux", "cop"].includes(dep(k)))))
    .map((r) => ({ meaning: { arcs: [{ from: null, to: r.key }, ...(record.meaning?.arcs ?? []).filter((a) => a.from === r.key)] } }));
}
/** which rows stand in quotation marks, sentence by sentence, by the reader's own tracker: a paragraph's end closes what is open */
function quotedRows(read, paragraphEnds) {
  const texts = read.map(({ record }) => record.surface.text ?? rowsOfRecord(record).map((r) => r.form).join(" "));
  const lang = QUOTE_TABLES[read[0]?.record.language] ? read[0].record.language : null;
  const { stretches } = lang ? quotedStretches(texts, lang, { paragraphEnds: new Set(paragraphEnds) }) : { stretches: [] };
  return read.map(({ record }, i) => {
    const spans = stretches[i]?.spans ?? [], ids = new Set(); let cur = 0;
    for (const r of rowsOfRecord(record)) { const at = texts[i].indexOf(r.form, cur); if (at < 0) continue; cur = at + r.form.length; if (spans.some((q) => at >= q.a && at < q.b)) ids.add(r.id); }
    return { ids, carried: spans.some((q) => q.from === "before"), open: spans.some((q) => q.open) && !paragraphEnds.includes(i), known: !!lang };
  });
}

/** readingPositions([{ record, clauses? }] in reading order, { paragraphEnds? }) -> { clauses, sentences, quotations, reading }. Every unit points at the ones it holds; none replaces them. */
export function readingPositions(read, { paragraphEnds = [] } = {}) {
  const sentences = [], quotations = [], clauses = [], quotes = quotedRows(read, paragraphEnds);
  let run = null;
  const close = () => {
    if (run && run.sentences.length > 1) {
      const one = new Map(run.speakers.map((s) => [`${s.sentId}.${s.row}`, s])), by = one.size === 1 ? [...one.values()][0] : null;
      if (by) for (const c of run.clauses) for (const w of c.within) if (w.what === "words" && !w.by) { w.by = [by]; w.from.push({ at: by, mark: "said by, in another sentence" }); }
      quotations.push({ at: run.sentences, saidBy: by, holds: holds(run.clauses) });
    }
    run = null;
  };
  read.forEach(({ record, clauses: cut = clausesInRecord(record) }, i) => {
    const S = sentenceOf(record), q = quotes[i];
    if (q.known) S.quotedIds = q.ids;
    if (!q.carried) close();
    const mine = cut.map((c) => clausePositions(c, record, { sentence: S })).filter(Boolean);
    clauses.push(...mine);
    sentences.push({ at: recordAt(record), holds: holds(mine), clauses: mine.map((c) => c.at.row) });
    if (q.carried || q.open) {
      run ??= { sentences: [], clauses: [], speakers: [] };
      run.sentences.push(recordAt(record)); run.clauses.push(...mine);
      for (const id of S.quotedIds) for (const s of speakersOf(S, S.byId.get(id))) run.speakers.push({ ...recordAt(record), row: s.id });
    }
    if (!q.open) close();
  });
  close();
  return { clauses, sentences, quotations, reading: { sentences: sentences.length, holds: holds(clauses) } };
}
