// the-fold/reading-pack.mjs: THE READING'S ROWS, PACKED WITH THEIR ADDRESSES AND WITHOUT THE TEXT (2026-11-28).
// pharos-reading.mjs readingRows gives the rows { s, id, form, lemma, upos, feats, head, deprel, at, end } of a text. For a text that lives
// somewhere with an address (a Zenodotus document: path + sha256) the rows are kept as MARKS: every label the reader nominated and where the
// token stands, but not the token. A form is whatever the text holds at [at, end); a lemma that is the form, or the form in lower case, is
// stored as that fact and not as a string. Only what the text does not hold at an address is spelled (a lemma that differs, a token the
// tokenizer rewrote so that it has no address). So the pack points back into its source and does not restate it.
//   packRows(rows)            -> Buffer  (UDRows@1: a JSON header of the label tables, then one varint record per row, squeezed)
//   unpackRows(buffer, text)  -> rows, equal to the rows packed, given the same text; with no text, `form` (and a lemma stored as "the
//                                form") is null and `needsText` is true: the marks are still whole (labels, heads, addresses)
// Pure: no clock, no log, no model. A row whose ids do not count 1..n inside its sentence is refused (it is not a reading's row).
import zlib from "node:zlib";
export const PACK_SCHEMA = "UDRows@1";
const put = (out, n) => { if (!Number.isInteger(n) || n < 0) throw new TypeError(`reading-pack: not a count: ${n}`); do { let b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 128; out.push(b); } while (n > 0); };
const table = () => { const ix = new Map(), list = []; return { list, of: (v) => { let i = ix.get(v); if (i === undefined) { i = list.length; ix.set(v, i); list.push(v); } return i; } }; };

export function packRows(rows, { quality = 9 } = {}) {
  if (!Array.isArray(rows)) throw new TypeError("packRows: rows must be the reader's rows");
  const lemma = table(), upos = table(), feats = table(), deprel = table(), form = table(), extra = table(), body = [];
  let s = null, expect = 1, cur = 0, sentences = 0;
  for (const r of rows) {
    const fresh = r.s !== s; if (fresh) { if (s !== null && r.s < s) throw new TypeError("packRows: sentences out of order"); s = r.s; expect = 1; sentences++; }
    if (r.id !== expect++) throw new TypeError(`packRows: sentence ${r.s} ids do not count from 1 (${r.id})`);
    const addressed = Number.isInteger(r.at) && Number.isInteger(r.end) && r.end >= r.at && r.at >= cur;
    const f = String(r.form ?? ""), l = r.lemma == null ? null : String(r.lemma);
    put(body, fresh ? 1 : 0);
    if (addressed) { put(body, r.at - cur + 1); put(body, r.end - r.at); cur = r.at; } else { put(body, 0); put(body, form.of(f)); }
    put(body, l === null ? 0 : l === f ? 1 : l === f.toLowerCase() ? 2 : lemma.of(l) + 3);
    put(body, upos.of(r.upos ?? "")); put(body, feats.of(r.feats ?? "")); put(body, r.head ?? 0); put(body, deprel.of(r.deprel ?? ""));
    const rest = Object.keys(r).filter((k) => !["s", "id", "form", "lemma", "upos", "feats", "head", "deprel", "at", "end"].includes(k) && !(addressed === false && (k === "at" || k === "end")));
    put(body, rest.length ? extra.of(JSON.stringify(Object.fromEntries(rest.sort().map((k) => [k, r[k]])))) + 1 : 0);
  }
  const head = Buffer.from(JSON.stringify({ schema: PACK_SCHEMA, rows: rows.length, sentences, firstSentence: rows.length ? rows[0].s : 0, lemma: lemma.list, upos: upos.list, feats: feats.list, deprel: deprel.list, form: form.list, extra: extra.list }), "utf8");
  const len = []; put(len, head.length);
  return squeeze(Buffer.concat([Buffer.from(len), head, Buffer.from(body)]), quality);
}
// THE SQUEEZE (2026-11-28, measured on 67,930 rows: deflate level 9 242,163 bytes in 66 ms; Brotli quality 9 211,474 in 93 ms; quality 11 188,147 in 1,586 ms; a column per field was no smaller than rows).
// A pack is written with Brotli at quality 9 (about deflate's time, 13% smaller) behind one marker byte; `repack(buffer, 11)` squeezes an existing pack harder when time is cheap (the night). A pack that begins with deflate's own
// first byte is the earlier form and is still read.
const BROTLI = 0x42, squeeze = (raw, quality) => Buffer.concat([Buffer.from([BROTLI]), zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: quality, [zlib.constants.BROTLI_PARAM_LGWIN]: 24, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } })]);
const unsqueeze = (buffer) => (buffer[0] === BROTLI ? zlib.brotliDecompressSync(buffer.subarray(1)) : zlib.inflateSync(buffer));
export const repack = (buffer, quality = 11) => squeeze(unsqueeze(buffer), quality);
export const rawOf = unsqueeze;

export function unpackRows(buffer, text = null) {
  const b = unsqueeze(buffer); let i = 0;
  const get = () => { let n = 0, mul = 1; for (;;) { const x = b[i++]; n += (x & 127) * mul; if (x < 128) return n; mul *= 128; } };
  const hl = get(), H = JSON.parse(b.subarray(i, i + hl).toString("utf8")); i += hl;
  if (H.schema !== PACK_SCHEMA) throw new TypeError(`unpackRows: schema ${H.schema} is not ${PACK_SCHEMA}`);
  const rows = []; let s = H.firstSentence - 1, id = 0, cur = 0, needsText = false;
  for (let n = 0; n < H.rows; n++) {
    if (get() === 1 || n === 0) { s = n === 0 ? H.firstSentence : s + 1; id = 0; }
    const d = get(); let at = null, end = null, form;
    if (d > 0) { at = cur + d - 1; end = at + get(); cur = at; form = text == null ? null : text.slice(at, end); if (text == null) needsText = true; } else form = H.form[get()];
    const lc = get(), lemma = lc === 0 ? null : lc === 1 ? form : lc === 2 ? (form == null ? null : form.toLowerCase()) : H.lemma[lc - 3];
    const row = { s, id: ++id, form, lemma, upos: H.upos[get()], feats: H.feats[get()], head: get(), deprel: H.deprel[get()], ...(at != null ? { at, end } : {}) };
    const x = get(); rows.push(x ? { ...JSON.parse(H.extra[x - 1]), ...row } : row);
  }
  return Object.assign(rows, { needsText });
}
