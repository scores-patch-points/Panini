// reading-bytes.mjs: A READING, AND WHO PAIRED ITS WORDS, KEPT AS NUMBERS AND SAID ONCE. The words are the text's own and are not written again: each is a place in it. What a word was read as is written the first time and pointed to after.
//   packReading(text, read, { after }) -> bytes      openReading(text, bytes, { after }) -> the same reading, to the last mark
//   packPairs(text, { words, pairs }, { after }) -> bytes      openPairs(text, bytes, { after }) -> the same pairing
//     after    a list of { text, bytes } packed before, in order: what they already said is not said again, and they are needed to open this. A list, so that a chain can be kept short: one primer and no more is what the library uses.
//   NOTHING IS LOST, and that is checked and not promised: what was packed is opened again before it is handed over, and if one mark differs it is refused.
//   WHAT CAN BE WORKED OUT IS NOT KEPT: a word's clues (word-places.mjs cluesOf) come from the reading whenever they are asked for.
//   THE SAME READING IS THE SAME BYTES, always and everywhere: only whole-number steps, no compression library whose next version packs differently. So its hash is its name, and a text read the same way twice is kept once.
//   How: each number is guessed from what stood with it before (a part of speech, a tie), and only the surprise is written (a range coder with counts, integers throughout). CHOSEN BY HAND: which neighbours a guess looks at, and how fast it learns.
//   FORMAT: "PNB1", kind, sha256 of the text (first 8 bytes), of each `after` (first 8 bytes), then the numbers. A wrong text or a wrong `after` is refused, never misread.
import { createHash } from "node:crypto"; import { isDeepStrictEqual } from "node:util";
const sha = (b) => createHash("sha256").update(b).digest().subarray(0, 8), MAGIC = Buffer.from("PNB1"), KINDS = { reading: 1, pairs: 2 };
const RATE = Uint16Array.from({ length: 256 }, (_, n) => Math.max(1, Math.round(65536 / (n + 1.6)))), TOP = 60;
const SURE = Uint16Array.from({ length: 256 }, (_, n) => n * 4 + 1);

