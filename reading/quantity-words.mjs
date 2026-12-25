// quantity-words.mjs — WHICH WORDS OF A LANGUAGE SAY "EVERY", "NONE", "SOME", AND WHICH DENY. A reasoner that reads quantity from one annotation mark
// (PronType=Tot, Neg, Ind; Polarity=Neg) reads nothing where a language's annotators never wrote it: "all horses are animals" is then one horse. Learned
// from the treebanks by one recipe, the same for every language; no language is named here and no word is typed. Three sources, in order of standing:
//   own        every permitted treebank of the language that writes the value at all (one that never writes it says nothing). A dictionary form takes
//              the value when at least MIN of its tokens carry it, they are at least SHARE of its tokens, and it is the commonest value in each of them
//              (two treebanks marking a word differently: left out, listed under `disputed`).
//   same-text  treebanks of several languages over the SAME sentences (found by their sentence ids, never by name). The languages that write the value
//              vote per sentence; a sentence holds it when at least half of them mark it. In a language that does not write it, a dictionary form takes the
//              value when the sentences it stands in hold it far beyond chance: at least MIN_SENT sentences, at least VOTED of them voted, a binomial tail
//              under one in the number of forms tested (so fewer than one form is kept by chance), and no other value fits it better.
// NOT HERE: a third source, carrying a value to a language with neither over the dictionary's translation cuts, missed its development mark (at best 70 in
// 100 of the forms it gave were right, against 90 asked) and is not built in. A language with no mark of its own and no same text gets nothing for that value.
// Of the same-text source only "every" met the mark (GIVES); "none", "some" and denial did not and are not given by it.
// NOT WIRED: nothing reads this table yet. A reader step that wrote the missing mark on the row from it was scored once on fresh sentences in 16 languages:
// statements read right rose from 47 to 53 of 112, far short of the gain asked, because most misses were the parse (no "one it is said of" found), not the
// mark. The table is kept as the measurement it is (`exploratory`).
// Only treebanks whose licence allows commercial use are read (CC0, CC BY, CC BY-SA; the rule of reading/mood-marking.mjs), so the table may be published
// (counts only, CC BY-SA 4.0, the treebanks named per language). DECLARED: a form is its treebank's lemma, lower case, NFC; a reader whose lemma is spelt
// otherwise does not meet it. The constants below were set on development data (the same-text sentences split by seed, learn on 7 of 10, score on the rest).
// usage: node reading/quantity-words.mjs <treebanks-folder> <language-aliases.json> [--arms own,same] [--out file] [--counts cache.json]
import fs from "node:fs"; import path from "node:path"; import readline from "node:readline"; import { createHash } from "node:crypto";

export const SEED = "20261226", MIN = 3, SHARE = 0.8, MIN_SENT = 8, VOTED = 0.5, WRITES = 20, VOTE_SHARE = 0.34;
// what each source may give: only the values that met the development mark for that source
export const GIVES = { own: ["Tot", "Neg", "Ind", "Pol"], same: ["Tot"] };
export const VALUES = ["Tot", "Neg", "Ind"], CONTROL = "Dem", ALL = [...VALUES, CONTROL, "Pol"]; // Pol: Polarity=Neg, a feature of its own
const shared = (licence) => !!licence && !/NC|ND/.test(licence) && /^(CC0|CC BY( \d|-SA \d|$)|CC BY-SA \d)/i.test(licence);
const featsOf = (s) => Object.fromEntries(s.split("|").filter((x) => x.includes("=")).map((x) => x.split("=")));
const norm = (s) => s.normalize("NFC").toLowerCase(), base = (r) => r.split(":")[0], sha = (s) => createHash("sha256").update(s).digest("hex");

