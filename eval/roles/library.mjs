#!/usr/bin/env node
// eval/roles/library.mjs: THE ROLE BOARD ON THE LIBRARY, every language it holds, drawn by seed (MARKS.md). No role marks exist there, so this measures what needs none.
//   draw      --out <dir> [--files <n>] [--per <n>]    the frame (every text file under the numbered shelves of FOLD_LIBRARY, sorted; count and checksum printed), files in a seeded order, a seeded
//             window of each, its language by the reader's own language step; equal windows a language. Unsettled language and no codec are gaps, counted.
//   read      --stem <s> --windows <windows.jsonl> --out <dir> [--main <checkout>]    the windows of one language through the reader: slot cover, the route that decided, and subjects
//             labelled doer under a head with any passive sign; with --main, every row whose label differs from that checkout's.
//   parallel  --stem <s> --pivot <p> --out <dir> [--main <checkout>]    the Universal Declaration in <s> beside the same text in <p>, article by article: a doing and a participant are matched when the dictionary
//             (the Wiktionary pack, WIKTIONARY_PACK, whose glosses are in <p>'s language) glosses the one by the other's lemma; matched participants of matched doings must hold the same slot. Split by whether the two rows' surface
//             relations match: a labeller that copies the relation passes the matched part by construction, so the mark is the other part.
// Handed in by environment, no defaults: FOLD_LIBRARY, KHORA_PRIORS_DIR, and for parallel WIKTIONARY_PACK.
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
import { ROOT, NINE, SEED, baseOf, attr, rng, shuffle, sha, labeller, readerFor, codecs, interval, pc } from "./lib.mjs";
const [cmd, ...rest] = process.argv.slice(2), opt = {}; for (let i = 0; i < rest.length; i += 2) opt[rest[i].slice(2)] = rest[i + 1];
const LIB = process.env.FOLD_LIBRARY; if (!LIB || !opt.out) { console.error("FOLD_LIBRARY and --out are required"); process.exit(2); }
fs.mkdirSync(opt.out, { recursive: true });
const digit = (c) => c >= "0" && c <= "9", EXT = [".txt", ".md", ".json", ".html"], WINDOW = 1500;   // WINDOW: characters, a declared size
const noTags = (t) => { let out = "", inTag = false; for (const ch of t) { if (ch === "<") inTag = true; else if (ch === ">") { inTag = false; out += " "; } else if (!inTag) out += ch; } return out; };

if (cmd === "draw") {
  const shelves = fs.readdirSync(LIB).filter((d) => digit(d[0]) && digit(d[1]) && d[2] === "-" && fs.statSync(path.join(LIB, d)).isDirectory()).sort(), frame = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.isFile() && EXT.includes(path.extname(e.name).toLowerCase())) frame.push(path.relative(LIB, p)); } };
  for (const s of shelves) walk(path.join(LIB, s)); frame.sort();
  fs.writeFileSync(path.join(opt.out, "frame.txt"), frame.join("\n") + "\n");
  const { identifyLanguage } = await import(pathToFileURL(path.join(ROOT, "reader/the-fold/langid.mjs")).href), held = codecs();
  const order = shuffle(frame, rng(`${SEED}:library`)), files = +(opt.files ?? 2400), per = +(opt.per ?? 6), by = {}, gaps = { "language not settled": 0, "no codec for the language": 0, "no running text": 0 }, shelfSeen = {}, windows = [], filesBy = {};
  let read = 0;
  for (const f of order) {
    if (read >= files) break; read++; shelfSeen[f.split(path.sep)[0]] = (shelfSeen[f.split(path.sep)[0]] ?? 0) + 1;
    let text = ""; try { const fd = fs.openSync(path.join(LIB, f), "r"), buf = Buffer.alloc(400000), n = fs.readSync(fd, buf, 0, 400000, 0); fs.closeSync(fd); text = buf.subarray(0, n).toString("utf8"); } catch { text = ""; }
    if (f.endsWith(".json")) { let longest = ""; try { const seek = (v) => { if (typeof v === "string") { if (v.length > longest.length) longest = v; } else if (v && typeof v === "object") for (const x of Object.values(v)) seek(x); }; seek(JSON.parse(text)); } catch { longest = ""; } text = longest; }
    else if (f.endsWith(".html")) text = noTags(text);
    if (text.length < 400) { gaps["no running text"]++; continue; }
    const rnd = rng(`${SEED}:window:${f}`), at0 = Math.floor(rnd() * Math.max(1, text.length - WINDOW)), nl = text.indexOf("\n", at0), at = at0 === 0 ? 0 : nl >= 0 && nl < at0 + 400 ? nl + 1 : at0, w = text.slice(at, at + WINDOW);
    const id = identifyLanguage(w); if (!id?.language || !id.confident) { gaps["language not settled"]++; continue; }
    filesBy[id.language] = (filesBy[id.language] ?? 0) + 1;
    if (!held[id.language]) { gaps["no codec for the language"]++; continue; }
    if ((by[id.language] ?? 0) >= per) continue; by[id.language] = (by[id.language] ?? 0) + 1;
    windows.push({ file: f, shelf: f.split(path.sep)[0], language: id.language, at, text: w });
  }
  fs.writeFileSync(path.join(opt.out, "windows.jsonl"), windows.map((x) => JSON.stringify(x)).join("\n") + "\n");
  const note = [`frame: ${frame.length} text files under ${shelves.length} numbered shelves; checksum of the sorted list ${sha(frame.join("\n")).slice(0, 16)}`, `read for language, in a seeded order: ${read} files from ${Object.keys(shelfSeen).length} shelves (${Object.entries(shelfSeen).sort().map(([k, v]) => `${k} ${v}`).join(", ")})`,
    `gaps: ${Object.entries(gaps).map(([k, v]) => `${k} ${v}`).join("; ")}`, `languages settled: ${Object.keys(filesBy).length} (${Object.entries(filesBy).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ")})`,
    `windows kept (at most ${per} a language): ${windows.length} in ${Object.keys(by).length} languages (${Object.entries(by).sort().map(([k, v]) => `${k} ${v}`).join(", ")})`].join("\n");
  fs.writeFileSync(path.join(opt.out, "DRAW.txt"), note + "\n"); console.log(note);
}

