// the-fold/language-loop.mjs — THE LANGUAGE LOOP OF A READ: what was expected, how unexpected each word was, how far it moved the expectation. EXPLORATORY (2026-12-03, owner: "Yes, wire it").
//   GROUND   the share each held language was expected to have before a word. The language the read is being read as is ASSUMED and watched. A carried state counts only when the caller hands it in with
//            the time it is weighed at (`from`, `now`), faded by its age (kernel/stigmergy.js trailWeight, power law), and the answer records both. NOTHING IS CARRIED FROM THE LOG AND NO CLOCK IS READ
//            (2026-12-27; owner: same question, library, reader and seed give the same answer): until then the reader's gate carried the last read's expectation, and one text was marked differently by
//            what had been read before it and by the seconds since.
//   FIGURE   the word's surprisal under that expectation, in bits.
//   PATTERN  how far the word moved the expectation: KL of after from before, in bits.
//   STARTLE  (owner 2026-12-02, "a surprise greater than other surprise by a DMD"; Panini reading/codec-mix.mjs#readNotAnymore) the language expected most does not know the word AND
//            it is more surprising to that language than any word it did know while expected. It is MARKED, and decides nothing here: what a sentence is heard as is where the moved
//            expectation sits across its words. (Tried first, on dev streams: following only the startle's doubt, closed by 1, 2 or 3 witnesses; English around a foreign stretch stayed
//            misheard in 80, 85 and 167 of 1080 sentences. Hearing from the moved expectation: 0 of 1080, and needs no witness count.)
// One model per language, from the reader's own part-of-speech prior (word counts of a treebank's train split): a seen word costs -log2((1-u)c/N), an unseen one -log2(u q), u the share
// of once-seen words (Good-Turing), q the spelling under that language's letter pairs (Witten-Bell). This is the `counts` model of beliefs-build/surprise-measure.mjs.
// WORDS ONLY. It decides no codec: where the followed language leaves the read's, the read says so in a typed gap. Switching what a sentence is read WITH is not done here.
// TYPED IN, named (nexus rule 13, a typed gap, not measured against a null): the assumed language starts with half of the expectation (the others share the rest). The unassigned
// letter space is Unicode's size.
import { priorJson, priorsHome, priorGeneration, IS_NODE } from "./prior-source.mjs";
import { availableStems } from "./langid.mjs";
import { trailWeight } from "../kernel/stigmergy.js";
import { tokensWithOffsets } from "./codec-regions.mjs";
import { bound, cap, touch, countsFamily } from "../kernel/cache-bound.mjs";
import { WordTable } from "../kernel/word-table.mjs";

export const LOOP_SCHEMA = "LanguageLoop@1", ASSUMED_SHARE = 0.5, UNICODE = 0x110000;
export const wordsOf = (text) => tokensWithOffsets(String(text ?? "").normalize("NFC")).map((t) => t.form.toLowerCase()); // the one word cut codec-regions already scores

