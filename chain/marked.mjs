// marked.mjs: A FILE SOMEONE ELSE MARKED, SET DOWN AS WHAT ITS GIVER SAYS. A mark in a file is not a fact: it is one giver's claim about one word. Nothing here takes a claim to be so; that is for whoever weighs it.
//   panini.marks_source (INS·Figure)  the line of bank/SOURCES.jsonl: who gives it, by whom it was made, its licence and where that was read
//   panini.marked_file  (INS·Figure)  { source, name, bytes }                the file as it came, kept once by its hash. Nothing below can lose any of it.
//   panini.marked_schema (SIG·Ground) { file, layout, n, fields, rows, comes_back }   how the file is cut, resting on the file. Cut otherwise later, the new schema rests on the old, and both stay.
// A FIELD IS A NAMELESS REFERENT ("field:<hash of source and place>"). The word the file uses for it is kept beside it, as its alias (`as`), and nothing here goes by that word. What is said of a field is how it
// behaves: how many rows fill it, how many different values it has, what share of the words it fills give the name of a row (`points`), and how near that row is
// against the same field moved along by half the file (`near`: 1 is no nearer than by chance; a head, or who is meant, points close by). The first
// field whose value never comes twice in one sentence (in the whole file, where no sentences are marked off) is what names the rows (`names` 1).
//   rows        a blob { breaks, columns: [{ ref, values, at }] }: at[i] is which of `values` row i has, -1 for none. One shape for every file, so whoever reads the marks needs no format of anyone's.
//   comes_back  the file written again from what was read is the same, byte for byte. When it is not, that is said here: the bytes are still kept, and a better cut can be made from them.
// LICENCE. status (of the source): "open" (public domain, CC0, CC BY, CC BY-SA), "noncommercial", "check" (nobody here has read it), "refused" (no changes allowed, or research only).
//   mayFold(status, mode): mode "commercial" folds open ones; "noncommercial" (the default everywhere: nothing here is sold) folds those too. "check" and "refused" are folded in neither, nor loaded.
//   node chain/marked.mjs <logdir> <source id> <file> [--form table|conllu|tags]      env PHAROS_LIB
import { readFileSync, existsSync, realpathSync } from "node:fs"; import { createHash } from "node:crypto"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
export const KINDS = Object.freeze({ "panini.marks_source": "INS·Figure", "panini.marked_file": "INS·Figure", "panini.marked_schema": "SIG·Ground" });
export const MODES = Object.freeze({ commercial: ["open"], noncommercial: ["open", "noncommercial"] });
export const mayFold = (status, mode = "noncommercial") => { if (!Object.hasOwn(MODES, mode)) throw new Error(`no such mode: ${mode}`); return MODES[mode].includes(status); };
export const sources = (file = new URL("../bank/SOURCES.jsonl", import.meta.url)) => readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const sha = (x) => createHash("sha256").update(x).digest("hex");

