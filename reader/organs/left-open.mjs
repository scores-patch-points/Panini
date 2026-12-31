// reader/organs/left-open.mjs: WHAT SOMEBODY ELSE IS TOLD OF SAYING, AND WHAT IT WAS IS NOT YET SAID (the owner, 2026-12-30: "falsify that it can detect the context of what the person is implying"; it could not: with the
// talk before taken away nothing changed). "What the group of men were shouting as they ran": the next thing said is what they shouted, and not the speaker's own call. A void, and what fills it; no mark of quotation is needed.
//   leftOpen(rows, { saying }) -> { doing: row id, by: row id | null } | null     rows: one sentence's, of any language's reader; saying(lemma) -> bool
//     by the rows alone: a doing of saying by another than the one speaking, with nothing said for what was said (no thing, no clause; or only a word that asks or leaves it unnamed: "what", "something");
//     or any doing of another's whose thing is so unnamed ("someone's sprayed something across the door").
//   sayingBy({ meanings, english, verbs }) -> (lemma) -> bool     a doing the reader's own table has as one of saying, or that the dictionary explains by one (rufen: "to call out, to shout"), any language
// TYPED GAPS: a noun that names what was said ("a line", "a leaflet") leaves nothing open here; one speaking of himself as another; whether the speaker goes along with what the other said.
const kin = (r) => String(r.deprel).split(":")[0], has = (r, f, v) => new RegExp(`(^|\\|)${f}=(${v})(\\||$)`).test(r.feats ?? ""); // regex-ok: a feature column of the reader's own rows
const unnamed = (r) => r.upos === "PRON" && has(r, "PronType", "Int|Ind");
export function leftOpen(rows, { saying }) {
  const kids = (r) => rows.filter((x) => x.head === r.id), up = (r) => rows.find((x) => x.id === r.head);
  const who = (v, d = 0) => { const s = kids(v).find((x) => kin(x) === "nsubj"); if (s) return s; const g = up(v); if (!g || d > 3) return null; if (kin(v) === "xcomp") return kids(g).find((x) => ["obj", "iobj"].includes(kin(x)) && !unnamed(x)) ?? who(g, d + 1); return kin(v) === "conj" ? who(g, d + 1) : null; }; // who is made to do it, else who does what it hangs on
  for (const v of rows) { if (v.upos !== "VERB" || has(v, "Mood", "Sub|Imp|Opt|Jus|Des")) continue; /* a wish or a command is itself a call, and tells of nobody's */ const s = who(v); if (s && has(s, "PronType", "Neg")) continue; if ((s ? s : v) && has(s ?? v, "Person", "1|2")) continue; if (!s && !has(v, "Person", "3")) continue;
    const K = kids(v), obj = K.find((x) => kin(x) === "obj"), clause = K.find((x) => ["ccomp", "parataxis"].includes(kin(x)) || (kin(x) === "xcomp" && x.upos !== "VERB")), asks = clause && kids(clause).some((x) => ["nsubj", "obj"].includes(kin(x)) && has(x, "PronType", "Int"));
    const around = K.some((x) => unnamed(x) && ["obj", "nsubj"].includes(kin(x)) && x !== s);
    if ((obj && unnamed(obj)) || around) return { doing: v.id, by: s?.id ?? null };
    if (saying(String(v.lemma ?? v.form).toLowerCase()) && !obj && (!clause || asks)) return { doing: v.id, by: s?.id ?? null }; }
  return null;
}
const MEANT = 3, LEAST = 4; // DECLARED: so many meanings are looked at; the shortest doing looked for inside a longer one ("hinterherrufen": rufen)
export function sayingBy({ meanings, english, verbs }) {
  const memo = new Map(), told = (S) => S.filter((s) => s.pos === "verb" && s.glosses?.length).slice(0, MEANT).flatMap((s) => s.glosses.at(-1).replace(/\([^)]*\)/g, " ").split(/[;,]| or /)).map((p) => p.trim().toLowerCase().match(/^(?:to )?(\p{L}+)/u)?.[1]).filter(Boolean); // regex-ok: the dictionary's own marks and its "to"
  const one = (w) => { let S = meanings(w).filter((s) => s.pos === "verb"); for (let i = 1; !S.length && w.length - i >= LEAST; i++) S = meanings(w.slice(i)).filter((s) => s.pos === "verb"); if (S.length && !S.some((s) => s.glosses?.length) && S[0].of?.length) S = meanings(S[0].of[0]); const T = told(S); return T.some((g) => verbs.has(g)) || T.some((g) => told(english(g)).slice(0, 1).some((x) => verbs.has(x))); };
  return (w) => { if (!memo.has(w)) memo.set(w, one(w)); return memo.get(w); };
}