if (cmd === "read") {
  const stem = opt.stem, W = fs.readFileSync(opt.windows, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((w) => w.language === stem);
  const read = await readerFor(stem), here = await labeller(ROOT), main = opt.main ? await labeller(opt.main) : null; if (!read) { console.log(`${stem}: no reader (a gap)`); process.exit(0); }
  const { splitSentences } = await import(pathToFileURL(path.join(ROOT, "reader/adapters/text/spans.js")).href);
  const items = [], changed = [], via = {}; let sentences = 0;
  W.forEach((w, wi) => { const cut = splitSentences(w.text).map((s) => (typeof s === "string" ? s : s.text)).filter((s) => s && s.trim().length > 1).slice(1, -1);   // the first and last are cut mid-sentence by the window
    cut.forEach((t, ti) => { const rr = read(t); if (!rr.length) return; sentences++; const a = here(rr, stem), b = main ? main(rr, stem) : null, byId = new Map(a.map((r) => [r.id, r]));
      for (let i = 0; i < a.length; i++) { const r = a[i], sent = `${wi}:${ti}`;
        if (NINE.has(r.panini) || r.panini === "kāraka") { items.push({ sent, what: "participant", right: NINE.has(r.panini) ? 1 : 0 }); const v = String(r.karakaVia).split(":")[0]; via[v] = (via[v] ?? 0) + 1; }
        const bs = baseOf(r.deprel); if (bs === "nsubj" || bs === "csubj") { const h = byId.get(r.head), sign = !!h && (a.some((c) => c.head === h.id && String(c.deprel).endsWith(":pass")) || attr(h.feats, "Voice") === "Pass"); if (sign) items.push({ sent, what: "subject under a passive sign", right: r.panini === "kartṛ" ? 1 : 0 }); }
        if (b && b[i].panini !== r.panini) changed.push({ language: stem, file: w.file, sentence: t.slice(0, 200), form: r.form, lemma: r.lemma, upos: r.upos, deprel: r.deprel, head: byId.get(r.head)?.form ?? null, before: b[i].panini, beforeVia: b[i].karakaVia, after: r.panini, afterVia: r.karakaVia });
      } }); });
  const P = items.filter((x) => x.what === "participant"), U = items.filter((x) => x.what === "subject under a passive sign"), a = interval(P), u = interval(U), n = P.length || 1;
  const line = (part, r) => [stem, "library", "sample", "reader", "here", part, r.n, r.sum, pc(r.share), pc(r.lo), pc(r.hi)].join("\t");
  const board = [line(`participants given one of the nine (windows ${W.length}, sentences ${sentences})`, a), line("subject under a head with any passive sign, labelled doer", u), [stem, "library", "sample", "reader", "here", `route shares among participants: ${Object.entries(via).sort((p, q) => q[1] - p[1]).map(([k, v]) => `${k} ${pc(v / n)}`).join(", ")}`, "", "", "", "", ""].join("\t"),
    ...(main ? [[stem, "library", "sample", "reader", "here against main", `rows whose label differs: ${changed.length}`, "", "", "", "", ""].join("\t")] : [])];
  fs.writeFileSync(path.join(opt.out, `library-${stem}.board.tsv`), board.join("\n") + "\n"); fs.writeFileSync(path.join(opt.out, `library-${stem}.changed.jsonl`), changed.map((x) => JSON.stringify(x)).join("\n") + (changed.length ? "\n" : "")); console.log(board.join("\n"));
}

if (cmd === "languages") {
  // THE READER'S LANGUAGE STEP AGAINST FILES THAT NAME THEIR OWN LANGUAGE: every Declaration file named udhr-<three letters>.txt, its body handed to identifyLanguage
  const dir = path.join(LIB, "06-government-legal", "un-udhr"), { identifyLanguage, availableStems } = await import(pathToFileURL(path.join(ROOT, "reader/the-fold/langid.mjs")).href), known = new Set([...availableStems(), ...(opt.pivot ? [opt.pivot] : [])]);   // --pivot: a language the step answers with that its own list leaves out (the one it treats as the default)
  const c = { known: { n: 0, right: 0, wrong: 0, unsettled: 0 }, unknown: { n: 0, settled: 0, unsettled: 0 } }, wrong = [], lines = [];
  for (const f of fs.readdirSync(dir).sort()) { const m = f.startsWith("udhr-") && f.endsWith(".txt") ? f.slice(5, -4) : null; if (!m || m.length !== 3 || [...m].some(digit)) continue;
    const id = identifyLanguage(fs.readFileSync(path.join(dir, f), "utf8").split("\n").slice(6).join("\n").slice(0, WINDOW)), said = id?.language && id.confident ? id.language : null; lines.push(`${m}\t${said ?? "-"}`);
    if (known.has(m)) { c.known.n++; if (said === m) c.known.right++; else if (said) { c.known.wrong++; wrong.push(`${m} read as ${said}`); } else c.known.unsettled++; } else { c.unknown.n++; if (said) { c.unknown.settled++; wrong.push(`${m} read as ${said}`); } else c.unknown.unsettled++; } }
  fs.writeFileSync(path.join(opt.out, "language-step.tsv"), lines.join("\n") + "\n");
  const note = `Declaration files named for a language the step knows: ${c.known.n}; settled right ${c.known.right}, settled wrong ${c.known.wrong}, not settled ${c.known.unsettled}\nfiles named for a language it does not know: ${c.unknown.n}; settled anyway (as some language it knows) ${c.unknown.settled}, not settled ${c.unknown.unsettled}\nfirst wrong ones: ${wrong.slice(0, 24).join("; ")}`;
  fs.writeFileSync(path.join(opt.out, "LANGUAGE-STEP.txt"), note + "\n"); console.log(note);
}

if (cmd === "parallel") {
  const stem = opt.stem, dir = path.join(LIB, "06-government-legal", "un-udhr"), held = codecs(), code = String(held[stem]?.source?.file ?? "").split("_")[0];
  const { identifyLanguage } = await import(pathToFileURL(path.join(ROOT, "reader/the-fold/langid.mjs")).href);
  const { Dictionary } = await import(pathToFileURL(path.join(ROOT, "scripts/wiktionary/lookup.mjs")).href), dict = new Dictionary({ pack: process.env.WIKTIONARY_PACK, learned: "/dev/null", changed: "/dev/null", delta: "/dev/null" });
  // the articles of a Declaration file: a short line that ends in a number opens article <number>; what follows, up to the next such line, is its text (a format of these files, not of a language)
  const articles = (text) => { const out = new Map(); let n = null; for (const raw of text.split("\n")) { const l = raw.trim(); if (!l) continue; const parts = l.split(" "), last = parts.at(-1); if (parts.length <= 3 && l.length < 30 && [...last].every(digit) && +last >= 1 && +last <= 30) { n = +last; continue; } if (n !== null) out.set(n, `${out.get(n) ?? ""} ${l}`.trim()); } return out; };
  // the library names each Declaration file by its language (udhr-<code>.txt); it is used only when the reader's own language step settles the same language on it
  const fileOf = (s) => { const f = `udhr-${s}.txt`; if (!fs.existsSync(path.join(dir, f))) return { gap: "the library holds no Declaration file named for this language" }; const t = fs.readFileSync(path.join(dir, f), "utf8"), id = identifyLanguage(t.split("\n").slice(6).join("\n").slice(0, WINDOW)); return id?.language === s && id.confident ? { f, t } : { gap: `the reader's language step does not settle this language on its own Declaration file (it says ${id?.language ?? "nothing"}${id?.confident ? "" : ", unsure"})` }; };
  const pivot = opt.pivot; if (!pivot) { console.error("parallel needs --pivot <stem>: the language the Declaration is set beside"); process.exit(2); }
  const X = fileOf(stem), E = fileOf(pivot); if (X.gap || E.gap || !code) { fs.writeFileSync(path.join(opt.out, `parallel-${stem}.gap`), `${X.gap ?? E.gap ?? "no dictionary code for the language"}\n`); console.log(`${stem}: parallel gap: ${X.gap ?? E.gap ?? "no dictionary code"}`); process.exit(0); }
  const readX = await readerFor(stem), readE = await readerFor(pivot), here = await labeller(ROOT), main = opt.main ? await labeller(opt.main) : null, { splitSentences } = await import(pathToFileURL(path.join(ROOT, "reader/adapters/text/spans.js")).href);
  const rowsOf = (read, text, s) => splitSentences(text).map((x) => (typeof x === "string" ? x : x.text)).filter((x) => x && x.trim().length > 1).map((t) => { const rr = read(t); return { here: here(rr, s), main: main ? main(rr, s) : null }; });
  // the English words the dictionary glosses a lemma of the language by (its entries for that language; letters only, lowercased)
  const seen = new Map(), glossWords = (lemma) => { const k = String(lemma).toLowerCase(); if (!seen.has(k)) { const w = new Set(); for (const e of dict.fromChunk(k) ?? []) { if (e.c !== code) continue; for (const s of e.s ?? []) for (const g of s.g ?? []) { let cur = ""; for (const ch of `${g ?? ""} `) { if (ch.toLowerCase() !== ch.toUpperCase()) cur += ch.toLowerCase(); else { if (cur) w.add(cur); cur = ""; } } } } seen.set(k, w); } return seen.get(k); };
  const AX = articles(X.t), AE = articles(E.t), items = []; let arts = 0, doings = 0;
  const part = (r) => (r.upos === "NOUN" || r.upos === "PROPN") && ["nsubj", "csubj", "obj", "iobj", "obl", "nmod"].includes(baseOf(r.deprel));
  for (const n of [...AX.keys()].sort((p, q) => p - q)) { if (!AE.has(n)) continue; arts++;
    const sx = rowsOf(readX, AX.get(n), stem), se = rowsOf(readE, AE.get(n), pivot), ev = se.flatMap((s, si) => s.here.filter((r) => r.upos === "VERB").map((r) => ({ s, si, r })));
    for (const [xi, s] of sx.entries()) for (const v of s.here.filter((r) => r.upos === "VERB")) {
      const g = glossWords(v.lemma), m = ev.filter((e) => g.has(String(e.r.lemma).toLowerCase())); if (m.length !== 1) continue; doings++; const e = m[0];
      const px = s.here.filter((r) => r.head === v.id && part(r)), pe = e.s.here.filter((r) => r.head === e.r.id && part(r));
      for (const a of px) { const ga = glossWords(a.lemma), mb = pe.filter((b) => ga.has(String(b.lemma).toLowerCase())); if (mb.length !== 1) continue; const b = mb[0];
        const it = { sent: `${n}:${xi}`, article: n, doing: `${v.lemma} = ${e.r.lemma}`, participant: `${a.lemma} = ${b.lemma}`, relation: `${a.deprel} | ${b.deprel}`, sameRelation: baseOf(a.deprel) === baseOf(b.deprel), here: [a.panini, b.panini] };
        if (main) it.main = [s.main.find((r) => r.id === a.id).panini, e.s.main.find((r) => r.id === b.id).panini]; items.push(it); } }
  }
  const board = [], line = (who, p, r) => board.push([stem, "parallel", "Declaration", "reader", who, p, r.n, r.sum, pc(r.share), pc(r.lo), pc(r.hi)].join("\t"));
  for (const who of main ? ["here", "main"] : ["here"]) for (const [name, f] of [["surface relations differ", (x) => !x.sameRelation], ["surface relations match", (x) => x.sameRelation]]) {
    const of = items.filter(f), claim = (x) => x[who][0] !== "kāraka" && x[who][1] !== "kāraka";
    line(who, `${name}: same one of the nine`, interval(of.filter(claim), (x) => (NINE.has(x[who][0]) && x[who][0] === x[who][1] ? 1 : 0)));
    line(who, `${name}: no claim (unsettled on either side)`, interval(of, (x) => (claim(x) ? 0 : 1)));
  }
  board.push([stem, "parallel", "Declaration", "reader", "here", `file ${X.f}; articles in both ${arts}; doings matched ${doings}; participants matched ${items.length}`, "", "", "", "", ""].join("\t"));
  fs.writeFileSync(path.join(opt.out, `parallel-${stem}.board.tsv`), board.join("\n") + "\n"); fs.writeFileSync(path.join(opt.out, `parallel-${stem}.items.jsonl`), items.map((x) => JSON.stringify(x)).join("\n") + (items.length ? "\n" : "")); console.log(board.join("\n"));
}
