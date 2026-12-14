// part-whole.mjs — WHICH SENTENCE SHAPES CARRY PART AND WHOLE, learned from known pairs and held to a null; then the pairs those shapes find that no giver lists.
// No pattern is typed. A shape is the dependency path between two nouns of one sentence: each step up or down with its relation, the lemma of each word passed
// through, and of each case or mark word hanging on the path. Seeds are pairs a named giver states (part -> whole). Half choose the shapes, half are held back to
// score what the shapes find.
// A shape is kept only if it joins more of the choosing pairs than it does under every one of 999 reshufflings of which whole goes with which part: the same words,
// the pairing broken. Over thousands of shapes some pass by chance; the number expected is printed beside the number kept.
// Declared resource choices: a path of at most 3 steps; 999 reshufflings. EXPLORATORY: what comes out are candidates, not ties.
// usage: node reading/part-whole.mjs <seeds.json> <out.json> <text file or folder>...      seeds.json: { parts: { part: { whole: giver } } }
//        needs the English parser (KHORA_PRIORS_DIR)
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto";
import { loadGrammar } from "../reader/adapters/text/grammar-ud.js";
import { sentences } from "../reader/adapters/text/english-parser.js";

const PATH = 3, DEALS = 999;
const [seedFile, outFile, ...roots] = process.argv.slice(2);
if (!roots.length) { console.error("usage: node reading/part-whole.mjs <seeds.json> <out.json> <text file or folder>..."); process.exit(2); }
const g = await loadGrammar("eng", { priors: process.env.KHORA_PRIORS_DIR });
if (!g) { console.error("refused: no English parser — set KHORA_PRIORS_DIR (Zenodotus scripts/fetch-priors.mjs)"); process.exit(3); }

const files = [];
(function walk(list) { for (const p of list) { const st = fs.statSync(p); if (st.isDirectory()) walk(fs.readdirSync(p).sort().map((f) => path.join(p, f))); else if (p.endsWith(".txt") || p.endsWith(".md")) files.push(p); } })(roots);

const seeds = new Map(), held = new Set(), chosen = [];
const seeded = JSON.parse(fs.readFileSync(seedFile, "utf8")).parts;
for (const [part, wholes] of Object.entries(seeded)) for (const whole of Object.keys(wholes)) {
  const key = `${part}|${whole}`; seeds.set(key, wholes[whole]);
  if (createHash("sha256").update(key).digest()[0] % 2) held.add(key); else chosen.push([part, whole]);
}
const chosenKeys = new Set(chosen.map(([p, w]) => `${p}|${w}`)), parts = new Set(chosen.map((c) => c[0])), wholes = new Set(chosen.map((c) => c[1]));

const low = (r) => String(r.lemma && r.lemma !== "_" ? r.lemma : r.form).toLowerCase();
const shapes = new Map(), seen = new Set();   // shape -> { n, hits, open: [[pair key]], found: Map(pair -> { n, at }) }
let nSent = 0, nTok = 0;
for (const file of files) {
  for (const s of sentences(fs.readFileSync(file, "utf8"))) {
    const rows = await g.rowsOf(s.text); if (!rows?.length) continue; nSent += 1; nTok += rows.length;
    const byId = new Map(rows.map((r) => [r.id, r])), marks = new Map();
    for (const r of rows) if (r.deprel === "case" || r.deprel === "mark") (marks.get(r.head) ?? marks.set(r.head, []).get(r.head)).push(low(r));
    const up = (r) => { const out = [r]; const been = new Set([r.id]); while (out.at(-1).head && byId.has(out.at(-1).head) && !been.has(out.at(-1).head)) { been.add(out.at(-1).head); out.push(byId.get(out.at(-1).head)); } return out; };
    const nouns = rows.filter((r) => r.upos === "NOUN");
    for (const x of nouns) for (const y of nouns) {
      if (x === y || low(x) === low(y)) continue;
      const a = up(x), b = up(y), inB = new Set(b.map((r) => r.id)), i = a.findIndex((r) => inB.has(r.id)); if (i < 0) continue;
      const j = b.findIndex((r) => r.id === a[i].id); if (i + j > PATH) continue;
      const nodes = [...a.slice(0, i + 1), ...b.slice(0, j).reverse()];
      const shape = nodes.map((r, k) => {
        const word = k === 0 || k === nodes.length - 1 ? "" : low(r), m = (marks.get(r.id) ?? []).join("+");
        const step = k === nodes.length - 1 ? "" : k < i ? `^${r.deprel}` : `v${nodes[k + 1].deprel}`;
        return `${word}${m ? `[${m}]` : ""}${step}`;
      }).join(" ");
      const key = `${low(x)}|${low(y)}`; seen.add(key);
      const S = shapes.get(shape) ?? shapes.set(shape, { n: 0, hits: 0, open: [], found: new Map() }).get(shape);
      S.n += 1;
      if (chosenKeys.has(key)) S.hits += 1;
      if (parts.has(low(x)) && wholes.has(low(y))) S.open.push(key);
      const f = S.found.get(key) ?? S.found.set(key, { n: 0, at: `${path.basename(file)}: ${s.text.slice(0, 220)}` }).get(key); f.n += 1;
    }
  }
}