/** the coder: num(where, n) writes a number (or, opening, gives it back); `where`: the contexts it is guessed from, the closest last */
function coder(src) {
  const T = new Map(), out = []; let low = 0, range = 0xffffffff, cache = 0, more = 0, first = true, code = 0, at = 0, quiet = false;
  const push = () => { if (low < 0xff000000 || low >= 0x100000000) { const c = low >= 0x100000000 ? 1 : 0; if (!first) out.push((cache + c) & 255); first = false; for (; more; more--) out.push((255 + c) & 255); cache = Math.floor(low / 0x1000000) & 255; } else more++; low = (low % 0x1000000) * 256; };
  const open = (b) => { src = b; at = 0; range = 0xffffffff; code = 0; for (let i = 0; i < 4; i++) code = code * 256 + (src[at++] ?? 0); };
  const table = (k) => { let t = T.get(k); if (!t) T.set(k, (t = { p: new Uint16Array(64).fill(32768), n: new Uint8Array(64) })); return t; };
  const grow = (t, i) => { if (i < t.p.length) return; let s = t.p.length; while (s <= i) s *= 2; const p = new Uint16Array(s).fill(32768), n = new Uint8Array(s); p.set(t.p); n.set(t.n); t.p = p; t.n = n; };
  const bit = (ts, i, b) => {
    let a = 0, w = 0; for (const t of ts) { grow(t, i); const n = t.n[i], d = Math.abs(t.p[i] - 32768) >> 9, s = n ? SURE[n] * (1 + d) : 1; a += t.p[i] * s; w += s; }
    const p = Math.min(65535 - 48, Math.max(48, Math.floor(a / w))), bound = Math.floor(range / 65536) * p;
    if (src) { if (!quiet) { b = code < bound ? 1 : 0; if (b) range = bound; else { code -= bound; range -= bound; } while (range < 0x1000000) { code = code * 256 + (src[at++] ?? 0); range *= 256; } } }
    else if (!quiet) { if (b) range = bound; else { low += bound; range -= bound; } while (range < 0x1000000) { range *= 256; push(); } }
    for (const t of ts) { const n = t.n[i], r = RATE[n]; if (b) t.p[i] += Math.floor(((65535 - t.p[i]) * r) / 65536); else t.p[i] -= Math.floor((t.p[i] * r) / 65536); if (n < TOP) t.n[i]++; }
    return b; };
  const num = (where, n) => { const ts = where.map(table); let k = 0; const v = src && !quiet ? 0 : n + 1, bits = src && !quiet ? 0 : 32 - Math.clz32(v); if (n > 0x7ffffffe) throw new Error("a number too large");
    while (bit(ts, k, src && !quiet ? 0 : k + 1 < bits ? 1 : 0)) k++; let m = 1; for (let j = k - 1; j >= 0; j--) { const i = k <= 9 ? 32 + (1 << k) + m : j >= k - 4 ? 1100 + k * 32 + m : 2200 + k * 32 + j; m = m * 2 + bit(ts, i, src && !quiet ? 0 : (v >>> j) & 1); } return m - 1; };
  const api = { num, open, get opening() { return !!src && !quiet; }, hush: (q) => { quiet = q; }, end: () => { for (let i = 0; i < 5; i++) push(); return Buffer.from(out); } };
  api.int = (where, n) => { const z = num(where, api.opening ? 0 : n < 0 ? -2 * n - 1 : 2 * n); return z % 2 ? -(z + 1) / 2 : z / 2; };
  api.str = (where, s) => { const b = api.opening ? null : Buffer.from(s, "utf8"), o = []; let x = 0, y = 0; for (let i = 0; ; i++) { const c = num([`${where}a${x}`, `${where}b${y}.${x}`], b ? (i < b.length ? b[i] + 1 : 0) : 0); if (!c) break; o.push(c - 1); y = x; x = c; } return Buffer.from(o).toString("utf8"); };
  return api;
}
/** names said once: the first time spelled, after that by number */
const naming = (C, tag) => { const ids = new Map(), list = []; return (where, s) => { const op = C.opening, i = C.num(where, op ? 0 : ids.has(s) ? ids.get(s) + 1 : 0); if (i) return list[i - 1]; const x = C.str(tag, s); ids.set(x, list.length); list.push(x); return x; }; };
const letter = /[\p{L}\p{M}\p{N}]/u;   // regex-ok: only a guess at where a word ends, always put right by a number; it decides nothing about language
/** places in a text, from left to right */
const spans = (C, tag) => (text, cur, start, end) => { let g = cur; while (g < text.length && text.charCodeAt(g) <= 32) g++; const s = g + C.int([tag, `${tag}${text[g] ?? ""}`], start - g); let e = s + 1; if (letter.test(text[s] ?? "")) while (e < text.length && letter.test(text[e])) e++; return [s, e + C.int([`${tag}e`, `${tag}e${text[e] ?? ""}${text[e + 1] ?? ""}`], end - e)]; };
const same = (s) => (s === undefined ? "\u0000undefined" : JSON.stringify(s));

