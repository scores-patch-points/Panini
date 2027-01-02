// word-weights.mjs: HOW LIKELY EACH WORD IS IN EACH LANGUAGE (owner, 2026-12-27: a startle on perceived language change). Evidence only, nothing is decided here.
// One rule for every language, and every number counted from that language's word prior (pos-<stem>.json): a word the prior holds has its count, one it does not is weighed
// by how its letters run in that language (trigrams of characters over the prior's own word forms), each backed off by Witten and Bell's estimate (the mass left for the
// unseen is the number of kinds seen). No word list, no rule about any language's spelling; capitals are folded away and decide nothing.
// A WORD CAN BE BORROWED: a name or a word from elsewhere stands in any language's talk without the talk changing. How often is counted too, and the two are not one: the share of a
// language's words that are names (PROPN) is worth what the word is worth as a name in any language at all, the share that is foreign (X) what it is worth as any word. So "Klaus" stands
// easily in Spanish and "singt" hardly. A word met or listed nowhere may be a name.
// A WORD THE PRIOR NEVER MET MAY STILL BE ONE: the priors are counted from small collections ("lacht" is in the Dutch one and not in the German). Where the reader's dictionary lists the
// form in a language (`listed`: form -> the stems it is listed in), it is worth at least a word met once there.
// A NAME MAY BE SAID IN ANY LANGUAGE (2027-01-01): the dictionary lists "Lovelace" under English alone, as a surname and a rare noun, and that outweighed "¿Quién es": the question was heard as English. A word it lists as a
// name anywhere (`listed(form).names`) and the counts never met is worth, in every language, a name met once; an entry as a name makes it no word of the language it stands under.
//   weighWords(text, { stems, listed }) -> { languages: [stem], words: [{ at: [from, to], form, met, lp: [ln P(word | language)] }] }   met: some language's counts or its dictionary hold the form
import { alphabetOf, inLettersOf } from "./alphabets.mjs";
import { priorJson, priorStamp, IS_NODE } from "../the-fold/prior-source.mjs";
import { availableStems } from "../the-fold/langid.mjs";
import { heldCodecs } from "../adapters/text/grammar-ud.js";
import { cap, touch, bound } from "../kernel/cache-bound.mjs";
const nodeFs = IS_NODE ? (await import("node:fs")).default : null, nodePath = IS_NODE ? (await import("node:path")).default : null, nodeOs = IS_NODE ? (await import("node:os")).default : null, nodeCrypto = IS_NODE ? (await import("node:crypto")).default : null;

// EVERY LANGUAGE THAT CAN BE READ IS HEARD (2027-01-02). Only the 56 the identifier was once measured on were weighed, so Naija and Haitian, whose readers are held, were heard as English and read as English gone wrong: of 60 Naija sentences none
// was placed. A language is heard if it was pinned, or if its words are counted and a reader for it is held; nothing is said of any one language. A prior with no reader still adds nothing, which is what the pin is for.
let heard = null, heardAt = null;
export function heardStems() { const pinned = availableStems(), at = pinned.join(); if (heardAt === at) return heard; const held = new Set(heldCodecs()); heard = [...new Set([...pinned, ...availableStems({ pin: null }).filter((s) => held.has(s))])].sort(); heardAt = at; return heard; }

const fold = (w) => w.normalize("NFC").toLowerCase();
const models = new Map();

