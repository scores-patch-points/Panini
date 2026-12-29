// marked.mjs: A FILE SOMEONE ELSE MARKED, SET DOWN AS WHAT ITS GIVER SAYS. A mark in a file is not a fact: it is one giver's claim about one word. Nothing here takes a claim to be so; that is for whoever weighs it.
//   panini.marks_source (INS·Figure)  the line of bank/SOURCES.jsonl: who gives it, by whom it was made, its licence and where that was read
//   panini.marked_file  (INS·Figure)  { source, name, bytes }                the file as it came, kept once by its hash. Nothing below can lose any of it.
//   panini.marked_schema (SIG·Ground) { file, layout, n, fields, rows, comes_back }   how the file is cut, resting on the file. Cut otherwise later, the new schema rests on the old, and both stay.
// A FIELD IS A NAMELESS REFERENT ("field:<hash of source and place>"). The word the file uses for it is kept beside it, as its alias (`as`), and nothing here goes by that word. What is said of a field is how it
// behaves: how many rows fill it, how many different values it has, what share of the words it fills give the name of a row (`points`), and how near that row is
// against the same field moved along by half the file (`near`: 1 is no nearer than by chance; a head, or who is meant, points close by). The first
// field whose value never comes twice in one sentence (in the whole file, where no sentences are marked off) is what names the rows (`names` 1); of several, the one the other fields point at.
// WHO SAYS IT is not always whose file it is: a source may have taken some of its marks from another. Its line's `tellers` say so: [{ teller, form, fields, where, read_from }], for these fields (a place, or "5/*"), in the
// rows whose sentence begins so (where: { field, starts }; in all of them without one), or in the files whose name begins so (where: { file }) or that are named (where: { files }). What no rule covers is the source's own. Two files that took their marks from one hand are one voice.
// A rule may also have a `status` of its own, where those marks are not under the source's licence ("used with permission"): the field then says so (`status`), and is folded only where that allows it.
// What a file says of a whole sentence (its book, its chapter) is a field too, "#/<key>", with `per` "sentence".
//   rows        a blob { breaks, tellers, columns: [{ ref, values, at, by }] }: at[i] is which of `values` row i has, -1 for none; by: whose the marks are, [[from this row on, which of `tellers`]]. One shape for every file, so whoever reads the marks needs no format of anyone's.
//   A file may be registered and not kept (keep: false): the entry then has its hash (`sha256`), its size and where it stands (`from`, at a commit), the schema is whole, and `rows` is null. Kept later, the same schema gets its rows.
//   comes_back  the file written again from what was read is the same, byte for byte. When it is not, that is said here: the bytes are still kept, and a better cut can be made from them.
// LICENCE. status (of the source): "open" (public domain, CC0, CC BY, CC BY-SA), "noncommercial", "check" (nobody here has read it), "refused" (no changes allowed, or research only).
//   mayFold(status, mode): mode "commercial" folds open ones; "noncommercial" (the default everywhere: nothing here is sold) folds those too. "check" and "refused" are folded in neither, nor loaded.
//   node chain/marked.mjs <logdir> <source id> <file...> [--form table|conllu|tags|tags/|lines|words|trees|jsonl|tf|cdl|cora|slash|csv] [--from <where, at a commit>]      (--from: registered, not kept; --under <folder>: put before the names, where two folders name their files alike)      env PHAROS_LIB
import { readFileSync, existsSync, realpathSync } from "node:fs"; import { createHash } from "node:crypto"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
import { mode } from "../reader/the-fold/mode.mjs";
export const KINDS = Object.freeze({ "panini.marks_source": "INS·Figure", "panini.marked_file": "INS·Figure", "panini.marked_schema": "SIG·Ground" });
export const MODES = Object.freeze({ commercial: ["open"], noncommercial: ["open", "noncommercial"] });
export const mayFold = (status, mode = "noncommercial") => { if (!Object.hasOwn(MODES, mode)) throw new Error(`no such mode: ${mode}`); return MODES[mode].includes(status); };
// bank/SAME-HAND.jsonl: a treebank made out of another registered source says whose marks it carries, so that one hand published twice is not heard as two voices
const SAME = ((f) => (existsSync(f) ? readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []))(new URL("../bank/SAME-HAND.jsonl", import.meta.url));
// bank/SOURCES.jsonl is written by hand; bank/SOURCES-treebanks.jsonl by scripts/register-treebanks.mjs, one line for each treebank, from its own licence file
export const sources = (files = ["SOURCES.jsonl", "SOURCES-treebanks.jsonl"].map((f) => new URL(`../bank/${f}`, import.meta.url))) => [files].flat().filter((f) => existsSync(f)).flatMap((f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l))).map((s) => { const same = SAME.filter((x) => x.source === s.id).map(({ source, ...x }) => x); return same.length ? { ...s, tellers: [...(s.tellers ?? []), ...same] } : s; });
/** what a licence's tag allows: "open", "noncommercial", "refused", or "check" where it is none of the ones named here */
export const statusOf = (licence) => (/^(CC0|PD|CC BY(-SA)?)( \d(\.\d)?)?$/.test(licence ?? "") ? "open" : /^CC BY-NC(-SA)?( \d(\.\d)?)?$/.test(licence ?? "") ? "noncommercial" : /^CC BY(-NC)?-ND/.test(licence ?? "") ? "refused" : "check"); // regex-ok: a licence tag
const sha = (x) => createHash("sha256").update(x).digest("hex");

