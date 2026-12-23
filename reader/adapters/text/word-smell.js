// word-smell.js: HOW A CANDIDATE SMELLS WHERE THE POINTING WORD STANDS. Evidence for word-links.js, never a ruling (rule 12: smell is nearness only).
//
// Four numbers for each being a pointing word may mean: LEAN (its bare noun nearer "someone" than "something"), BEHAVES (how often this text has it doing things), MENTION (its last naming
// swapped for "someone" and for "something": which sentence stays nearer), SLOT (put where the pointing word stands: how near the sentence stays, against the other candidates).
// The embedder is handed in; nothing here looks for one. Weights come from tables/word-smell.json by feature of the pointing word; a feature it was not taught weighs nothing.
// TYPED GAP: the poles hold seven languages' words, but the two swapped into a sentence are English. OFF unless a reader is handed `wordSmell`.
import { readFileSync } from "node:fs";
import { linkWords } from "./word-links.js";
const base = (d) => String(d ?? "").split(":")[0], lemmaOf = (r) => String(r.lemma ?? r.form).toLowerCase(), noun = (r) => r.upos === "NOUN" || r.upos === "PROPN", dot = (a, b) => { let x = 0; for (let i = 0; i < a.length; i++) x += a[i] * b[i]; return x; }, unit = (a) => { const n = Math.sqrt(dot(a, a)) || 1; return a.map((x) => x / n); };
export const POLES = [["someone", "something"], ["who", "what"], ["a person", "a thing"], ["alguien", "algo"], ["jemand", "etwas"], ["кто-то", "что-то"], ["birisi", "bir şey"]], WIDE = 14, MOST = 6, LEAST = 0.02;
const phrase = (R, k) => R.filter((r, j) => j === k || (r.head === R[k].id && ["flat", "compound"].includes(base(r.deprel)))).map((r) => r.form).join(" ");
const put = (R, k, w) => [...R.slice(Math.max(0, k - WIDE), k).map((r) => r.form), w, ...R.slice(k + 1, k + 1 + WIDE).map((r) => r.form)].join(" ");

/** the features of a pointing word its weights are kept under */
export function facetsOf(r) {
  const d = Object.fromEntries(String(r.feats ?? "").split("|").filter((x) => x.includes("=")).map((x) => x.split("="))), o = ["all", r.upos];
  for (const [k, v] of Object.entries(d)) if (["Person", "Gender", "Number", "Animacy", "PronType", "Reflex", "Poss"].includes(k.split("[")[0])) for (const y of v.split(",")) o.push(`${k}=${y}`);
  o.push("sort " + ["PronType", "Person", "Gender", "Number"].map((k) => d[k] ?? "-").join(" ")); return o;
}

