// pair-prior-eval.mjs <corefud-data-dir> — WHICH EVIDENCE SEPARATES THE RIGHT ANTECEDENT? An anaphor may point at ANY earlier mention (noun, pronoun,
// unwritten subject). A ranker is learned on the TRAIN split (other documents: a prior from outside the text read) and asked about the DEV anaphors as
// khora's layer on the log has them. Clue groups are added one at a time: place, agreement, kāraka (the two roles), tree (how the two sit in the
// dependency trees), words (the two predicates and roles together), kinds (which lemmas stand in which role of which verb, counted in train).
// khora admits the train mentions from the gold train trees; dev rows are the parser's. Nothing learned is saved (the data is non-commercial).
// TYPED NUMBERS, named: reach = the sentence distance covering 95% of train antecedents; AdaGrad step 0.1, 4 passes, L2 1e-4.
// env: PENELOPE_HOME, KHORA_HOME, READER_HOME, PHAROS_REPO, KHORA_READING_LOG.
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
import { goldLayers, goldDocs, goldOfMentions } from "./gold-layer.mjs";
const [DIR] = process.argv.slice(2);
const need = (n) => { const v = process.env[n]; if (!v) throw new Error(`set ${n}`); return v; };
const load = (home, f) => import(pathToFileURL(path.join(need(home), f)).href);
const { mentionsOf, differenceOf } = await load("PENELOPE_HOME", "organs/identity-beliefs.mjs");
const { beingsOf } = await load("KHORA_HOME", "spine/beings.mjs");
const P = await load("PHAROS_REPO", "lib/pharos.mjs"), dir = need("KHORA_READING_LOG");
const featsOf = (f) => Object.fromEntries(String(f ?? "").split("|").filter((x) => x.includes("=")).map((x) => x.split("=")));

// the train split as layers of the same shape as khora's on the log
const trainFile = path.join(DIR, fs.readdirSync(DIR).find((f) => f.endsWith("-train.conllu")));
const trainRows = [], train = goldDocs(trainFile).map((d, n) => {
  d.sents = d.sents.filter((x) => x.toks.length);
  const sentences = d.sents.map((g, order) => ({ order, rows: g.lines.filter((l) => /^\d+\t/.test(l)).map((l) => { const f = l.split("\t"); return { id: +f[0], form: f[1], lemma: f[2], upos: f[3], feats: f[5], head: +f[6], deprel: f[7] }; }) })); // regex-ok: a CoNLL-U token line
  trainRows.push(...sentences);
  const mentions = beingsOf(sentences).mentions.map((m, k) => ({ entry: `${n}:${k}`, order: m.order, row: String(m.id), kind: m.kind, person: m.person, number: m.number, gender: m.gender }));
  const L = { sentences, mentions }; return { L, ...goldOfMentions(d, L) };
});
// kinds: counted over every train tree, no coreference used
const roleOf = new Map(), pairOf = new Map(), headOf = new Map(); let pairs = 0;
const add = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
for (const s of trainRows) for (const r of s.rows) if (r.upos === "NOUN" || r.upos === "PROPN") { const v = s.rows.find((x) => x.id === r.head); if (!v) continue; const rel = r.deprel.split(":")[0]; add(roleOf, `${rel} ${v.lemma}`); add(headOf, r.lemma); add(pairOf, `${r.lemma} ${rel} ${v.lemma}`); pairs++; }

