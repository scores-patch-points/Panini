// parties.mjs: WHO DID IT, AND TO WHOM, in any language there is a grammar for. Given a name's forms and a doing's forms, one read sentence says whether the one named did that doing or had it done to them, and who stands on the other side.
// "Cain killed Abel" and "Abel killed the king" hold the same two words asked about; only the first answers "who killed Abel?". Read off the ties of the rows (Universal Dependencies), which are the same in every language: no word of any language is listed here.
//   side    "did" | "had it done" | null: null when the two are in one sentence and the ties do not say how they stand to one another. null is not a no.
//   others  the words of those on the other side, as they stand; empty where the sentence names nobody (a passive with no doer, a subject left out)
//   named   whether somebody on the other side is named or told of, and not only pointed at by a pronoun (one like "who", which stands for somebody told of in the same sentence, counts)
//   not     the doing is denied here
// TYPED GAPS: a pronoun on the other side is given as the pronoun; whom it is on is for the reader of the whole stretch. A subject left out of the verb ("lo mató") gives others: [].
const base = (r) => String(r?.deprel ?? "").split(":")[0], low = (s) => String(s ?? "").normalize("NFC").toLowerCase(), feats = (r) => typeof r?.feats === "string" ? r.feats : Object.entries(r?.feats ?? {}).map((x) => x.join("=")).join("|");
/** parties(rows, { names, doings }) -> [{ side, others, named, not, name, doing }]: one for each time the two meet. names, doings: forms, in any casing; a lemma counts as a form */
export function parties(rows, { names, doings }) {
  const N = new Set([...names].map(low)), D = new Set([...doings].map(low)), by = new Map(rows.map((r) => [r.id, r])), kids = (r) => rows.filter((x) => x.head === r.id), is = (S, r) => S.has(low(r.form)) || S.has(low(r.lemma));
  const passive = (v) => /Voice=Pass/.test(feats(v)) || kids(v).some((k) => /:pass$/.test(k.deprel ?? ""));
  /** how a word tied to the doing stands to it */
  const side = (r, v) => { const d = r.deprel ?? ""; if (d === "obl:agent") return "did"; if (base(r) === "nsubj") return /:pass/.test(d) || passive(v) ? "had it done" : "did"; if (base(r) === "obj") return "had it done"; return null; };
  /** one group: the word at its head, and what stands with it as the same or alongside ("Cain and his men", "King Hector", "Hector, the son of Priam") */
  const top = (r) => { let x = r; for (let n = 0; n < 8 && ["flat", "appos", "conj", "compound", "fixed"].includes(base(x)) && by.get(x.head); n++) x = by.get(x.head); return x; };
  const told = (r) => { const S = new Set([r.id]); for (let more = true; more;) { more = false; for (const x of rows) if (S.has(x.head) && !S.has(x.id) && !["acl", "punct", "parataxis", "case", "dep"].includes(base(x))) { S.add(x.id); more = true; } } return rows.filter((x) => S.has(x.id)).map((x) => x.form).join(" "); };
  /** everybody tied to this doing, each with a side: its own words, the noun it is told of ("the man who killed", "the man killed by"), and the subject it shares with the doing it is joined to */
  const tied = (v) => { const out = kids(v).map((k) => ({ r: k, side: side(k, v) })).filter((x) => x.side), h = by.get(v.head);
    if (base(v) === "acl" && h) { const rel = out.findIndex((x) => /PronType=[^|]*Rel/.test(feats(x.r))); if (rel >= 0) out[rel] = { r: h, side: out[rel].side }; else { const S = new Set(out.map((x) => x.side)); if (passive(v)) { if (!S.has("had it done")) out.push({ r: h, side: "had it done" }); } else if (S.has("did") !== S.has("had it done")) out.push({ r: h, side: S.has("did") ? "had it done" : "did" }); } }
    if (["conj", "xcomp"].includes(base(v)) && h && D.size && !out.some((x) => base(x.r) === "nsubj") && !passive(v)) for (const k of kids(h)) if (base(k) === "nsubj" && !/:pass/.test(k.deprel) && !passive(h)) out.push({ r: k, side: "did" });
    return out; };
  const out = [];
  for (const v of rows) { if (!is(D, v)) continue; const T = tied(v), not = kids(v).some((k) => /Polarity=Neg/.test(feats(k)) && ["advmod", "aux", "mark"].includes(base(k))) || /Polarity=Neg/.test(feats(v));
    for (const n of rows) { if (n === v || !is(N, n)) continue; const t = top(n), mine = T.find((x) => x.r === t || x.r === n); out.push({ side: mine?.side ?? null, others: mine ? T.filter((x) => x.side !== mine.side).map((x) => told(x.r)) : [], named: !!mine && T.some((x) => x.side !== mine.side && (x.r.upos !== "PRON" || /PronType=[^|]*Rel/.test(feats(x.r)))), not, name: n.id, doing: v.id }); } }
  return out;
}
