#!/usr/bin/env node
// eval/roles/score.mjs: THE ROLE BOARD (MARKS.md). How right the row labels are, by role, on human role marks, and by checks that need no role marks. One language a run; every run writes its
// items (one line a scored thing) and its rows of the board into --out. Handed in by environment, no defaults: KHORA_PRIORS_DIR (the priors), UD_TREEBANKS (folders of treebanks, joined by ":").
//   node eval/roles/score.mjs gold  --stem <s> --file <role-marked.conllu> --split <dev|test> --out <dir> [--main <other checkout>] [--table <roles.json[.gz]>] [--deals <n>]
//   node eval/roles/score.mjs voice --stem <s> --out <dir> [--main <dir>] [--per <n>]       passive subjects, agent phrases and plain subjects of the codec's treebank dev file
//   node eval/roles/score.mjs alternation --stem <s> --out <dir> [--main <dir>]              one verb and one filler in two constructions the trees tell apart
//   node eval/roles/score.mjs wh    --stem <s> --out <dir> [--main <dir>]                    asking adverbs against the language's question-word table
//   node eval/roles/score.mjs subjects --stem <s> --out <dir> [--main <dir>] [--part dev|test] [--deals <n>]   every subject of a verb, at the natural rate, against the trees' voice
// --main names another checkout whose labeller is run on the same rows (the rows are always this checkout's reader's), so a change is read beside what it changes.
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib";
import { ROOT, NINE, SEED, baseOf, isPass, attr, rng, shuffle, readConllu, kidsOf, treePassive, goldOf, align, labeller, readerFor, codecs, treebankFile, interval, pc, RUNGS, cutTable, dealTable, dealVoice, alternationVerdict } from "./lib.mjs";
const [cmds, ...rest] = process.argv.slice(2), opt = {}; let cmd = cmds; for (let i = 0; i < rest.length; i += 2) opt[rest[i].slice(2)] = rest[i + 1];
const stem = opt.stem, out = opt.out; if (!cmd || !stem || !out) { console.error("usage: see the head of this file"); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const here = await labeller(ROOT), main = opt.main ? await labeller(opt.main) : null, read = await readerFor(stem);
const also = {}; for (const x of String(opt.also ?? "").split(",").filter(Boolean)) { const [n, d] = x.split("="); also[n] = await labeller(d); }   // more checkouts to read beside, name=folder
if (!read) { fs.writeFileSync(path.join(out, `${cmd}-${stem}.gap`), `no reader for ${stem}\n`); console.log(`${stem}: no reader (a gap, counted)`); process.exit(0); }
const loadJson = (f) => JSON.parse(f.endsWith(".gz") ? zlib.gunzipSync(fs.readFileSync(f)) : fs.readFileSync(f));
const tableOf = (T) => ({ table: T.table, kinds: T.kinds ?? {}, actions: new Set(T.predNouns ?? []), giver: T.giver ?? null, schema: T.schema ?? null, twin: T.twin ?? null });
let board = []; const row = (check, rows, who, part, r) => board.push([stem, check, opt.split ?? "dev", rows, who, part, r.n, r.sum, pc(r.share), pc(r.lo), pc(r.hi)].join("\t"));
const write = (name, items) => { fs.writeFileSync(path.join(out, `${name}-${stem}.items.jsonl`), items.map((x) => JSON.stringify(x)).join("\n") + "\n"); fs.writeFileSync(path.join(out, `${name}-${stem}.board.tsv`), board.join("\n") + "\n"); };
const headClass = (h) => (!h ? "other" : h.upos === "VERB" || h.upos === "AUX" ? "verb" : ["NOUN", "PROPN", "PRON", "ADJ"].includes(h.upos) ? "nominal" : "other");
const devFile = () => { const c = codecs()[stem]; return c ? treebankFile(c.treebank, "dev") : null; };

const CHECKS = {};
CHECKS.gold = () => {
  const S = readConllu(fs.readFileSync(opt.file, "utf8")), items = [], apart = { n: 0, doer: 0, kartr: 0 }, unmapped = { n: 0, claimed: 0 }, found = { n: 0, hit: 0, attached: 0 };
  // the labellings read side by side: this checkout as it stands; another checkout; and, with a table handed in, the ladder cut from it
  const T = opt.table ? tableOf(loadJson(opt.table)) : null, L = { here: (r) => here(r, stem) };
  if (main) L.main = (r) => main(r, stem);
  for (const [n, f] of Object.entries(also)) L[n] = (r) => f(r, stem);
  if (T) { L.rules = (r) => here(r, stem, null); for (const [name, shapes] of Object.entries(RUNGS)) { const cut = { ...T, table: cutTable(T.table, shapes) }; L[name] = (r) => here(r, stem, cut); } L.full = (r) => here(r, stem, T);
    const noOwn = { ...T, table: Object.fromEntries(Object.entries(T.table).filter(([k]) => !k.startsWith("ADV|"))) }; L["full without the adverb's own word"] = (r) => here(r, stem, noOwn); }
  const kept = [], others = [];   // the parsed rows, kept for the deals; the marks the map does not hold
  S.forEach((s, si) => {
    const { marks } = goldOf(s); if (!marks.length || !s.text) return;
    const kids = kidsOf(s.rows), byId = new Map(s.rows.map((r) => [r.id, r])), rr = read(s.text), al = align(s, rr), want = [];
    for (const m of marks) {
      const g = byId.get(m.id), b = baseOf(g.deprel), subj = b === "nsubj" || b === "csubj", pas = treePassive(kids, g.head);
      if (subj && !pas && !isPass(g.deprel)) { apart.n++; if (m.want === "kartṛ") apart.doer++; if (al.get(g.id)?.panini === "kartṛ") apart.kartr++; continue; }
      want.push({ m, g, subj, pas });
    }
    if (!want.length) return;
    const tree = {}, mine = {}; for (const [name, f] of Object.entries(L)) { tree[name] = new Map(f(s.rows).map((r) => [r.id, r.panini])); mine[name] = new Map(f(rr).map((r) => [r.id, r])); }
    kept.push({ si, s, rr, al, want });
    for (const { m, g, subj, pas } of want) {
      const hit = al.get(g.id), gh = byId.get(g.head), attached = !!hit && (g.head === 0 ? hit.head === 0 : al.get(g.head)?.id === hit.head);
      if (!m.want) { unmapped.n++; if (NINE.has(hit ? mine.here.get(hit.id).panini : null)) unmapped.claimed++; others.push({ sent: si, claimed: Object.fromEntries(Object.keys(L).map((name) => [name, hit && NINE.has(mine[name].get(hit.id).panini) ? 1 : 0])) }); continue; }
      found.n++; if (hit) found.hit++; if (attached) found.attached++;
      const it = { sent: si, id: g.id, form: g.form, want: m.want, raw: m.raw, rel: g.deprel, head: headClass(gh), subj, pas, attached, word: hit ? { upos: hit.upos, deprel: hit.deprel, lemma: hit.lemma, feats: hit.feats } : null, tree: {}, reader: {} };
      for (const name of Object.keys(L)) { it.tree[name] = tree[name].get(g.id); it.reader[name] = hit ? mine[name].get(hit.id).panini : "(not found)"; }
      items.push(it);
    }
  });
  const roles = [...new Set(items.map((x) => x.want))].sort((a, b) => items.filter((x) => x.want === b).length - items.filter((x) => x.want === a).length);
  for (const rows of ["reader", "tree"]) for (const name of Object.keys(L)) {
    const right = (x) => (x[rows][name] === x.want ? 1 : 0);
    row("gold", rows, name, "all", interval(items, right));
    for (const k of roles) row("gold", rows, name, k, interval(items.filter((x) => x.want === k), right));
    for (const h of ["verb", "nominal", "other"]) row("gold", rows, name, `head:${h}`, interval(items.filter((x) => x.head === h), right));
    row("gold", rows, name, "done-to subject under a passive sign", interval(items.filter((x) => x.subj && x.pas && x.want === "karman"), right));
  }
  // one labelling against another, the difference with its interval (the same sentences resampled for both)
  const versus = (a, b, rows = "reader") => { if (!L[a] || !L[b]) return; const d = (x) => (x[rows][a] === x.want ? 1 : 0) - (x[rows][b] === x.want ? 1 : 0); row("gold-difference", rows, `${a} minus ${b}`, "all", interval(items, d)); for (const k of roles) row("gold-difference", rows, `${a} minus ${b}`, k, interval(items.filter((x) => x.want === k), d)); };
  const names = Object.keys(L), pairs = opt.versus ? String(opt.versus).split(",").map((x) => x.split(":")) : [["here", "main"], ["full", "main"], ["full", "relation and marker"], ["full", "rules"], ["relation and marker", "main"], ...Object.keys(also).flatMap((n) => [["here", n], ["full", n], [n, "main"]])];
  for (const rows of ["reader", "tree"]) for (const [a, b] of pairs) if (names.includes(a) && names.includes(b)) versus(a, b, rows);
  for (const name of names) row("gold", "reader", name, "a mark with no kāraka in the map is given one of the nine anyway", interval(others, (x) => x.claimed[name]));
  board.push([stem, "gold-notes", opt.split ?? "dev", "reader", "here", `set apart: active subjects ${apart.n}, the marks call a doer ${apart.doer}, labelled doer ${apart.kartr}`, "", "", "", "", ""].join("\t"));
  board.push([stem, "gold-notes", opt.split ?? "dev", "reader", "here", `marks with no kāraka in the map ${unmapped.n}, given one of the nine anyway ${unmapped.claimed}`, "", "", "", "", ""].join("\t"));
  board.push([stem, "gold-notes", opt.split ?? "dev", "reader", "here", `scored marks ${found.n}: word found in the reader's rows ${found.hit}, hung on the same head ${found.attached}`, "", "", "", "", ""].join("\t"));
  // THE DEALT CONTROL: the table's counts dealt among keys of the same shape; the gain of each deal over the comparator (main when handed, else the rules), on the reader's rows
  if (T && opt.deals) {
    const base = main ? "main" : "rules", rightOf = (lab) => { let n = 0; for (const k of kept) { const m = new Map(lab(k.rr).map((r) => [r.id, r.panini])); for (const { m: mark, g } of k.want) { if (!mark.want) continue; const hit = k.al.get(g.id); if (hit && m.get(hit.id) === mark.want) n++; } } return n; };
    const b0 = items.filter((x) => x.reader[base] === x.want).length, full = items.filter((x) => x.reader.full === x.want).length, gains = [];
    for (let i = 0; i < +opt.deals; i++) { const dealt = { ...T, table: dealTable(T.table, `${SEED}:deal:${i}`) }; gains.push(rightOf((r) => here(r, stem, dealt)) - b0); }
    gains.sort((p, q) => p - q); const c975 = gains[Math.ceil(0.975 * gains.length) - 1];
    board.push([stem, "dealt-control", opt.split ?? "dev", "reader", `full minus ${base}`, `gain ${full - b0} of ${items.length}; ${gains.length} deals: median ${gains[Math.floor(gains.length / 2)]}, 97.5th centile ${c975}, largest ${gains.at(-1)}; ${full - b0 > c975 ? "ABOVE" : "NOT above"} the deals`, "", "", "", "", ""].join("\t"));
  }
  write(`gold-${opt.split ?? "dev"}`, items);
};

// the dev sentences of the codec's own treebank, 40 words or fewer (a declared cut for time), in a seeded order
const devSentences = (cap = 40) => { const f = devFile(); if (!f) return null; return shuffle(readConllu(fs.readFileSync(f, "utf8")).filter((s) => s.text && s.rows.length <= cap), rng(`${SEED}:${cmd}:${stem}`)); };
const labelsOf = (rr) => ({ here: new Map(here(rr, stem).map((r) => [r.id, r])), ...(main ? { main: new Map(main(rr, stem).map((r) => [r.id, r])) } : {}) });

CHECKS.voice = () => {
  const S = devSentences(); if (!S) { fs.writeFileSync(path.join(out, `voice-${stem}.gap`), "no dev file of the codec's treebank on this machine\n"); console.log(`${stem}: no dev file (a gap, counted)`); return; }
  const per = +(opt.per ?? 200), items = [], took = { passive: 0, plain: 0, beside: 0, agent: 0 };
  S.forEach((s, si) => {
    const kids = kidsOf(s.rows), byId = new Map(s.rows.map((r) => [r.id, r])), units = [];
    for (const g of s.rows) {
      const h = byId.get(g.head), b = baseOf(g.deprel);
      if ((b === "nsubj" || b === "csubj") && isPass(g.deprel) && h?.upos === "VERB") units.push(["passive", g, h]);
      else if (g.deprel === "nsubj" && h?.upos === "VERB" && !treePassive(kids, h.id)) units.push(["plain", g, h]);
      else if (g.deprel === "nsubj" && h?.upos === "VERB" && kids(h.id).some((c) => isPass(c.deprel) && baseOf(c.deprel) !== "aux" && baseOf(c.deprel) !== "nsubj" && baseOf(c.deprel) !== "csubj")) units.push(["beside", g, h]);
      if (g.deprel === "obl:agent" && h?.upos === "VERB") units.push(["agent", g, h]);
    }
    const use = units.filter(([u]) => took[u] < per); if (!use.length) return;
    const rr = read(s.text), al = align(s, rr), lab = labelsOf(rr);
    for (const [unit, g, h] of use) { took[unit]++; const hit = al.get(g.id), it = { sent: si, unit, id: g.id, form: g.form, headForm: h.form, headVoice: attr(h.feats, "Voice"), got: {}, readerDeprel: hit?.deprel ?? null, readerHeadVoice: hit ? attr(rr.find((x) => x.id === hit.head)?.feats, "Voice") : null, text: s.text.slice(0, 160) };
      for (const [name, m] of Object.entries(lab)) it.got[name] = hit ? m.get(hit.id).panini : "(not found)"; items.push(it); }
  });
  for (const name of main ? ["here", "main"] : ["here"]) {
    const of = (u, f = () => true) => items.filter((x) => x.unit === u && f(x)), is = (lab) => (x) => (x.got[name] === lab ? 1 : 0);
    row("voice", "reader", name, "passive subject (trees) is done-to", interval(of("passive"), is("karman")));
    row("voice", "reader", name, "passive subject (trees) is DOER", interval(of("passive"), is("kartṛ")));
    row("voice", "reader", name, "passive subject (trees) not found", interval(of("passive"), is("(not found)")));
    row("voice", "reader", name, "agent phrase (trees) is doer", interval(of("agent"), is("kartṛ")));
    row("voice", "reader", name, "plain subject (trees) stays doer", interval(of("plain"), is("kartṛ")));
    row("voice", "reader", name, "plain subject (trees) called done-to", interval(of("plain"), is("karman")));
    row("voice", "reader", name, "plain subject (trees), head marked Voice=Pass in the trees, called done-to", interval(of("plain", (x) => x.headVoice === "Pass"), is("karman")));
    row("voice", "reader", name, "plain subject (trees), the reader's head carries Voice=Pass, labelled doer", interval(of("plain", (x) => x.readerHeadVoice === "Pass"), is("kartṛ")));
    row("voice", "reader", name, "subject beside a passive-marked child that is no auxiliary or subject, is done-to", interval(of("beside"), is("karman")));
  }
  write("voice", items);
};

CHECKS.alternation = () => {
  // the dev file holds few pairs, so the head of the train file is read beside it (a fitting file too; its first 6 MB, a declared cut for time: the codec was fitted on it, so its parse there flatters)
  const S = devSentences(120); if (S) { const c = codecs()[stem], t = c ? treebankFile(c.treebank, "train") : null; if (t) { const fd = fs.openSync(t, "r"), buf = Buffer.alloc(6e6), n = fs.readSync(fd, buf, 0, 6e6, 0); fs.closeSync(fd); const text = buf.subarray(0, n).toString("utf8"); S.push(...readConllu(text.slice(0, text.lastIndexOf("\n\n"))).filter((s) => s.text && s.rows.length <= 120)); } }
  if (!S) { fs.writeFileSync(path.join(out, `alternation-${stem}.gap`), "no dev file\n"); return; }
  // every NOUN or name that fills a place of a verb, by the construction the TREES give it
  const occ = new Map();
  S.forEach((s, si) => { const kids = kidsOf(s.rows), byId = new Map(s.rows.map((r) => [r.id, r]));
    for (const g of s.rows) { const h = byId.get(g.head); if (h?.upos !== "VERB" || (g.upos !== "NOUN" && g.upos !== "PROPN")) continue; const b = baseOf(g.deprel);
      const c = g.deprel === "obj" ? "object" : b === "nsubj" && isPass(g.deprel) ? "passive subject" : g.deprel === "nsubj" && !treePassive(kids, h.id) ? "subject" : g.deprel === "obl:agent" ? "agent phrase" : b === "iobj" ? "indirect object" : b === "obl" && kids(g.id).some((k) => baseOf(k.deprel) === "case") ? "marked oblique" : null;
      if (!c) continue; const k = `${String(h.lemma).toLowerCase()}\t${String(g.lemma).toLowerCase()}`; if (!occ.has(k)) occ.set(k, {}); (occ.get(k)[c] ??= []).push({ si, id: g.id }); } });
  const PAIRS = [["object", "passive subject"], ["subject", "agent phrase"], ["indirect object", "marked oblique"]], items = [], per = +(opt.per ?? 200), parsed = new Map();
  const labelAt = ({ si, id }) => { if (!parsed.has(si)) { const s = S[si], rr = read(s.text); parsed.set(si, { al: align(s, rr), lab: labelsOf(rr), rr }); } const p = parsed.get(si), hit = p.al.get(id); return Object.fromEntries(Object.entries(p.lab).map(([n, m]) => [n, hit ? m.get(hit.id).panini : "(not found)"])); };
  for (const [a, b] of PAIRS) { let n = 0; for (const k of [...occ.keys()].sort()) { const o = occ.get(k); if (!o[a] || !o[b] || n >= per) continue; n++; const x = o[a][0], y = o[b][0], la = labelAt(x), lb = labelAt(y); items.push({ sent: `${x.si}+${y.si}`, pair: `${a} and ${b}`, key: k, a: la, b: lb }); } }
  for (const name of main ? ["here", "main"] : ["here"]) for (const pair of [...PAIRS.map(([a, b]) => `${a} and ${b}`), "all"]) {
    const of = items.filter((x) => pair === "all" || x.pair === pair), claim = (x) => alternationVerdict(x.a[name], x.b[name]) !== "no claim";
    row("alternation", "reader", name, `${pair}: same one of the nine`, interval(of.filter(claim), (x) => (alternationVerdict(x.a[name], x.b[name]) === "same" ? 1 : 0)));
    row("alternation", "reader", name, `${pair}: no claim (unsettled or not found)`, interval(of, (x) => (claim(x) ? 0 : 1)));
  }
  write("alternation", items);
};

CHECKS.wh = () => {
  const f = path.join(process.env.FOLD_FEATCTX_DIR ?? path.join(ROOT, "tables"), `ud-whslots-${stem}.json.gz`), S = devSentences();
  if (!fs.existsSync(f) || !S) { fs.writeFileSync(path.join(out, `wh-${stem}.gap`), !S ? "no dev file\n" : "no question-word table\n"); return; }
  const words = loadJson(f).words, items = [];
  S.forEach((s, si) => { const asks = s.rows.filter((g) => g.upos === "ADV" && baseOf(g.deprel) === "advmod" && String(attr(g.feats, "PronType") ?? "").split(",").includes("Int")); if (!asks.length || items.length >= +(opt.per ?? 200)) return;
    const rr = read(s.text), al = align(s, rr), lab = labelsOf(rr);
    for (const g of asks) { const hit = al.get(g.id), slot = words[`${String(g.lemma).toLowerCase()}|ADV`]?.slot ?? null, it = { sent: si, id: g.id, form: g.form, slot, got: {}, via: {} }; for (const [n, m] of Object.entries(lab)) { it.got[n] = hit ? m.get(hit.id).panini : "(not found)"; it.via[n] = hit ? String(m.get(hit.id).karakaVia).split(":")[0] : null; } items.push(it); } });
  for (const name of main ? ["here", "main"] : ["here"]) {
    row("question words", "reader", name, "asking adverb (trees): its table holds the word", interval(items, (x) => (x.slot ? 1 : 0)));
    row("question words", "reader", name, "table holds the word: the row carries the table's slot", interval(items.filter((x) => x.slot), (x) => (x.got[name] === x.slot ? 1 : 0)));
    row("question words", "reader", name, "table holds the word: decided by the question-word step", interval(items.filter((x) => x.slot), (x) => (x.via[name] === "wh-gloss" ? 1 : 0)));
  }
  write("wh", items);
};
// EVERY SUBJECT OF A VERB in a seeded sample of sentences (the natural rate): does its slot agree with the trees' voice (trees passive: done-to; trees plain: doer)?
//   --part dev|test (test only in a frozen, once-only run)  --sentences <n>  --deals <n> (the language's passive table dealt among keys of the same shape)
CHECKS.subjects = () => {
  const part = opt.part ?? "dev", c = codecs()[stem], f = c ? treebankFile(c.treebank, part) : null; opt.split = part;
  if (!f) { fs.writeFileSync(path.join(out, `subjects-${stem}.gap`), `no ${part} file of the codec's treebank on this machine\n`); return; }
  const S = shuffle(readConllu(fs.readFileSync(f, "utf8")).filter((s) => s.text && s.rows.length <= 60), rng(`${SEED}:subjects:${stem}`)).slice(0, +(opt.sentences ?? 400)), items = [], kept = [];
  S.forEach((s, si) => { const byId = new Map(s.rows.map((r) => [r.id, r])), units = s.rows.filter((g) => { const b = baseOf(g.deprel); return (b === "nsubj" || b === "csubj") && !String(g.deprel).endsWith(":outer") && byId.get(g.head)?.upos === "VERB"; }); if (!units.length) return;
    const rr = read(s.text), al = align(s, rr), lab = labelsOf(rr); kept.push({ si, rr, al, units });
    for (const g of units) { const hit = al.get(g.id), it = { sent: si, id: g.id, form: g.form, pass: isPass(g.deprel), got: {}, via: hit ? lab.here.get(hit.id).karakaVia : null, text: s.text.slice(0, 140) }; for (const [name, m] of Object.entries(lab)) it.got[name] = hit ? m.get(hit.id).panini : "(not found)"; items.push(it); } });
  const right = (name) => (x) => ((x.pass ? x.got[name] === "karman" : x.got[name] === "kartṛ") ? 1 : 0);
  for (const name of main ? ["here", "main"] : ["here"]) { row("subjects", "reader", name, "the subject's slot agrees with the trees' voice", interval(items, right(name))); row("subjects", "reader", name, "trees passive: done-to", interval(items.filter((x) => x.pass), right(name))); row("subjects", "reader", name, "trees plain: doer", interval(items.filter((x) => !x.pass), right(name))); }
  if (main) row("subjects-difference", "reader", "here minus main", "the subject's slot agrees with the trees' voice", interval(items, (x) => right("here")(x) - right("main")(x)));
  const tf = path.join(process.env.FOLD_FEATCTX_DIR ?? path.join(ROOT, "tables"), `passive-subject-${stem}.json.gz`);
  if (opt.deals && main && fs.existsSync(tf)) { const T = loadJson(tf), gains = [], b0 = items.filter((x) => right("main")(x)).length, mine = items.filter((x) => right("here")(x)).length;
    for (let i = 0; i < +opt.deals; i++) { const dealt = { table: dealVoice(T.table, `${SEED}:deal:${i}`) }; let n = 0; for (const k of kept) { const m = new Map(here(k.rr, stem, undefined, dealt).map((r) => [r.id, r.panini])); for (const g of k.units) { const hit = k.al.get(g.id); if (hit && (isPass(g.deprel) ? m.get(hit.id) === "karman" : m.get(hit.id) === "kartṛ")) n++; } } gains.push(n - b0); }
    fs.writeFileSync(path.join(out, `subjects-${stem}.deals.json`), JSON.stringify({ stem, gain: mine - b0, deals: gains })); gains.sort((p, q) => p - q);
    board.push([stem, "subjects-dealt-control", part, "reader", "here minus main", `gain ${mine - b0} of ${items.length}; ${gains.length} deals: median ${gains[Math.floor(gains.length / 2)]}, 97.5th centile ${gains[Math.ceil(0.975 * gains.length) - 1]}, largest ${gains.at(-1)}`, "", "", "", "", ""].join("\t")); }
  write(`subjects-${part}`, items);
};
// several checks may be asked in one run ("voice,alternation,wh"): one codec loaded once
for (const c of String(cmds).split(",")) { if (!CHECKS[c]) { console.error(`no such check: ${c}`); process.exit(2); } cmd = c; board = []; CHECKS[c](); if (board.length) console.log(board.join("\n")); }