// induced kinds: khora's own inducer (kernel/entity-kind-induction.js, its own defaults) over the train nouns, a noun's features being the roles of verbs it
// fills; only basins that pass the inducer's null are used. A slot (role of a verb) then has the kinds that fill it. TYPED: lemmas seen 5 times or more.
const { induceEntityKindCandidates } = await load("READER_HOME", "native/kernel/entity-kind-induction.js");
const fills = new Map(), seenTimes = new Map(); let evidence = 0;
for (const s of trainRows) for (const r of s.rows) if (r.upos === "NOUN" || r.upos === "PROPN") { const v = s.rows.find((x) => x.id === r.head); if (!v) continue; const rel = r.deprel.split(":")[0], f = fills.get(r.lemma) ?? fills.set(r.lemma, new Map()).get(r.lemma), sig = `${rel}|${v.lemma}`; (f.get(sig) ?? f.set(sig, { featureKey: rel, featureValue: v.lemma, evidenceIds: new Set() }).get(sig)).evidenceIds.add(++evidence); add(seenTimes, r.lemma); }
const induced = induceEntityKindCandidates(new Map([...fills].filter(([l]) => seenTimes.get(l) >= 5)), { population: "lemmas:train" });
const kinds = induced.candidates.filter((c) => !c.fallbackNomination), kindOf = new Map(); kinds.forEach((c, k) => c.memberRefs.forEach((l) => kindOf.set(l, k)));
const slotKinds = new Map(), kindTotal = new Map(); let kinded = 0;
for (const [lemma, f] of fills) { const k = kindOf.get(lemma); if (k === undefined) continue; for (const [sig, rec] of f) { const s = slotKinds.get(sig) ?? slotKinds.set(sig, new Map()).get(sig), n = rec.evidenceIds.size; s.set(k, (s.get(k) ?? 0) + n); kindTotal.set(k, (kindTotal.get(k) ?? 0) + n); kinded += n; } }
const share = (slot) => { const s = slotKinds.get(slot); if (!s) return null; const n = [...s.values()].reduce((x, y) => x + y, 0); return new Map([...s].map(([k, v]) => [k, v / n])); };
const fit2 = (l) => (l === null ? "unread" : l <= 0.5 ? "far below chance" : l <= 1 ? "below chance" : l <= 2 ? "above chance" : "far above chance");
function inducedClues(a, b) {
  const A = share(`${a.relation}|${a.pform}`), B = share(`${b.relation}|${b.pform}`), k = b.cls === "noun" ? kindOf.get(b.lemma) : undefined;
  const asNoun = A && k !== undefined ? (A.get(k) ?? 0) / (kindTotal.get(k) / kinded) : null;
  const slots = A && B ? [...A].reduce((s, [x, v]) => s + (v * (B.get(x) ?? 0)) / (kindTotal.get(x) / kinded), 0) : null;
  return [`noun kind in a's slot ${fit2(asNoun)}`, `the two slots' kinds ${fit2(slots)} ${b.cls}`];
}

