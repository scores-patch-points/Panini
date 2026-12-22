// adapters/text/asked-shape.js — WHAT IS A QUESTION ASKING, read off its rows: who did something, when something happened, or a kind not yet read.
// "where" is declared by the hunt (organs/void-hunt.js, voidOfQuestion): what is named, and the verb that ties the missing place to it.
// TYPED GAPS: askedShape knows the English "who", "when" and "where" only; askedDoer reads "who did X" off PronType=Int in any language whose parser marks it, and does not tell "who" from "what".
import { voidOfQuestion } from "../../organs/void-hunt.js";
const low = (s) => String(s ?? "").toLowerCase();
const plain = (s) => low(s).normalize("NFKD").replace(/\p{M}/gu, ""); // regex-ok: unicode accent marks on a name's letters, not language
function subtree(rows, id) { const u = new Set([id]); for (let more = true; more;) { more = false; for (const r of rows) if (u.has(r.head) && !u.has(r.id)) { u.add(r.id); more = true; } } return rows.filter((r) => u.has(r.id)).sort((a, b) => a.id - b.id); }
/** what a question asks, read off its rows -> { kind: who|when|where|statement|unread|nothing, verb, past, words, head, thing } */
export function askedShape(text, rows) {
  const root = rows.find((r) => r.head === 0);
  const has = (w) => rows.some((r) => low(r.form) === w);
  if (!root) return { kind: "nothing" };
  if (!text.trim().endsWith("?") && !has("who") && !has("when") && !has("where")) return { kind: "statement" };
  const content = (r) => subtree(rows, r.id).filter((x) => x.upos !== "DET" && x.upos !== "PUNCT").map((x) => plain(x.form));
  const phrase = (r) => subtree(rows, r.id).filter((x) => x.upos !== "PUNCT").map((x) => x.form).join(" ");
  if (has("who") && root.upos === "VERB") { const o = rows.find((r) => r.head === root.id && r.deprel === "obj"); if (o) return { kind: "who", verb: low(root.lemma), past: low(root.form), words: content(o), head: plain(o.form), thing: phrase(o) };
    const rest = rows.filter((r) => r.head === root.id && r.upos !== "PUNCT" && low(r.form) !== "who" && r.deprel !== "advmod"); if (rest.length) { const t = rest.flatMap((r) => subtree(rows, r.id)).sort((a, b) => a.id - b.id).filter((r) => r.upos !== "PUNCT"); return { kind: "who", verb: low(root.lemma), past: low(root.form), words: t.filter((r) => r.upos !== "DET").map((r) => plain(r.form)), head: plain(rest[0].form), thing: t.map((r) => r.form).join(" "), repaired: "the title was not read as one object" }; } }
  // a known parser fault, met at the question: "When did the Berlin Wall fall?" comes out with "do" as the verb and "fall" as its object noun
  if (has("when") && low(root.lemma) === "do") { const o = rows.find((r) => r.head === root.id && r.deprel === "obj" && r.upos === "NOUN"), mods = o ? rows.filter((r) => r.head === o.id && r.deprel !== "det") : []; if (o && mods.length) { const t = mods.flatMap((r) => subtree(rows, r.id)).sort((a, b) => a.id - b.id); return { kind: "when", verb: low(o.lemma), words: t.map((x) => plain(x.form)), thing: t.map((x) => x.form).join(" "), repaired: "the verb was parsed as a noun" }; } }
  if (has("when")) { const s = rows.find((r) => r.head === root.id && (r.deprel === "nsubj" || r.deprel === "nsubj:pass")); if (s) return { kind: "when", verb: low(root.lemma), words: content(s), thing: phrase(s) }; }
  if (has("where")) { const v = voidOfQuestion(rows); if (v.ok && v.admits === "place" && v.relation) return { kind: "where", verb: v.relation.lemma, past: low(rows.find((r) => low(r.lemma) === v.relation.lemma)?.form), aux: rows.some((r) => low(r.lemma) === "do" && r.upos === "AUX") ? "did" : "was", words: v.anchors.flatMap((a) => a.tokens.map(plain)), head: plain(v.anchors[0].tokens.at(-1)), thing: v.anchors[0].text }; }
  return { kind: "unread" };
}
/** "who did X" off the marks of a sentence in language `stem` -> the shape, or { gap: "no-object" } */
export function askedDoer(rows, stem) {
  const ask = rows.find((r) => String(r.feats).includes("PronType=Int") && String(r.deprel).startsWith("nsubj"));
  const verb = ask && rows.find((r) => r.id === ask.head), object = verb && rows.find((r) => r.head === verb.id && String(r.deprel).startsWith("obj"));
  if (!object) return { gap: "no-object" };
  const under = new Set([object.id]); for (let more = true; more;) { more = false; for (const r of rows) if (under.has(r.head) && !under.has(r.id)) { under.add(r.id); more = true; } }
  const t = rows.filter((r) => under.has(r.id) && r.upos !== "PUNCT" && !(r.head === object.id && r.deprel === "case")).sort((a, b) => a.id - b.id);
  return { kind: "who", stem, verb: String(verb.lemma).toLowerCase(), past: verb.form, words: t.filter((r) => r.upos !== "DET" && r.upos !== "ADP").map((r) => plain(r.form)), head: plain(object.form), thing: t.map((r) => r.form).join(" ") };
}
