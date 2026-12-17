// belief-omni.mjs — the experiment registered in PREREG-BELIEF-OMNI.md.
//   node hypercube/belief-omni.mjs --split practice|test --treebanks <folder>[,<folder>] --codecs <ud-codecs folder> --reader <HyperlexiconBin reader .mjs> --store <HyperlexiconBin@2 folder> --out <dir> [--langs eng,arb]
// No path has a default. --split test refuses unless this file is committed and unmodified.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as P from "../reader/adapters/text/ud-parser.js";
import { karakaRows } from "../reader/adapters/text/karaka-total.mjs";

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : null; };
const [split, treebanks, codecs, readerFile, store, outDir] = ["split", "treebanks", "codecs", "reader", "store", "out"].map(arg);
if (!["practice", "test"].includes(split) || !treebanks || !codecs || !readerFile || !store || !outDir) { console.error("refused: give --split practice|test --treebanks --codecs --reader --store --out"); process.exit(2); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const git = (...a) => execFileSync("git", ["-C", path.dirname(HERE), ...a], { encoding: "utf8" }).trim();
const dirty = git("status", "--porcelain", "--", fileURLToPath(import.meta.url));
if (split === "test" && dirty) { console.error("refused: the test run is made only by committed, unmodified code"); process.exit(2); }

const L = { // code: [treebank folder, parser model file, hyperlexicon language]
  eng: ["English-EWT", "eng-gum/ud-parser-eng-english-gum.json.gz", "en"], arb: ["Arabic-PADT", "ud-parser-arb-arabic-padt.json.gz", "ar"],
  auv: ["Occitan-TTB", "ud-parser-auv-occitan-ttb.json.gz", "oc"], bul: ["Bulgarian-BTB", "ud-parser-bul-bulgarian-btb.json.gz", "bg"],
  est: ["Estonian-EDT", "ud-parser-est-estonian-edt.json.gz", "et"], eus: ["Basque-BDT", "ud-parser-eus-basque-bdt.json.gz", "eu"],
  glg: ["Galician-CTG", "ud-parser-glg-galician-ctg.json.gz", "gl"], grc: ["Ancient_Greek-PROIEL", "ud-parser-grc-ancient-greek-combined.json.gz", "grc"],
  heb: ["Hebrew-HTB", "ud-parser-heb-hebrew-htb.json.gz", "he"], hin: ["Hindi-HDTB", "ud-parser-hin-hindi-hdtb.json.gz", "hi"],
  hun: ["Hungarian-Szeged", "ud-parser-hun-hungarian-szeged.json.gz", "hu"], ita: ["Italian-ISDT", "ud-parser-ita-italian-isdt.json.gz", "it"],
  lat: ["Latin-ITTB", "ud-parser-lat-latin-ittb.json.gz", "la"], lij: ["Ligurian-GLT", "ud-parser-lij-ligurian-glt.json.gz", "lij"],
  pol: ["Polish-PDB", "ud-parser-pol-polish-pdb.json.gz", "pl"], tam: ["Tamil-TTB", "ud-parser-tam-tamil-ttb.json.gz", "ta"],
  ukr: ["Ukrainian-IU", "ud-parser-ukr-ukrainian-iu.json.gz", "uk"], urd: ["Urdu-UDTB", "ud-parser-urd-urdu-udtb.json.gz", "ur"],
};
const only = (arg("langs") ?? (split === "practice" ? "eng,arb,hin,pol" : Object.keys(L).join(","))).split(",");
const N = 120, MIN = 15;
let seed = 0;
const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const conllu = (code, which) => {
  for (const root of treebanks.split(",")) {
    const d = path.join(root, `UD_${L[code][0]}`);
    if (!fs.existsSync(d)) continue;
    const files = fs.readdirSync(d, { recursive: true }).map(String).filter((f) => f.endsWith(".conllu") && f.includes(`-ud-${which}`)).sort();
    const out = [];
    for (const f of files) {
      let text = null, rows = [];
      for (const line of fs.readFileSync(path.join(d, f), "utf8").split("\n").concat([""])) {
        if (line.startsWith("# text =")) text = line.slice(8).trim();
        else if (!line.trim()) { if (text && rows.length) out.push({ text, rows }); text = null; rows = []; }
        else if (!line.startsWith("#")) { const c = line.split("\t"); if (c.length === 10 && !c[0].includes("-") && !c[0].includes(".")) rows.push({ id: Number(c[0]), form: c[1], upos: c[3], feats: c[5], head: Number(c[6]), rel: c[7] }); }
      }
    }
    return out;
  }
  return [];
};

const seg = new Intl.Segmenter(undefined, { granularity: "word" });
const parts = (t) => [...seg.segment(t)];
const unicodeWords = (t) => parts(t).filter((x) => x.isWordLike).map((x) => x.segment.toLowerCase());
const casedWords = (t) => { const ok = (ch) => ch.toLowerCase() !== ch.toUpperCase() || (ch >= "0" && ch <= "9"); return t.split(" ").map((w) => [...w.toLowerCase()].filter(ok).join("")).filter(Boolean); };
const replaceWord = (text, from, to, after = -1) => { for (const x of parts(text)) if (x.isWordLike && x.index > after && x.segment.toLowerCase() === from.toLowerCase()) return { text: text.slice(0, x.index) + to + text.slice(x.index + x.segment.length), at: x.index }; return null; };
const DIGITS = ["0123456789", "٠١٢٣٤٥٦٧٨٩", "۰۱۲۳۴۵۶۷۸۹", "०१२३४५६७८९", "௦௧௨௩௪௫௬௭௮௯"];

const { openHyperlexiconBin } = await import(pathToFileURL(readerFile).href);
const H = openHyperlexiconBin(store);
const EN_NEG = ["not", "n't", "never", "no", "nor", "neither"];
const EN_ANY = [...EN_NEG, "naught", "nought", "nothing", "none", "nobody", "without", "cannot", "dont", "doesnt", "didnt", "wont", "cant"];
const EN_MODALS = ["can", "could", "will", "would", "may", "might", "should", "must"];
const learnedFile = path.join(HERE, "RESULT-BELIEF-LEARNED-LINKS.json");
const LEARNED = new Set(JSON.parse(fs.readFileSync(learnedFile, "utf8")).learned.map((x) => x.pair));

function makeLoop(model, code, general, negators) {
  const hlLang = general ? L[code][2] : "en", english = !general || code === "eng";
  const NEG = new Set(general ? negators : EN_NEG), ANY = new Set(general ? [...negators, ...(code === "eng" ? EN_ANY : [])] : EN_ANY), MODALS = new Set(english ? EN_MODALS : []);
  const wordsOf = general ? unicodeWords : casedWords, STOPS = general ? ".!?;:؟۔।॥·;" : ".!?;:";
  const prep = (t) => (english ? t.split(" ").map((w) => (w.toLowerCase().startsWith("cannot") ? `${w.slice(0, 3)} ${w.slice(3)}` : w)).join(" ") : t);
  const entry = new Map();
  const look = (w) => {
    if (entry.has(w)) return entry.get(w);
    const here = H.answer({ op: "names", surfaces: [w], lang: hlLang }).surfaces?.[w]?.here ?? [];
    const nodes = new Set(here.map((x) => x.node)), syn = new Set();
    for (const id of nodes) for (const r of H.answer({ op: "relations", id }).relations ?? []) if (r.rel === "syn") syn.add(r.to);
    const e = { nodes, syn }; entry.set(w, e); return e;
  };
  const meets = (x, y) => [...x].some((v) => y.has(v));
  const direct = (a, b) => { if (a === b || (english && LEARNED.has(a < b ? `${a}|${b}` : `${b}|${a}`))) return true; const A = look(a), B = look(b); return meets(A.nodes, B.nodes) || meets(A.syn, B.nodes) || meets(B.syn, A.nodes); };
  const linked = (a, b) => direct(a, b) || meets(look(a).syn, look(b).syn);
  const cache = new Map();
  const read = (original, k = 0) => {
    const key = `${k}\u0000${original}`;
    if (cache.has(key)) return cache.get(key);
    const text = prep(original);
    let rows = [];
    try {
      const forms = P.tokenize(text).map((t) => (typeof t === "string" ? t : (t.form ?? t.text)));
      rows = karakaRows((k > 0 ? P.analyseK(model, forms, 3)[k]?.rows : null) ?? P.analyse(model, forms), { stem: code });
    } catch { rows = []; }
    const c = { words: new Set(), roles: new Set(), num: new Set(), modal: new Set(), content: new Set(), verbs: new Map(), args: new Map(), nouns: new Set(), conj: new Set() };
    const byId = new Map(rows.map((r) => [r.id, r])), lem = (r) => String(r?.lemma || r?.form || "").toLowerCase();
    const verb = (l) => c.verbs.get(l) ?? c.verbs.set(l, { nots: 0, modal: new Set(), agent: new Set(), object: new Set() }).get(l);
    for (const r of rows) {
      if (r.upos === "PUNCT") continue;
      const l = lem(r), h = byId.get(r.head), isNeg = String(r.feats).includes("Polarity=Neg") || NEG.has(l) || NEG.has(String(r.form).toLowerCase()), isModal = r.upos === "AUX" && MODALS.has(l);
      if (r.upos === "VERB") verb(l);
      if (r.upos === "NOUN" || r.upos === "PROPN") { c.nouns.add(String(r.form).toLowerCase()); if (h) (c.args.get(lem(h)) ?? c.args.set(lem(h), new Set()).get(lem(h))).add(l); }
      if (String(r.deprel) === "conj" && h) c.conj.add([String(r.form), String(h.form)].map((z) => z.toLowerCase()).sort().join("|"));
      if (h) {
        if (isNeg) verb(lem(h)).nots++;
        else if (isModal) verb(lem(h)).modal.add(l);
        else if ((r.upos === "NOUN" || r.upos === "PROPN") && (r.karaka === "kartṛ" || r.karaka === "karman")) verb(lem(h))[r.karaka === "kartṛ" ? "agent" : "object"].add(l);
      }
      if (isNeg) continue;
      if (isModal) { c.modal.add(l); continue; }
      if (r.upos === "NUM") c.num.add(l);
      if (["NOUN", "PROPN", "VERB", "ADJ", "ADV", "NUM"].includes(r.upos)) c.content.add(l);
      if (r.karaka || r.panini === "kriyā") c.words.add(l);
    }
    if (general && k === 0 && text.toLowerCase() !== text) {
      try { for (const r of P.analyse(model, P.tokenize(text.toLowerCase()).map((t) => (typeof t === "string" ? t : (t.form ?? t.text))))) if (r.upos === "NOUN" || r.upos === "PROPN") c.nouns.add(String(r.form).toLowerCase()); } catch { /* the reading as written stands */ }
    }
    c.raw = wordsOf(text); c.anyNeg = c.raw.some((w) => ANY.has(w));
    cache.set(key, c); return c;
  };
  const same = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
  const has = (m, set, w) => [...set].some((x) => m(w, x));
  const line = (xs) => xs.join(" ");
  const I = (q, d) => {
    const out = new Set();
    const bare = (c) => line(c.raw.filter((w) => !NEG.has(w))), negs = (c) => c.raw.filter((w) => NEG.has(w)).length;
    if (q.raw.length && bare(q) === bare(d) && negs(q) !== negs(d)) out.add("not");
    if (q.raw.length === d.raw.length) {
      const at = q.raw.map((x, i) => (x === d.raw[i] ? -1 : i)).filter((i) => i >= 0);
      if (at.length === 1 && MODALS.has(q.raw[at[0]]) && MODALS.has(d.raw[at[0]])) out.add("modal");
      if (at.length === 2) {
        const [i, j] = at, x = q.raw[i], y = q.raw[j], k = [x, y].sort().join("|");
        if (x === d.raw[j] && y === d.raw[i] && [x, y].some((w) => q.nouns.has(w) || d.nouns.has(w)) && !(q.conj.has(k) && d.conj.has(k))) out.add("who");
      }
    }
    const nums = (c) => new Set([...c.num].filter((z) => z !== "one")), qn = nums(q), dn = nums(d);
    if (qn.size && dn.size && !same(qn, dn)) out.add("number");
    for (const [v, x] of q.verbs) {
      const y = d.verbs.get(v); if (!y) continue;
      const ax = q.args.get(v) ?? new Set(), ay = d.args.get(v) ?? new Set();
      if (x.nots !== y.nots && q.anyNeg !== d.anyNeg && [...ax].some((w) => has(linked, ay, w))) out.add("not");
      if (x.modal.size && y.modal.size && !same(x.modal, y.modal) && x.agent.size + x.object.size > 0 && same(x.agent, y.agent) && same(x.object, y.object)) out.add("modal");
      const ao = [...x.agent].some((w) => !has(linked, y.agent, w) && y.object.has(w)), oa = [...x.object].some((w) => !has(linked, y.object, w) && y.agent.has(w));
      if (ao && oa) out.add("who");
    }
    if (out.size) return { says: "differs", why: [...out] };
    const reordered = line(q.raw) !== line(d.raw) && line([...q.raw].sort()) === line([...d.raw].sort());
    if (reordered || q.anyNeg !== d.anyNeg || negs(q) !== negs(d) || !same(q.modal, d.modal) || !same(q.num, d.num)) return { says: "unsure", why: [] };
    const covered = (x, y) => [...x.words].every((w) => has(direct, y.words, w)) && [...x.content].every((w) => has(direct, new Set([...y.content, ...y.words]), w));
    return { says: q.words.size && d.words.size && covered(q, d) && covered(d, q) ? "same" : "unsure", why: [] };
  };
  const pieces = (t) => { const out = []; let cur = ""; for (const ch of t) { cur += ch; if (STOPS.includes(ch) && cur.trim().split(" ").length > 2) { out.push(cur.trim()); cur = ""; } } if (cur.trim()) out.push(cur.trim()); return out; };
  const overlap = (x, y) => { const A = new Set(x.raw), B = new Set(y.raw); let n = 0; for (const w of A) if (B.has(w)) n++; return n / (A.size + B.size - n || 1); };
  const closer = (ta, tb) => {
    const A = pieces(ta);
    for (const pb of pieces(tb)) {
      const d = read(pb);
      let best = null, top = -1;
      for (const pa of A) { const o = overlap(read(pa), d); if (o > top) { top = o; best = pa; } }
      if (best === null) continue;
      const q = read(best), r = I(q, d);
      if (r.says === "differs") return { why: r.why, where: pb };
      if (q.raw.length === d.raw.length && q.raw.length > 3) {
        const at = q.raw.map((x, i) => (x === d.raw[i] ? -1 : i)).filter((i) => i >= 0);
        if (at.length === 1 && !direct(q.raw[at[0]], d.raw[at[0]])) return { why: ["word"], where: pb };
      }
    }
    return null;
  };
  return (a, b) => {
    if (general) { const x = wordsOf(prep(a)); if (x.length && line(x) === line(wordsOf(prep(b)))) return { says: "same", why: [] }; }
    const first = I(read(a), read(b));
    if (first.says === "same") return first;
    if (first.says === "differs") {
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { if ((i || j) && I(read(a, i), read(b, j)).says !== "differs") return { says: "unsure", why: [] }; }
      return first;
    }
    const found = closer(a, b);
    return found ? { says: "differs", why: found.why, where: found.where } : { says: "unsure", why: [] };
  };
}

function material(code) {
  seed = 0x9e3779b9;
  const train = conllu(code, "train"), neg = new Map(), place = new Map();
  for (const s of train) for (const r of s.rows) if (String(r.feats).includes("Polarity=Neg") && r.upos !== "VERB") {
    const f = r.form.toLowerCase(); neg.set(f, (neg.get(f) || 0) + 1);
    if (r.rel.startsWith("advmod") && r.head > 0) { const p = place.get(f) ?? place.set(f, { n: 0, before: 0 }).get(f); p.n++; if (r.id < r.head) p.before++; }
  }
  const negators = [...neg].filter(([f, n]) => n >= 5 && !f.includes(" ")).map(([f]) => f);
  const best = [...place].filter(([f]) => negators.includes(f)).sort((x, y) => y[1].n - x[1].n)[0] ?? null;
  const all = conllu(code, split === "test" ? "test" : "dev");
  const ok = all.filter((s) => { const n = s.rows.filter((r) => r.upos !== "PUNCT").length; return n >= 5 && n <= 30; });
  const pool = shuffle(ok), nounPool = [...new Set(ok.flatMap((s) => s.rows.filter((r) => r.upos === "NOUN" && r.form.length > 2).map((r) => r.form)))];
  const negSet = new Set(negators);
  const edits = {
    word: (s) => { const n = s.rows.filter((r) => r.upos === "NOUN" && r.form.length > 2); if (!n.length || nounPool.length < 2) return null; const t = n[Math.floor(rand() * n.length)]; let to = t.form; for (let k = 0; k < 20 && to.toLowerCase() === t.form.toLowerCase(); k++) to = nounPool[Math.floor(rand() * nounPool.length)]; if (to.toLowerCase() === t.form.toLowerCase()) return null; return replaceWord(s.text, t.form, to)?.text ?? null; },
    who: (s) => { const nom = (r) => r.upos === "NOUN" || r.upos === "PROPN", a = s.rows.find((r) => r.rel === "nsubj" && nom(r)), b = s.rows.find((r) => r.rel === "obj" && nom(r)); if (!a || !b || a.form.toLowerCase() === b.form.toLowerCase()) return null; const [x, y] = a.id < b.id ? [a, b] : [b, a], one = replaceWord(s.text, x.form, y.form); if (!one) return null; return replaceWord(one.text, y.form, x.form, one.at + y.form.length - 1)?.text ?? null; },
    number: (s) => { const t = [...s.text], i = t.findIndex((ch) => DIGITS.some((d) => d.includes(ch))); if (i < 0) return null; let j = i; const set = DIGITS.find((d) => d.includes(t[i])); while (j + 1 < t.length && set.includes(t[j + 1])) j++; t[j] = set[(set.indexOf(t[j]) + 3) % 10]; return t.join(""); },
    not: (s) => { if (!best || s.rows.some((r) => String(r.feats).includes("Polarity=Neg") || negSet.has(r.form.toLowerCase()))) return null; const v = s.rows.find((r) => r.rel === "root" && r.upos === "VERB"); if (!v) return null; const before = best[1].before * 2 >= best[1].n; for (const x of parts(s.text)) if (x.isWordLike && x.segment === v.form) { const at = before ? x.index : x.index + x.segment.length; return before ? `${s.text.slice(0, at)}${best[0]} ${s.text.slice(at)}` : `${s.text.slice(0, at)} ${best[0]}${s.text.slice(at)}`; } return null; },
  };
  const pairs = [], count = {}, add = (kind, a, b, at = null) => { if ((count[kind] ?? 0) >= N) return; count[kind] = (count[kind] ?? 0) + 1; pairs.push({ kind, a, b, at }); };
  pool.forEach((s, k) => { add("identical", s.text, s.text); const o = pool[(k + 1) % pool.length]; if (o.text !== s.text) add("unrelated", s.text, o.text); });
  for (const kind of Object.keys(edits)) for (const s of shuffle(pool)) { if ((count[kind] ?? 0) >= N) break; const b = edits[kind](s); if (b && b !== s.text) add(kind, s.text, b); }
  const stops = ".!?;:؟۔।॥·;", end = (t) => (stops.includes(t.slice(-1)) ? t : `${t}.`);
  for (const [kind, f] of [["buried, nothing else", (s) => s.text], ["buried not", edits.not], ["buried word", edits.word]]) {
    for (let k = 0; k + 2 < ok.length && (count[kind] ?? 0) < N; k++) {
      const [s1, s2, s3] = [ok[k], ok[k + 1], ok[k + 2]], drop = s1.rows.find((r) => (r.upos === "ADV" || r.upos === "ADJ") && !negSet.has(r.form.toLowerCase()) && !String(r.feats).includes("Polarity=Neg"));
      if (!drop) continue;
      const light = replaceWord(s1.text, drop.form, "")?.text, mid = f(s2);
      if (!light || !mid) continue;
      add(kind, [s1.text, s2.text, s3.text].map(end).join(" "), [light, mid, s3.text].map(end).join(" "), end(mid));
    }
  }
  const cased = (t) => t.toLowerCase() !== t.toUpperCase();
  for (const s of pool) if (cased(s.text)) {
    if (s.text.toLowerCase() !== s.text) add("capitals: lower", s.text, s.text.toLowerCase());
    if (s.text.toUpperCase() !== s.text) add("capitals: UPPER", s.text, s.text.toUpperCase());
  }
  for (const kind of ["word", "who", "not"]) for (const s of shuffle(pool)) {
    if ((count[`${kind}, no capitals`] ?? 0) >= N) break;
    if (!cased(s.text)) continue;
    const b = edits[kind](s);
    if (b && b.toLowerCase() !== s.text.toLowerCase()) add(`${kind}, no capitals`, s.text.toLowerCase(), b.toLowerCase());
  }
  return { pairs, negators, insert: best ? best[0] : null };
}

const out = { split: split === "test" ? "held-out (UD test files)" : "practice (UD dev files)", code_commit: git("rev-parse", "HEAD"), code_dirty: Boolean(dirty), languages: {} };
fs.mkdirSync(outDir, { recursive: true });
const dest = path.join(outDir, `RESULT-BELIEF-OMNI${split === "test" ? "" : "-practice"}.json`);
for (const code of only) {
  const t0 = Date.now(), M = material(code);
  let model = null;
  try { model = await P.loadModelFile(path.join(codecs, L[code][1])); } catch (e) { out.languages[code] = { gap: `parser did not load: ${String(e).slice(0, 200)}` }; continue; }
  const rec = { treebank: L[code][0], negatorInserted: M.insert, negators: M.negators.length, kinds: {} };
  for (const [arm, loop] of [["as is", makeLoop(model, code, false, M.negators)], ["general", makeLoop(model, code, true, M.negators)]]) {
    for (const p of M.pairs) {
      const r = loop(p.a, p.b), c = ((rec.kinds[p.kind] ??= {})[arm] ??= { n: 0, same: 0, differs: 0, unsure: 0, named: 0, rightSentence: 0 });
      c.n++; c[r.says]++;
      if (r.why.includes(p.kind.replace("buried ", "").replace(", no capitals", ""))) c.named++;
      if (p.at && r.where && (p.at.includes(r.where) || r.where.includes(p.at))) c.rightSentence++;
    }
  }
  for (const [kind, arms] of Object.entries(rec.kinds)) for (const [arm, c] of Object.entries(arms)) {
    const pct = (x) => Math.round((1000 * x) / c.n) / 10;
    rec.kinds[kind][arm] = c.n < MIN ? { n: c.n, unreached: true } : { n: c.n, same: pct(c.same), differs: pct(c.differs), unsure: pct(c.unsure), named: pct(c.named), ...(kind.startsWith("buried") ? { rightSentence: pct(c.rightSentence) } : {}) };
  }
  rec.seconds = Math.round((Date.now() - t0) / 1000);
  out.languages[code] = rec;
  fs.writeFileSync(dest, JSON.stringify(out, null, 1) + "\n");
  const g = (k, a) => { const c = rec.kinds[k]?.[a]; return !c || c.unreached ? "  -" : String(Math.round(c.differs)).padStart(3); };
  console.log(code, `${rec.seconds}s`, ["word", "who", "number", "not", "buried word", "buried not", "identical", "unrelated", "buried, nothing else", "capitals: lower", "capitals: UPPER", "word, no capitals", "who, no capitals", "not, no capitals"].map((k) => `${k} ${g(k, "as is")}/${g(k, "general")}`).join("  "));
}