// each form: cut(text) -> { rows: Map of place -> value for each row, breaks, rest }, and paste(what was cut) -> the text again
const FORMS = {
  table: {
    cut(text) { const lines = text.split("\n"), end = lines.at(-1) === "" ? (lines.pop(), true) : false, head = lines.shift().split("\t"), rows = lines.map((l) => { const c = l.split("\t"); return new Map(c.map((v, k) => [String(k), v])); });
      return { rows, breaks: [0], rest: { head, end, width: lines.map((l) => l.split("\t").length) }, alias: (place) => head[Number(place)] ?? null }; },
    paste({ rows, rest }) { return [rest.head.join("\t"), ...rows.map((r, i) => Array.from({ length: rest.width[i] }, (_, k) => r.get(String(k)) ?? "").join("\t"))].join("\n") + (rest.end ? "\n" : ""); },
  },
  // ten columns, a blank line between sentences; a column of key=value pairs is cut into its keys, each a field of its own ("5/Case")
  conllu: {
    cut(text) { const rows = [], breaks = [], order = [], other = []; let fresh = true;
      for (const l of text.split("\n")) { if (l === "" || l[0] === "#") { other.push(l); order.push(-1); fresh ||= l === ""; continue; }
        if (fresh) { breaks.push(rows.length); fresh = false; }
        const r = new Map(), keys = {}; l.split("\t").forEach((v, k) => { if ((k !== 5 && k !== 9) || v === "_") { r.set(String(k), v); return; } keys[k] = []; for (const p of v.split("|")) { const at = p.indexOf("="), key = at < 0 ? p : p.slice(0, at), place = `${k}/${key}`; keys[k].push([place, at >= 0]); r.set(place, at < 0 ? "" : p.slice(at + 1)); } });
        order.push(keys); rows.push(r); }
      return { rows, breaks, rest: { order, other }, alias: (place) => place.includes("/") ? place.slice(place.indexOf("/") + 1) : ["ID", "FORM", "LEMMA", "UPOS", "XPOS", "FEATS", "HEAD", "DEPREL", "DEPS", "MISC"][Number(place)] ?? null }; },
    paste({ rows, rest }) { let r = 0, o = 0; return rest.order.map((keys) => { if (keys === -1) return rest.other[o++]; const row = rows[r++]; return Array.from({ length: 10 }, (_, k) => keys[k] ? keys[k].map(([p, eq]) => p.slice(p.indexOf("/") + 1) + (eq ? `=${row.get(p)}` : "")).join("|") : row.get(String(k))).join("\t"); }).join("\n"); },
  },
};
// marked text: every <word ...> is a row and each attribute a field; the text between them is kept as it stands
FORMS.tags = {
  cut(text) { const rows = [], breaks = [], between = [], keys = []; let at = 0;
    for (const m of text.matchAll(/<word\b([^>]*?)(\/?)>/g)) { const gap = text.slice(at, m.index), r = new Map(), k = []; if (!rows.length || gap.includes("<sentence")) breaks.push(rows.length); between.push(gap); at = m.index + m[0].length; for (const [, name, v] of m[1].matchAll(/([^\s=]+)="([^"]*)"/g)) { r.set(name, v); k.push(name); } keys.push([k, m[2]]); rows.push(r); }
    return { rows, breaks, rest: { between, keys, end: text.slice(at) }, alias: (place) => place }; },
  paste({ rows, rest }) { return rows.map((r, i) => `${rest.between[i]}<word${rest.keys[i][0].map((k) => ` ${k}="${r.get(k)}"`).join("")}${rest.keys[i][1]}>`).join("") + rest.end; },
};
const NONE = { table: "", conllu: "_", tags: "" };
// a field whose values are all of one length, and are not the names of rows, may hold a mark in each letter ("v3ppie---"): each letter's place is a field too, beside the whole.
// Only where the letters combine: more whole values than all the letters of all the places. ("Nom", "Gen", "Dat" are words, not codes, and cut up they would be counted again.)
const letters = (x, named) => { const w = x.values[0]?.length ?? 0; if (w < 2 || x.values.length < 3 || x.values.some((v) => v.length !== w || named.has(v))) return [];
  const cut = Array.from({ length: w }, (_, k) => { const values = [], code = new Map(), to = x.values.map((v) => { if (!code.has(v[k])) { code.set(v[k], values.length); values.push(v[k]); } return code.get(v[k]); }); return { place: `${x.place}@${k}`, values, at: x.at.map((c) => (c < 0 ? -1 : to[c])) }; }).filter((y) => y.values.length > 1); return x.values.length > cut.reduce((a, y) => a + y.values.length, 0) ? cut : []; };

/** cutFile(bytes, form, source) -> { schema, rows }: pure */
export function cutFile(bytes, form, source) {
  if (!FORMS[form]) throw new Error(`no way to cut "${form}" yet: add one to FORMS`);
  const text = Buffer.from(bytes).toString("utf8"), c = FORMS[form].cut(text), n = c.rows.length, places = [...new Set(c.rows.flatMap((r) => [...r.keys()]))].sort((a, b) => parseFloat(a) - parseFloat(b) || (a < b ? -1 : 1));
  const columns = places.map((place) => { const values = [], code = new Map(), at = c.rows.map((r) => { const v = r.get(place); if (v === undefined || v === NONE[form]) return -1; if (!code.has(v)) { code.set(v, values.length); values.push(v); } return code.get(v); }); return { place, values, at }; });
  const filled = (x) => x.at.reduce((a, v) => a + (v >= 0), 0), whole = (x) => { if (filled(x) !== n) return false; const from = new Set(c.breaks); let seen = new Set(); for (let i = 0; i < n; i++) { if (from.has(i)) seen = new Set(); if (seen.has(x.at[i])) return false; seen.add(x.at[i]); } return true; }, naming = columns.find(whole), named = new Set(naming?.values ?? []);
  for (const x of [...columns]) if (x !== naming) columns.push(...letters(x, named));
  for (const x of columns) x.ref = `field:${sha(`${source}\n${form}\n${x.place}`).slice(0, 24)}`;
  // where a value is the name of a row (of this sentence, else of the file), how far off that row is; against how far off it is with the field's values moved along by half the file. A person marked "3" is also a row's name, and is no nearer for it
  const home = new Map(), sent = new Int32Array(n); { let s = -1; const from = new Set(c.breaks); for (let i = 0; i < n; i++) { if (from.has(i)) s++; sent[i] = s; if (naming) home.set(`${s} ${naming.values[naming.at[i]]}`, i); } }
  const pointing = (x) => { if (!naming || x === naming || !x.values.some((v) => named.has(v))) return { points: 0, near: 1 }; const all = [], half = n >> 1; let got = 0, d = 0, m = 0, e = 0; for (let i = 0; i < n; i++) { if (x.at[i] < 0) continue; const t = home.get(`${sent[i]} ${x.values[x.at[i]]}`); if (t !== undefined) { got++; d += Math.abs(t - i); } all.push(i); }
    for (const [k, i] of all.entries()) { const t = home.get(`${sent[i]} ${x.values[x.at[all[(k + (all.length >> 1)) % all.length]]]}`); if (t !== undefined) { m++; e += Math.abs(t - i); } } return { points: +(got / all.length).toFixed(4), near: got && m && e ? +((d / got) / (e / m)).toFixed(4) : 1 }; };
  const fields = columns.map((x) => ({ ref: x.ref, as: x.place.includes("@") ? `${c.alias(x.place.slice(0, x.place.lastIndexOf("@")))}, letter ${1 + Number(x.place.slice(x.place.lastIndexOf("@") + 1))}` : c.alias(x.place), place: x.place, filled: filled(x), distinct: x.values.length, names: x === naming ? 1 : 0, ...pointing(x) }));
  return { schema: { layout: form, n, sentences: c.breaks.length, fields, comes_back: Buffer.from(FORMS[form].paste(c), "utf8").equals(Buffer.from(bytes)) }, rows: { breaks: c.breaks, columns: columns.map(({ ref, values, at }) => ({ ref, values, at })) } };
}

/** loadMarked({ P, dir, source, name, bytes, form }) -> what was set down. Loaded again unchanged it adds nothing. */
export function loadMarked({ P, dir, source, name, bytes, form = "table" }) {
  if (!mayFold(source.status)) return { gap: source.status === "refused" ? "licence_refuses" : "licence_not_read", source: source.id };
  const h = P.open("reading", { dir, writer: "panini" }), all = P.entries(h), gone = P.takenBack(all); for (const [k, cell] of Object.entries(KINDS)) if (!P.hasKind(h, k)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${k}`, body: { name: k, cell } });
  let added = 0; const put = (kind, addr, body, of = []) => { const was = all.findLast((e) => e.kind === kind && e.addr === addr && !gone.has(e.id)); if (was && P.canonical(was.body) === P.canonical(body) && of.every((o) => was.of.includes(o))) return was.id; added++; const on = [...of, ...(was ? [was.id] : [])]; return P.weave(h, { cell: KINDS[kind], kind, addr, body, ...(on.length ? { of: on } : {}) }).id; };
  const s = put("panini.marks_source", `marks_source:${source.id}`, source), file = put("panini.marked_file", `marked_file:${source.id}/${name}`, { source: source.id, name, bytes: P.putBlob(h, bytes), size: bytes.length }, [s]);
  const { schema, rows } = cutFile(bytes, form, source.id), id = put("panini.marked_schema", `marked_schema:${source.id}/${name}`, { file, source: source.id, ...schema, rows: P.putBlob(h, Buffer.from(JSON.stringify(rows))) }, [file]);
  return { schema: id, n: schema.n, sentences: schema.sentences, fields: schema.fields.length, comes_back: schema.comes_back, added };
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2), i = args.indexOf("--form"), form = i < 0 ? "table" : args.splice(i, 2)[1], [dir, id, file] = args, lib = process.env.PHAROS_LIB, source = sources().find((s) => s.id === id);
  if (!dir || !file || !lib || !source) { console.error("refused: PHAROS_LIB=<module> node chain/marked.mjs <logdir> <source id in bank/SOURCES.jsonl> <file> [--form table|conllu|tags]"); process.exit(2); }
  const P = await import(lib.startsWith("file:") ? lib : pathToFileURL(path.resolve(lib)).href); console.log(JSON.stringify(loadMarked({ P, dir: path.resolve(dir), source, name: path.basename(file), bytes: readFileSync(file), form })));
}
