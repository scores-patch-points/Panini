// belief-upstream.mjs — the experiment registered in PREREG-BELIEF-UPSTREAM.md.
//   UD_TREEBANKS=<folder> node hypercube/belief-upstream.mjs --split practice|test --texts <folder with pickthall.txt yusufali.txt> --codec <ud-parser .json.gz> --reader <HyperlexiconBin reader .mjs> --store <HyperlexiconBin@2 folder> --out <dir>
// No path has a default. --split test refuses unless this file is committed and unmodified.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as P from "../reader/adapters/text/ud-parser.js";
import { karakaRows } from "../reader/adapters/text/karaka-total.mjs";

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : null; };
const [split, texts, codec, readerFile, store, outDir] = ["split", "texts", "codec", "reader", "store", "out"].map(arg), root = process.env.UD_TREEBANKS;
if (!["practice", "test"].includes(split) || !texts || !codec || !readerFile || !store || !outDir || !root) { console.error("refused: give --split practice|test --texts --codec --reader --store --out and set UD_TREEBANKS"); process.exit(2); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const git = (...a) => execFileSync("git", ["-C", path.dirname(HERE), ...a], { encoding: "utf8" }).trim();
const dirty = git("status", "--porcelain", "--", fileURLToPath(import.meta.url));
if (split === "test" && dirty) { console.error("refused: the test run is made only by committed, unmodified code"); process.exit(2); }

const N_SAME = 600, N_PLANT = 150, N_UNRELATED = 300;
let seed = 0x9e3779b9;
const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const words = (t) => t.split(" ");

// ── material
const T = {};
for (const t of ["sahih", "pickthall", "yusufali"]) {
  T[t] = new Map();
  for (const line of fs.readFileSync(path.join(texts, `${t}.txt`), "utf8").split("\n")) {
    const a = line.indexOf("|"), b = line.indexOf("|", a + 1);
    if (a < 1 || b < 0 || !Number.isInteger(Number(line.slice(0, a)))) continue;
    T[t].set(`${line.slice(0, a)}:${line.slice(a + 1, b)}`, line.slice(b + 1).trim());
  }
}
const ids = shuffle([...T.pickthall.keys()].filter((id) => Number(id.split(":")[0]) % 2 === (split === "practice" ? 0 : 1) && ["pickthall", "yusufali"].every((t) => T[t].has(id) && words(T[t].get(id)).length >= 8 && words(T[t].get(id)).length <= 40))).slice(0, N_SAME);
const [LEFT, RIGHT] = split === "test" ? ["sahih", "yusufali"] : ["pickthall", "yusufali"];
const pairs = ids.map((id) => ({ kind: "same meaning", a: T[LEFT].get(id), b: T[RIGHT].get(id) }));
for (let k = 0; k < N_UNRELATED; k++) pairs.push({ kind: "unrelated", a: T[LEFT].get(ids[k]), b: T.yusufali.get(ids[(k + 1 + Math.floor(rand() * (ids.length - 1))) % ids.length]) });

const sents = [];
{ let text = null, rows = [];
  for (const line of fs.readFileSync(path.join(root, "UD_English-EWT", `en_ewt-ud-${split === "practice" ? "dev" : "train"}.conllu`), "utf8").split("\n").concat([""])) {
    if (line.startsWith("# text =")) text = line.slice(8).trim();
    else if (!line.trim()) { if (text) { const n = words(text).length; if (n >= 6 && n <= 25) sents.push({ text, rows }); } text = null; rows = []; }
    else if (!line.startsWith("#")) { const c = line.split("\t"); if (c.length === 10 && !c[0].includes("-") && !c[0].includes(".")) rows.push({ form: c[1], upos: c[3], rel: c[7] }); }
  } }
const MODALS = new Set(["can", "could", "will", "would", "may", "might", "should", "must"]);
const TO = { may: "will", might: "will", could: "will", will: "might" };
const edits = {
  not: (s) => { const w = words(s.text), i = w.findIndex((x, k) => MODALS.has(x) && w[k + 1] !== "not" && k + 1 < w.length); return i < 0 ? null : [...w.slice(0, i + 1), "not", ...w.slice(i + 1)].join(" "); },
  who: (s) => { const nom = (r) => r.upos === "NOUN" || r.upos === "PROPN", a = s.rows.find((r) => r.rel === "nsubj" && nom(r)), b = s.rows.find((r) => r.rel === "obj" && nom(r)); if (!a || !b || a.form.toLowerCase() === b.form.toLowerCase()) return null; const w = words(s.text), i = w.indexOf(a.form), j = w.indexOf(b.form); if (i < 0 || j < 0) return null; [w[i], w[j]] = [w[j], w[i]]; return w.join(" "); },
  number: (s) => { const w = words(s.text), i = w.findIndex((x) => x.length > 0 && [...x].every((c) => c >= "0" && c <= "9")); if (i < 0) return null; w[i] = String(Number(w[i]) + 3); return w.join(" "); },
  modal: (s) => { const w = words(s.text), i = w.findIndex((x) => TO[x]); if (i < 0) return null; w[i] = TO[w[i]]; return w.join(" "); },
};
for (const kind of Object.keys(edits)) {
  let n = 0, skip = split === "test" ? 4 * N_PLANT : 0;
  for (const s of shuffle(sents)) { if (n === N_PLANT) break; const b = edits[kind](s); if (!b) continue; if (skip > 0) { skip--; continue; } pairs.push({ kind, a: s.text, b }); n++; }
}

// ── reading
const NEGATORS = new Set(["not", "n't", "never", "no", "nor", "neither"]);
const ANY_NEG = new Set([...NEGATORS, "naught", "nought", "nothing", "none", "nobody", "without", "cannot", "dont", "doesnt", "didnt", "wont", "cant"]);
const model = await P.loadModelFile(codec);
const cache = new Map();
const splitCannot = (text) => text.split(" ").map((w) => { const l = w.toLowerCase(); return l.startsWith("cannot") ? `${w.slice(0, 3)} ${w.slice(3)}` : w; }).join(" ");
const read = (original, fixed = false) => {
  const text = fixed ? splitCannot(original) : original, key = `${fixed ? 1 : 0}\u0000${original}`;
  if (cache.has(key)) return cache.get(key);
  let rows = [];
  try { const forms = P.tokenize(text).map((t) => (typeof t === "string" ? t : (t.form ?? t.text))); rows = karakaRows(P.analyse(model, forms), { stem: "eng" }); } catch { rows = []; }
  const c = { words: new Set(), roles: new Set(), agent: new Set(), object: new Set(), neg: new Set(), num: new Set(), modal: new Set(), nots: 0, tokens: [], info: [], verbs: new Map(), content: new Set() };
  const byId = new Map(rows.map((r) => [r.id, r])), lemOf = (r) => String(r?.lemma || r?.form || "").toLowerCase();
  const verb = (l) => c.verbs.get(l) ?? c.verbs.set(l, { nots: 0, modal: new Set(), agent: new Set(), object: new Set() }).get(l);
  for (const r of rows) {
    if (r.upos === "PUNCT") continue;
    const l = lemOf(r), h = byId.get(r.head), isNeg = String(r.feats).includes("Polarity=Neg") || NEGATORS.has(l);
    c.info.push({ form: String(r.form).toLowerCase(), upos: r.upos, id: r.id, head: r.head, deprel: String(r.deprel), neg: isNeg, modal: r.upos === "AUX" && MODALS.has(l) });
    if (r.upos === "VERB") verb(l);
    if (!h) continue;
    if (isNeg) verb(lemOf(h)).nots++;
    else if (r.upos === "AUX" && MODALS.has(l)) verb(lemOf(h)).modal.add(l);
    else if ((r.upos === "NOUN" || r.upos === "PROPN") && (r.karaka === "kartṛ" || r.karaka === "karman")) verb(lemOf(h))[r.karaka === "kartṛ" ? "agent" : "object"].add(l);
  }
  for (const r of rows) {
    if (r.upos === "PUNCT") continue;
    const l = String(r.lemma || r.form).toLowerCase();
    c.tokens.push(String(r.form).toLowerCase());
    if (["NOUN", "PROPN", "VERB", "ADJ", "ADV", "NUM"].includes(r.upos) && !NEGATORS.has(l)) c.content.add(l);
    if (String(r.feats).includes("Polarity=Neg") || l === "not" || l === "n't") { c.neg.add("not"); c.nots++; continue; }
    if (r.upos === "AUX" && MODALS.has(l)) { c.modal.add(l); continue; }
    if (r.upos === "NUM") c.num.add(l);
    if (r.karaka || r.panini === "kriyā") c.words.add(l);
    if (r.karaka) { c.roles.add(`${r.karaka}:${l}`); if (r.karaka === "kartṛ") c.agent.add(l); if (r.karaka === "karman") c.object.add(l); }
  }
  const isWord = (ch) => ch.toLowerCase() !== ch.toUpperCase() || (ch >= "0" && ch <= "9");
  c.raw = text.split(" ").map((w) => [...w.toLowerCase()].filter(isWord).join("")).filter(Boolean);
  c.anyNeg = c.raw.some((w) => ANY_NEG.has(w));
  c.nouns = new Set(rows.filter((r) => r.upos === "NOUN" || r.upos === "PROPN").map((r) => [...String(r.form).toLowerCase()].filter(isWord).join("")));
  c.conj = new Set(rows.filter((r) => String(r.deprel) === "conj").map((r) => { const h = rows.find((x) => x.id === r.head); return [String(r.form), String(h?.form)].map((z) => z.toLowerCase()).sort().join("|"); }));
  c.args = new Map();
  for (const r of rows) { const h = rows.find((x) => x.id === r.head); if (!h || !["NOUN", "PROPN"].includes(r.upos)) continue; const v = String(h.lemma || h.form).toLowerCase(); (c.args.get(v) ?? c.args.set(v, new Set()).get(v)).add(String(r.lemma || r.form).toLowerCase()); }
  cache.set(key, c); return c;
};

// ── the hyperlexicon
const { openHyperlexiconBin } = await import(pathToFileURL(readerFile).href);
const H = openHyperlexiconBin(store);
const entry = new Map();
const look = (w) => {
  if (entry.has(w)) return entry.get(w);
  const here = H.answer({ op: "names", surfaces: [w], lang: "en" }).surfaces?.[w]?.here ?? [];
  const nodes = new Set(here.map((x) => x.node)), syn = new Set();
  for (const id of nodes) for (const r of H.answer({ op: "relations", id }).relations ?? []) if (r.rel === "syn") syn.add(r.to);
  const e = { nodes, syn }; entry.set(w, e); return e;
};
const meets = (x, y) => [...x].some((v) => y.has(v));
const exact = (a, b) => a === b;
const linked = (a, b) => { if (a === b) return true; const A = look(a), B = look(b); return meets(A.nodes, B.nodes) || meets(A.syn, B.nodes) || meets(B.syn, A.nodes) || meets(A.syn, B.syn); };

// ── the three comparisons
const same = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
const A_ = (q, d) => { const out = []; if (!same(q.neg, d.neg)) out.push("not"); if (!same(q.num, d.num)) out.push("number"); if (!same(q.modal, d.modal)) out.push("modal"); if (!same(q.roles, d.roles)) out.push("who"); return { says: out.length ? "differs" : "same", why: out }; };
const conflicts = ({ accuse, clear, repairs = false }) => (q, d) => {
  const has = (match, set, w) => [...set].some((x) => match(w, x));
  const out = [];
  if (repairs ? q.nots !== d.nots : q.neg.size !== d.neg.size) out.push("not");
  if (q.num.size && d.num.size && !same(q.num, d.num)) out.push("number");
  if (q.modal.size && d.modal.size && !same(q.modal, d.modal)) out.push("modal");
  // an accusation needs the word found in the other role by `accuse`; anything `clear` finds in the original role dismisses it
  const crossed = (x, y) => [...x.agent].some((w) => !has(clear, y.agent, w) && has(accuse, y.object, w)) || [...x.object].some((w) => !has(clear, y.object, w) && has(accuse, y.agent, w));
  if (crossed(q, d) || crossed(d, q) || (repairs && q.words.size && same(q.words, d.words) && !same(q.roles, d.roles))) out.push("who");
  if (out.length) return { says: "differs", why: out };
  if (repairs && q.tokens.join(" ") !== d.tokens.join(" ") && [...q.tokens].sort().join(" ") === [...d.tokens].sort().join(" ")) return { says: "unsure", why: [] };
  const covered = (x, y) => [...x.words].every((w) => has(clear, y.words, w));
  return { says: q.words.size && d.words.size && covered(q, d) && covered(d, q) ? "same" : "unsure", why: [] };
};
const tied = (match, every = false) => (q, d) => {
  const has = (m, set, w) => [...set].some((x) => m(w, x));
  const out = new Set(), shared = [...q.verbs.keys()].filter((v) => d.verbs.has(v));
  const fq = q.info.map((t) => t.form), fd = d.info.map((t) => t.form), line = (xs) => xs.join(" ");
  if (line(q.info.filter((t) => !t.neg).map((t) => t.form)) === line(d.info.filter((t) => !t.neg).map((t) => t.form)) && q.info.filter((t) => t.neg).length !== d.info.filter((t) => t.neg).length) out.add("not");
  if (fq.length === fd.length) {
    const at = fq.map((x, i) => (x === fd[i] ? -1 : i)).filter((i) => i >= 0);
    if (at.length === 1 && q.info[at[0]].modal && MODALS.has(fd[at[0]])) out.add("modal");
    if (at.length === 2) {
      const [i, j] = at, x = q.info[i], y = q.info[j], nom = (t) => t.upos === "NOUN" || t.upos === "PROPN";
      const conj = (x.deprel === "conj" && x.head === y.id) || (y.deprel === "conj" && y.head === x.id);
      if (fq[i] === fd[j] && fq[j] === fd[i] && (nom(x) || nom(d.info[j])) && (nom(y) || nom(d.info[i])) && !conj) out.add("who");
    }
  }
  if (q.num.size && d.num.size && !same(q.num, d.num)) out.add("number");
  for (const v of shared) {
    const x = q.verbs.get(v), y = d.verbs.get(v);
    if (x.nots !== y.nots) out.add("not");
    if (x.modal.size && y.modal.size && !same(x.modal, y.modal)) out.add("modal");
    const crossed = (p, r) => [...p.agent].some((w) => !has(match, r.agent, w) && r.object.has(w)) || [...p.object].some((w) => !has(match, r.object, w) && r.agent.has(w));
    if (crossed(x, y) || crossed(y, x)) out.add("who");
  }
  if (out.size) return { says: "differs", why: [...out] };
  const reordered = line(q.tokens) !== line(d.tokens) && line([...q.tokens].sort()) === line([...d.tokens].sort());
  if (reordered || q.nots !== d.nots || !same(q.modal, d.modal) || !same(q.num, d.num)) return { says: "unsure", why: [] };
  const covered = (x, y) => [...x.words].every((w) => has(match, y.words, w)) && (!every || [...x.content].every((w) => has(match, new Set([...y.content, ...y.words]), w)));
  return { says: q.words.size && d.words.size && covered(q, d) && covered(d, q) ? "same" : "unsure", why: [] };
};
const upstream = (clear, sameMatch) => (q, d) => {
  const has = (m, set, w) => [...set].some((x) => m(w, x));
  const out = new Set(), shared = [...q.verbs.keys()].filter((v) => d.verbs.has(v));
  const line = (xs) => xs.join(" ");
  const bare = (c) => line(c.raw.filter((w) => !NEGATORS.has(w))), negs = (c) => c.raw.filter((w) => NEGATORS.has(w)).length;
  if (bare(q) === bare(d) && negs(q) !== negs(d)) out.add("not");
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
  for (const v of shared) {
    const x = q.verbs.get(v), y = d.verbs.get(v), ax = q.args.get(v) ?? new Set(), ay = d.args.get(v) ?? new Set();
    if (x.nots !== y.nots && q.anyNeg !== d.anyNeg && [...ax].some((w) => has(clear, ay, w))) out.add("not");
    if (x.modal.size && y.modal.size && !same(x.modal, y.modal) && x.agent.size + x.object.size > 0 && same(x.agent, y.agent) && same(x.object, y.object)) out.add("modal");
    const ao = [...x.agent].some((w) => !has(clear, y.agent, w) && y.object.has(w)), oa = [...x.object].some((w) => !has(clear, y.object, w) && y.agent.has(w));
    if (ao && oa) out.add("who");
  }
  if (out.size) return { says: "differs", why: [...out] };
  const reordered = line(q.raw) !== line(d.raw) && line([...q.raw].sort()) === line([...d.raw].sort());
  if (reordered || q.anyNeg !== d.anyNeg || negs(q) !== negs(d) || !same(q.modal, d.modal) || !same(q.num, d.num)) return { says: "unsure", why: [] };
  const covered = (x, y) => [...x.words].every((w) => has(sameMatch, y.words, w)) && [...x.content].every((w) => has(sameMatch, new Set([...y.content, ...y.words]), w));
  return { says: q.words.size && d.words.size && covered(q, d) && covered(d, q) ? "same" : "unsure", why: [] };
};
const arms = { A: A_, E: conflicts({ accuse: exact, clear: linked, repairs: true }), F: tied(linked) };

// ── learning, from even surahs only
const ALL = ["sahih", "pickthall", "yusufali"];
const learnIds = [...T.sahih.keys()].filter((id) => Number(id.split(":")[0]) % 2 === 0 && ALL.every((t) => T[t].has(id) && words(T[t].get(id)).length >= 8 && words(T[t].get(id)).length <= 40));
const left = [];
for (const id of learnIds) for (const [x, y] of [["sahih", "pickthall"], ["sahih", "yusufali"], ["pickthall", "yusufali"]]) {
  const a = read(T[x].get(id)).words, b = read(T[y].get(id)).words;
  const ua = [...a].filter((w) => !b.has(w)), ub = [...b].filter((w) => !a.has(w));
  if (ua.length && ub.length && ua.length <= 3 && ub.length <= 3) left.push({ id, ua, ub });
}
const witness = (second) => {
  const m = new Map();
  left.forEach((l, i) => { for (const x of l.ua) for (const y of second[i]) { if (x === y) continue; const k = x < y ? `${x}|${y}` : `${y}|${x}`; (m.get(k) ?? m.set(k, new Set()).get(k)).add(l.id); } });
  return m;
};
const real = witness(left.map((l) => l.ub));
const scores = (second) => {
  const N = left.length, cell = new Map(), has = new Map();
  left.forEach((l, i) => {
    const ws = new Set([...l.ua, ...second[i]]);
    for (const w of ws) has.set(w, (has.get(w) || 0) + 1);
    const seen = new Set();
    for (const x of l.ua) for (const y of second[i]) { if (x === y) continue; seen.add(x < y ? `${x}|${y}` : `${y}|${x}`); }
    for (const k of seen) cell.set(k, (cell.get(k) || 0) + 1);
  });
  const out = new Map(), term = (o, e) => (o > 0 ? o * Math.log(o / e) : 0);
  for (const [k, n11] of cell) {
    if (n11 < 2) continue;
    const [a, b] = k.split("|"), na = has.get(a), nb = has.get(b), e11 = (na * nb) / N;
    if (n11 <= e11) continue;
    const n12 = na - n11, n21 = nb - n11, n22 = N - na - nb + n11;
    out.set(k, 2 * (term(n11, e11) + term(n12, (na * (N - nb)) / N) + term(n21, ((N - na) * nb) / N) + term(n22, ((N - na) * (N - nb)) / N)));
  }
  return out;
};
const realScore = scores(left.map((l) => l.ub));
let lineAt = 0;
for (let k = 0; k < 20; k++) for (const v of scores(shuffle(left.map((l) => l.ub))).values()) lineAt = Math.max(lineAt, v);
const isAnt = (a, b) => { const B = look(b); for (const id of look(a).nodes) for (const r of H.answer({ op: "relations", id }).relations ?? []) if (r.rel === "ant" && B.nodes.has(r.to)) return true; return false; };
const learned = new Map(), droppedAntonyms = [];
for (const [k, v] of real) if (v.size >= 2 && (realScore.get(k) ?? 0) > lineAt) { const [a, b] = k.split("|"); if (isAnt(a, b) || isAnt(b, a)) droppedAntonyms.push(k); else learned.set(k, [...v]); }
const linked2 = (a, b) => linked(a, b) || learned.has(a < b ? `${a}|${b}` : `${b}|${a}`);
const alreadyKnown = [...learned.keys()].filter((k) => { const [a, b] = k.split("|"); return linked(a, b); }).length;
arms.H = tied(linked2, true);
const direct = (a, b) => { if (a === b || learned.has(a < b ? `${a}|${b}` : `${b}|${a}`)) return true; const A = look(a), B = look(b); return meets(A.nodes, B.nodes) || meets(A.syn, B.nodes) || meets(B.syn, A.nodes); };
arms.I = upstream(linked2, direct);
console.error(`learned ${learned.size} pairs from ${learnIds.length} verses (line ${lineAt}, ${alreadyKnown} already in the hyperlexicon)`);
// the trap: the same verse with one noun replaced by a noun from another verse
{ const nouns = [], cand = [];
  for (const id of ids) { const t = T[split === "test" ? "yusufali" : "sahih"].get(id), r = read(t); for (const x of r.info) if (x.upos === "NOUN" && x.form.length > 3) { nouns.push(x.form); cand.push({ t, form: x.form }); } }
  let n = 0;
  for (const c of shuffle(cand)) {
    if (n === 300) break;
    const w = words(c.t), i = w.findIndex((z) => z.toLowerCase() === c.form), sub_ = nouns[Math.floor(rand() * nouns.length)];
    if (i < 0 || sub_ === c.form) continue;
    w[i] = sub_; pairs.push({ kind: "one word changed", a: c.t, b: w.join(" ") }); n++;
  } }
const coverage = {};
const matched = (q, d, m) => (q.words.size ? [...q.words].filter((w) => [...d.words].some((x) => m(w, x))).length / q.words.size : null);
for (const p of pairs) if (p.kind === "same meaning" || p.kind === "unrelated") {
  for (const [arm, m] of [["F", linked], ["G", linked2]]) { const v = matched(read(p.a), read(p.b), m); if (v === null) continue; const c = ((coverage[p.kind] ??= {})[arm] ??= { n: 0, sum: 0 }); c.n++; c.sum += v; }
}
delete arms.A; delete arms.E; delete arms.F;
const t0 = Date.now();
const tally = {};
for (const p of pairs) {
  for (const [arm, f] of Object.entries(arms)) {
    const q = read(p.a, arm === "I"), d = read(p.b, arm === "I");
    const r = f(q, d), cell = ((tally[p.kind] ??= {})[arm] ??= { n: 0, same: 0, differs: 0, unsure: 0, named: 0, why: {} });
    cell.n++; cell[r.says]++;
    if (r.why.includes(p.kind)) cell.named++;
    for (const w of r.why) cell.why[w] = (cell.why[w] || 0) + 1;
  }
}
const pct = (k, n) => Math.round((1000 * k) / n) / 10;
const summary = Object.fromEntries(Object.entries(tally).map(([kind, byArm]) => [kind, Object.fromEntries(Object.entries(byArm).map(([arm, c]) => [arm, { n: c.n, same: pct(c.same, c.n), differs: pct(c.differs, c.n), unsure: pct(c.unsure, c.n), ...(edits[kind] ? { namedRight: pct(c.named, c.n) } : {}), saidBecause: c.why }]))]));
const out = { split: split === "test" ? "test (verses: REUSED text, translator pair new to the comparison; planted: fresh)" : "practice", code_commit: git("rev-parse", "HEAD"), code_dirty: Boolean(dirty), seconds: Math.round((Date.now() - t0) / 1000),
  learning: { verses: learnIds.length, line: lineAt, pairs: learned.size, alreadyInHyperlexicon: alreadyKnown, droppedAntonyms },
  wordsMatchedPct: Object.fromEntries(Object.entries(coverage).map(([k, by]) => [k, Object.fromEntries(Object.entries(by).map(([arm, c]) => [arm, pct(c.sum, c.n)]))])),
  summary, learned: [...learned].sort((x, y) => y[1].length - x[1].length).map(([k, v]) => ({ pair: k, verses: v.length, witnesses: v })) };
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, `RESULT-BELIEF-UPSTREAM${split === "test" ? "" : "-practice"}.json`), JSON.stringify(out, null, 1) + "\n");
console.log(JSON.stringify({ ...out, learned: out.learned.slice(0, 60).map((x) => `${x.pair} ${x.verses}`) }, null, 1));