function reading(C) {
  const name = naming(C, "s"), span = spans(C, "t"), said = new Map(), other = (v) => JSON.parse(name(["o"], same(v)));
  return (text, R) => {
    const op = C.opening, sentences = [], lines = [], links = [], n = C.num(["ns"], op ? 0 : R.sentences.length); let cur = 0;
    for (let i = 0; i < n; i++) { const S = op ? null : R.sentences[i], s = cur + C.int(["so"], op ? 0 : S.offset - cur), k = C.num(["sl"], op ? 0 : S.text.length), plain = op || (text.startsWith(S.text, S.offset) && S.order === i && Object.keys(S).join() === "text,offset,order"); if (C.num(["sp"], plain ? 0 : 1)) throw new Error("a sentence that is not the text at its place"); sentences.push({ text: text.slice(s, s + k), offset: s, order: i }); cur = s + k; }
    const m = C.num(["nl"], op ? 0 : R.lines.length); let sent = -1; cur = 0;
    for (let i = 0; i < m; i++) { const L = op ? null : R.lines[i], cutAt = op ? 0 : L[0].lastIndexOf(".") + 1, pre = name(["lp"], op ? null : L[0].slice(0, cutAt)), num = op ? 0 : Number(L[0].slice(cutAt)); if (!op && (String(num) !== L[0].slice(cutAt) || L.length !== 2)) throw new Error(`a sentence named in a way not known: ${L[0]}`); sent += 1 + C.int(["li"], num - sent - 1); if (sentences[sent] && cur < sentences[sent].offset) cur = sentences[sent].offset;
      const len = C.num(["lw"], op ? 0 : L[1].length), row = []; let u1 = "", u2 = "", want = 1;
      for (let j = 0; j < len; j++) { const c = op ? [] : L[1][j].split("\t"); if (!op && c.length !== 10) throw new Error("a word's line without ten columns");
        const odd = C.num(["id"], op ? 0 : c[0] === String(want) ? 0 : 1), id = odd ? name(["ix"], c[0]) : String(want++), g = op ? 0 : text.indexOf(c[1], cur), here = op ? 0 : c[1] && g >= 0 && g - cur <= 40 ? 0 : 1; let form;
        if (C.num(["w"], here)) form = name(["wf"], c[1]); else { const [s, e] = span(text, cur, g, op ? 0 : g + c[1].length); form = text.slice(s, e); cur = e; }
        // what it was read as: told by how lately this form was read so
        let mine = said.get(form); if (!mine) said.set(form, (mine = [])); const key = op ? null : [c[2], c[3], c[4], c[5], c[8], c[9]].join("\t"), r = op ? 0 : mine.indexOf(key) + 1, got = C.num([`r${Math.min(mine.length, 3)}`, `r${u1}.${form}`], r); let as;
        if (got) { as = mine[got - 1]; mine.splice(got - 1, 1); } else { const low = form.toLowerCase(), l = op ? "" : c[2], how = C.num(["lh"], op ? 0 : l === form ? 0 : l === low ? 1 : 2); let lemma = how === 0 ? form : low; if (how === 2) { let p = 0; if (!op) while (p < low.length && low[p] === l[p]) p++; const back = C.num(["lb"], low.length - p); lemma = low.slice(0, low.length - back) + C.str("l", l.slice(p)); } const u = name(["u", `u${u1}`], c[3]); as = [lemma, u, name([`x${u}`], c[4]), name([`f${u}`], c[5]), name(["c8"], c[8]), name(["c9"], c[9])].join("\t"); }
        mine.unshift(as); const a = as.split("\t"), u = a[1], d = name([`d${u}`, `d${u}.${u1}`, `d${form}.${u1}`], c[7]), hd = op ? 0 : c[6] === "0" ? 1 : /^\d+$/.test(c[6]) && !odd ? 2 + (((x) => (x < 0 ? -2 * x - 1 : 2 * x))(Number(c[6]) - Number(id))) : 0, z = C.num([`h${d}`, `h${d}.${u1}`, `h${d}.${u1}.${u2}.${u}`], hd), up = z === 0 ? name(["hx"], c[6]) : z === 1 ? "0" : String(Number(id) + (z % 2 ? -(z - 1) / 2 : (z - 2) / 2));
        row.push([id, form, a[0], a[1], a[2], a[3], up, d, a[4], a[5]].join("\t")); u2 = u1; u1 = u; }
      lines.push([`${pre}${sent}`, row]); }
    const q = C.num(["nk"], op ? 0 : R.links.length); let last = 0;
    for (let i = 0; i < q; i++) { const [word, at, to, tw, sure, ok] = op ? [] : R.links[i]; if (!op && R.links[i].length !== 6) throw new Error("a link not as known"); const s = last + C.int(["ka"], op ? 0 : at[0] - last), sp = spans(C, "k")(text, s, op ? 0 : at[0], op ? 0 : at[1]), w = text.slice(sp[0], sp[1]), W = C.num(["kw"], op || word === w ? 0 : 1) ? other(word) : w; last = s; let T = null, x = null;
      if (C.num(["kt", `kt${w}`], to ? 1 : 0)) { const a = sp[0] - C.int(["kd", `kd${w}`], op ? 0 : sp[0] - to[0]); T = spans(C, "z")(text, a, op ? 0 : to[0], op ? 0 : to[1]); } const tt = T ? text.slice(T[0], T[1]) : null, mode = C.num([`km${!!T}`], op ? 0 : tw === null ? 0 : tw === tt ? 1 : 2); x = mode === 0 ? null : mode === 1 ? tt : other(tw);
      const n4 = op ? 0 : typeof sure === "number" && Math.round(sure * 1e4) / 1e4 === sure && sure >= 0 ? Math.round(sure * 1e4) + 1 : 0, S = C.num([`kc${!!T}`], n4), v = S ? (S - 1) / 1e4 : other(sure); links.push([W, sp, T, x, v, JSON.parse(name(["ko"], same(ok)))]); }
    const rest = op ? null : Object.fromEntries(Object.entries(R).filter(([k]) => !["sentences", "lines", "links"].includes(k))); return { sentences, lines, links, ...other(rest) }; };
}
function pairing(C) {
  const name = naming(C, "s"), span = spans(C, "t");
  return (text, X) => { const op = C.opening, words = [], pairs = [], n = C.num(["nw"], op ? 0 : X.words.length); let cur = 0; const step = prefixed(C, name);
    for (let i = 0; i < n; i++) { const w = op ? [] : X.words[i], [s, e] = span(text, cur, w[0], w[1]); words.push([s, e, step("p", w[2])]); cur = e; }
    const at = new Map(words.map((w, i) => [w[2], i])), m = C.num(["np"], op ? 0 : X.pairs.length); let last = -1;
    for (let i = 0; i < m; i++) { const p = op ? {} : X.pairs[i], is = name(["is"], p.is), k = C.num(["pk"], op ? 0 : p.words.length), ws = []; if (!op && (new Set(p.words).size !== k || Object.keys(p).some((x) => !["is", "words", "o"].includes(x)))) throw new Error("a pairing not as known"); let from = last;
      for (let j = 0; j < k; j++) { const y = op ? 0 : at.has(p.words[j]) ? 0 : 1; if (C.num(["pm"], y)) { ws.push(name(["pw"], p.words?.[j])); continue; } const t = from + C.int([`pd${j > 0}`], op ? 0 : at.get(p.words[j]) - from); ws.push(words[t][2]); from = t; if (j === 0) last = t; }
      pairs.push({ is, words: ws, ...(C.num(["po"], op ? 0 : p.o === undefined ? 0 : 1) ? { o: step("o", p.o) } : {}) }); }
    return { words, pairs }; };
}
/** numbered places (01001001003): told by what changed since the last one */
const prefixed = (C, name) => { const last = new Map(); return (tag, s) => { const op = C.opening, l = last.get(tag), fits = !op && l && l.length === s.length && /^\d+$/.test(s) && /^\d+$/.test(l); let out; if (C.num([`${tag}f`], fits ? 1 : 0)) { let k = 0; if (!op) while (k < s.length && s[k] === l[k]) k++; k = C.num([`${tag}k`], k); out = l.slice(0, k); if (k < l.length) for (let i = k; i < l.length; i++) { const d = i === k ? C.num([`${tag}d`, `${tag}d${l.length - i}`], op ? 0 : (Number(s[i]) - Number(l[i]) + 10) % 10) : C.num([`${tag}q${l.length - i}`, `${tag}q${l.length - i}.${l.slice(i, i + 1)}`], op ? 0 : Number(s[i])); out += i === k ? (Number(l[i]) + d) % 10 : d; } } else out = C.str(tag, s); last.set(tag, out); return out; }; };