function describe(L) {
  const ms = mentionsOf(L), rows = new Map(L.sentences.map((s) => [s.order, new Map(s.rows.map((r) => [r.id, r]))])), raw = new Map(L.mentions.map((m) => [m.entry, m]));
  return ms.map((m) => {
    const t = rows.get(m.order), r = t.get(m.row) ?? {}, F = featsOf(r.feats), up = []; let c = r;
    for (let k = 0; c && k < 40; k++) { up.push(c); c = t.get(c.head); }
    // the clauses above the mention: the relations on the way to the root that join one predication to another
    const clauses = up.map((x) => String(x.deprel).split(":")[0]).filter((d) => ["root", "ccomp", "xcomp", "advcl", "acl", "csubj", "parataxis", "conj"].includes(d));
    const pred = m.written ? t.get(r.head) : r, anyN = m.upos === "NOUN" || m.upos === "PROPN";
    return { ...m, up, clauses, person: (m.written ? F.Person : raw.get(m.entry).person) ?? "3", cls: !m.written ? "unwritten" : anyN ? "noun" : m.upos,
      type: !m.written ? "unwritten" : F.Reflex === "Yes" ? "reflexive" : F.PronType ?? m.upos, role: `${m.relation}${(m.written ? r.case : null) ?? ""}`, cas: F.Case ?? "-",
      pform: pred?.lemma ?? "-", vform: featsOf(pred?.feats).VerbForm ?? "-", anaphor: !m.written || m.upos === "PRON" || m.upos === "DET", word: String(r.lemma ?? "") };
  });
}
const bucket = (d) => (d <= 0 ? "0" : d === 1 ? "1" : d <= 3 ? "2-3" : "4+");
function path2(a, b) {
  if (a.order !== b.order) return `${a.clauses.slice(0, 2).join(">")}|${b.clauses.slice(0, 2).join(">")}`;
  const seen = new Map(b.up.map((x, i) => [x.id, i])); const i = a.up.findIndex((x) => seen.has(x.id)); if (i < 0) return "apart";
  const j = seen.get(a.up[i].id), rel = (u, n) => u.slice(0, Math.min(n, 3)).map((x) => String(x.deprel).split(":")[0]).join(">") + (n > 3 ? ">…" : "");
  return `${rel(a.up, i)}^${rel(b.up, j)}`;
}
const GROUPS = ["place", "agreement", "karaka", "tree", "words", "kinds", "induced"];
function features(a, b, nth, subjNth) {
  const d = a.order - b.order, f = { place: [], agreement: [], karaka: [], tree: [], words: [], kinds: [], induced: inducedClues(a, b) };
  f.place.push(`d${bucket(d)}`, `d${bucket(d)} ${a.cls}<${b.cls}`, `n${Math.min(nth, 6)}`, b.order === a.order && b.row > a.row ? "after" : "before");
  for (const k of ["number", "gender", "person"]) f.agreement.push(`${k}:${!a[k] || !b[k] ? "unmarked" : String(a[k]).split(",").some((v) => String(b[k]).split(",").includes(v)) ? "same" : "differ"} ${a.cls}`);
  if (differenceOf(a, b, null)) f.agreement.push("witnessed difference");
  f.karaka.push(`${a.relation}<${b.relation}`, `${a.type} ${a.relation}<${b.relation} d${bucket(d)}`, `${a.cas}<${b.cas} d${bucket(d)}`, b.relation === "nsubj" ? `subject#${Math.min(subjNth, 4)}` : "nonsubject");
  const p = path2(a, b);
  f.tree.push(`path ${d === 0 ? "in" : bucket(d)} ${p}`, `path+roles ${bucket(d)} ${a.relation}<${b.relation} ${p}`, `${a.type} ${bucket(d)} ${p}`);
  f.words.push(`av ${a.pform} ${a.relation}<${b.relation} d${bucket(d)}`, `bv ${b.pform} ${b.relation}>${a.relation} d${bucket(d)}`, `aw ${a.word} ${a.relation}<${b.relation}`, `vf ${a.vform}<${b.vform} ${a.relation}<${b.relation}`, a.pform === b.pform ? `same verb ${a.relation}<${b.relation}` : "other verb");
  if (b.cls === "noun") { const rel = a.relation, joint = pairOf.get(`${b.lemma} ${rel} ${a.pform}`) ?? 0, pmi = joint ? Math.log2((joint * pairs) / ((headOf.get(b.lemma) ?? 1) * (roleOf.get(`${rel} ${a.pform}`) ?? 1))) : null;
    f.kinds.push(pmi === null ? ((roleOf.get(`${rel} ${a.pform}`) ?? 0) && headOf.get(b.lemma) ? "never seen together" : "unread") : `together ${pmi <= 0 ? "no more than chance" : pmi < 2 ? "above chance" : "far above chance"}`); }
  return f;
}
function cases(L, ent, reach) {
  const ms = describe(L), out = [];
  ms.forEach((a, i) => {
    if (!a.anaphor || a.person === "1" || a.person === "2") return;
    const cands = []; let nth = 0, subj = 0;
    for (let j = i - 1; j >= 0 && a.order - ms[j].order <= reach; j--) { const b = ms[j]; cands.push({ b, f: features(a, b, nth++, b.relation === "nsubj" ? subj++ : subj), right: ent.has(a.entry) && ent.get(b.entry) === ent.get(a.entry) }); }
    out.push({ a, cands });
  });
  return out;
}
const dists = [];
for (const { L, ent } of train) { const ms = mentionsOf(L), last = new Map(); for (const m of ms) { const e = ent.get(m.entry); if (!e) continue; if ((!m.written || m.upos === "PRON" || m.upos === "DET") && last.has(e)) dists.push(m.order - last.get(e)); last.set(e, m.order); } }
dists.sort((x, y) => x - y); const reach = dists[Math.floor(0.95 * (dists.length - 1))];
const trainCases = train.flatMap(({ L, ent }) => cases(L, ent, reach)).filter((c) => c.cands.some((x) => x.right) && c.cands.some((x) => !x.right));