// what a model is built from, counted out of the language's prior
function countsFor(code) {
  let d; try { d = priorJson(`pos-${code}.json`); } catch { return null; }
  const w = new Map(); let N = 0;
  for (const [f, tags] of Object.entries(d?.forms ?? {})) { let c = 0; for (const x of Object.values(tags)) if (typeof x === "number") c += x; if (!c) continue; const k = f.toLowerCase(); w.set(k, (w.get(k) ?? 0) + c); N += c; }
  if (!N) return null;
  const uni = new Map(), bi = new Map(), ctx = new Map(), types = new Map(); let C = 0;
  for (const [f, c] of w) { let prev = "^"; for (const ch of [...f, "$"]) { uni.set(ch, (uni.get(ch) ?? 0) + c); C += c; const k = prev + ch; if (!bi.has(k)) types.set(prev, (types.get(prev) ?? 0) + 1); bi.set(k, (bi.get(k) ?? 0) + c); ctx.set(prev, (ctx.get(prev) ?? 0) + c); prev = ch; } }
  let once = 0; for (const c of w.values()) if (c === 1) once++;
  return { code, N, once, C, w, uni, bi, ctx, types };
}
function modelFrom({ code, N, once, C, w: counted, uni, bi, ctx, types }) {
  const w = new WordTable(counted);   // some forty languages' words at once: held close together (kernel/word-table.mjs)
  const u = (once || 1) / N;
  const letter = (ch) => (uni.has(ch) ? uni.get(ch) / (C + uni.size) : uni.size / (C + uni.size) / UNICODE);
  const pair = (p, ch) => { const n = ctx.get(p) ?? 0, t = types.get(p) ?? 0; return n ? ((bi.get(p + ch) ?? 0) + t * letter(ch)) / (n + t) : letter(ch); };
  const paid = new Map(), step = (p, ch) => { const k = p + ch; let b = paid.get(k); if (b === undefined) { b = Math.log2(pair(p, ch)); if (paid.size < 20000) paid.set(k, b); } return b; };   // what one letter after another costs never changes: worked out once
  const spell = (f) => { let bits = 0, prev = "^"; for (const ch of [...f, "$"]) { bits -= step(prev, ch); prev = ch; } return bits; };
  return { code, unseen: -Math.log2(u), knows: (x) => w.has(x), bits: (x) => (w.has(x) ? -Math.log2((1 - u) * w.get(x) / N) : -Math.log2(u) + spell(x)) };
}
// THE COUNTS ARE REMEMBERED. Counting them out of every language's prior was most of what the loop cost, on every read, though they change only when a prior
// does. They are kept as a derived file beside the reader's other compiled indexes (KHORA_COMPILED_DIR, else ~/.khora/compiled), named after the priors folder and each prior's
// size and time of change; it can be deleted at any time and is built again. If any prior cannot be dated, or the file cannot be used, they are counted.
// The file opens with the hash of what follows: written-over bytes can still deserialize, into other counts, so a copy whose hash differs is not used.
const KEPT = "language-loop-counts-1", KEEP = 2;   // the newest two sets of counts (two installs); one is about 19 MB
function remembered(stems) {
  const home = priorsHome().dir;
  if (!IS_NODE || !process.getBuiltinModule || !home || priorGeneration() !== 0) return null;   // another prior source handed in: its files cannot be dated, so count
  const fs = process.getBuiltinModule("node:fs"), path = process.getBuiltinModule("node:path"), os = process.getBuiltinModule("node:os"), crypto = process.getBuiltinModule("node:crypto"), v8 = process.getBuiltinModule("node:v8");
  let named; try { named = stems.map((c) => { const st = fs.statSync(path.join(home, `pos-${c}.json`)); return `${c}:${st.size}:${Math.round(st.mtimeMs)}`; }).join("|"); } catch { return null; }
  const dir = process.env.KHORA_COMPILED_DIR || path.join(os.homedir(), ".khora", "compiled"), file = path.join(dir, `${KEPT}.${crypto.createHash("sha256").update(`hashed|${home}|${named}`).digest("hex").slice(0, 24)}.bin`);
  const sha256 = (b) => crypto.createHash("sha256").update(b).digest();
  return {
    read: () => { try { const b = fs.readFileSync(file), body = b.subarray(32); if (!sha256(body).equals(b.subarray(0, 32))) return null; const v = v8.deserialize(body); touch(fs, file); return v; } catch { return null; } },
    write: (counts) => { try { fs.mkdirSync(dir, { recursive: true }); const part = `${file}.${process.pid}.part`; const body = v8.serialize(counts); fs.writeFileSync(part, Buffer.concat([sha256(body), body])); fs.renameSync(part, file); bound(fs, path, dir, countsFamily(KEPT), KEEP); cap(fs, path, dir, [file]); } catch { /* unwritable: the next read counts again */ } },
  };
}
let MODELS = null; const PRICED = new Map();
export function models() {
  if (MODELS) return MODELS;
  const stems = availableStems(), kept = remembered(stems);
  let counts = kept?.read() ?? null;
  if (!counts) { counts = stems.map(countsFor).filter(Boolean); kept?.write(counts); }
  return (MODELS = counts.map(modelFrom));
}

/** languageLoop(sentences, { assumed, from, now }) -> LanguageLoop@1. `from` = a carried state { shares, switches, seen, at, id } or null; `now` = the time it is weighed at, required with it. Pure but for the priors.
 *  A CARRIED EXPECTATION IS KEPT ONLY IF IT SAVES BITS (owner 2026-12-02, priors steered by surprise: a source that saves none is off): the text is heard from what was carried and from
 *  the assumption alone, and the cheaper hearing stands. Chosen after the whole read, so it is a revisable verdict, recorded with the bits. Tried first, on dev streams: carrying always
 *  doubled the short English reads misheard right after a foreign read (11 to 22 of 100). */
