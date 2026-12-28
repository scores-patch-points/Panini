// clause-positions.js — WHERE A CLAUSE SITS on the cube's three cuts, when a mark says, with every annotation kept beside it.
//   partWhole (one per referent)  partial | holonic | holistic
//   modality                      actual | possible | both
//   view                          inside | outside | both
// null = no mark says ("not said"), which is not "both". Each position names the rows and marks that gave it, so a mapping can be taken apart and redone.
// `annotations` is the record's own CoNLL-U lines, every one, verbatim: a position is an addition to them, never a replacement.
// The sorting of marks into positions is a judgement (2026-12-27), not measured. Two choices are open to redoing from `from`: annotators tag a habit inside the
// indicative, and here it is "both"; middle and reflexive voice (the doer inside the doing) share the view cut with framing (said by someone else).
import { clauseRespects, rowsOfRecord } from "./clause-respects.js";

const val = (r, k) => (String(r?.feats ?? "").split("|").find((f) => f.startsWith(`${k}=`)) ?? "").slice(k.length + 1).split(",").filter(Boolean);
const dep = (r) => String(r.deprel).split(":")[0];
const at = (value, hits) => ({ value, from: hits.map(([r, mark]) => ({ id: r.id, mark })) });
const hits = (rows, key, values) => rows.flatMap((r) => val(r, key).filter((v) => values.includes(v)).map((v) => [r, `${key}=${v}`]));

export function clausePositions(clause, record, opts = {}) {
  const rows = rowsOfRecord(record), byKey = new Map(rows.map((r) => [r.key, r]));
  const pred = clause.meaning.arcs.find((a) => !a.from)?.to, f = byKey.get(pred);
  if (!f) return null;
  const kids = (r) => rows.filter((k) => k.head === r.id), said = [f, ...kids(f).filter((k) => ["aux", "cop"].includes(dep(k)))];
  const R = clauseRespects(clause, record, { ...opts, all: true });

  const habit = [...hits(said, "Aspect", ["Hab"]), ...hits(said, "Mood", ["Gen"])];
  const unreal = [...hits(said, "Mood", ["Cnd", "Pot", "Sub", "Jus", "Opt", "Des", "Nec", "Adm", "Imp"]), ...hits(said, "Tense", ["Fut"])];
  const modality = habit.length ? at("both", habit)
    : R?.force === "unrealised" ? at("possible", unreal.length ? unreal : said.map((r) => [r, "a helper with no mood"]))
    : R?.force === "stated" ? at("actual", hits(said, "Mood", ["Ind"])) : at(null, []);   // "asked" is not a mood: left unsaid

  const middle = [...hits(said, "Voice", ["Mid", "Rcp"]), ...hits([...said, ...kids(f)], "Reflex", ["Yes"])];
  const view = middle.length ? at("both", middle)
    : R?.frame === "framed" ? at("inside", [[f, "framed"]]) : R?.frame === "open" ? at("outside", [[f, "open"]]) : at(null, []);

  const partWhole = clause.meaning.arcs.filter((a) => a.from === pred && byKey.has(a.to)).map((a) => {
    const r = byKey.get(a.to), own = [r, ...kids(r).filter((k) => ["det", "amod", "nummod"].includes(dep(k)))];
    const found = [["holonic", hits([r], "Number", ["Coll"])], ["holistic", hits(own, "PronType", ["Tot"])], ["partial", [...hits([r], "Case", ["Par"]), ...hits(own, "PronType", ["Ind"])]]].filter(([, h]) => h.length);
    // two different marks on one referent ("some of them all") are not settled here
    return { key: a.to, karaka: a.panini ?? null, ...(found.length === 1 ? at(...found[0]) : at(null, found.flatMap(([, h]) => h))) };
  });

  return { predicate: pred, modality, view, partWhole, annotations: record.surface.lines };
}