function fit(groups) {
  const w = new Map(), g2 = new Map(), index = (c) => groups.flatMap((g) => c.f[g].map((s) => `${g} ${s}`));
  const set = trainCases.map((c) => c.cands.map((x) => ({ k: index(x), right: x.right })));
  let state = 7; const rnd = () => (state = (state * 48271) % 2147483647) / 2147483647;
  for (let pass = 0; pass < 4; pass++) {
    for (let i = set.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [set[i], set[j]] = [set[j], set[i]]; }
    for (const c of set) {
      const s = c.map((x) => x.k.reduce((t, k) => t + (w.get(k) ?? 0), 0)), top = Math.max(...s), e = s.map((v) => Math.exp(v - top)), Z = e.reduce((a, b) => a + b, 0), R = c.reduce((t, x, i) => t + (x.right ? e[i] : 0), 0) || 1e-12;
      const grad = new Map(); c.forEach((x, i) => { const g = (x.right ? e[i] / R : 0) - e[i] / Z; if (g) for (const k of x.k) grad.set(k, (grad.get(k) ?? 0) + g); });
      for (const [k, g0] of grad) { const g = g0 - 1e-4 * (w.get(k) ?? 0), q = (g2.get(k) ?? 0) + g * g; g2.set(k, q); w.set(k, (w.get(k) ?? 0) + 0.1 * g / Math.sqrt(q + 1e-8)); }
    }
  }
  return (c) => c.k ?? index(c).reduce((t, k) => t + (w.get(k) ?? 0), 0);
}
const { docs, source } = goldLayers({ P, dir, corpus: DIR, split: "dev" });
// the same anaphors janus was scored on: third person, marked by the gold
const devCases = docs.flatMap(({ L, ent, doc }) => cases(L, ent, reach).filter((c) => ent.has(c.a.entry) && c.cands.length).map((c) => ({ ...c, doc, ent })));
const run = (name, groups) => {
  const score = groups ? fit(groups) : null; let right = 0, chained = 0; const per = {}; const beings = new Map();
  for (const c of devCases) {
    const s = c.cands.map((x) => (score ? score(x) : 0)); let i = 0; s.forEach((v, k) => { if (v > s[i]) i = k; });
    const ok = score ? c.cands[i].right : (c.cands.find((x) => !differenceOf(c.a, x.b, null) && x.b.person === c.a.person)?.right ?? false);
    if (ok) right++; const t = (per[c.a.cls] ??= [0, 0]); t[1]++; if (ok) t[0]++;
  }
  return { name, right, n: devCases.length, per };
};
const reachable = devCases.filter((c) => c.cands.some((x) => x.right)).length;
console.log(`${source}: train anaphors ${trainCases.length}; reach ${reach} sentences; dev anaphors ${devCases.length}; right antecedent within reach ${reachable}; candidates each ${(devCases.reduce((s, c) => s + c.cands.length, 0) / devCases.length).toFixed(1)}`);
console.log(`induced kinds: ${kinds.length} that pass the inducer's null, ${kindOf.size} lemmas in them; ${JSON.stringify(induced.diagnostics)}`);
const results = [run("nearest agreeing (no learning)", null)];
for (let i = 1; i <= GROUPS.length; i++) results.push(run(`+ ${GROUPS[i - 1]}`, GROUPS.slice(0, i)));
for (const drop of ["karaka", "tree", "words", "induced"]) results.push(run(`all but ${drop}`, GROUPS.filter((g) => g !== drop)));
for (const r of results) console.log(`${r.name.padEnd(32)} right ${r.right}/${r.n} (${(100 * r.right / r.n).toFixed(1)}%)  ${Object.entries(r.per).map(([k, [a, b]]) => `${k} ${a}/${b}`).join("  ")}`);
const ev = P.open("reading", { dir, writer: "panini.eval" });
P.weave(ev, { cell: "EVA·Figure", kind: "panini.measure", addr: `measure:pair-prior:${source}`, body: { at: new Date().toISOString(), layer: "coreference", arm: "learned-clues", split: "dev", exploratory: true, reach, trainAnaphors: trainCases.length, reachable, inducedKinds: kinds.length, results } });
process.exit(0);
