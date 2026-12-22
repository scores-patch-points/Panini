// spoke.mjs — PANINI'S PLACE ON AN INSTANCE'S HUB. Each running instance has one pharos; every spoke writes to it and reads from it, and no spoke calls another
// (the owner, 2026-12-18 and 2026-12-21). What Panini writes there is the reading: one `panini.reading` a sentence, with its rows. Whoever needs the words of a
// sentence takes them from that entry. They load no parser, and need nothing of Panini's: readingsIn below is the whole contract, and is three fields long.
//   const spoke = readingSpoke({ P, h });  await spoke.ready("eng");  spoke.rowsOf("No one locked the door.") -> rows, written to the hub once
// P: the pharos library, h: the instance's hub, opened by the caller for the writer it names. No default folder: two instances never share one by accident.
//   panini.reading (INS·Figure)  addr reading:<what read it>:<digest of the text>   body { text, stem, by, denials, rows }
// `what read it` covers the parser's model and the files that settle its rows, so a changed reader reads again and the older reading stays on the log under its own name.
import { createHash } from "node:crypto"; import { readFileSync } from "node:fs";
import { rowsOfFor } from "./reading.js"; import { carriedOver, clauseOf, denialSmell } from "./adapters/text/carried-denial.mjs";
const PROPOSED = "panini.denial_proposed", KIND = "panini.reading", sha = (x) => createHash("sha256").update(x).digest("hex");
const SETTLES = ["./reading.js", "./adapters/text/negators.mjs", "./adapters/text/karaka-total.mjs", "./adapters/text/verb-forms.mjs", "./adapters/text/grammar-packs.js", "./adapters/text/grammar-ud.js", "./adapters/text/ud-parser.js"];
let settled = null;
const madeBy = (p) => sha(JSON.stringify([p.by, p.model ? sha(readFileSync(p.model)) : null, p.denials ?? null, settled ??= SETTLES.map((f) => sha(readFileSync(new URL(f, import.meta.url))))])).slice(0, 16);

/** readingsIn(entries) -> Map(text -> { rows, by, stem }), the newest reading of each sentence. Any spoke may do this over the hub's entries without this file */
export const readingsIn = (entries) => new Map(entries.filter((e) => e.kind === KIND).sort((a, b) => (a.at < b.at ? -1 : 1)).map((e) => [e.body.text, { rows: e.body.rows, by: e.body.by, stem: e.body.stem }]));

/** readingSpoke({ P, h, reader, priors, memory, parserFor }) -> { ready(stem), rowsOf(text, stem), read(texts, stem), flush(), gapOf(stem) }
 *  parserFor: how a parser is had (rowsOfFor; handed in by a test). A language with no parser gives no rows and a gap, never another language's parser. */
export function readingSpoke({ P, h, reader, priors = {}, memory = null, smellFor = denialSmell, parserFor = (stem) => rowsOfFor(stem, { ...(reader ? { reader } : {}), priors: priors[stem] ?? null, memory }) }) {
  if (!P || !h) throw new Error("REFUSED: a spoke is handed its instance's hub (P and h; no default)");
  const parsers = new Map(), had = new Map(); let waiting = [], timer = null;
  for (const e of P.entries(h)) if (e.kind === KIND) had.set(e.addr, e.body.rows);
  // written together, not one by one: weaving a line builds the whole log's view each time
  const flush = () => { if (timer) { clearTimeout(timer); timer = null; } if (!waiting.length) return; const now = waiting; waiting = [];
    if (!P.hasKind(h, KIND)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${KIND}`, body: { name: KIND, cell: "INS·Figure", fields: ["text", "stem", "by", "denials", "rows"] } });
    P.weaveMany(h, now); };
  const ready = async (stem = "eng") => { if (!parsers.has(stem)) { const p = await parserFor(stem); if (p.gap) return { gap: p.gap }; parsers.set(stem, { p, made: madeBy(p) }); } return { by: parsers.get(stem).p.by, denials: parsers.get(stem).p.denials ?? null }; };
  // keep: false reads with the same reader and writes nothing: for a library's text, which stays in the library, where the caller writes what it learned and the address instead
  const rowsOf = (text, stem = "eng", { keep = true } = {}) => {
    const t = String(text ?? ""), at = parsers.get(stem); if (!t.trim()) return [];
    if (!at) throw new Error(`REFUSED: ${stem} was not made ready before it was read`);
    const addr = `reading:${stem}:${at.made}:${sha(t)}`;
    if (!keep) return had.get(addr) ?? at.p.rowsOf(t) ?? [];
    if (!had.has(addr)) {
      const rows = at.p.rowsOf(t) ?? []; had.set(addr, rows);
      waiting.push({ cell: "INS·Figure", kind: KIND, addr, body: { text: t, stem, by: at.p.by, denials: at.p.denials ?? null, rows } });
      timer ??= setTimeout(flush, 50); timer.unref?.();
    }
    return had.get(addr);
  };
  // A DENIAL WITH NO DENYING WORD, PROPOSED (carried-denial.mjs): smell nominates the clause, the dictionary decides on the verb over `verb`. What is accepted is written to the hub with its reason,
  // standing "proposed": it may keep a sentence from being counted as support, and never makes it a denial the reader read
  let smell = null;
  const carried = async (texts, verb, stem = "eng") => {
    const defines = parsers.get(stem)?.p.definesDenial; if (!defines) return { found: new Map(), gap: `no dictionary of ${stem} verbs is read for this` };
    const may = texts.map((t) => [String(t), carriedOver(rowsOf(t, stem), verb, defines)]).filter(([, c]) => c.length); if (!may.length) return { found: new Map() };
    smell ??= await smellFor(); if (smell.gap) { const g = smell.gap; smell = null; return { found: new Map(), gap: g }; }
    let hit; try { hit = await smell.of(may.flatMap(([t, c]) => c.map((x) => clauseOf(t, rowsOf(t, stem), x.at)))); } catch (e) { return { found: new Map(), gap: String(e.message).slice(0, 120) }; }
    let k = 0; const found = new Map(may.map(([t, c]) => [t, c.filter(() => hit[k++])]).filter(([, c]) => c.length));
    if (found.size) { if (!P.hasKind(h, PROPOSED)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${PROPOSED}`, body: { name: PROPOSED, cell: "SIG·Figure", fields: ["text", "verb", "places", "smelt", "standing"] } });
      P.weaveMany(h, [...found].map(([text, places]) => ({ cell: "SIG·Figure", kind: PROPOSED, addr: `denial:${stem}:${verb}:${sha(text)}`, body: { text, verb, places, smelt: smell.by ?? null, standing: "proposed" } }))); }
    return { found };
  };
  process.on("exit", () => { try { flush(); } catch { /* the hub is gone: nothing left to write to */ } });
  return { ready, rowsOf, carried, read: (texts, stem = "eng") => { const at = parsers.get(stem); at?.p.prefetch?.(texts.filter((t) => !had.has(`reading:${stem}:${at.made}:${sha(String(t))}`))); return texts.map((t) => rowsOf(t, stem)); }, flush };
}