/** collect(root, aliasFile) → { treebanks, withheld, counts, same }: two passes over every permitted treebank (counts only). */
export async function collect(root, aliasFile) {
  const aliases = new Map(JSON.parse(fs.readFileSync(aliasFile, "utf8")).aliases.map((r) => [r.key, r.stem ?? r.languages?.[0] ?? null]));
  const inventory = new Map(fs.readFileSync(path.join(root, "INVENTORY.tsv"), "utf8").trim().split("\n").slice(1).map((l) => { const c = l.split("\t"); return [c[0], c[7]]; }));
  const readme = (tb) => { for (const n of ["README.md", "README.txt"]) try { return fs.readFileSync(path.join(root, tb, n), "utf8").match(/^License:\s*(.+)$/m)?.[1]?.trim() ?? null; } catch { /* the next name */ } return null; };
  // the language of a treebank is the code its own files are named by (the scheme's), carried to the reader's stem by the alias table
  const codeOf = (file) => { const p = file.split(/[_-]/)[0]; return aliases.get(p) ?? p; };
  const treebanks = [], withheld = [];
  for (const d of fs.readdirSync(root).filter((d) => d.startsWith("UD_")).sort()) {
    const files = fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith(".conllu")).sort(); if (!files.length) continue;
    const licence = inventory.get(d) || readme(d); if (!shared(licence)) { withheld.push({ name: d, licence: licence ?? null }); continue; }
    treebanks.push({ name: d, licence, files, code: codeOf(files[0]) });
  }
  async function* tokens(tb) { for (const f of tb.files) { let sid = null; for await (const line of readline.createInterface({ input: fs.createReadStream(path.join(root, tb.name, f)) })) {
    if (line.startsWith("# sent_id =")) { sid = line.slice(line.indexOf("=") + 1).trim(); continue; } if (!line.trim() || line.startsWith("#")) continue;
    const c = line.split("\t"); if (c.length < 8 || c[0].includes("-") || c[0].includes(".")) continue; yield { sid, c }; } } }
  const marksOf = (c) => { const f = featsOf(c[5]); return { pt: (f.PronType ?? "").split(",").filter((v) => v === CONTROL || VALUES.includes(v)), pol: f.Polarity === "Neg" ? 1 : 0 }; };
  // pass 1: which forms ever carry a value; what each treebank writes; its sentence ids
  const interest = new Map();
  for (const tb of treebanks) { const I = interest.get(tb.code) ?? new Set(); interest.set(tb.code, I); tb.tokens = 0; tb.writes = Object.fromEntries(ALL.map((v) => [v, 0])); const ids = new Set();
    for await (const { sid, c } of tokens(tb)) { tb.tokens++; ids.add(sid); if (c[2] === "_") continue; const { pt, pol } = marksOf(c); for (const v of pt) tb.writes[v]++; tb.writes.Pol += pol; if (pt.length || pol) I.add(norm(c[2])); }
    tb.sentences = ids.size; tb.idsig = sha([...ids].sort().join("\n")).slice(0, 16); }
  // the same text in several languages: treebanks of three or more languages with the very same sentence ids
  const sig = new Map(); for (const tb of treebanks) sig.set(tb.idsig, [...(sig.get(tb.idsig) ?? []), tb]);
  for (const tb of treebanks) tb.sameText = new Set(sig.get(tb.idsig).map((x) => x.code)).size >= 3;
  // pass 2: the forms of interest, per treebank; the same-text treebanks whole
  const counts = {}, same = {};
  for (const tb of treebanks) { const I = interest.get(tb.code), L = (counts[tb.code] ??= {}), S = tb.sameText ? (same[tb.code] ??= {}) : null;
    for await (const { sid, c } of tokens(tb)) { if (c[2] === "_") continue; const lemma = norm(c[2]), { pt, pol } = marksOf(c);
      if (S) (S[sid] ??= []).push([lemma, c[3], pt.join(","), pol]);
      if (!I.has(lemma)) continue; const e = ((L[lemma] ??= {})[tb.name] ??= { n: 0, Tot: 0, Neg: 0, Ind: 0, Dem: 0, Pol: 0, upos: {}, rel: {} }); e.n++; for (const v of pt) e[v]++; e.Pol += pol;
      e.upos[c[3]] = (e.upos[c[3]] ?? 0) + 1; const r = base(c[7]); e.rel[r] = (e.rel[r] ?? 0) + 1; } }
  return { treebanks: treebanks.map(({ files, idsig, ...t }) => t), withheld, counts, same };
}

// ln of the binomial tail P(X >= k | n, p), by the exact sum
const lnChoose = (() => { const f = [0]; return (n, k) => { while (f.length <= n) f.push(f[f.length - 1] + Math.log(f.length)); return f[n] - f[k] - f[n - k]; }; })();
const tail = (k, n, p) => { let s = 0; for (let i = k; i <= n; i++) s += Math.exp(lnChoose(n, i) + i * Math.log(p) + (n - i) * Math.log(1 - p)); return s; };
const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
const featureOf = (v) => (v === "Pol" ? "Polarity" : "PronType");
/** which languages write a value at least WRITES times, over all their treebanks (own) or in their same-text treebank (same) */
const writers = (C, v, sameOnly) => { const n = {}; for (const t of C.treebanks) if (!sameOnly || t.sameText) n[t.code] = (n[t.code] ?? 0) + t.writes[v]; return new Set(Object.keys(n).filter((c) => n[c] >= WRITES)); };