// each form: cut(text) -> { rows: Map of place -> value for each row, breaks, rest }, and paste(what was cut) -> the text again
const STD = ["ID", "FORM", "LEMMA", "UPOS", "XPOS", "FEATS", "HEAD", "DEPREL", "DEPS", "MISC"];
const FORMS = {
  table: {
    cut(text) { const lines = text.split("\n"), end = lines.at(-1) === "" ? (lines.pop(), true) : false, head = lines.shift().split("\t"), rows = lines.map((l) => { const c = l.split("\t"); return new Map(c.map((v, k) => [String(k), v])); });
      return { rows, breaks: [0], rest: { head, end, width: lines.map((l) => l.split("\t").length) }, alias: (place) => head[Number(place)] ?? null }; },
    paste({ rows, rest }) { return [rest.head.join("\t"), ...rows.map((r, i) => Array.from({ length: rest.width[i] }, (_, k) => r.get(String(k)) ?? "").join("\t"))].join("\n") + (rest.end ? "\n" : ""); },
  },
  // ten columns (or more, which the file's first line may name), a blank line between sentences; a column of key=value pairs is cut into its keys, each a field of its own ("5/Case"); a key a word gives twice (a verb with two objects) is a second field ("5/Person[obj]#2")
  conllu: {
    cut(text) { const rows = [], breaks = [], heads = [], order = [], other = []; let fresh = true, head = new Map(), given = null; const nl = text.includes("\r\n") && !/(^|[^\r])\n/.test(text) ? "\r\n" : "\n"; // a file made on Windows ends its lines so
      // which columns are lists of named values: features and MISC ("Case=Nom|..."), and one the file names itself whose values are mostly so ("A0:27|A1:33", the roles of a verb)
      const mine = text.match(/^# global\.columns\s*=\s*(.*)$/m)?.[1].trim().split(/\s+/) ?? [], lists = new Map(); for (const k of [5, 9]) if (!mine.length || mine[k]?.toUpperCase() === STD[k]) lists.set(k, "=");
      mine.forEach((name, k) => { if (STD.includes(name.toUpperCase())) return; let all = 0, so = 0; for (const l of text.split(nl)) { if (!l.trim() || l[0] === "#") continue; const v = l.split("\t")[k]; if (!v || v === "_") continue; all++; so += /^[^:|]+:[^|]+(\|[^:|]+:[^|]+)*$/.test(v); } if (so > all / 2) lists.set(k, ":"); });
      for (const l of text.split(nl)) { if (l.trim() === "" || l[0] === "#") { other.push(l); order.push(-1); fresh ||= l.trim() === ""; const eq = l.indexOf("="); if (l.startsWith("# global.columns")) { given = l.slice(eq + 1).trim().split(/\s+/); continue; } if (l && eq > 0) head.set(`#/${l.slice(1, eq).trim()}`, l.slice(eq + 1).trim()); continue; }
        if (fresh) { breaks.push(rows.length); heads.push(head); head = new Map(); fresh = false; }
        const r = new Map(), cells = l.split("\t"), keys = { width: cells.length }; cells.forEach((v, k) => { const sep = lists.get(k); if (!sep || v === "_") { r.set(String(k), v); return; } keys[k] = []; for (const p of v.split("|")) { const at = p.indexOf(sep), key = at < 0 ? p : p.slice(0, at), twice = keys[k].filter(([, , was]) => was === key).length, place = `${k}/${key}${twice ? `#${twice + 1}` : ""}`; keys[k].push([place, at >= 0 ? sep : "", key]); r.set(place, at < 0 ? "" : p.slice(at + 1)); } });
        order.push(keys); rows.push(r); }
      // a heading named otherwise for every text ("# P314392 = CT 55, 001") is no field of its own: where more than half the sentences have one that no other has, name and value together are one field, "#/"
      const times = new Map(); for (const h of heads) for (const k of h.keys()) times.set(k, (times.get(k) ?? 0) + 1); const own = heads.map((h) => [...h.keys()].filter((k) => times.get(k) === 1));
      if (heads.length > 2 && own.filter((o) => o.length).length > heads.length / 2) heads.forEach((h, i) => { if (!own[i].length) return; const said = own[i].map((k) => `${k.slice(2)} = ${h.get(k)}`).join(" | "); for (const k of own[i]) h.delete(k); h.set("#/", said); });
      return { rows, breaks, heads, rest: { nl, order, other }, alias: (place) => place.includes("/") ? place.slice(place.indexOf("/") + 1) : (given ?? STD)[Number(place)] ?? null }; },
    paste({ rows, rest }) { let r = 0, o = 0; return rest.order.map((keys) => { if (keys === -1) return rest.other[o++]; const row = rows[r++]; return Array.from({ length: keys.width }, (_, k) => keys[k] ? keys[k].map(([p, eq, key]) => key + (eq ? `${eq}${row.get(p)}` : "")).join("|") : row.get(String(k))).join("\t"); }).join(rest.nl); },
  },
};
// columns with no line that names them, one word to a line: "lines" parted by a tab, "words" by a space. An empty line begins a sentence; a line of one piece is not a word's, and is kept as it stands
const bare = (sep) => ({
  cut(text) { const rows = [], breaks = [], order = [], other = []; let fresh = true; for (const l of text.split("\n")) { const c = l.split(sep); if (c.length < 2 || l.startsWith("#begin") || l.startsWith("#end")) { other.push(l); order.push(-1); fresh ||= l === ""; continue; } if (fresh) breaks.push(rows.length); fresh = false; rows.push(new Map(c.map((v, k) => [String(k), v]))); order.push(c.length); } return { rows, breaks, rest: { order, other }, alias: () => null }; },
  paste({ rows, rest }) { let r = 0, o = 0; return rest.order.map((w) => { if (w < 0) return rest.other[o++]; const row = rows[r++]; return Array.from({ length: w }, (_, k) => row.get(String(k))).join(sep); }).join("\n"); },
});
FORMS.lines = bare("\t"); FORMS.words = bare(" ");
// bracketed trees, "(NP (N-N dog-dog))": a bracket that holds a word is a row (its label, its word, and `path`, the labels open around it); a bracket inside one that has its word already ("(lemma dog)") is a field of that row.
// What stands once in nearly every tree (its number, its address) is said of the whole sentence.
FORMS.trees = {
  cut(text) { const found = [], open = [], gaps = []; let at = 0, tree = -1; const step = /\(\s*([^\s()]*)(?:([^\S\n]+)([^\s()]+))?|\)/g;
    for (const m of text.matchAll(step)) { if (m[0] === ")") { open.pop(); continue; } if (!open.length) tree++; const [, label, gap, word] = m, up = open.at(-1), it = { label, word, tree, path: open.map((o) => o.label).filter(Boolean).join("/"), of: up?.word !== undefined ? up : null }; open.push(it); if (word === undefined) continue; it.k = found.length; gaps.push([text.slice(at, m.index), m[0].slice(0, m[0].length - word.length - gap.length - label.length), gap]); at = m.index + m[0].length; found.push(it); }
    const seen = new Map(); for (const f of found) if (!f.of) { const k = `${f.path}/${f.label}`; if (!seen.has(k)) seen.set(k, new Map()); const s = seen.get(k); s.set(f.tree, (s.get(f.tree) ?? 0) + 1); } const trees = tree + 1, about = new Set(trees < 5 ? [] : [...seen].filter(([, s]) => s.size >= 0.95 * trees && [...s.values()].every((n) => n === 1)).map(([k]) => k));
    const rows = [], breaks = [], heads = [], where = []; let last = -1, head = new Map(); for (const f of found) { if (f.tree !== last) { last = f.tree; head = new Map(); f.first = true; } const top = f.of ?? f; if (about.has(`${top.path}/${top.label}`)) { head.set(`#/${f.of ? `${top.label}/` : ""}${f.label}`, f.word); where.push([-1, f.label, f.word]); continue; }
      if (f.of && f.of.row !== undefined) { let p = `+/${f.label}`; const r = rows[f.of.row]; for (let n = 2; r.has(p); n++) p = `+/${f.label}#${n}`; r.set(p, f.word); f.row = f.of.row; where.push([f.of.row, f.label, p]); continue; }
      if (!heads.length || heads.at(-1)[0] !== f.tree) { heads.push([f.tree, head]); breaks.push(rows.length); } f.row = rows.length; rows.push(new Map([["label", f.label], ["word", f.word], ["path", f.path]])); where.push([f.row, null, "word"]); }
    return { rows, breaks, heads: heads.map(([, h]) => h), rest: { gaps, where, end: text.slice(at) }, alias: (place) => place.replace("+/", "") }; },
  paste({ rows, rest }) { return rest.gaps.map(([before, open, gap], i) => { const [r, label, w] = rest.where[i]; return `${before}${open}${label ?? rows[r].get("label")}${gap}${r < 0 ? w : rows[r].get(w)}`; }).join("") + rest.end; },
};
// a sentence to a line of JSON, where some of its strings have a piece for every word, parted by spaces. Which ones is found over the whole file: those that have as many pieces as each other in more than half the lines, and oftener than by chance.
// The others are said of the whole sentence. A line where they do not come out even is one row, uncut, and `uncut` says so.
FORMS.jsonl = {
  cut(text) { const rows = [], breaks = [], heads = [], all = text.split("\n").map((l) => (l.trim() ? { o: JSON.parse(l), l } : { l })), lines = all.filter((x) => x.o);
    let written = false; const sizes = new Map(), size = (v) => { if (typeof v !== "string") return [0, 0]; if (!sizes.has(v)) sizes.set(v, [pieces(v, false, written).length, pieces(v, true, written).length]); return sizes.get(v); }, alike = (a, b) => a[0] === b[0] || a[1] === b[1];
    // how often two fields have as many pieces, and how often they would if the lines of one were moved along by half the file: they go together where it is more than half, and half as often again as by chance. A field and its copy always agree and show nothing: they may join, not lead
    const even = (a, b, by = 0) => { let both = 0, same = 0; for (let i = 0; i < lines.length; i++) { const x = size(lines[i].o[a]), y = size(lines[(i + by) % lines.length].o[b]); if (x[0] && y[0]) { both++; same += alike(x, y); } } return both ? same / both : 0; }, half = lines.length >> 1;
    const look = (way) => { written = way; sizes.clear();
      const names = [...new Set(lines.flatMap((x) => Object.keys(x.o)))].filter((k) => { const n = lines.map((x) => size(x.o[k])[1]).filter(Boolean); return n.length > lines.length / 2 && (lines.length < 3 || n.filter((v) => v > 1).length > 0.05 * n.length); });
      const pairs = names.flatMap((a, i) => names.slice(i + 1).map((b) => [a, b, even(a, b)])).filter(([a, b, e]) => e > 0.5 && (lines.length < 20 || e > 1.5 * even(a, b, half))).sort((x, y) => y[2] - x[2]), go = (a, b) => pairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a)), copy = ([a, b]) => lines.filter((x) => x.o[a] && x.o[a] === x.o[b]).length >= lines.length / 2;
      // the largest set of fields that all go together, and of equal ones the most even
      let words = [], lead = null; for (const p of pairs) { if (copy(p)) continue; const all = p.slice(0, 2); for (const k of names) if (!all.includes(k) && all.every((w) => go(w, k))) all.push(k); if (all.length > words.length) { words = all; lead = p; } }
      return { way, words, best: lead?.[2] ?? 0 }; };
    // a file may have its tabs written out as a backslash and a t: read so only where its fields then agree better
    const plain = look(false), other = lines.some((x) => Object.values(x.o).some((v) => typeof v === "string" && v.includes("\\t"))) ? look(true) : plain, { way, words } = other.best > plain.best ? other : plain; written = way; sizes.clear();
    const best = (o, kind) => { const count = new Map(); for (const k of words) { const n = size(o[k])[kind]; if (n) count.set(n, (count.get(n) ?? 0) + 1); } return [...count].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0] ?? [0, 0]; };
    const done = all.map(({ o, l }) => { if (!o) return { l }; const from = rows.length, [a, b] = [best(o, 0), best(o, 1)], kind = b[1] > a[1] ? 1 : 0, [n, times] = kind ? b : a, cut = times > 1, split = words.filter((k) => size(o[k])[0] && (!cut || size(o[k])[kind] === n)), tight = JSON.stringify(o) === l, gaps = {};
      if (split.length) { breaks.push(from); heads.push(new Map(Object.entries(o).filter(([k, v]) => !split.includes(k) && v !== null && v !== "").map(([k, v]) => [`#/${k}`, typeof v === "string" ? v : JSON.stringify(v)]))); const bits = split.map((k) => { const at = cut ? pieces(o[k], kind === 1, way) : [[0, o[k].length]]; let e = 0; gaps[k] = [...at.map(([s, x]) => { const g = o[k].slice(e, s); e = x; return g; }), o[k].slice(e)]; return [k, at.map(([s, x]) => o[k].slice(s, x))]; }); for (let i = 0; i < (cut ? n : 1); i++) rows.push(new Map([...bits.map(([k, w]) => [k, w[i]]), ...(cut ? [] : [["uncut", "1"]])])); } return { o, gaps, from, tight }; });
    return { rows, breaks, heads, rest: { lines: done }, alias: (place) => place }; },
  paste({ rows, rest }) { return rest.lines.map((x) => { if (!x.o) return x.l; const o = Object.fromEntries(Object.entries(x.o).map(([k, v]) => { const g = x.gaps[k]; return [k, g ? g.slice(0, -1).map((s, i) => s + rows[x.from + i].get(k)).join("") + g.at(-1) : v]; })); return x.tight ? JSON.stringify(o) : `{${Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(", ")}}`; }).join("\n"); },
};
// a comma-separated table with a sentence to a line: read as the lines of JSON above are, each line under the names of the first
FORMS.csv = {
  cut(text) { const cells = [], ends = []; let row = [], at = 0; for (const m of text.matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) { if (m.index < at || (m[0] === "" && !row.length)) continue; at = m.index + m[0].length; row.push([m[1] !== undefined ? m[1].replaceAll('""', '"') : m[2], m[1] !== undefined]); if (m[3] !== ",") { cells.push(row); ends.push(m[3]); row = []; } }
    const [head, ...body] = cells, names = (head ?? []).map(([v], i) => v || String(i)), c = FORMS.jsonl.cut(body.map((r) => JSON.stringify(Object.fromEntries(r.map(([v], i) => [names[i] ?? String(i), v])))).join("\n"));
    return { ...c, rest: { ...c.rest, head, ends, quoted: body.map((r) => r.map(([, q]) => q)) } }; },
  paste({ rows, rest }) { const say = (v, q) => (q ? `"${v.replaceAll('"', '""')}"` : v), body = rest.quoted.length ? FORMS.jsonl.paste({ rows, rest }).split("\n").map((l, i) => Object.values(JSON.parse(l)).map((v, k) => say(v, rest.quoted[i][k])).join(",")) : []; return [(rest.head ?? []).map(([v, q]) => say(v, q)).join(","), ...body].map((l, i) => l + (rest.ends[i] ?? "")).join(""); },
};
// where the pieces of a string stand, parted by any white space; `words`: only those with a letter or a number in them (a full stop on its own is no word, and nobody glosses it)
const pieces = (v, words, written) => [...v.matchAll(written ? /(?:(?!\\t)\S)+/g : /\S+/g)].filter((m) => !words || /[\p{L}\p{N}]/u.test(m[0])).map((m) => [m.index, m.index + m[0].length]);
// ORACC's JSON: a word is a node "l"; what is said straight of its form ("f") is a field, what is said of the node itself is a field "node/...". The signs a word is written with are inside it and are not cut: they stay in the bytes.
FORMS.cdl = {
  cut(text) { const rows = [], breaks = [], heads = [], gaps = [], where = [], open = []; let at = 0, fresh = true; const step = /"((?:[^"\\]|\\.)*)"(\s*:\s*)(?:"((?:[^"\\]|\\.)*)"|([{[]))|"(?:[^"\\]|\\.)*"|[{}[\]]/g;
    for (const m of text.matchAll(step)) { if (m[1] === undefined) { if (m[0] === "{" || m[0] === "[") open.push({ key: null }); else if (m[0] === "}" || m[0] === "]") open.pop(); continue; } if (m[4]) { open.push({ key: m[1], row: m[1] === "f" ? open.at(-1)?.row : undefined, form: m[1] === "f" }); continue; }
      const o = open.at(-1); if (!o) continue; if (m[1] === "node") { if (m[3] === "l") { if (fresh) { breaks.push(rows.length); heads.push(new Map()); fresh = false; } o.row = rows.length; rows.push(new Map()); } continue; } if (m[1] === "type" && m[3] === "sentence") fresh = true; if (m[1] === "textid") fresh = true;
      if (o.row === undefined) continue; const place = `${o.form ? "" : "node/"}${m[1]}`; if (rows[o.row].has(place)) continue; const start = m.index + m[0].length - 1 - m[3].length; gaps.push(text.slice(at, start)); where.push([o.row, place]); rows[o.row].set(place, m[3]); at = start + m[3].length; }
    return { rows, breaks, heads, rest: { gaps, where, end: text.slice(at) }, alias: (place) => place }; },
  paste({ rows, rest }) { return rest.gaps.map((g, i) => g + rows[rest.where[i][0]].get(rest.where[i][1])).join("") + rest.end; },
};
// CorA (the German reference corpora): a word as it is analysed is a tag that holds an empty tag for each mark ("<mod ascii="x"><pos tag="VVIMP"/></mod>"): its own attributes are fields, and so is each mark, "pos/tag"
FORMS.cora = {
  cut(text) { const rows = [], gaps = [], where = []; let at = 0; const put = (r, place, v, start) => { gaps.push(text.slice(at, start)); where.push([r, place]); rows[r].set(place, v); at = start + v.length; }, pairs = (s, from, r, pre) => { for (const m of s.matchAll(/([^\s=]+)="([^"]*)"/g)) { let place = `${pre}${m[1]}`; for (let k = 2; rows[r].has(place); k++) place = `${pre}${m[1]}#${k}`; put(r, place, m[2], from + m.index + m[0].length - 1 - m[2].length); } };
    for (const m of text.matchAll(/<(mod|tok_anno|anno)\b([^>]*?)(\/>|>([\s\S]*?)<\/\1>)/g)) { const r = rows.length, from = m.index + 1 + m[1].length; rows.push(new Map()); pairs(m[2], from, r, ""); if (m[4] === undefined) continue; const inner = from + m[2].length + 1; for (const x of m[4].matchAll(/<([^\s/>]+)\b([^>]*?)\/>/g)) pairs(x[2], inner + x.index + 1 + x[1].length, r, `${x[1]}/`); }
    return { rows, breaks: rows.length ? [0] : [], rest: { gaps, where, end: text.slice(at) }, alias: (place) => place }; },
  paste({ rows, rest }) { return rest.gaps.map((g, i) => g + rows[rest.where[i][0]].get(rest.where[i][1])).join("") + rest.end; },
};
// Text-Fabric: one file for each field, its value on a line of its own, after the numbers of what it is said of
FORMS.tf = {
  cut(text) { const top = text.indexOf("\n\n"), end = top + 2 === text.length ? -1 : top, body = end < 0 ? [] : text.slice(end + 2).split("\n"), last = body.at(-1) === "" ? (body.pop(), true) : false; return { rows: body.map((l) => { const c = l.split("\t"); return new Map([["value", c.pop()], ...c.map((v, i) => [i ? `of ${i + 1}` : "of", v])]); }), breaks: [0], rest: { head: end < 0 ? text : text.slice(0, end + 2), last, any: end >= 0 }, alias: (place) => place }; },
  paste({ rows, rest }) { return rest.head + (rest.any ? rows.map((r) => [...["of", "of 2", "of 3"].filter((k) => r.has(k)).map((k) => r.get(k)), r.get("value")].join("\t")).join("\n") + (rest.last ? "\n" : "") : ""); },
};
// marked text: every <word ...>, <w ...> or <token ...> is a row and each attribute a field, and so is the text it holds ("."); a <sentence>, a <verse> or an <s> begins a sentence; the text between them is kept as it stands
FORMS.tags = {
  cut(text) { const rows = [], breaks = [], heads = [], between = [], keys = [], pairs = (s) => [...s.matchAll(/(\s*)([^\s=]+)=(["'])(.*?)\3/gs)]; let at = 0;
    for (const m of text.matchAll(/<(word|w|token)\b((?:[^>"']|"[^"]*"|'[^']*')*?)(\s*\/?)>(?:([^<]+)(?=<\/))?/g)) { const gap = text.slice(at, m.index), r = new Map(), k = []; const opens = gap.match(/<(?:sentence|verse|s)\b[^>]*>/g); if (!rows.length || opens) { breaks.push(rows.length); heads.push(new Map(pairs(opens?.at(-1) ?? "").map(([, , k, , v]) => [`#/${k}`, v]))); } between.push(gap); at = m.index + m[0].length; for (const [, gap, name, q, v] of pairs(m[2])) { r.set(name, v); k.push([gap, name, q]); } if (m[4] !== undefined) r.set(".", m[4]); keys.push([k, m[3], m[1]]); rows.push(r); }
    return { rows, breaks, heads, rest: { between, keys, end: text.slice(at) }, alias: (place) => place }; },
  paste({ rows, rest }) { return rows.map((r, i) => `${rest.between[i]}<${rest.keys[i][2]}${rest.keys[i][0].map(([gap, k, q]) => `${gap}${k}=${q}${r.get(k)}${q}`).join("")}${rest.keys[i][1]}>${r.get(".") ?? ""}`).join("") + rest.end; },
};
// the same, where one tag holds several pieces and says so in every field alike ("b/7225", "HR/Ncfsa"): each piece is a row. A field cut into as many pieces as the text gives one to each; any other is said on the first.
// A field with fewer pieces than the text is kept on the first piece whole.
FORMS["tags/"] = {
  cut(text) { const c = FORMS.tags.cut(text), rows = [], breaks = [], from = new Set(c.breaks), sizes = [];
    c.rows.forEach((r, i) => { if (from.has(i)) breaks.push(rows.length); const n = (r.get(".") ?? "").split("/").length, bits = Array.from({ length: n }, () => new Map()); sizes.push([n, [...r.keys()].filter((k) => n > 1 && r.get(k).split("/").length === n)]); const split = new Set(sizes.at(-1)[1]); for (const [k, v] of r) if (split.has(k)) v.split("/").forEach((p, j) => bits[j].set(k, p)); else bits[0].set(k, v); rows.push(...bits); });
    return { ...c, rows, breaks, rest: { ...c.rest, sizes } }; },
  paste({ rows, rest }) { let at = 0; return FORMS.tags.paste({ rest, rows: rest.sizes.map(([n, split]) => { const bits = rows.slice(at, at += n), r = new Map(bits[0]); for (const k of split) r.set(k, bits.map((b) => b.get(k)).join("/")); return r; }) }); },
};
// running text with each word's mark after it, parted by the last slash ("ལ་/case.all"), a sentence to a line. A piece with no mark is not a word's, and is kept as it stands
FORMS.slash = {
  cut(text) { const rows = [], breaks = [], heads = [], gaps = []; let at = 0, fresh = true;
    for (const m of text.matchAll(/\S+|\n/g)) { if (m[0] === "\n") { fresh = true; continue; } const s = m[0].lastIndexOf("/"); if (s < 1 || s === m[0].length - 1) continue; if (fresh) { breaks.push(rows.length); heads.push(new Map()); fresh = false; } gaps.push(text.slice(at, m.index)); rows.push(new Map([["word", m[0].slice(0, s)], ["mark", m[0].slice(s + 1)]])); at = m.index + m[0].length; }
    return { rows, breaks, heads, rest: { gaps, end: text.slice(at) }, alias: (place) => place }; },
  paste({ rows, rest }) { return rows.map((r, i) => `${rest.gaps[i]}${r.get("word")}/${r.get("mark")}`).join("") + rest.end; },
};
const NONE = { csv: "", slash: "", cora: "", cdl: "", trees: "", jsonl: "", tf: "", table: "", lines: "", words: "", conllu: "_", tags: "", "tags/": "" };
// a field whose values are all of one length, and are not the names of rows, may hold a mark in each letter ("v3ppie---"): each letter's place is a field too, beside the whole.
// Only where the letters combine: more whole values than all the letters of all the places. ("Nom", "Gen", "Dat" are words, not codes, and cut up they would be counted again.)
// A code of the wrong length (a slip, or none given) is left uncut where they are at most one word in twenty; the whole still holds it.
const letters = (x, named) => { const size = new Map(); let all = 0; for (const c of x.at) if (c >= 0) { all++; const l = x.values[c].length; size.set(l, (size.get(l) ?? 0) + 1); } const [w, most] = [...size].sort((a, b) => b[1] - a[1])[0] ?? [0, 0]; if (w < 2 || x.values.length < 3 || most < 0.95 * all || x.values.some((v) => named.has(v))) return [];
  const cut = Array.from({ length: w }, (_, k) => { const values = [], code = new Map(), to = x.values.map((v) => { if (v.length !== w) return -1; if (!code.has(v[k])) { code.set(v[k], values.length); values.push(v[k]); } return code.get(v[k]); }); return { place: `${x.place}@${k}`, values, at: x.at.map((c) => (c < 0 ? -1 : to[c])) }; }).filter((y) => y.values.length > 1);
  // the one sign, neither letter nor number, that stands in more than half the places is what fills a place that says nothing ("n-s---mn-"): kept as a value, and marked `silent`, so that two givers who both say nothing are not heard to agree
  const stands = new Map(); for (const y of cut) for (const v of y.values) stands.set(v, (stands.get(v) ?? 0) + 1); const most_ = [...stands].filter(([v, k]) => k > cut.length / 2 && !/[\p{L}\p{N}]/u.test(v)); if (cut.length > 2 && most_.length === 1) for (const y of cut) { const k = y.values.indexOf(most_[0][0]); if (k >= 0) y.silent = k; }
  return x.values.length > cut.reduce((a, y) => a + y.values.length, 0) ? cut : []; };

const STRICT = ["open", "noncommercial", "refused", "check"];
/** cutFile(bytes, form, source, tellers) -> { schema, rows }: pure */
export function cutFile(bytes, form, source, tellers = []) {
  if (!FORMS[form]) throw new Error(`no way to cut "${form}" yet: add one to FORMS`);
  const text = Buffer.from(bytes).toString("utf8"), c = FORMS[form].cut(text), n = c.rows.length, places = [...new Set(c.rows.flatMap((r) => [...r.keys()]))].sort((a, b) => parseFloat(a) - parseFloat(b) || (a < b ? -1 : 1));
  const columns = places.map((place) => { const values = [], code = new Map(), at = c.rows.map((r) => { const v = r.get(place); if (v === undefined || v === NONE[form]) return -1; if (!code.has(v)) { code.set(v, values.length); values.push(v); } return code.get(v); }); return { place, values, at }; });
  const filled = (x) => x.at.reduce((a, v) => a + (v >= 0), 0), whole = (x) => { if (filled(x) !== n) return false; const from = new Set(c.breaks); let seen = new Set(); for (let i = 0; i < n; i++) { if (from.has(i)) seen = new Set(); if (seen.has(x.at[i])) return false; seen.add(x.at[i]); } return true; };
  const sent = new Int32Array(n); { let s = -1; const from = new Set(c.breaks); for (let i = 0; i < n; i++) { if (from.has(i)) s++; sent[i] = s; } }
  // where a value is the name of a row (of this sentence, else of the file), how far off that row is; against how far off it is with the field's values moved along by half the file. A person marked "3" is also a row's name, and is no nearer for it
  // names that never come twice in the file are looked for in all of it (who is meant may be sentences back); names that begin again with each sentence, in the sentence
  const pointingAt = (naming) => { const named = new Set(naming?.values ?? []), home = new Map(), wide = naming?.values.length === n, key = (i, v) => (wide ? v : `${sent[i]} ${v}`); if (naming) for (let i = 0; i < n; i++) home.set(key(i, naming.values[naming.at[i]]), i);
  return (x) => { if (!naming || x === naming || x.per || !x.values.some((v) => named.has(v))) return { points: 0, near: 1 }; const all = [], half = n >> 1; let got = 0, d = 0, m = 0, e = 0; for (let i = 0; i < n; i++) { if (x.at[i] < 0) continue; const t = home.get(key(i, x.values[x.at[i]])); if (t !== undefined) { got++; d += Math.abs(t - i); } all.push(i); }
    for (const [k, i] of all.entries()) { const t = home.get(key(i, x.values[x.at[all[(k + (all.length >> 1)) % all.length]]])); if (t !== undefined) { m++; e += Math.abs(t - i); } } return { points: +(got / all.length).toFixed(4), near: got && m && e ? +((d / got) / (e / m)).toFixed(4) : 1 }; }; };
  // a file may have several fields that never repeat; the one that names the rows is the one the others point at, else the first
  const could = columns.filter(whole), pointed = (y) => { const to = pointingAt(y); return columns.reduce((a, x) => { const { points, near } = to(x); return a + (points > 0.5 && near < 0.67 ? points * filled(x) : 0); }, 0); }, naming = could.length < 2 ? could[0] : could.map((y) => [y, pointed(y)]).reduce((a, b) => (b[1] > a[1] ? b : a))[0], named = new Set(naming?.values ?? []), pointing = pointingAt(naming);
  for (const x of [...columns]) if (x !== naming) columns.push(...letters(x, named));
  for (const place of [...new Set((c.heads ?? []).flatMap((h) => [...h.keys()]))].sort()) { const values = [], code = new Map(), at = c.heads.map((h) => { const v = h.get(place); if (v === undefined) return -1; if (!code.has(v)) { code.set(v, values.length); values.push(v); } return code.get(v); }); columns.push({ place, values, at: Array.from(sent, (s) => at[s]), per: "sentence" }); }
  // whose each field's marks are, row by row: the first rule that covers the field and the row, else the source's own
  const names = [source, ...new Set(tellers.map((t) => t.teller).filter((t) => t !== source))], covers = (t, place) => (t.form ?? form) === form && t.fields.some((f) => f === place || (f.endsWith("/*") && place.startsWith(f.slice(0, -1))) || place.startsWith(`${f}@`) || place.startsWith(`${f}#`));
  const whose = (place) => { const R = tellers.filter((t) => covers(t, place)).map((t) => { const w = t.where && columns.find((x) => x.place === t.where.field), yes = w && w.values.map((v) => v.startsWith(t.where.starts)); return [names.indexOf(t.teller), (i) => !t.where || Boolean(w && w.at[i] >= 0 && yes[w.at[i]])]; }), by = []; if (!R.length) return [[0, 0]]; for (let i = 0; i < n; i++) { const k = R.find(([, on]) => on(i))?.[0] ?? 0; if (by.at(-1)?.[1] !== k) by.push([i, k]); } return by; };
  for (const x of columns) x.ref = `field:${sha(`${source}\n${form}\n${x.place}`).slice(0, 24)}`;
  const fields = columns.map((x) => ({ ref: x.ref, as: x.place.includes("@") ? `${c.alias(x.place.slice(0, x.place.lastIndexOf("@")))}, letter ${1 + Number(x.place.slice(x.place.lastIndexOf("@") + 1))}` : c.alias(x.place), place: x.place, filled: filled(x), distinct: x.values.length, names: x === naming ? 1 : 0, ...(x.silent === undefined ? {} : { silent: x.values[x.silent] }), ...pointing(x), ...(x.per ? { per: x.per } : {}), ...((own) => (own.length ? { status: own.reduce((a, b) => (STRICT.indexOf(b) > STRICT.indexOf(a) ? b : a)) } : {}))(tellers.filter((t) => t.status && covers(t, x.place)).map((t) => t.status)), tellers: [...new Set(whose(x.place).map(([, k]) => names[k]))] }));
  return { schema: { layout: form, n, sentences: c.breaks.length, fields, comes_back: Buffer.from(FORMS[form].paste(c), "utf8").equals(Buffer.from(bytes)) }, rows: { breaks: c.breaks, tellers: names, columns: columns.map(({ ref, place, values, at, silent }) => ({ ref, values, at: silent === undefined ? at : at.map((c) => (c === silent ? -1 : c)), by: whose(place) })) } };
}

/** loadMarked({ P, dir, source, name, bytes, form, keep, from }) -> what was set down. Loaded again unchanged it adds nothing. */
export function loadMarked({ P, dir, source, name, bytes, form = "table", keep = true, from = null }) {
  // the instance's one mode (reader/the-fold/mode.mjs; PHAROS_MODE): in commercial mode a non-commercial source is not loaded at all, and says so
  if (!mayFold(source.status, mode())) return { gap: source.status === "refused" ? "licence_refuses" : source.status === "noncommercial" ? "noncommercial_left_out_in_commercial_mode" : "licence_not_read", source: source.id };
  const h = P.open("reading", { dir, writer: "panini" }), all = P.entries(h), gone = P.takenBack(all); for (const [k, cell] of Object.entries(KINDS)) if (!P.hasKind(h, k)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${k}`, body: { name: k, cell } });
  let added = 0; const put = (kind, addr, body, of = []) => { const was = all.findLast((e) => e.kind === kind && e.addr === addr && !gone.has(e.id)); if (was && P.canonical(was.body) === P.canonical(body) && of.every((o) => was.of.includes(o))) return was.id; added++; const on = [...of, ...(was ? [was.id] : [])]; return P.weave(h, { cell: KINDS[kind], kind, addr, body, ...(on.length ? { of: on } : {}) }).id; };
  // THE FRUIT OF THE POISON TREE: a source under a non-commercial licence says so on its own entry, in the words the log library's taint fold reads; its files, their schemas, and every
  // claim, tie and belief made of its marks rest on this entry, so all of them are found non-commercial (pharos lib/taint.mjs)
  const s = put("panini.marks_source", `marks_source:${source.id}`, source.status === "noncommercial" ? { ...source, noncommercial: [{ what: `marked source ${source.id}`, licence: source.licence ?? null }] } : source), file = put("panini.marked_file", `marked_file:${source.id}/${name}`, { source: source.id, name, ...(keep ? { bytes: P.putBlob(h, bytes) } : { sha256: sha(bytes), from }), size: bytes.length }, [s]);
  const { schema, rows } = cutFile(bytes, form, source.id, (source.tellers ?? []).filter(({ where: w }) => (!w?.file || name.startsWith(w.file)) && (!w?.files || w.files.includes(name))).map((t) => (t.where && !t.where.field ? { ...t, where: undefined } : t))), id = put("panini.marked_schema", `marked_schema:${source.id}/${name}`, { file, source: source.id, ...schema, rows: keep ? P.putBlob(h, Buffer.from(JSON.stringify(rows))) : null }, [file]);
  return { schema: id, n: schema.n, sentences: schema.sentences, fields: schema.fields.length, comes_back: schema.comes_back, added };
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2), take = (flag) => { const i = args.indexOf(flag); return i < 0 ? null : args.splice(i, 2)[1]; }, form = take("--form") ?? "table", from = take("--from"), under = take("--under"), [dir, id, ...files] = args, lib = process.env.PHAROS_LIB, source = sources().find((s) => s.id === id);
  if (!dir || !files.length || !lib || !source) { console.error("refused: PHAROS_LIB=<module> node chain/marked.mjs <logdir> <source id in bank/SOURCES.jsonl> <file> [--form table|conllu|tags|tags/]"); process.exit(2); }
  const P = await import(lib.startsWith("file:") ? lib : pathToFileURL(path.resolve(lib)).href); for (const file of files) console.log(JSON.stringify({ file: path.basename(file), ...loadMarked({ P, dir: path.resolve(dir), source, name: `${under ? `${under}/` : ""}${path.basename(file)}`, bytes: readFileSync(file), form, ...(from ? { keep: false, from: `${from}/${path.basename(file)}` } : {}) }) }));
}