// the null: the same parts and wholes, paired at random
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const tested = [...shapes].filter(([, S]) => S.hits > 0);
const beaten = new Uint8Array(tested.length);
for (let b = 0; b < DEALS; b += 1) {
  const r = rng(b), to = chosen.map((c) => c[1]);
  for (let i = to.length - 1; i > 0; i -= 1) { const j = Math.floor(r() * (i + 1)); [to[i], to[j]] = [to[j], to[i]]; }
  const dealt = new Set(chosen.map(([p], i) => `${p}|${to[i]}`));
  tested.forEach(([, S], i) => { if (beaten[i]) return; let h = 0; for (const k of S.open) if (dealt.has(k)) h += 1; if (h >= S.hits) beaten[i] = 1; });
}
const kept = tested.filter((_, i) => !beaten[i]);

const found = new Map();
for (const [shape, S] of kept) for (const [key, f] of S.found) {
  if (chosenKeys.has(key)) continue;
  const e = found.get(key) ?? found.set(key, { n: 0, shapes: new Set(), at: f.at }).get(key); e.n += f.n; e.shapes.add(shape);
}
const rate = (keys) => { let h = 0, n = 0; for (const k of keys) { if (chosenKeys.has(k)) continue; n += 1; if (held.has(k)) h += 1; } return { held_back: h, of: n, rate: n ? h / n : 0 }; };
const foundScore = rate(found.keys()), anyScore = rate(seen);
const fresh = [...found].filter(([k]) => !seeds.has(k)).map(([k, e]) => ({ part: k.split("|")[0], whole: k.split("|")[1], n: e.n, shapes: e.shapes.size, at: e.at }));
const pick = rng(1), sample = [...fresh].sort((a, b) => (`${a.part}|${a.whole}` < `${b.part}|${b.whole}` ? -1 : 1));
for (let i = sample.length - 1; i > 0; i -= 1) { const j = Math.floor(pick() * (i + 1)); [sample[i], sample[j]] = [sample[j], sample[i]]; }
const summary = {
  exploratory: true, files: files.length, sentences: nSent, tokens: nTok, seed_pairs: seeds.size, choosing: chosen.length, held_back: held.size,
  shapes: shapes.size, shapes_with_a_seed: tested.length, kept: kept.length, expected_by_chance: tested.length / (DEALS + 1),
  held_back_among_found: foundScore, held_back_among_all_noun_pairs: anyScore, lift: anyScore.rate ? foundScore.rate / anyScore.rate : null, pairs_no_giver_lists: fresh.length,
};
fs.writeFileSync(outFile, JSON.stringify({ summary, top_shapes: kept.sort((a, b) => b[1].hits - a[1].hits).slice(0, 25).map(([shape, S]) => ({ shape, seed_hits: S.hits, instances: S.n })), sample: sample.slice(0, 40), pairs: fresh }));
console.log(JSON.stringify(summary, null, 1));