// WHAT IS COUNTED FROM A PRIOR, as three tables: a form's count; a context's (tokens, kinds of next character); a next character's count after a context
function counted(prior) {
  const count = new Map(); let N = 0, names = 0, foreign = 0; const named = new Map();
  for (const [form, tags] of Object.entries(prior.forms)) { let c = 0; for (const n of Object.values(tags)) c += n; names += tags.PROPN ?? 0; foreign += tags.X ?? 0; const k = fold(form); if (tags.PROPN) named.set(k, (named.get(k) ?? 0) + tags.PROPN); count.set(k, (count.get(k) ?? 0) + c); N += c; }
  const ctx = [new Map(), new Map(), new Map()]; // by the number of characters before: context → { n, next: Map }
  for (const w of count.keys()) { const cs = ["^", "^", ...w, "$"]; for (let i = 2; i < cs.length; i++) for (let k = 0; k < 3; k++) { const key = cs.slice(i - k, i).join(""); let x = ctx[k].get(key); if (!x) ctx[k].set(key, (x = { n: 0, next: new Map() })); x.n++; x.next.set(cs[i], (x.next.get(cs[i]) ?? 0) + 1); } }
  return { N, T: count.size, names: (names + 1) / (N + 3), foreign: (foreign + 1) / (N + 3), alphabet: [...ctx[0].get("").next.keys()], count, named, ctx };
}
const inMemory = (c) => ({ N: c.N, T: c.T, names: c.names, foreign: c.foreign, alphabet: c.alphabet, form: (f) => c.count.get(f) ?? 0, named: (f) => c.named.get(f) ?? 0, after: (k, before) => { const x = c.ctx[k].get(before); return x ? { n: x.n, T: x.next.size } : null; }, then: (k, before, ch) => c.ctx[k].get(before)?.next.get(ch) ?? 0 });

// ── THE COMPILED COPY (2026-12-27: counting 30 priors again in each new process took the first saying from 6 s to 18 s). The same counts, made once and kept beside the reader's other compiled copies, keyed by the
// prior's size and time; a lookup is a binary search over the bytes, so nothing is parsed or built to open one. A language whose prior is no file of ours is counted in memory as before.
const VERSION = "word-weights-3", cacheDir = () => process.env.KHORA_COMPILED_DIR || nodePath.join(nodeOs.homedir(), ".khora", "compiled");
function table(entries, width) {   // [key, numbers] sorted by the key's bytes: (rows+1 offsets), rows × width numbers, the keys
  const rows = entries.map(([k, v]) => [Buffer.from(k), v]).sort((a, b) => Buffer.compare(a[0], b[0])), offs = new Uint32Array(rows.length + 1), vals = new Uint32Array(rows.length * width); let at = 0;
  rows.forEach(([k, v], i) => { offs[i] = at; at += k.length; vals.set(v, i * width); }); offs[rows.length] = at;
  return { rows: rows.length, bytes: at, parts: [Buffer.from(offs.buffer), Buffer.from(vals.buffer), ...rows.map((r) => r[0])] };
}
function compile(file, c) {
  const forms = table([...c.count].map(([f, n]) => [f, [n, c.named.get(f) ?? 0]]), 2), after = [], then = [];
  c.ctx.forEach((m, k) => { for (const [before, x] of m) { after.push([`${k}${before}`, [x.n, x.next.size]]); for (const [ch, n] of x.next) then.push([`${k}${before}\u0001${ch}`, [n]]); } });
  const T = [forms, table(after, 2), table(then, 1)], header = Buffer.from(JSON.stringify({ v: VERSION, N: c.N, T: c.T, names: c.names, foreign: c.foreign, alphabet: c.alphabet, sizes: T.map((t) => [t.rows, t.bytes]) })), head = Buffer.alloc(4); head.writeUInt32LE(header.length);
  nodeFs.mkdirSync(cacheDir(), { recursive: true }); const tmp = `${file}.tmp-${process.pid}`;
  nodeFs.writeFileSync(tmp, Buffer.concat([head, header, ...T.flatMap((t) => t.parts)])); nodeFs.renameSync(tmp, file);
}
function opened(file) {
  const buf = nodeFs.readFileSync(file), hl = buf.readUInt32LE(0), h = JSON.parse(buf.toString("utf8", 4, 4 + hl)); if (h.v !== VERSION) return null;
  let at = 4 + hl;
  const [forms, after, then] = h.sizes.map(([rows, bytes], i) => { const width = i < 2 ? 2 : 1, offs = at, vals = offs + 4 * (rows + 1), keys = vals + 4 * width * rows; at = keys + bytes;
    return (key, out) => { const k = Buffer.from(key); let lo = 0, hi = rows - 1; while (lo <= hi) { const m = (lo + hi) >> 1, d = k.compare(buf, keys + buf.readUInt32LE(offs + 4 * m), keys + buf.readUInt32LE(offs + 4 * m + 4)); if (d === 0) return out(vals + 4 * width * m); if (d < 0) hi = m - 1; else lo = m + 1; } return null; }; });
  const one = (p) => buf.readUInt32LE(p);
  return { N: h.N, T: h.T, names: h.names, foreign: h.foreign, alphabet: h.alphabet, form: (f) => forms(f, one) ?? 0, named: (f) => forms(f, (p) => one(p + 4)) ?? 0, after: (k, before) => after(`${k}${before}`, (p) => ({ n: one(p), T: one(p + 4) })), then: (k, before, ch) => then(`${k}${before}\u0001${ch}`, one) ?? 0 };
}
function model(stem) {
  if (models.has(stem)) return models.get(stem);
  let m = null; const name = `pos-${stem}.json`, stamp = priorStamp(name), file = stamp ? nodePath.join(cacheDir(), `word-weights.${stem}.${nodeCrypto.createHash("sha256").update(`${VERSION}|${stamp}`).digest("hex").slice(0, 24)}.bin`) : null;
  if (file) { try { if (nodeFs.existsSync(file)) { m = opened(file); if (m) touch(nodeFs, file); } } catch { m = null; } }
  if (!m) {
    const prior = priorJson(name);
    if (prior?.forms) { const c = counted(prior); m = inMemory(c);
      if (file) { try { compile(file, c); bound(nodeFs, nodePath, cacheDir(), new RegExp(`^word-weights\\.${stem}\\.[0-9a-f]{24}\\.bin$`), 2); cap(nodeFs, nodePath, cacheDir(), [file]); } catch { /* an unwritable cache only costs the next start its counting */ } } }   // regex-ok: file names
  }
  models.set(stem, m); return m;
}
function spelled(m, w, alphabet) {
  const cs = ["^", "^", ...w, "$"]; let lp = 0;
  for (let i = 2; i < cs.length; i++) { let p = 1 / alphabet; for (let k = 0; k < 3; k++) { const before = cs.slice(i - k, i).join(""), x = m.after(k, before); if (!x) break; p = (m.then(k, before, cs[i]) + x.T * p) / (x.n + x.T); } lp += Math.log(p); }
  return lp;
}

