// carried-denial.mjs — A DENIAL WITH NO DENYING WORD: "Smith declined to paint the mural". The reader marks nothing there, because no word of it is a negative one.
// Smell nominates: the clause of the denying word alone (clauseOf), embedded by a frozen local model, on the denying side of a direction learned from pairs (tables/denial-direction.json). It decides nothing.
// The dictionary decides: the verb over the one asked about has a definition that says "not" (a particle the codec marks as denying: never "out of nothing"). Which words deny is the codec's.
// Measured (reading/negation-senses/RESULT.md, FRESH-REAL, 220 labelled places the dictionary offers in real library text): it accepts 55 of 61 denials and 5 of 159 others. Given the whole sentence instead, 36 and 12.
// TYPED GAPS: English only; denials the dictionary never offers are not counted above; "refused at first, and later did" is not told apart, so this only withholds support, never disputes.
import fs from "node:fs"; import { pathToFileURL } from "node:url";
const TABLE = new URL("../../../tables/denial-direction.json", import.meta.url), URL_ = () => (process.env.OLLAMA_URL ?? "http://127.0.0.1:11434").replace(/\/$/, "");
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
/** denialSmell() -> { of(texts) -> [boolean] } | { gap }: the frozen model must be the one the direction was learned with */
export async function denialSmell({ table = JSON.parse(fs.readFileSync(TABLE, "utf8")), url = URL_() } = {}) {
  try {
    const m = ((await (await fetch(`${url}/api/tags`, { signal: AbortSignal.timeout(3000) })).json()).models ?? []).find((x) => x.name === table.model);
    if (m?.digest !== table.digest) return { gap: `no smell of denial: ${table.model} here is not the model the direction was learned with` };
  } catch { return { gap: "no smell of denial: the local embedding model did not answer" }; }
  return { by: `${table.model} ${table.digest.slice(0, 12)}`, of: async (texts) => { const out = []; for (let i = 0; i < texts.length; i += 32) { const r = await (await fetch(`${url}/api/embed`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model: table.model, input: texts.slice(i, i + 32).map((t) => table.prefix + t) }), signal: AbortSignal.timeout(60000) })).json(); if (!r.embeddings) throw new Error("the embedding model gave nothing"); for (const v of r.embeddings) out.push(dot(v, table.v) / Math.hypot(...v) > table.mid); } return out; } };
}
/** definesDenial({ lexicon, denies }) -> (lemma, upos) -> the word's own definition that says "not", or null. Definitions are not followed into the words they use: two steps on, nearly every verb "denies" (17 of 24 that do not) */
export function definesDenial({ lexicon, denies }) {
  return (lemma, upos) => { const pos = { VERB: "verb", ADJ: "adj" }[upos], l = String(lemma).toLowerCase(); if (!pos) return null;
    for (const e of (lexicon?.get(l) ?? []).filter((x) => x.pos === pos)) for (const s of e.senses) if (String(s.gloss ?? "").toLowerCase().split(/[^\p{L}'’]+/u).some((w) => w && denies(w))) return `${l}: ${s.gloss}`; // regex-ok: the words of a definition
    return null; };
}
const APART = new Set(["advcl", "conj", "cc", "parataxis", "acl", "ccomp", "csubj", "appos", "discourse", "vocative", "punct", "list", "dislocated"]);
/** clauseOf(text, rows, id) -> the words of the clause that word heads, in order, as a sentence of its own: other clauses, joined clauses and asides are left out */
export function clauseOf(text, rows, id) {
  const kept = new Set([id]); for (let more = true; more;) { more = false; for (const r of rows) if (!kept.has(r.id) && kept.has(r.head) && !APART.has(String(r.deprel).split(":")[0]) && !(r.deprel === "mark" && r.head === id)) { kept.add(r.id); more = true; } }
  const w = rows.filter((r) => kept.has(r.id)).map((r) => (text.slice(r.start, r.end) === r.form ? { s: text.slice(r.start, r.end), a: r.start, b: r.end } : { s: r.form, a: -1, b: -2 })), said = w.map((x, i) => (i && !(x.a >= 0 && x.a === w[i - 1].b) ? " " : "") + x.s).join("");
  return `${said.charAt(0).toUpperCase()}${said.slice(1)}.`;
}
/** carriedOver(rows, verb, defines) -> [{ over, subject, because }]: each place `verb` hangs (xcomp) under a word that denies it by definition, and whose doing is denied. A place with a denying word of its own is left to the reader */
export function carriedOver(rows, verb, defines) {
  const neg = (id) => rows.some((r) => r.head === id && (String(r.feats).includes("Polarity=Neg") || String(r.feats).includes("PronType=Neg"))), out = [];
  for (const r of rows) { if (String(r.lemma).toLowerCase() !== String(verb).toLowerCase() || r.deprel !== "xcomp" || r.upos !== "VERB") continue; // what is denied is a doing
    const over = rows.find((x) => x.id === r.head); if (!over || neg(over.id) || neg(r.id)) continue;
    const because = defines(over.lemma, over.upos), subject = rows.find((x) => x.head === over.id && x.deprel === "nsubj"); if (because && subject) out.push({ over: over.form, at: over.id, subject: subject.id, name: subject.form, because }); }
  return out;
}
