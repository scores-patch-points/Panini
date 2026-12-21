// clause-respects.js — WHAT A CLAUSE COMMITS TO, read from the rows the log already holds. For a clause janus cut, and the record it was cut from:
//   force   stated | asked | unrealised     possible/actual, with asking kept apart from it
//   frame   open | framed                   inside/outside: said in the open, or given as what someone said, thought or was quoted saying
//   many    { kartṛ, karman }: one | many   one/many, for each of the two who took part
// null = no mark says; it is never guessed. Marks: tekne CORNER-MARKS2 (English FRESH n=160, balanced accuracy: force 90%, framed 94% almost all through
// quotation marks, who 84%). Read by UD relation and feature names; the one word list is the pack's reporting verbs, and only for a verb hung on beside
// the clause ("X, Omar said"). Measured here: chain/CLAUSE-RESPECTS-PREREG.md.
// Not marked, so not read: "according to", "probably", "plans to". may, will and must are one value.
import { PACKS } from "./grammar-packs.js";

const UNREAL = new Set(["Cnd", "Pot", "Sub", "Jus", "Opt", "Des", "Nec", "Adm", "Imp"]), MANY = new Set(["Plur", "Dual", "Tri", "Pauc", "Grpa", "Grpl", "Coll"]);
const NOMINAL = new Set(["NOUN", "PROPN", "PRON"]), PACK_OF = { eng: "en", spa: "es", fra: "fr", deu: "de", jpn: "ja" };
const val = (r, k) => (String(r?.feats ?? "").split("|").find((f) => f.startsWith(`${k}=`)) ?? "").slice(k.length + 1) || null;
const dep = (r) => String(r.deprel).split(":")[0];

/** the rows of a record, with the node key each became: record.surface = { lines: CoNLL-U lines, keyOfId } */
export function rowsOfRecord(record) {
  return (record?.surface?.lines ?? []).map((l) => l.split("\t")).filter((c) => /^\d+$/.test(c[0])).map((c) => ({ id: +c[0], form: c[1], lemma: c[2], upos: c[3], feats: c[5] === "_" ? "" : c[5], head: +c[6], deprel: c[7], key: record.surface.keyOfId?.[c[0]] ?? null }));
}

/** ids of the rows inside quotation marks; an unmatched close means the quotation began before this sentence, an unmatched open that it runs on */
function quoted(rows) {
  const inside = new Set(), before = []; let open = false, seen = false;
  for (const r of rows) {
    const opens = "“«".includes(r.form) || r.form === "``", closes = "”»".includes(r.form) || r.form === "''", either = r.form === '"';
    if (opens || (either && !open)) { open = true; seen = true; continue; }
    if (closes || either) { if (!open && !seen) before.forEach((x) => inside.add(x)); open = false; seen = true; continue; }
    if (open) inside.add(r.id); else before.push(r.id);
  }
  return inside;
}

/** withNegators(rows, lang) -> the rows, an adverb the pack lists as a negator carrying Polarity=Neg where the parser left it off (Stanza's GUM marks "not", never
 *  "never": the clause was then held as affirmed). Features the parser did give are not touched. */
export function withNegators(rows, lang) {
  const neg = PACKS[PACK_OF[lang] ?? lang]?.neg; if (!neg) return rows;
  return rows.map((r) => (["ADV", "PART"].includes(r.upos) && dep(r) === "advmod" && !/Polarity=|PronType=Neg/.test(r.feats ?? "") && neg.has(String(r.lemma).toLowerCase())
    ? { ...r, feats: [...String(r.feats ?? "").split("|").filter((f) => f && f !== "_"), "Polarity=Neg"].sort().join("|") } : r));
}

/** clauseRespects(clause, record) -> { force, frame, many, carriers } | null. carriers: nodes that say who said it ("X, Omar said"), the frame and no part of X. null: the clause hangs under a relative, an adverbial or an infinitive, and is not offered. */
export function clauseRespects(clause, record) {
  const rows = rowsOfRecord(record), byId = new Map(rows.map((r) => [r.id, r])), byKey = new Map(rows.map((r) => [r.key, r]));
  const pred = clause.meaning.arcs.find((a) => !a.from)?.to, f = byKey.get(pred);
  if (!f) return null;
  const kids = (r) => rows.filter((k) => k.head === r.id), helpers = (r) => kids(r).filter((k) => ["aux", "cop"].includes(dep(k)));
  let top = f; while (dep(top) === "conj" && byId.has(top.head)) top = byId.get(top.head);
  if (top.head !== 0 && dep(top) !== "ccomp") return null;

  const inside = quoted(rows), here = rows.filter((r) => inside.has(r.id) === inside.has(f.id));
  // a coordinated verb with no helper and no mood of its own shares its head's ("may rise and fall")
  let bearer = f; while (dep(bearer) === "conj" && !helpers(bearer).length && val(bearer, "VerbForm") !== "Fin" && byId.has(bearer.head)) bearer = byId.get(bearer.head);
  const said = [f, ...helpers(bearer)];
  const force = here.some((r) => r.form.includes("?")) ? "asked"
    : said.some((w) => UNREAL.has(val(w, "Mood")) || val(w, "Tense") === "Fut" || (w.upos === "AUX" && val(w, "VerbForm") === "Fin" && !val(w, "Mood"))) ? "unrealised"
    : said.some((w) => val(w, "Mood") === "Ind") ? "stated" : null;

  const report = PACKS[PACK_OF[record.language] ?? record.language]?.report;
  const beside = kids(top).filter((k) => dep(k) === "parataxis" && report?.has(String(k.lemma).toLowerCase()));
  const frame = dep(top) === "ccomp" || inside.has(f.id) || beside.length ? "framed" : "open";

  const many = {};
  for (const a of clause.meaning.arcs.filter((x) => x.from === pred && ["kartṛ", "karman"].includes(x.panini))) {
    const r = byKey.get(a.to); if (!r || !NOMINAL.has(r.upos)) continue;   // a clause in the role ("said that ...") has no number to compare
    const n = val(r, "Number");
    many[a.panini] = kids(r).some((k) => dep(k) === "conj") || MANY.has(n) ? "many" : n === "Sing" ? "one" : null;
  }
  return { force, frame, many, carriers: beside.map((k) => k.key) };
}