const MAKE = { reading, pairs: pairing };
function run(kind, text, value, bytes, after) {
  const heads = [sha(Buffer.from(text, "utf8")), ...after.map((a) => sha(a.bytes))], head = Buffer.concat([MAGIC, Buffer.from([KINDS[kind], after.length]), ...heads]);
  if (bytes && !bytes.subarray(0, head.length).equals(head)) throw new Error("not packed from this text, or not after these: refused");
  const C = coder(bytes ? bytes.subarray(head.length) : null), go = MAKE[kind](C);
  if (after.length) { C.hush(true); after.forEach((a, i) => go(a.text, a.value ?? run(kind, a.text, null, a.bytes, after.slice(0, i)))); C.hush(false); }
  if (bytes) { C.open(bytes.subarray(head.length)); return go(text, null); } go(text, value); return Buffer.concat([head, C.end()]);
}
const packed = (kind) => (text, value, { after = [] } = {}) => { const b = run(kind, text, value, null, after); if (!isDeepStrictEqual(run(kind, text, null, b, after), JSON.parse(JSON.stringify(value)))) throw new Error(`the ${kind} did not come back the same: not packed`); return b; }, opened = (kind) => (text, bytes, { after = [] } = {}) => run(kind, text, null, bytes, after);
export const packReading = packed("reading"), openReading = opened("reading"), packPairs = packed("pairs"), openPairs = opened("pairs");