/** the own-mark source: language → form → value → { n, c } */
export function ownMarks(C, { hide = null } = {}) {
  const out = {}, disputed = {}, tbs = new Map(C.treebanks.map((t) => [t.name, t]));
  for (const [code, L] of Object.entries(C.counts)) { if (code === hide) continue;
    for (const [lemma, by] of Object.entries(L)) for (const v of [...VALUES, "Pol"]) {
      const W = Object.entries(by).filter(([tb]) => tbs.get(tb).writes[v] > 0); let n = 0, c = 0; for (const [, e] of W) { n += e.n; c += e[v]; }
      if (c < MIN || c / n < SHARE) continue;
      // the commonest value of the same feature in each treebank that marks the form at all
      const clash = v !== "Pol" && W.some(([, e]) => { const m = top({ Tot: e.Tot, Neg: e.Neg, Ind: e.Ind, Dem: e.Dem }); return m[0][1] > 0 && m[0][0] !== v; });
      if (clash) { ((disputed[code] ??= {})[lemma] ??= []).push(v); continue; }
      const upos = {}; for (const [, e] of W) for (const [u, k] of Object.entries(e.upos)) upos[u] = (upos[u] ?? 0) + k;
      ((out[code] ??= {})[lemma] ??= {})[featureOf(v)] = { value: v === "Pol" ? "Neg" : v, source: "own", tokens: n, marked: c, classes: top(upos).filter(([, k]) => k / n >= 0.05).map(([u]) => u) }; } }
  return { own: out, disputed };
}

/** the seeded split of the same-text sentences: 7 of 10 to learn on */
export const learnOn = (sid) => parseInt(sha(`${SEED}|${sid}`).slice(0, 8), 16) % 10 < 7;

/** the same-text source. For each value, the languages that write it in the same-text treebank vote; `hide` leaves one of them out and learns it as if it
 *  wrote nothing (the development test). `classes: true` keeps only forms standing in a word class the marked tokens hold. → language → form → value → {…} */