/** A LANGUAGE WITH TWO ALPHABETS, COUNTED IN ONE (2027-01-02: "Који је главни град Србије?" was weighed by Serbian counts that hold no Cyrillic letter, and was heard as Macedonian): a word in the other alphabet is weighed in the letters that were counted (alphabets.mjs) */
const counts = new Map(), scriptOfCounts = (s, m) => { if (!counts.has(s)) { let code = null, own = null; try { code = new Intl.Locale(s).language; own = alphabetOf(m.alphabet.join(""), code); } catch { /* no code the standard knows */ } counts.set(s, { code, own }); } return counts.get(s); }, lettersOf = (s, m, w) => { const { code, own } = scriptOfCounts(s, m); return own ? fold(inLettersOf(w, code, own)) : w; };
/** the alphabet a language's own counts are in; null where nothing is counted for it, or where it has one alphabet only */
export const countedIn = (stem) => { const m = model(stem); return m ? scriptOfCounts(stem, m).own : null; };

/** the words of a text by the Unicode segmentation every script shares (no language is told to it) */
export const wordsAt = (text) => [...new Intl.Segmenter("und", { granularity: "word" }).segment(String(text ?? ""))].filter((s) => s.isWordLike && /\p{L}/u.test(s.segment)).map((s) => ({ at: [s.index, s.index + s.segment.length], form: s.segment })); // regex-ok: a letter of any script

/** WHAT THE MARKS SAY (2026-12-29): "¿" stands in 4 languages' trees out of 56. How often a mark is met follows what was collected (questions, news), so only this counts: a language that was met using the
 *  mark could write it; one that was not may still, as often as languages do. Each mark's worth goes to the word after it, or the last. */