export function languageLoop(sentences, opts = {}) {
  const fresh = hear(sentences, { ...opts, from: null });
  if (!opts.from || fresh.gap) return fresh;
  if (!Number.isFinite(opts.now) || !Number.isFinite(opts.from.at)) return { schema: LOOP_SCHEMA, gap: { gap: "language_loop_time_not_given", detail: "a carried expectation is weighed by its age: hand in `now` and `from.at`; the clock is not read" } };
  const carried = hear(sentences, opts), saved = +(fresh.surpriseBits - carried.surpriseBits).toFixed(1), kept = saved > 0;
  const { shares, switches = 0, seen = 0, at } = opts.from;   // the carried state is an input of this answer: written in it, so the answer can be made again
  return { ...(kept ? carried : fresh), expected: { ...(kept ? carried.expected : fresh.expected), offered: opts.from.id ?? null, kept, savedBits: saved, carried: { shares: { ...shares }, switches, seen, at, now: opts.now } } };
}
function hear(sentences, { assumed = "eng", from = null, now, held = models(), keepWords = false } = {}) {
  const codes = held.map((m) => m.code), n = codes.length, home = codes.indexOf(assumed);
  if (home < 0 || n < 2) return { schema: LOOP_SCHEMA, gap: { gap: "language_loop_unheld", detail: `no word counts are held for ${assumed}, or no second language to hear it against` } };
  const rest = codes.map((_, i) => (i === home ? ASSUMED_SHARE : (1 - ASSUMED_SHARE) / (n - 1)));
  const w = from ? trailWeight(from.at, now, { law: "power" }) : 0;
  let prev = from ? codes.map((c, i) => w * (from.shares[c] ?? 0) + (1 - w) * rest[i]) : rest;
  let switches = from?.switches ?? 0, seen = from?.seen ?? 0, sum = 0, moved = 0, total = 0, startles = 0;
  const top = (v) => { let b = 0; for (let i = 1; i < n; i++) if (v[i] > v[b]) b = i; return b; };
  const worst = new Float64Array(n).fill(-Infinity), out = [], words = [];
  const priced = held === MODELS ? PRICED : new Map(); if (priced.size > 20000) priced.clear();
  const price = (x) => { let r = priced.get(x); if (!r) priced.set(x, (r = { bits: held.map((m) => m.bits(x)), knows: held.map((m) => m.knows(x)) })); return r; };   // a word costs the same each time it is met: worked out once, and kept from text to text (20,000 words, some 20 MB)
  sentences.forEach((text, order) => {
    const list = wordsOf(text), tally = new Float64Array(n); let sBits = 0, sMoved = 0, unknown = 0, sStartles = 0;
    for (const x of list) {
      const { bits, knows } = price(x);
      // GROUND: the expectation stays with what was just heard unless the word argues for change; the rate of change is counted from the stream (codec-mix#readSticky).
      const h = (switches + 1) / (seen + 2), expect = prev.map((p, i) => (1 - h) * p + h * rest[i]), was = top(expect);
      // FIGURE and PATTERN: the surprisal under that expectation, and how far the word moved it (summed in log space: a long unseen word underflows otherwise).
      let low = Infinity; for (let i = 0; i < n; i++) low = Math.min(low, bits[i]);
      const joint = expect.map((p, i) => p * 2 ** (low - bits[i])), z = joint.reduce((a, b) => a + b, 0), after = joint.map((j) => j / z);
      const surprise = low - Math.log2(z), kl = Math.max(0, after.reduce((a, q, i) => a + (q > 0 ? q * Math.log2(q / expect[i]) : 0), 0));
      const startle = !knows[was] && worst[was] > -Infinity && bits[was] > worst[was];
      if (startle) { startles++; sStartles++; } else if (knows[was]) worst[was] = Math.max(worst[was], bits[was]);
      if (seen) switches += top(after) === top(prev) ? 0 : 1;
      seen++; prev = after; sBits += surprise; sMoved += kl; total++; if (!knows.some(Boolean)) unknown++;
      for (let i = 0; i < n; i++) tally[i] += after[i];
      if (keepWords) words.push({ order, word: x, heard: codes[top(after)], bits: +surprise.toFixed(2), moved: +kl.toFixed(3), startle });
    }
    sum += sBits; moved += sMoved;
    const b = list.length ? top(tally) : -1;
    out.push({ order, words: list.length, heard: b < 0 ? null : codes[b], share: b < 0 ? null : +(tally[b] / list.length).toFixed(3), bits: +sBits.toFixed(1), moved: +sMoved.toFixed(2), startles: sStartles, unknown });
  });
  const shares = Object.fromEntries(codes.map((c, i) => [c, +prev[i].toFixed(4)]).filter(([, v]) => v > 0));
  return {
    schema: LOOP_SCHEMA, assumed, held: n, words: total,
    expected: from ? { from: from.id ?? null, weight: +w.toFixed(4) } : { from: null, assumed },
    surpriseBits: +sum.toFixed(1), movedBits: +moved.toFixed(2), startles, sentences: out,
    away: out.filter((s) => s.heard && s.heard !== assumed).map((s) => ({ order: s.order, heard: s.heard })),
    state: { shares, switches, seen },
    typed: [{ gap: "assumed_share_typed", value: ASSUMED_SHARE }],
    ...(keepWords ? { trail: words } : {}),
  };
}