export function sameText(C, { hide = null, only = null, classes = false, sentences = null, values = [...VALUES, CONTROL, "Pol"], voteShare = VOTE_SHARE, voted = VOTED, minSent = MIN_SENT } = {}) {
  const codes = Object.keys(C.same), ids = Object.keys(C.same[codes[0]] ?? {}).filter((s) => codes.every((c) => C.same[c][s]) && (!sentences || sentences(s))).sort();
  const has = (tok, v) => (v === "Pol" ? tok[3] === 1 : tok[2].split(",").includes(v));
  const votes = {}, klass = {}, markers = {};
  for (const v of values) { const M = [...writers(C, v, true)].filter((c) => c !== hide && C.same[c]); markers[v] = M; votes[v] = new Set(); const u = {}; let all = 0;
    for (const s of ids) { let yes = 0; for (const c of M) { const hit = C.same[c][s].filter((t) => has(t, v)); if (hit.length) yes++; for (const t of hit) { u[t[1]] = (u[t[1]] ?? 0) + 1; all++; } } if (M.length >= 2 && yes >= 2 && yes >= voteShare * M.length) votes[v].add(s); }
    klass[v] = new Set(top(u).filter(([, k]) => k / all >= 0.05).map(([x]) => x)); }
  const out = {}, tested = {};
  for (const code of codes) { if (only && code !== only) continue;
    // a language learns a value here only when none of its own treebanks writes it (or it is the one hidden)
    const needs = values.filter((v) => code === hide || !writers(C, v, false).has(code)); if (!needs.length) continue;
    const where = new Map(); // form → class → set of sentences
    for (const s of ids) for (const t of C.same[code][s]) { const m = where.get(t[0]) ?? new Map(); where.set(t[0], m); (m.get(t[1]) ?? m.set(t[1], new Set()).get(t[1])).add(s); }
    const cand = []; for (const [lemma, m] of where) for (const v of needs) { if (!votes[v].size) continue; const S = new Set(); for (const [u, set] of m) if (!classes || klass[v].has(u)) for (const s of set) S.add(s); if (S.size < minSent) continue;
      let k = 0; for (const s of S) if (votes[v].has(s)) k++; cand.push({ lemma, v, n: S.size, k, upos: [...m].filter(([u]) => !classes || klass[v].has(u)).map(([u]) => u).sort() }); }
    const m = new Set(cand.map((x) => x.lemma)).size; tested[code] = m;
    const best = new Map(); for (const x of cand) { const b = best.get(x.lemma); if (!b || x.k / x.n > b.k / b.n) best.set(x.lemma, x); }
    for (const x of cand) { const p = votes[x.v].size / ids.length; if (x.k / x.n < voted || !(tail(x.k, x.n, p) < 1 / m)) continue;
      // no other value of the same feature fits it better
      if (x.v !== "Pol" && [...cand].some((y) => y.lemma === x.lemma && y.v !== "Pol" && y.v !== x.v && y.k / y.n > x.k / x.n)) continue;
      (((out[code] ??= {})[x.lemma] ??= {})[x.v === "Pol" ? "Polarity" : "PronType"] ??= []).push({ value: x.v === "Pol" ? "Neg" : x.v, source: "same-text", sentences: x.n, voted: x.k, base: +p.toFixed(4), classes: x.upos, voters: markers[x.v].length }); } }
  // the control: a form the same recipe also gives the demonstrative mark is dropped, and counted
  let dropped = 0; const final = {};
  for (const [code, L] of Object.entries(out)) for (const [lemma, f] of Object.entries(L)) { const pt = f.PronType ?? [], dem = pt.some((x) => x.value === CONTROL), keep = pt.filter((x) => x.value !== CONTROL);
    if (dem && keep.length) { dropped++; continue; } const e = {}; if (keep.length === 1) e.PronType = keep[0]; if (f.Polarity) e.Polarity = f.Polarity[0]; if (Object.keys(e).length) (final[code] ??= {})[lemma] = e; }
  return { same: final, votes, markers, classes: Object.fromEntries(Object.entries(klass).map(([v, s]) => [v, [...s]])), tested, droppedByControl: dropped, sentences: ids.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
  const args = process.argv.slice(2), opt = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; }, arms = (opt("--arms") ?? "own,same").split(","), outFile = opt("--out"), cache = opt("--counts"), [root, aliasFile] = args;
  if (!aliasFile || (!root && !cache)) { console.error("usage: node reading/quantity-words.mjs <treebanks-folder> <language-aliases.json> [--arms own,same] [--out file] [--counts cache.json]"); process.exit(2); }
  const C = cache && fs.existsSync(cache) ? JSON.parse(fs.readFileSync(cache, "utf8")) : await collect(root, aliasFile); if (cache && !fs.existsSync(cache)) fs.writeFileSync(cache, JSON.stringify(C));
  const { own, disputed } = ownMarks(C), S = arms.includes("same") ? sameText(C) : { same: {} }, held = {};
  for (const [code, L] of Object.entries(own)) if (arms.includes("own")) for (const [lemma, f] of Object.entries(L)) (held[code] ??= {})[lemma] = { ...f };
  for (const [code, L] of Object.entries(S.same)) for (const [lemma, f] of Object.entries(L)) for (const [feat, e] of Object.entries(f)) if (GIVES.same.includes(feat === "Polarity" ? "Pol" : e.value) && !held[code]?.[lemma]?.[feat]) ((held[code] ??= {})[lemma] ??= {})[feat] = e;
  const languages = {};
  for (const code of Object.keys(held).sort()) { const tb = C.treebanks.filter((t) => t.code === code).map((t) => ({ name: t.name, licence: t.licence, tokens: t.tokens, sameText: t.sameText || undefined }));
    languages[code] = { treebanks: tb, words: Object.fromEntries(Object.keys(held[code]).sort().map((l) => [l, held[code][l]])), ...(disputed[code] ? { disputed: disputed[code] } : {}) }; }
  const out = { schema: "QuantityWords@1", source: "Universal Dependencies treebanks (counts only), the treebanks named per language", licence: "CC BY-SA 4.0",
    rule: "own: a form whose tokens carry the value in the language's own treebanks; same-text: a form whose sentences hold the value, by the vote of the languages that write it over the same sentences, beyond chance",
    seed: SEED, constants: { MIN, SHARE, MIN_SENT, VOTED, VOTE_SHARE, WRITES }, gives: GIVES, arms, exploratory: true, sameText: arms.includes("same") ? { sentences: S.sentences, voters: S.markers, classes: S.classes, droppedByControl: S.droppedByControl } : null, languages };
  const file = outFile ?? new URL("../tables/quantity-words.json", import.meta.url).pathname; fs.writeFileSync(file, `${JSON.stringify(out, null, 1)}\n`);
  const n = (src) => Object.values(languages).reduce((a, L) => a + Object.values(L.words).filter((f) => Object.values(f).some((e) => e.source === src)).length, 0);
  console.log(`${Object.keys(languages).length} languages; forms by source: own ${n("own")}, same-text ${n("same-text")}; ${C.withheld.length} treebanks withheld by licence`);
}
