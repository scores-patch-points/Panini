// adapters/text/said-about.js — WHAT A SENTENCE SAYS ABOUT AN ASKED SLOT: who it names as doer (or what year), at which level it says it, whether it denies it, and whether it gives a reason.
// Every reading is kept with its level; which levels count as evidence is not grammar and is decided by the caller.
// TYPED GAPS: English -er/-or/-r for a noun made from the verb; "before" is the only mark of priority read; the reason cue words are typed.
import { karakaRows } from "./karaka-total.mjs";
const low = (s) => String(s ?? "").toLowerCase();
const plain = (s) => low(s).normalize("NFKD").replace(/\p{M}/gu, ""); // regex-ok: unicode accent marks on a name's letters, not language
function subtree(rows, id) { const u = new Set([id]); for (let more = true; more;) { more = false; for (const r of rows) if (u.has(r.head) && !u.has(r.id)) { u.add(r.id); more = true; } } return rows.filter((r) => u.has(r.id)).sort((a, b) => a.id - b.id); }
const nameAt = (rows, head) => rows.filter((r) => r.id === head.id || (r.head === head.id && (r.deprel === "flat" || r.deprel === "compound" || r.deprel.startsWith("flat")) && r.upos === "PROPN")).sort((a, b) => a.id - b.id).map((r) => r.form).join(" ");
const yearOf = (rows) => rows.find((r) => r.upos === "NUM" && r.form.length === 4 && Number(r.form) > 500 && Number(r.form) < 2200);
/** every way one sentence may say who (or when): kept with its level; the levels above weigh them */
export function readings(rows, shape) {
  const out = [], mentions = (r) => subtree(rows, r.id).map((x) => plain(x.form)), whole = (ws) => shape.words.every((w) => ws.includes(w));
  const propn = (r) => r && r.upos === "PROPN" && !shape.words.includes(plain(r.form));
  if (shape.kind === "who" && shape.verb === "be") { // who IS the thing described: a name equated with it
    const denied = (id) => rows.some((r) => r.head === id && (String(r.feats).includes("Polarity=Neg") || String(r.feats).includes("PronType=Neg")));
    for (const t of rows.filter((r) => plain(r.form) === shape.head)) {
      const mine = subtree(rows, t.id).filter((x) => !(x.head === t.id && (x.deprel === "nsubj" || x.deprel === "cop" || x.deprel === "appos"))).map((x) => plain(x.form));
      if (!shape.words.every((w) => mine.includes(w))) continue;
      const up = rows.find((r) => r.id === t.head), cop = (id) => rows.some((r) => r.head === id && r.deprel === "cop");
      // naming by position alone ("Robert Wadlow, the tallest man") holds across a comma or nothing; a bar, a dash or an "and" between them is no naming
      const beside = (o) => !rows.some((r) => r.id > Math.min(o.id, t.id) && r.id < Math.max(o.id, t.id) && (r.upos === "CCONJ" || ((r.upos === "PUNCT" || r.upos === "SYM") && r.form !== ",")));
      const who = [cop(t.id) && rows.find((r) => r.head === t.id && r.deprel === "nsubj" && propn(r)), t.deprel === "nsubj" && up && cop(up.id) && propn(up) && up, rows.find((r) => r.head === t.id && r.deprel === "appos" && propn(r) && beside(r)), t.deprel === "appos" && up && propn(up) && beside(up) && up].find(Boolean);
      if (who) out.push({ name: nameAt(rows, who), level: "clause", denies: denied(t.id) || denied(who.id) });
    }
  } else if (shape.kind === "who") {
    // referents in their roles, as Panini marks them: who did (kartṛ) the asked doing (kriyā) to the asked thing (karman)
    const marked = karakaRows(rows, { stem: shape.stem ?? "eng" }), R = marked.rows ?? marked, role = (r) => r?.karaka ?? r?.label ?? r?.panini;
    const about = (r) => !!r && mentions(r).includes(shape.head ?? shape.words.at(-1));
    const named = (d) => (!d ? null : propn(d) ? d : rows.find((r) => r.head === d.id && (r.deprel === "appos" || r.deprel.startsWith("flat")) && propn(r)) ?? null);
    for (const m of R.filter((r) => low(r.lemma) === shape.verb)) {
      const v = rows.find((r) => r.id === m.id), kids = R.filter((r) => r.head === m.id), of = (k) => rows.find((r) => r.id === kids.find((x) => role(x) === k)?.id);
      // the thing acted on: the verb's karman, or the noun the verb describes ("Guernica, painted by Picasso")
      const object = of("karman") ?? (role(m) === "viśeṣaṇa" ? rows.find((r) => r.id === v.head) : null);
      const agent = named(of("kartṛ"));
      if (agent && about(object)) out.push({ name: nameAt(rows, agent), group: String(agent.feats).includes("Number=Plur"), level: inHeading(rows, agent) ? "near" : "clause", denies: rows.some((r) => r.head === v.id && (String(r.feats).includes("Polarity=Neg") || String(r.feats).includes("PronType=Neg"))) });
    }
    // "Picasso's Guernica", "Guernica by Picasso": the two are put together, but no one is said to have done anything
    for (const t of rows.filter((r) => plain(r.form) === shape.words.at(-1))) for (const d of rows.filter((r) => r.head === t.id || (r.head === t.head && t.deprel === "compound"))) if ((d.deprel === "nmod:poss" || d.deprel.startsWith("nmod")) && propn(d) && !out.length) out.push({ name: nameAt(rows, d), level: "by-phrase" });
    // "director Steven Spielberg", "That director was Steven Spielberg": a noun made from the verb, naming who. TYPED GAP: English -er/-or/-r endings, checked on the lemma.
    const agent = [`${shape.verb}er`, `${shape.verb}or`, `${shape.verb}r`];
    for (const nn of rows.filter((r) => r.upos === "NOUN" && agent.includes(low(r.lemma)))) {
      const head = rows.find((r) => r.id === nn.head), next = rows.find((r) => r.id === nn.id + 1);
      if (next && propn(next)) { const run = []; for (let i = next.id; rows.find((r) => r.id === i)?.upos === "PROPN"; i += 1) run.push(rows.find((r) => r.id === i).form); out.push({ name: run.join(" "), level: "role" }); continue; }
      for (const d of [head, ...rows.filter((r) => r.head === nn.id)]) if (d && propn(d) && (d === head ? ["compound", "appos", "nmod", "nsubj"].includes(nn.deprel) || nn.deprel === "root" : ["appos", "flat", "nsubj", "compound", "nmod:poss"].includes(d.deprel) && d.deprel !== "nmod:poss")) out.push({ name: nameAt(rows, d), level: "role" });
    }
    if (!out.length) for (const r of rows.filter((x) => propn(x) && x.deprel !== "flat" && x.deprel !== "compound")) out.push({ name: nameAt(rows, r), level: "near" });
  } else {
    const y = yearOf(rows), verb = rows.some((r) => low(r.lemma) === shape.verb);
    if (y) out.push({ name: y.form, level: verb ? "clause" : "near" });
  }
  return out;
}
const CUE_MARK = ["because", "since"], CUE_CASE = ["because", "due", "from", "of"], CUE_WORD = ["cause", "response", "inspire", "protest", "reaction"]; // TYPED GAP: typed cue words; "his death" is not read as "he died"
export function reasons(rows, verb) {
  const acts = rows.filter((r) => low(r.lemma) === verb); if (!acts.length) return 0;
  let score = 0;
  for (const v of acts) for (const k of rows.filter((r) => r.head === v.id)) {
    const marks = rows.filter((r) => r.head === k.id && (r.deprel === "mark" || r.deprel === "case")).map((r) => low(r.lemma));
    if (k.deprel === "advcl" && marks.some((m) => CUE_MARK.includes(m))) score = Math.max(score, 3);
    else if (k.deprel.startsWith("obl") && marks.some((m) => CUE_CASE.includes(m))) score = Math.max(score, 2);
    else if (k.deprel === "advcl" && marks.includes("to")) score = Math.max(score, 1);
  }
  return Math.max(score, rows.some((r) => CUE_WORD.includes(low(r.lemma))) ? 2 : 0);
}
/** is row `r` inside a heading: the stretch around it (bounded by any mark but a comma) has three or more words of four letters or more, every one capitalised. A heading names things; it does not say who did them.
 *  TYPED GAP: "three" and "four letters" are typed; a sentence written All In Capitals is taken for a heading. */