const marksAt = (text) => [...new Intl.Segmenter("und", { granularity: "grapheme" }).segment(String(text ?? ""))].filter((s) => /^\p{P}$/u.test(s.segment)).map((s) => ({ at: s.index, form: s.segment })); // regex-ok: punctuation of any script
export function weighWords(text, { stems = heardStems(), listed = null } = {}) {
  const languages = stems.filter((s) => model(s)), words = wordsAt(text);
  const letters = new Set(); for (const s of languages) for (const k of model(s).alphabet) letters.add(k);
  // A word the dictionary lists as a name, and that no language's counts met as anything else, is not also worth "a word met once" in the one language that lists it as some rare word besides ("Hector": to bully, in English): `floor`.
  // Measured with the change below it in saying-read.mjs (2027-01-01): everyday sentences unchanged (744 of 788), questions after a talk 153 of 160 against 152.
  // a borrowed word is worth the mean over every language that can be asked, not only those asked here
  const all = heardStems().filter((s) => model(s));
  // BEING LISTED IS WORTH THE SAME IN EVERY LANGUAGE (2027-01-02): a word met once among the words of a collection of the middle size. It was worth one in the language's own collection, so a word that a small collection never met
  // (Wu, 8,000 words) weighed more than one a large collection had met ten times (Mandarin, 116,000), and the smaller the collection the more a language was heard.
  const sizes = all.map((s) => model(s).N + model(s).T).sort((a, b) => a - b), once1 = 1 / (sizes[sizes.length >> 1] ?? 1);
  const own = (s, w, known, floor = true) => { const m = model(s), f = lettersOf(s, m, w), c = m.form(f), p = c ? c / (m.N + m.T) : (m.T / (m.N + m.T)) * Math.exp(spelled(m, f, letters.size)); return floor && known?.has(s) ? Math.max(p, once1) : p; };
  const marks = words.map(() => null); for (const x of marksAt(text)) { const i = words.findIndex((w) => w.at[1] > x.at), k = i < 0 ? words.length - 1 : i; if (k < 0 || (words[k].at[0] < x.at && x.at < words[k].at[1])) continue; // a mark inside a word is the word's own
    const met = new Set(all.filter((s) => model(s).form(x.form))); if (!met.size) continue; const other = Math.log((met.size + 1) / (all.length + 2)); marks[k] ??= languages.map(() => 0); languages.forEach((s, j) => { if (!met.has(s)) marks[k][j] += other; }); }
  return { languages, words: words.map((w, at) => { const f = fold(w.form), known = listed?.(f, w.form) ?? null, worded = all.some((x) => model(x).form(f) > model(x).named(f)), p = new Map([...new Set([...all, ...languages])].map((s) => [s, own(s, f, known, !known?.names || worded)])), anywhere = all.reduce((a, s) => a + p.get(s), 0) / all.length, counted = all.some((s) => model(s).form(f)), once = known?.names && !counted, met = known?.size || counted || once;
    const asName = met ? all.reduce((a, s) => { const m = model(s); return a + (once ? 1 : m.named(f)) / (m.names * (m.N + 3)); }, 0) / all.length : anywhere;
    // `name`: how often the word is a name where the counts met it, every language alike: a name said twice may be said in two languages. A word met nowhere is as likely a name as words are
    const n0 = all.reduce((a, s) => a + model(s).names, 0) / all.length, seen = all.reduce((a, s) => { const m = model(s); return [a[0] + m.named(f) / (m.N + 3), a[1] + m.form(f) / (m.N + 3)]; }, [0, 0]), nameShare = seen[1] ? seen[0] / seen[1] : n0;
    return { ...w, name: +nameShare.toFixed(4), met: !!met, ...(known?.names ? { named: true } : {}), says: worded || (!!known?.size && !known.names) /* a word of some language by its counts, or listed as a word and as no name: only such a word tells which language it is */, lp: languages.map((s, j) => { const { names: n, foreign: x } = model(s); return +(Math.log((1 - n - x) * p.get(s) + n * asName + x * anywhere) + (marks[at]?.[j] ?? 0)).toFixed(3); }) }; }) };
}

