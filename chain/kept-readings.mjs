// kept-readings.mjs: WHAT WAS READ, KEPT WHOLE AND ONCE ON THE ONE STACK, WHOSE FIRST THING IS THE DECLARATION (pharos lib/ground.mjs; the owner, 2026-12-29).
//   keeper(G, { reader, primer }) -> (name, text, read, { voice: { words, pairs } }) => what it laid      G: groundOf(P, h), handed in
//   opener(G) -> { read(name) -> { text, read }, pairs(name, voice), names }
//   Three kinds of thing are laid: `text:<name>`; `reading:<name>`, her whole reading in numbers (reading-bytes.mjs); `pairs:<name>:<voice>`, whose words of another language someone said these are.
//   THE DECLARATION IS READ FIRST, BY HER, and every other reading is written against that reading: what it already said is not said again. `primer`: one more early text to be written against; it makes the rest smaller.
//   What can be worked out is not laid: a word's clues and places (word-places.mjs) are made from these when they are asked for.
import { readFileSync } from "node:fs"; import { brotliCompressSync, brotliDecompressSync } from "node:zlib"; import { packReading, openReading, packPairs, openPairs } from "./reading-bytes.mjs";
export const FIRST = "udhr";
/** her reading of the Declaration as shipped: made by scripts/build-first-reading.mjs through the one reader, and made again whenever her reading of it changes */
export const firstReading = (text) => openReading(text, readFileSync(new URL("../bank/first/udhr-eng.reading", import.meta.url)));
const textOf = (G, n) => (n === FIRST ? G.open(FIRST) : brotliDecompressSync(G.open(`text:${n}`))).toString("utf8");
export function opener(G) {
  const base = new Map(), side = new Map(), all = (n) => { const text = textOf(G, n), bytes = G.open(`reading:${n}`); return { text, bytes, value: openReading(text, bytes, { after: G.about(`reading:${n}`).after.map(held) }) }; }, held = (n) => { if (!base.has(n)) base.set(n, all(n)); return base.get(n); };
  const two = (n, v) => { const text = textOf(G, n), bytes = G.open(`pairs:${n}:${v}`); return { text, bytes, value: openPairs(text, bytes, { after: G.about(`pairs:${n}:${v}`).after.map((m) => heldPairs(m, v)) }) }; }, heldPairs = (n, v) => { const k = `${n}\t${v}`; if (!side.has(k)) side.set(k, two(n, v)); return side.get(k); };
  return { held, heldPairs, read: (n) => { const { text, value } = base.get(n) ?? all(n); return { text, read: value }; }, pairs: (n, v) => (side.get(`${n}\t${v}`) ?? two(n, v)).value, get names() { return G.list.map((e) => e.body.name).filter((n) => n.startsWith("reading:")).map((n) => n.slice(8)); } };
}
export function keeper(G, { reader, primer = null, sources = [] }) {
  const O = opener(G); if (!G.has(`reading:${FIRST}`)) { const t = textOf(G, FIRST), r = firstReading(t); G.lay(`reading:${FIRST}`, packReading(t, r), { after: [], reader }); }
  return (name, text, read, voices = {}) => {
    const laid = []; const put = (k, b, about) => { if (G.lay(k, b, about).added) laid.push(k); }, was = G.has(`reading:${name}`) ? G.about(`reading:${name}`).after : [FIRST, ...(primer && primer !== name && G.has(`reading:${primer}`) ? [primer] : [])];
    if (G.has(`text:${name}`)) { if (textOf(G, name) !== text) throw new Error(`kept already, and not the same text: ${name}`); } else put(`text:${name}`, brotliCompressSync(Buffer.from(text, "utf8")), { sources }); put(`reading:${name}`, packReading(text, read, { after: was.map(O.held) }), { after: was, reader });
    for (const [v, x] of Object.entries(voices)) { const k = `pairs:${name}:${v}`, after = G.has(k) ? G.about(k).after : primer && primer !== name && G.has(`pairs:${primer}:${v}`) ? [primer] : []; put(k, packPairs(text, x, { after: after.map((m) => O.heldPairs(m, v)) }), { after, sources: [v] }); } return laid;
  };
}