export function inHeading(rows, r) {
  const edge = (x) => (x.upos === "PUNCT" || x.upos === "SYM") && x.form !== ",";
  const all = [...rows].sort((a, b) => a.id - b.id), at = all.findIndex((x) => x.id === r.id); let from = at, to = at;
  while (from > 0 && !edge(all[from - 1])) from -= 1;
  while (to < all.length - 1 && !edge(all[to + 1])) to += 1;
  const long = all.slice(from, to + 1).filter((x) => [...x.form].length >= 4 && x.form.toLowerCase() !== x.form.toUpperCase());
  return long.length >= 3 && long.every((x) => [...x.form][0] !== [...x.form][0].toLowerCase());
}
const base = (d) => String(d ?? "").split(":")[0];
/** "before X" set against the named one -> true, only when what happens before them is done to or at the asked thing. `last` is the name's last word, accents off; `thing` the asked thing's head word */
export const putsBefore = (rows, last, thing = null) => rows.some((r) => {
  if (low(r.form) !== "before") return false;
  const named = rows.find((h) => (h.id === r.head || h.head === r.head) && plain(h.form) === last);
  if (!named) return false;
  if (!thing) return true;
  const phrase = rows.find((h) => h.id === r.head), governor = phrase && rows.find((h) => h.id === phrase.head);
  if (!governor) return false;
  // the thing is what was acted on or where: the word the phrase hangs from, or reached from the verb by object, place or passive subject; never through a doer, never as part of something else's name
  const reached = (h, seen = 0) => plain(h.form) === thing || (seen < 2 && rows.some((c) => c.head === h.id && c.id !== phrase.id && (["obj", "obl", "advmod"].includes(base(c.deprel)) || c.deprel === "nsubj:pass") && reached(c, seen + 1)));
  return reached(governor);
});
/** the doing `verb` is denied in this sentence, and it is the doing to the asked thing: what is denied is done to it (or the object is a pronoun or unsaid and the named one is the doer) */
export const deniesDoing = (rows, verb, thing = null, last = null) => rows.some((r) => {
  if (low(r.lemma) !== verb) return false;
  const kids = rows.filter((c) => c.head === r.id);
  if (!kids.some((c) => String(c.feats).includes("Polarity=Neg") || String(c.feats).includes("PronType=Neg"))) return false;
  if (!thing) return true;
  const done = kids.find((c) => base(c.deprel) === "obj" || c.deprel === "nsubj:pass");
  if (done && done.upos !== "PRON") return plain(done.form) === thing || rows.some((c) => c.head === done.id && base(c.deprel) === "flat" && plain(c.form) === thing);
  const doers = kids.filter((c) => base(c.deprel) === "nsubj" || c.deprel === "obl:agent").flatMap((d) => [d, ...rows.filter((c) => c.head === d.id)]);
  const up = rows.find((h) => h.id === r.head);
  return !!last && (doers.some((d) => plain(d.form) === last) || (!doers.length && !!up && plain(up.form) === last));
});
