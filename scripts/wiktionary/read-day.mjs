// read-day.mjs — one of Wikimedia's daily files of changed pages, read: the newest revision of each page, by the same page reader that reads the full copy (fast-read.mjs).
//   bzcat <day>.xml.bz2 | node read-day.mjs --out <file.jsonl>
// First line { pages, names }: how many, and the languages its modules name (name → code). Then a line a page: { w, rev, at, e }: e its entries, with the language by NAME; [] for a redirect; null where the
// file withholds the text of the revision; waits: true where the page sends its reader to a page apart for its translations; parts: true where the rest of its languages stand on pages that are parts of it ("a/languages A to L"). A file that stops early is refused: nothing half read is written.
import fs from "node:fs"; import { readPage, partOf } from "./fast-read.mjs";
const out = process.argv[process.argv.indexOf("--out") + 1], pages = new Map(), names = {}; let buf = "";
const unxml = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&"); // regex-ok: the file's own escapes
const NAME = /^\s*m\["([^"]+)"\]\s*=\s*\{\s*(?:--[^\n]*\n\s*)*"((?:[^"\\]|\\.)*)"/gm, LANG_MOD = /^Module:(?:languages|etymology languages|families|language-like)\/data/; // regex-ok: the shape of Wiktionary's own tables of codes
const copy = (s) => Buffer.from(s).toString();
function page(b) { // regex-ok: the tags of the file
  const ns = /<ns>(\d+)<\/ns>/.exec(b)?.[1], title = unxml(/<title>([^<]*)<\/title>/.exec(b)?.[1] ?? ""); if (!title || (ns !== "0" && !(ns === "828" && LANG_MOD.test(title)))) return; let best = null;
  for (const m of b.matchAll(/<revision>([\s\S]*?)<\/revision>/g)) { const id = +/<id>(\d+)<\/id>/.exec(m[1])[1]; if (!best || id > best.id) best = { id, at: /<timestamp>([^<]*)</.exec(m[1])?.[1], text: /<text[^>]*>([\s\S]*?)<\/text>/.exec(m[1])?.[1] ?? null }; } if (!best) return;
  if (ns === "828") { if (best.text && !/\/extra$/.test(title)) for (const m of unxml(best.text).matchAll(NAME)) names[m[2].replace(/\\(.)/g, "$1")] = m[1]; return; }
  const text = best.text == null ? null : unxml(best.text), had = pages.get(title); if (!had || best.id > had.rev) pages.set(copy(title) /* a copy: a piece cut out of the file keeps the whole stretch it was cut from in memory */, { rev: best.id, line: copy(JSON.stringify({ w: title, rev: best.id, at: best.at, e: text == null ? null : /<redirect /.test(b) || /^\s*#redirect/i.test(text) ? [] : readPage(title, text), ...(text?.includes("see translation subpage") ? { waits: true } : {}), ...(text?.includes("{{mammoth page footer}}") && !partOf(title) ? { parts: true } : {}) })) }); // kept as its line: a day a machine edited a hundred thousand pages took over 2 GB as objects
}
process.stdin.setEncoding("utf8"); for await (const c of process.stdin) { buf += c; for (let end; (end = buf.indexOf("</page>")) >= 0; ) { const s = buf.lastIndexOf("<page>", end); if (s >= 0) page(buf.slice(s, end)); buf = buf.slice(end + 7); } }
if (!buf.includes("</mediawiki>")) { console.error("refused: the file stops early"); process.exit(1); }
const fd = fs.openSync(out + ".tmp", "w"); fs.writeSync(fd, JSON.stringify({ pages: pages.size, names }) + "\n"); let some = []; for (const p of pages.values()) { some.push(p.line); if (some.length === 2000) { fs.writeSync(fd, some.join("\n") + "\n"); some = []; } } if (some.length) fs.writeSync(fd, some.join("\n") + "\n"); fs.closeSync(fd); fs.renameSync(out + ".tmp", out); console.error(`done: ${pages.size} pages`);