/** smellOf(sentences, { embed, table, ...linkWords options }) -> Map("s.k" -> Map(being -> [lean, behaves, mention, slot])). embed: async (texts) -> vectors */
export async function smellOf(S, { embed, table, links, ...opts }) {
  const L = linkWords(S, { ...opts, ...(links ? { table: links } : {}) }), by = new Map(L.map((l) => [l.s + "." + l.k, l])), key = (c) => by.get(c.s + "." + c.k)?.being ?? (["PRON", "DET"].includes(S[c.s][c.k].upos) ? c.s + "." + c.k : "=" + lemmaOf(S[c.s][c.k]));
  const use = new Map(); for (const R of S) for (const r of R) if (noun(r)) { const x = use.get("=" + lemmaOf(r)) ?? [0, 0, 0]; x[0]++; if (base(r.deprel) === "nsubj") x[1]++; if (r.upos === "PROPN") x[2]++; use.set("=" + lemmaOf(r), x); }
  const asked = new Map(), ask = (t) => { if (!asked.has(t)) asked.set(t, asked.size); return asked.get(t); }, poles = POLES.map((p) => p.map(ask)), jobs = [];
  for (const l of L) {
    const sum = new Map(), pos = new Map(); for (const p of l.possible) { const b = key(p.to); sum.set(b, (sum.get(b) ?? 0) + p.belief); if (!pos.has(b) && noun(S[p.to.s][p.to.k])) pos.set(b, p.to); }
    const R = S[l.s], tail = /Poss=Yes/.test(R[l.k].feats) ? " 's" : "", C = [...sum].filter(([b, v]) => v > LEAST && pos.has(b)).sort((a, b) => b[1] - a[1]).slice(0, MOST); if (!C.length) continue;   // regex-ok: a feature of the parse, not language
    jobs.push({ at: l.s + "." + l.k, own: ask(put(R, l.k, R[l.k].form)), C: C.map(([b]) => { const { s, k } = pos.get(b), M = S[s]; return { b, bare: b[0] === "=" ? ask(b.slice(1)) : null, slot: ask(put(R, l.k, phrase(M, k) + tail)), said: ask(put(M, k, M[k].form)), one: ask(put(M, k, "someone")), thing: ask(put(M, k, "something")) }; }) });
  }
  if (!jobs.length) return new Map(); const V = (await embed([...asked.keys()])).map(unit), d = V[0].map(() => 0); for (const [a, b] of poles) unit(V[a].map((x, i) => x - V[b][i])).forEach((x, i) => { d[i] += x; });
  return new Map(jobs.map((j) => { const near = j.C.map((c) => 20 * dot(V[j.own], V[c.slot])), mean = near.reduce((a, b) => a + b, 0) / near.length;
    return [j.at, new Map(j.C.map((c, i) => { const [n, does, named] = use.get(c.b) ?? [0, 0, 0]; return [c.b, [c.bare != null && named / Math.max(n, 1) < 0.5 ? (dot(V[c.bare], d) - table.mean) / table.sd : 0, 3 * ((does + 0.6) / (n + 2) - 0.3), 20 * (dot(V[c.said], V[c.one]) - dot(V[c.said], V[c.thing])), near[i] - mean]]; }))]; }));
}

/** the evidence linkWords weighs: (sentence, word, being, row) -> log odds to add */
export const evidenceOf = (smelled, table) => (s, k, being, r) => { const x = smelled.get(s + "." + k)?.get(being); if (!x) return 0; let z = 0; for (const f of facetsOf(r)) { const w = table.weights[f]; if (w) z += dot(w, x); } return z; };
export const linkWordsSmelled = async (S, { embed, table, links, ...opts }) => linkWords(S, { ...opts, ...(links ? { table: links } : {}), evidence: evidenceOf(await smellOf(S, { embed, table, links, ...opts }), table) });

/** smellDoor({ url }) -> { embed, table } | { gap }: the table's weights were learned with one embedder, and only that one may be asked */
export async function smellDoor({ url, file = new URL("../../../tables/word-smell.json", import.meta.url) } = {}) {
  let table; try { table = JSON.parse(readFileSync(file, "utf8")); } catch { return { gap: "word_smell_no_table" }; }
  if (!url) return { gap: "word_smell_no_embedder", detail: "hand in the address of an embedder" };
  try { const m = ((await (await fetch(`${url}/api/tags`, { signal: AbortSignal.timeout(5000) })).json()).models ?? []).find((x) => x.name === table.model); if (m?.digest !== table.digest) return { gap: "word_smell_other_model", detail: `the weights were learned with ${table.model}` }; } catch { return { gap: "word_smell_unanswered" }; }
  return { table, embed: async (T) => { const out = []; for (let i = 0; i < T.length; i += 32) { const r = await fetch(`${url}/api/embed`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model: table.model, input: T.slice(i, i + 32) }), signal: AbortSignal.timeout(600000) }); if (!r.ok) throw new Error(`embedder answered ${r.status}`); out.push(...(await r.json()).embeddings); } return out; } };
}
