// word-places.mjs: WHERE A WORD STOOD WHEN SOMEONE SAID WHICH WORD OF ANOTHER LANGUAGE IT IS. Two sayings meet at one place and are set down together, neither taken to be so:
//   someone's pairing (this English word is that Hebrew word), and our own reading of the text (what the word does there, and what stands around it).
//   panini.word_places (SIG·Ground) { text, sources, reader, rows, n }     one entry for one text and one pairing. rows: a blob [{ w, f, is, at, p, o, by }]
//     w    the word, in the form our reading gives for all its forms (servant, servants), and `f` as it was written: aliases, nothing is read off a spelling         is   the word it was said to be
//     p    the passage, numbered alike in every text of the work: where two hands met the same thing       o   the very word of the original, where the pairing says which
//     at   the place, in the text's own numbering                                               by   clues: `n:` who shares its clause; the rest, position: its part, what it hangs from, who fills each part of it
//     sources   every registered source the rows rest on (the text, the pairing, the marks the reader learned from): take one away and these rows go
//     voice     whose pairing it is. Two texts paired by one hand are one voice.
//   A pronoun stands for the one the reading says it points to. A word the reading did not parse has no clues and is still counted.
//   Measured (experiments/word-by-own-reading): these clues name the word 4.6 points oftener than its commonest answer does.
import { fileURLToPath } from "node:url";
export const WRITER = "panini", KIND = "panini.word_places", CELL = "SIG·Ground";
const CONTENT = new Set(["NOUN", "VERB", "ADJ", "PROPN"]), HEADS = new Set(["root", "ccomp", "xcomp", "advcl", "acl", "csubj", "parataxis", "relcl"]), cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** cluesOf(text, read) -> (start, end) => { w, by }: the form and the clues of the first parsed piece in that stretch, or null. read: { sentences, lines: [[id, conllu lines]], links: [[word, at, to]] } */
export function cluesOf(text, read) {
  const T = [], at = new Map(); let cur = 0;
  read.lines.forEach(([, lines], s) => { const S = read.sentences[s], sent = []; if (S && text.startsWith(S.text.slice(0, 3), S.offset)) cur = Math.max(cur, S.offset);
    for (const l of lines) { const c = l.split("\t"); if (!/^\d+$/.test(c[0])) continue; const k = text.indexOf(c[1], cur); if (k < 0 || k - cur > 40) continue; cur = k + c[1].length; const t = { w: (c[2] && c[2] !== "_" ? c[2] : c[1]).toLowerCase(), as: c[1].toLowerCase(), u: c[3], up: Number(c[6]) || 0, d: c[7], k, sent, kids: [] }; sent[Number(c[0])] = t; T.push(t); if (!at.has(k)) at.set(k, t); } });
  for (const t of T) { t.head = t.sent[t.up] ?? null; t.head?.kids.push(t); }
  const link = new Map(read.links.filter((l) => l[2]).map((l) => [l[1][0], l[2][0]])), who = (t) => { if (t.u !== "PRON") return CONTENT.has(t.u) ? t.w : null; const z = at.get(link.get(t.k)); return z && CONTENT.has(z.u) ? z.w : null; };
  const clause = (t) => { for (let s = 0; s < 60; s++) { const d = t.d.split(":")[0]; if (HEADS.has(d) || t.d.includes("relcl") || (d === "conj" && (t.u === "VERB" || t.u === "AUX")) || !t.head) return t; t = t.head; } return t; };
  const mem = new Map(); for (const t of T) { t.cl = clause(t); if (!mem.has(t.cl)) mem.set(t.cl, []); mem.get(t.cl).push(t); }
  const prep = (t) => t.kids.filter((k) => k.d.startsWith("case") && k.u !== "PART").map((k) => k.as).join(" "), starts = [...at.keys()].sort((a, b) => a - b);
  const clues = (t) => { const P = [`r:${t.d}`, `u:${t.u}`], pc = prep(t), h = t.head; if (pc) P.push(`c:${pc}`); for (const k of mem.get(t.cl)) if (k !== t) { const x = who(k); if (x) P.push(`n:${x}`); }
    if (h) { const x = who(h); if (x) { P.push(`v:${t.d}:${x}`); if (pc) P.push(`vc:${pc}:${x}`); } if (t.d === "conj" && t.u !== "VERB" && h.head) { const y = who(h.head); if (y) P.push(`v:${h.d}:${y}`); } }
    const shape = new Set(); for (const k of t.kids) { if (k.d === "punct" || k.d === "det") continue; const x = who(k), c = prep(k); shape.add(k.d); if (x) { P.push(`f:${k.d}:${x}`); if (c) P.push(`fc:${c}:${x}`); } if (k.d.startsWith("compound:prt") || k.d === "case" || k.d === "mark") P.push(`m:${k.d}:${k.as}`); }
    P.push(`shape:${[...shape].sort(cmp).join(" ")}`); return { w: t.w, by: [...new Set(P)].sort(cmp) }; };
  return (start, end) => { let lo = 0, hi = starts.length; while (lo < hi) { const m = (lo + hi) >> 1; if (starts[m] < start) lo = m + 1; else hi = m; } return lo < starts.length && starts[lo] < end ? clues(at.get(starts[lo])) : null; };
}