// THE LANGUAGE OF A WHOLE SAYING, given what this talk was heard in (khôra's `ends`: every language with its weight, not the likeliest alone) or, before anything is heard, the device's
// language as if the talk had been in it. What is missing of the whole weight is shared by every language alike. `change`: how likely the language is to change between two sayings.
export const CHANGE = 1 / 20;
// When a talk changes language it goes to one it has been in, as often as it has been in it, or to any at all, that counting as one saying more (`used`: each saying so far, the device's language first).
/** likeliest({ languages, words }, { expected, used, change }) -> { language, weight } | null */
export function likeliest({ languages, words }, { expected = [], used = [], change = CHANGE } = {}) {
  if (!words.length || !languages.length) return null;
  const K = languages.length, by = new Map(expected.map((x) => [x.language, x.weight])), rest = Math.max(0, 1 - languages.reduce((a, l) => a + (by.get(l) ?? 0), 0)) / K, n = new Map(); let all = 1; for (const u of used) for (const x of u) if (languages.includes(x.language)) { n.set(x.language, (n.get(x.language) ?? 0) + x.weight); all += x.weight; }
  const lp = languages.map((l, i) => { const p = (by.get(l) ?? 0) + rest; return Math.log(p * (1 - change) + change * ((n.get(l) ?? 0) + 1 / K) / all) + words.reduce((a, w) => a + w.lp[i], 0); }), best = Math.max(...lp), at = lp.indexOf(best);
  const sum = lp.reduce((a, x) => a + Math.exp(x - best), 0);
  const kin = (l) => l.slice(0, 3) === languages[at].slice(0, 3), same = lp.reduce((a, x, i) => a + (kin(languages[i]) ? Math.exp(x - best) : 0), 0); // one language in two writings (cmn, cmn-hans) is not two that share the weight
  return { language: languages[at], weight: same / sum, of: (l) => { const i = languages.indexOf(l); return i < 0 ? 0 : Math.exp(lp[i] - best) / sum; } };
}
/** settled(weighed, { expected, used, change }) → the language a saying is taken for by its words, or null where they do not settle it (chain/saying-read.mjs likelyLanguage asks). It is the likeliest where that outweighs all the
 *  others together; one word does not carry a talk into another language unless it is all but certain. TRIED AND LEFT OUT (2027-01-01): where sister languages share the weight so that none has half ("Hector correu antes de Alba.":
 *  Portuguese 0.47, Galician beside it) the saying falls back on the language expected, though the words rule that one out; taking the likeliest there chose the wrong sister as often as the right one (everyday dev sentences 743 of 788
 *  against 744, the order talks' openings 153 of 160 against 154), so nothing is settled there still. */
export function settled(weighed, { expected = [], used = [], change, fresh = false } = {}) {
  // A NAME SAYS NOTHING OF THE LANGUAGE IT IS SAID IN: a saying in which no word is a word of some language ("Ada Lovelace", "Astrid Lindgren") is left in the language expected; said so here, or the dictionary's vote takes it to the one
  // language that lists the name. And before anything is heard (`fresh`), where the device's language is only weakly expected, a talk opens in another language only if the device's own is all but ruled out, and not on one word
  // alone short of certainty ("An arm?" went to Irish with English still at 0.07).
  const was = expected[0]?.language, says = weighed.words.filter((x) => x.says); if (!says.length) return was ?? null;
  const x = likeliest(weighed, { expected, used, ...(change ? { change } : {}) }), kinds = (ws) => new Set(ws.map((w) => fold(w.form))).size, few = kinds(weighed.words) < 2 || (fresh && kinds(says) < 2) /* a word said twice is one word still ("Oh oh.") */; if (!x) return null;
  if (fresh && was && x.language !== was && x.of(was) > 1 - PART_SURE) return null;
  return x.weight > 0.5 && (!few || x.language === was) || x.weight >= PART_SURE ? x.language : null;
}

// ANY STRETCH IS IN ONE LANGUAGE (owner, 2026-12-30). A sentence is in the language its saying is in, unless it is, as a whole, in ONE other: its words together must outweigh what a change costs, and leave PART_SURE of the weight on
// that one language. The cost is counted: in the open trees of 43 languages (7.58 million words) a run of two foreign words or more begins at one in 461 of the words that open a sentence or stand after a mark.
// A word alone is a loan or a name (14,098 of them there) and changes nothing.
export const PART_CHANGE = 1 / 461, PART_SURE = 0.95; // PART_SURE: declared, as sure as khôra and Penelope ask to be
/** partLanguage(weighed, { language, used }) -> the language a sentence is in, its saying being in `language` */
export function partLanguage(weighed, { language, used = [] }) { if (weighed.words.length < 2 || !weighed.languages.includes(language)) return language; const x = likeliest(weighed, { expected: [{ language, weight: 1 }], used, change: PART_CHANGE }); return x && x.weight >= PART_SURE ? x.language : language; }
