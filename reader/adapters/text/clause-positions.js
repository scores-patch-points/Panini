// clause-positions.js — WHERE A UNIT SITS on the cube's three cuts, and how that is known.
//   partWhole (one per referent)  partial | holonic | holistic
//   modality                      actual | possible | both
//   view                          inside | outside | both
// Every position carries `basis`: "marked" (a mark says it), "inferred" (read off the grammar with no mark that says it), "unsaid" (value null). Unsaid is not "both",
// and nothing is filled in by default. "outside" is MARKED where a language marks what the speaker saw for themselves (Evident=Fh), and INFERRED for a plain statement
// standing on its own, given to no one (the meaning shows it; no mark does). Evident=Nfh (heard or worked out) is "inside".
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

const PACK_OF = { eng: "en", spa: "es", fra: "fr", deu: "de", jpn: "ja" };
const val = (r, k) => (String(r?.feats ?? "").split("|").find((f) => f.startsWith(`${k}=`)) ?? "").slice(k.length + 1).split(",").filter(Boolean);
const dep = (r) => String(r.deprel).split(":")[0];
const pos = (value, basis, found = []) => ({ value, basis: value == null ? "unsaid" : basis, from: found.map(([r, mark]) => ({ id: r.id, mark })) });
const hits = (rows, key, values) => rows.flatMap((r) => val(r, key).filter((v) => values.includes(v)).map((v) => [r, `${key}=${v}`]));
const UNREAL = ["Cnd", "Pot", "Sub", "Jus", "Opt", "Des", "Nec", "Adm", "Imp"];
// a "-self" word that only stresses someone ("he did it himself") fills no place in the doing
const fillsAPlace = (r) => ["obj", "iobj", "obl", "obl:arg"].includes(r.deprel) || dep(r) === "expl";
const recordAt = (record) => ({ source: record.source ?? null, sentId: record.sentId ?? null });

/** the rows of a sentence, with what is shared by every clause in it */
function sentenceOf(record) {
  const rows = rowsOfRecord(record), byId = new Map(rows.map((r) => [r.id, r]));
  return { rows, byId, byKey: new Map(rows.map((r) => [r.key, r])), kids: (r) => rows.filter((k) => k.head === r.id), quotedIds: quoted(rows), report: PACKS[PACK_OF[record.language] ?? record.language]?.report };
}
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

export function clausePositions(clause, record, { sentence = sentenceOf(record) } = {}) {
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

  const self = [...hits(said, "Voice", ["Mid", "Rcp"]), ...hits([...helpers, ...S.kids(f).filter(fillsAPlace)], "Reflex", ["Yes"])];
  const inQuotes = S.quotedIds.has(f.id), speakers = inQuotes ? speakersOf(S, f) : [];
  const reported = S.rows.filter((k) => dep(k) === "parataxis" && S.report?.has(String(k.lemma).toLowerCase()) && chain.some((h) => h.id === k.head));
  const held = chain.some((h) => dep(h) === "ccomp");
  const seen = hits(said, "Evident", ["Fh"]), hearsay = hits(said, "Evident", ["Nfh"]);
  const view = self.length || speakers.length ? pos("both", "marked", [...self, ...(speakers.length ? [[f, "quoted"], ...speakers.map((r) => [r, "said by"])] : [])])
    : inQuotes || held || reported.length || hearsay.length ? pos("inside", "marked", inQuotes || held || reported.length ? [[f, inQuotes ? "quoted" : held ? "ccomp" : "reported"]] : hearsay)
    : seen.length ? pos("outside", "marked", seen)
    // a plain statement on its own: stated, not asked, hung under nothing that could hold it
    : modality.value === "actual" && !bound ? pos("outside", "inferred", [[f, "a plain statement given to no one"]]) : pos(null);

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

  return { predicate: pred, at: { ...recordAt(record), row: f.id }, asked, modality, view, partWhole, suggests };
}

/** what a set of clauses took, per cut: how many at each value, unsaid counted */
function holds(clauses) {
  const n = { modality: {}, view: {}, partWhole: {} }, add = (cut, p) => (n[cut][p.value ?? "unsaid"] = (n[cut][p.value ?? "unsaid"] ?? 0) + 1);
  for (const c of clauses) { add("modality", c.modality); add("view", c.view); for (const x of c.partWhole) add("partWhole", x); }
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
      for (const c of run.clauses) if (by && c.view.value === "inside" && c.view.from.some((h) => h.mark === "quoted")) c.view = { value: "both", basis: "inferred", from: [...c.view.from, { at: by, mark: "said by, in another sentence" }] };
      quotations.push({ at: run.sentences, view: { value: by ? "both" : "inside", basis: by ? "inferred" : "marked" }, saidBy: by, holds: holds(run.clauses) });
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