/** placesOf({ text, read, words, pairs, rare, passage }) -> rows. words: [[start, end, place]]; pairs: [{ is, words: [place…], o }]; passage(place); rare(word) -> how often it is written. A pairing of several words goes by its rarest; a word paired twice has two right answers and is left out */
export function placesOf({ text, read, words, pairs, rare, passage = (p) => p }) {
  const W = new Map(words.map((w) => [w[2], w])), face = (p) => text.slice(W.get(p)[0], W.get(p)[1]).toLowerCase(), clues = cluesOf(text, read), picked = pairs.map(({ is, words: ws, o }) => { const c = ws.filter((p) => W.has(p) && /[\p{L}\p{N}]/u.test(face(p))).sort((a, b) => rare(face(a)) - rare(face(b)) || cmp(a, b)); return { is, at: c[0], o }; }).filter((x) => x.is && x.at), n = new Map(); for (const x of picked) n.set(x.at, (n.get(x.at) ?? 0) + 1);
  return picked.filter((x) => n.get(x.at) === 1).map(({ is, at, o }) => { const f = face(at), c = clues(W.get(at)[0], W.get(at)[1]); return { w: c?.w ?? f, f, is, at, p: passage(at), ...(o ? { o } : {}), by: c?.by ?? [] }; }).sort((a, b) => cmp(a.at, b.at));
}

/** setDown({ P, dir, text, voice, sources, reader, rows }) -> { id, added }: resting on the sources' own lines on the log; asked again with nothing changed it adds nothing */
export function setDown({ P, dir, text, voice, sources, reader, rows }) {
  const h = P.open("reading", { dir, writer: WRITER }), all = P.entries(h), gone = P.takenBack(all), of = sources.map((s) => { const e = all.findLast((x) => x.kind === "panini.marks_source" && x.body.id === s && !gone.has(x.id)); if (!e) throw new Error(`not registered on this log: ${s}`); return e.id; });
  if (!P.hasKind(h, KIND)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${KIND}`, body: { name: KIND, cell: CELL } });
  const body = { text, voice, sources, reader, rows: P.putBlob(h, Buffer.from(JSON.stringify(rows))), n: rows.length }, addr = `word_places:${voice}:${text}`, prior = all.findLast((e) => e.kind === KIND && e.addr === addr && !gone.has(e.id)); if (prior && P.canonical(prior.body) === P.canonical(body)) return { id: prior.id, added: 0 };
  return { id: P.weave(h, { cell: CELL, kind: KIND, addr, body, of: [...of, ...(prior ? [prior.id] : [])] }).id, added: 1 };
}
export const here = fileURLToPath(import.meta.url);
